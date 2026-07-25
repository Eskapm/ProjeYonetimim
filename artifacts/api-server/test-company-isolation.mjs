/**
 * Task 25: Verify transaction and invoice history is scoped per company
 *
 * Tests that:
 * - ayse.kaya (Kaya İnşaat) only sees Kaya İnşaat transactions/invoices
 * - mehmet.demir (Demir Yapı) only sees Demir Yapı transactions/invoices
 * - Neither user can see the other's records
 */

import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import pg from "pg";
const { Pool } = pg;

const scryptAsync = promisify(scrypt);

// ---- Configuration ----------------------------------------------------------
const API_BASE = process.env.TEST_API_URL || "http://localhost:8080";
const DB_URL = process.env.DATABASE_URL;

// Company project IDs from DB (verified above)
const KAYA_PROJECT_IDS = new Set([
  "6d8c457b-5e31-41eb-8ad4-e183050c6231", // Güven Plaza Renovasyonu
  "c9922cae-3ea6-4d48-98ed-ffa7263a96fd", // Çankaya Yönetim Binası
]);
const DEMIR_PROJECT_IDS = new Set([
  "f1f47320-2660-46ee-ad7e-0acf3d0509f3", // Kadıköy Rezidans
  "0e2e1865-62a4-44c9-92c8-e05999ea6afa", // Marmara AVM Tadilat
]);

// ---- Helpers ----------------------------------------------------------------
async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const buf = await scryptAsync(password, salt, 64);
  return `${buf.toString("hex")}.${salt}`;
}

async function withTempPassword(pool, username, tempPassword, fn) {
  const client = await pool.connect();
  try {
    // Save original
    const { rows } = await client.query(
      "SELECT password FROM users WHERE username = $1",
      [username]
    );
    const originalHash = rows[0].password;

    // Set temp password
    const tempHash = await hashPassword(tempPassword);
    await client.query(
      "UPDATE users SET password = $1 WHERE username = $2",
      [tempHash, username]
    );

    try {
      return await fn();
    } finally {
      // Restore original
      await client.query(
        "UPDATE users SET password = $1 WHERE username = $2",
        [originalHash, username]
      );
    }
  } finally {
    client.release();
  }
}

async function login(username, password) {
  const res = await fetch(`${API_BASE}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });

  const body = await res.json();

  if (!res.ok) {
    throw new Error(`Login failed for ${username}: HTTP ${res.status} — ${JSON.stringify(body)}`);
  }

  // The API returns _sessionCookie in the JSON body (mobile-compatible auth pattern)
  // e.g. "connect.sid=s%3A..."
  const sessionCookie = body._sessionCookie;
  if (!sessionCookie) {
    throw new Error(`No _sessionCookie in login response for ${username}: ${JSON.stringify(body)}`);
  }
  return sessionCookie;
}

async function getJSON(path, sessionCookie) {
  // sessionCookie is the full "connect.sid=s%3A..." value — sent as X-Auth-Token
  // (the API supports this mobile-compatible header as an alternative to the Cookie header)
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "X-Auth-Token": sessionCookie },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GET ${path} failed: HTTP ${res.status} — ${body}`);
  }
  return res.json();
}

// ---- Test runner ------------------------------------------------------------
let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failed++;
  }
}

