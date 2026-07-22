---
name: Mobile session auth
description: How mobile auth works — why Cookie header fails and how X-Auth-Token + PostgreSQL session store fixes it.
---

## The problem
Browsers treat `Cookie` as a forbidden header — any `fetch()` call that manually sets `Cookie` is silently ignored. React Native's fetch also strips it. So the `_sessionCookie` value stored in `inMemoryCookie` was never reaching the server.

The second problem: `MemoryStore` loses all sessions on every server restart. Mobile clients storing a token from a previous session get 401 on every restart.

## The fix (two parts)

### 1. X-Auth-Token header (mobile/api.ts)
Instead of `headers["Cookie"] = inMemoryCookie`, send `headers["X-Auth-Token"] = inMemoryCookie`.
The token value is unchanged — still the `_sessionCookie` string (`connect.sid=s%3A...`).

### 2. Server middleware (auth.ts)
After `passport.session()`, a new middleware:
- Skips if already authenticated
- Reads `X-Auth-Token` header
- Parses the `connect.sid=s%3A<encoded>` format
- Verifies HMAC signature with `cookie-signature.unsign()`
- Calls `storage.sessionStore.get(sessionId)` to find the session in PostgreSQL
- Reads `session.passport.user`, calls `storage.getUser()`, sets `req.user`

### 3. PostgreSQL session store (storage.ts)
Replaced `MemoryStore` with `connect-pg-simple` + a `pg.Pool`.
- `connect-pg-simple` is already in `api-server/package.json`
- The `session` table must be created manually (the `createTableIfMissing` option reads `table.sql` from package which esbuild doesn't bundle)
- Table DDL: `CREATE TABLE IF NOT EXISTS session (sid varchar PRIMARY KEY, sess json NOT NULL, expire timestamp(6) NOT NULL); CREATE INDEX IF NOT EXISTS IDX_session_expire ON session (expire);`
- Cast: `connectPgSimple(session as any)` and `new PgSession(...) as unknown as Store` — Express 5 vs Express 4 type mismatch

## CORS
Add `"X-Auth-Token"` to `allowedHeaders` in the CORS config in `app.ts`.

**Why:** Browser `fetch()` forbidden-header restrictions make cookie-based auth unreliable for cross-origin mobile web clients. X-Auth-Token bypasses this with no security regression — the token IS the signed session cookie value, just delivered via a different header.
