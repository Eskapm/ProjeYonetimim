---
name: Android SecureStore fallback
description: expo-secure-store fails on Android without screen lock; AsyncStorage is the fallback for session cookie persistence.
---

# Android SecureStore fallback

## Rule
Always wrap SecureStore calls in try/catch and fall back to AsyncStorage. Clear both stores on logout.

**Why:** expo-secure-store uses the Android Keystore, which requires a configured screen lock (PIN/pattern/biometric). Without a screen lock — common on emulators and some physical devices — `setItemAsync`/`getItemAsync` throw. Silently swallowing the error leaves the session in memory only, so cold restarts lose the session.

**How to apply:**
- `storageSave`: try SecureStore, on error fall back to AsyncStorage.
- `storageLoad`: try SecureStore first; on error or empty, try AsyncStorage; if found in AsyncStorage, opportunistically migrate to SecureStore.
- `storageDelete`: `Promise.allSettled` over both stores — never assume only one holds the value.
- AsyncStorage is unencrypted; document the trade-off inline. The server validates every session server-side, limiting exposure.

## Relevant file
`artifacts/eska-mobile/lib/api.ts` — `storageSave`, `storageLoad`, `storageDelete` helpers.
