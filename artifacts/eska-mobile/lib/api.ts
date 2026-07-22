import * as SecureStore from "expo-secure-store";

// EXPO_PUBLIC_DOMAIN is injected by the workflow as REPLIT_DEV_DOMAIN (the shared proxy host).
// Using it ensures API requests go to the correct origin so the browser's native cookie jar
// stores and sends the session cookie (SameSite=None; Secure).
// Falls back to "" (same-origin) when running locally without the env var.
const BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  (process.env.EXPO_PUBLIC_DOMAIN
    ? `https://${process.env.EXPO_PUBLIC_DOMAIN}`
    : "");
const SESSION_KEY = "eska_session_cookie";

let inMemoryCookie: string | null = null;
let onSessionExpiredCallback: (() => void) | null = null;

export class SessionExpiredError extends Error {
  constructor() {
    super("Session expired");
    this.name = "SessionExpiredError";
  }
}

export function registerSessionExpiredHandler(handler: () => void): () => void {
  onSessionExpiredCallback = handler;
  return () => {
    if (onSessionExpiredCallback === handler) {
      onSessionExpiredCallback = null;
    }
  };
}

export function triggerSessionExpired(): void {
  onSessionExpiredCallback?.();
}

export async function initSessionFromStorage(): Promise<void> {
  try {
    const stored = await SecureStore.getItemAsync(SESSION_KEY);
    if (stored) {
      inMemoryCookie = stored;
    }
  } catch {
    inMemoryCookie = null;
  }
}

export async function clearSession(): Promise<void> {
  inMemoryCookie = null;
  try {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  } catch {
    // ignore
  }
}

function extractSessionCookie(setCookieHeader: string | null): string | null {
  if (!setCookieHeader) return null;
  const parts = setCookieHeader.split(";");
  const cookiePair = parts[0]?.trim();
  return cookiePair ?? null;
}

async function persistCookie(value: string): Promise<void> {
  inMemoryCookie = value;
  try {
    await SecureStore.setItemAsync(SESSION_KEY, value);
  } catch {
    // secure store unavailable on web/emulator — keep in-memory only
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const url = `${BASE_URL}/api${path}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string> ?? {}),
  };

  if (inMemoryCookie) {
    headers["Cookie"] = inMemoryCookie;
  }

  const res = await fetch(url, {
    credentials: "include",
    ...options,
    headers,
  });

  const setCookie = res.headers.get("set-cookie");
  if (setCookie) {
    const extracted = extractSessionCookie(setCookie);
    if (extracted) {
      await persistCookie(extracted);
    }
  }

  if (res.status === 401) {
    await clearSession();
    onSessionExpiredCallback?.();
    throw new SessionExpiredError();
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `HTTP ${res.status}`);
  }

  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const data = await res.json();
    // React Native blocks Set-Cookie header access; server returns cookie in body
    if (data && typeof data === "object" && "_sessionCookie" in data) {
      const { _sessionCookie, ...rest } = data as Record<string, unknown>;
      if (typeof _sessionCookie === "string" && _sessionCookie) {
        await persistCookie(_sessionCookie);
      }
      return rest as T;
    }
    return data as T;
  }
  return null as unknown as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: JSON.stringify(body) }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PUT", body: JSON.stringify(body) }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};
