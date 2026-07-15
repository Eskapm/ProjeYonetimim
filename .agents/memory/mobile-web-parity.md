---
name: Mobile-web field parity
description: Mobile form fields must mirror DB insert schema names exactly; validate backend-required fields client-side
---
The mobile app (eska-mobile) talks to the same legacy API as web. Form payload field names must match `lib/db/src/schema/index.ts` insert schemas exactly (e.g. paymentDirection not direction, taxRate not vatRate, totalWorkers not workerCount).
**Why:** Backend Zod insert schemas reject unknown/missing notNull fields with 400s; mobile forms silently drifted from web.
**How to apply:** When adding/editing any mobile form, check the pgTable notNull columns and validate them in handleSave before mutating. Keep `useProjectContext` pre-fill on create forms.
