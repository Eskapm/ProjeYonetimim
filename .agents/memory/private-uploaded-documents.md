---
name: Private uploaded documents
description: Security rule for serving tenant-owned uploaded files on web and mobile
---

Uploaded files are private tenant data. Never expose the upload directory through a static public route; downloads must resolve an authorized document record and its organization/project scope first. The stored upload reference must also be cryptographically bound to its owning organization.

**Why:** Randomized filenames are not access control. Authorizing only the document record is also insufficient because a forged record could reference another tenant's stored filename. Mobile must authenticate downloads with its stored session token.

**How to apply:** Sign the organization+stored-filename association server-side at upload and verify it on document writes and downloads. Web may use the session cookie; native sends `X-Auth-Token`, saves a temporary local file, then opens/shares it. Force attachment delivery and `nosniff`.