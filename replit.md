# Eska Yapı

Eska Yapı Mühendislik İnşaat için özel olarak tasarlanmış kapsamlı inşaat proje yönetim sistemi.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, routes under /api)
- `pnpm --filter @workspace/eska-yapi run dev` — run the frontend (port from PORT env var)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run typecheck:libs` — rebuild lib declarations (run after schema changes)
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind CSS 4, Wouter routing, TanStack Query
- API: Express 5, Passport.js (local strategy), express-session + memorystore
- DB: PostgreSQL + Drizzle ORM + drizzle-zod@0.7.1 (Zod v3 compatible)
- Validation: Zod 3.x (`zod: 3.25.76` in catalog)
- Email: Resend
- Build: esbuild (ESM bundle)

## Where things live

- `artifacts/eska-yapi/` — React frontend (routes at `/`)
- `artifacts/api-server/` — Express backend (routes under `/api`)
- `lib/db/src/schema/index.ts` — Drizzle schema (source of truth for all types)
- `artifacts/eska-yapi/src/shared/` — Frontend-only utilities (locations, taxCalculations, demoLimits)
- `artifacts/api-server/src/shared/` — Server-only utilities (demoLimits, locations)
- `attached_assets/` — Logo and image assets referenced via `@assets` alias in Vite
- `artifacts/eska-yapi/src/assets/` — Also has logo files for Vite to resolve

## Architecture decisions

- **No OpenAPI codegen** — frontend uses direct `apiRequest` fetch via `queryClient`, not generated hooks from `lib/api-spec`
- **Session auth with Passport** — local strategy with express-session + memorystore (not JWT)
- **drizzle-zod@0.7.1** must stay at this version — `drizzle-zod@0.8+` requires Zod v4 but the catalog pins Zod v3
- **TransactionWithProject** is defined in schema and imported by `transaction-table.tsx` — do not redefine it locally in components
- **`noImplicitReturns: false`** in api-server tsconfig — Express 5 route handlers have many implicit returns by design
- Schema `acceptedAt` column added to `invitations` table for tracking invitation acceptance

## Product

- Turkish construction project management system for Eska Yapı Mühendislik İnşaat
- Projects, customers, subcontractors, transactions, invoices, budget, contracts, payment plans
- Site diary (şantiye defteri), timesheets (puantaj), progress payments (hakediş)
- Documents management, work schedule (iş programı)
- Role-based access: admin, subscriber, demo; organization/team management
- Subscription plans with demo limits
- Turkish tax (KDV) calculations

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Always run `pnpm run typecheck:libs` after changing `lib/db/src/schema/index.ts`, then recheck artifacts
- Do NOT upgrade `drizzle-zod` past `0.7.1` without also upgrading Zod to v4 across the workspace
- `@assets` alias in Vite points to `artifacts/eska-yapi/src/assets/` (was changed from root `attached_assets/` for Vite compatibility)
- `@shared/schema` alias → `lib/db/src/schema/index.ts`; `@shared/*` alias → `artifacts/eska-yapi/src/shared/`
- The API server's `legacy-routes.ts` calls `setupAuth` internally — do NOT call it again from `app.ts`
- `req.params.*` in legacy-routes.ts must be cast `as string` (Express 5 TypeScript types changed)

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