async function testUserIsolation(pool, username, password, ownProjectIds, otherProjectIds, orgLabel) {
  console.log(`\n--- Testing ${username} (${orgLabel}) ---`);

  return withTempPassword(pool, username, password, async () => {
    const cookie = await login(username, password);
    console.log(`  Logged in as ${username}`);

    // ── Transactions ──────────────────────────────────────────────────────
    const transactions = await getJSON("/api/transactions", cookie);
    console.log(`  /api/transactions returned ${transactions.length} records`);

    const txProjectIds = new Set(transactions.map((t) => t.projectId));
    const txCrossLeak = transactions.filter((t) => otherProjectIds.has(t.projectId));

    assert(
      transactions.length > 0,
      `${username} sees at least one transaction from own company`
    );
    assert(
      txCrossLeak.length === 0,
      `${username} sees NO transactions from the other company (found ${txCrossLeak.length} leaks)`
    );

    // Every visible transaction belongs to own projects
    const txAllOwn = transactions.every((t) => ownProjectIds.has(t.projectId));
    assert(
      txAllOwn,
      `All ${transactions.length} transactions belong to ${orgLabel} projects`
    );

    if (txCrossLeak.length > 0) {
      console.error(`    Leaked transaction projectIds:`, txCrossLeak.map((t) => t.projectId));
    }

    // ── Invoices ──────────────────────────────────────────────────────────
    const invoices = await getJSON("/api/invoices", cookie);
    console.log(`  /api/invoices returned ${invoices.length} records`);

    // Invoices can link to projects, customers, OR subcontractors.
    // For cross-company leak check: any invoice whose projectId belongs to the
    // other company is a definite leak (projectId may be null for customer invoices).
    const invCrossLeak = invoices.filter(
      (i) => i.projectId && otherProjectIds.has(i.projectId)
    );

    assert(
      invCrossLeak.length === 0,
      `${username} sees NO invoices linked to the other company's projects (found ${invCrossLeak.length} leaks)`
    );

    if (invCrossLeak.length > 0) {
      console.error(`    Leaked invoice projectIds:`, invCrossLeak.map((i) => i.projectId));
    }

    // Invoices that have a projectId all belong to own company
    const invWithProject = invoices.filter((i) => i.projectId);
    const invAllOwn = invWithProject.every((i) => ownProjectIds.has(i.projectId));
    assert(
      invAllOwn,
      `All ${invWithProject.length} project-linked invoices belong to ${orgLabel} projects`
    );

    return { transactions, invoices };
  });
}

// ── Main ─────────────────────────────────────────────────────────────────────
const TEMP_PASSWORD = "TestIsolation#2025!";

const pool = new Pool({ connectionString: DB_URL });

try {
  console.log(`\n🔒 Company Isolation Test — Transactions & Invoices`);
  console.log(`   API: ${API_BASE}`);
  console.log(`   Kaya İnşaat projects: ${[...KAYA_PROJECT_IDS].join(", ")}`);
  console.log(`   Demir Yapı projects:  ${[...DEMIR_PROJECT_IDS].join(", ")}`);

  // Run tests sequentially to avoid shared-connection interleaving and rate-limiter issues
  const kayaResult = await testUserIsolation(
    pool,
    "ayse.kaya",
    TEMP_PASSWORD,
    KAYA_PROJECT_IDS,
    DEMIR_PROJECT_IDS,
    "Kaya İnşaat"
  );

  const demirResult = await testUserIsolation(
    pool,
    "mehmet.demir",
    TEMP_PASSWORD,
    DEMIR_PROJECT_IDS,
    KAYA_PROJECT_IDS,
    "Demir Yapı"
  );

  // Cross-check: the two sets of returned records don't overlap
  console.log("\n--- Cross-user leak check ---");
  const kayaTxIds = new Set(kayaResult.transactions.map((t) => t.id));
  const demirTxIds = new Set(demirResult.transactions.map((t) => t.id));
  const txOverlap = [...kayaTxIds].filter((id) => demirTxIds.has(id));
  assert(txOverlap.length === 0, `No transactions visible to BOTH users (overlap: ${txOverlap.length})`);

  const kayaInvIds = new Set(kayaResult.invoices.map((i) => i.id));
  const demirInvIds = new Set(demirResult.invoices.map((i) => i.id));
  const invOverlap = [...kayaInvIds].filter((id) => demirInvIds.has(id));
  assert(invOverlap.length === 0, `No invoices visible to BOTH users (overlap: ${invOverlap.length})`);

} finally {
  await pool.end();
}

console.log(`\n${"─".repeat(60)}`);
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  console.error(`\n🚨 ISOLATION FAILURES DETECTED`);
  process.exit(1);
} else {
  console.log(`\n✅ All isolation checks passed — transactions and invoices are correctly scoped per company`);
}
