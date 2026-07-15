---
name: Mobile-web field parity
description: Mobile form fields must mirror DB insert schema names exactly; validate backend-required fields client-side
---
The mobile app (eska-mobile) talks to the same legacy API as web. Form payload field names must match `lib/db/src/schema/index.ts` insert schemas exactly (e.g. paymentDirection not direction, taxRate not vatRate, totalWorkers not workerCount).
**Why:** Backend Zod insert schemas reject unknown/missing notNull fields with 400s; mobile forms silently drifted from web.
**How to apply:** When adding/editing any mobile form, check the pgTable notNull columns and validate them in handleSave before mutating. Keep `useProjectContext` pre-fill on create forms.

## Cross-site session cookie
The Expo web client runs on `$REPLIT_EXPO_DEV_DOMAIN` (different site than the API's dev domain — replit.dev is on the Public Suffix List). Session cookie must be `SameSite=None; Secure` or every mobile API call gets 401 even after a 200 login.
**Why:** Browsers drop `SameSite=Lax` cookies on cross-site fetches; symptom is mobile screens stuck on "Yükleniyor..." while web works fine.
**How to apply:** Keep `sameSite: "none", secure: true` in express-session config; `trust proxy` must stay set. Verify over `https://$REPLIT_DEV_DOMAIN`, not `localhost:80` (secure cookie is not set over plain HTTP curl).
