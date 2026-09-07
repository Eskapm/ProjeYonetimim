import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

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

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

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

export function getSessionHeaders(): Record<string, string> {
  return inMemoryCookie ? { "X-Auth-Token": inMemoryCookie } : {};
}

// ---------------------------------------------------------------------------
// Persistent storage helpers
//
// expo-secure-store uses the Android Keystore (Android) or Keychain (iOS).
// On Android, SecureStore requires the device to have a screen lock configured
// (PIN / pattern / biometric). When no screen lock is set — common on emulators
// and some physical devices — setItemAsync / getItemAsync throw an exception.
//
// Strategy:
//   Write  → try SecureStore; on failure fall back to AsyncStorage.
//   Read   → try SecureStore; on failure (or empty) try AsyncStorage.
//            If found only in AsyncStorage, opportunistically migrate to
//            SecureStore so future reads use the safer store.
//   Delete → clear both stores unconditionally.
//
// AsyncStorage is not encrypted, so it is used only as a fallback.
// The session cookie is short-lived (7 days) and the server validates it on
// every request, limiting the exposure window.
// ---------------------------------------------------------------------------

async function storageSave(value: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(SESSION_KEY, value);
    // If SecureStore succeeded, ensure no stale AsyncStorage copy exists.
    await AsyncStorage.removeItem(SESSION_KEY).catch(() => {});
  } catch {
    // SecureStore unavailable (e.g. Android without screen lock, web).
    // Fall back to AsyncStorage.
    try {
      await AsyncStorage.setItem(SESSION_KEY, value);
    } catch {
      // Both stores failed — keep in-memory only.
    }
  }
}

async function storageLoad(): Promise<string | null> {
  // Try SecureStore first.
  try {
    const value = await SecureStore.getItemAsync(SESSION_KEY);
    if (value) return value;
  } catch {
    // SecureStore unavailable — fall through to AsyncStorage.
  }

  // Try AsyncStorage fallback.
  try {
    const value = await AsyncStorage.getItem(SESSION_KEY);
    if (value) {
      // Opportunistically migrate to SecureStore if it is now available.
      SecureStore.setItemAsync(SESSION_KEY, value)
        .then(() => AsyncStorage.removeItem(SESSION_KEY).catch(() => {}))
        .catch(() => {});
      return value;
    }
  } catch {
    // ignore
  }

  return null;
}

async function storageDelete(): Promise<void> {
  await Promise.allSettled([
    SecureStore.deleteItemAsync(SESSION_KEY),
    AsyncStorage.removeItem(SESSION_KEY),
  ]);
}

// ---------------------------------------------------------------------------

export async function initSessionFromStorage(): Promise<void> {
  try {
    const stored = await storageLoad();
    if (stored) {
      inMemoryCookie = stored;
    }
  } catch {
    inMemoryCookie = null;
  }
}

export async function clearSession(): Promise<void> {
  inMemoryCookie = null;
  await storageDelete();
}

function extractSessionCookie(setCookieHeader: string | null): string | null {
  if (!setCookieHeader) return null;
  const parts = setCookieHeader.split(";");
  const cookiePair = parts[0]?.trim();
  return cookiePair ?? null;
}

async function persistCookie(value: string): Promise<void> {
  inMemoryCookie = value;
  await storageSave(value);
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const url = `${BASE_URL}/api${path}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string> ?? {}),
  };

  // Browsers block the Cookie header as a forbidden header; native fetch strips it too.
  // Send the signed session value via X-Auth-Token — the server middleware reads this
  // header and authenticates the request with the same security as a cookie.
  if (inMemoryCookie) {
    headers["X-Auth-Token"] = inMemoryCookie;
  }

  const res = await fetch(url, {
    credentials: "include",
    ...options,
    headers,
  });

  // React Native blocks Set-Cookie access at the JS layer on both platforms,
  // but try to read it anyway — some managed-workflow environments expose it.
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) {
    const extracted = extractSessionCookie(setCookie);
    if (extracted) {
      await persistCookie(extracted);
    }
  }

  if (res.status === 401) {
    // The /login endpoint returns 401 for wrong credentials, not session expiry.
    // Don't clear the session or fire the expiry callback for login failures.
    if (path === "/login") {
      const body = await res.json().catch(() => ({})) as Record<string, unknown>;
      throw new Error(
        typeof body.message === "string" ? body.message : "Kullanıcı adı veya şifre hatalı."
      );
    }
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

async function uploadFile<T>(
  path: string,
  file: { uri: string; name: string; mimeType?: string | null; file?: Blob | null },
): Promise<T> {
  const formData = new FormData();
  if (Platform.OS === "web" && file.file) {
    formData.append("file", file.file, file.name);
  } else {
    formData.append("file", {
      uri: file.uri,
      name: file.name,
      type: file.mimeType || "application/octet-stream",
    } as any);
  }

  const headers: Record<string, string> = {};
  if (inMemoryCookie) headers["X-Auth-Token"] = inMemoryCookie;

  const res = await fetch(`${BASE_URL}/api${path}`, {
    method: "POST",
    credentials: "include",
    headers,
    body: formData,
  });

  if (res.status === 401) {
    await clearSession();
    onSessionExpiredCallback?.();
    throw new SessionExpiredError();
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `HTTP ${res.status}`);
  }
  return (await res.json()) as T;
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
  upload: <T>(
    path: string,
    file: { uri: string; name: string; mimeType?: string | null; file?: Blob | null },
  ) => uploadFile<T>(path, file),
};
