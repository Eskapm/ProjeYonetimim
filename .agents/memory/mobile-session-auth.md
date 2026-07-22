---
name: Mobile session auth
description: Expo mobile app uses X-Auth-Token header instead of cookies; session cookie stored client-side
---

**Flow:**
1. POST /api/login → response body includes `_sessionCookie: "connect.sid=s%3A..."` 
2. Mobile strips `_sessionCookie` from the user object, stores it via `storageSave()` (SecureStore → AsyncStorage fallback)
3. All subsequent API calls send `X-Auth-Token: <value>` header
4. Server X-Auth-Token middleware (after passport.session) sets `req.user` if not already authenticated via cookie

**Why:** React Native blocks `Set-Cookie` header access; the `Access-Control-Expose-Headers: Set-Cookie` header is set but native fetch still can't read it. The workaround is to include the session cookie value in the JSON response body.

**Key files:** `artifacts/eska-mobile/lib/api.ts` (inMemoryCookie, initSessionFromStorage), `artifacts/api-server/src/legacy-routes.ts` (X-Auth-Token middleware near top of setupRoutes)

**Expo web:** On web, both Cookie and X-Auth-Token work. The server handles whichever arrives first via passport.session() → X-Auth-Token fallback.
