---
name: Transaction API enrichment
description: /api/transactions enriches response with joined names; mobile and web both expect this
---

The `/api/transactions` endpoint enriches each transaction with:
- `projectName` — from projects table
- `customerName` — from customers table (uses companyName ?? name)  
- `subcontractorName` — from subcontractors table

**Why:** Web app (transactions.tsx) was doing a client-side join to create `TransactionWithProject`. Mobile app was relying on `item.projectName` from the API. Unifying enrichment server-side makes both apps consistent.

**How to apply:** If you add new list endpoints (invoices, contracts, etc.) that display related entity names, enrich them server-side the same way — fetch lookup maps in parallel and spread onto each item. Do NOT only do client-side joins in one app without the other.
