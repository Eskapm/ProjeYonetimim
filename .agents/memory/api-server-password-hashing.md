---
name: API server password hashing
description: The api-server uses Node's built-in scrypt (not bcrypt) for passwords; format is hex.salt; wrong hash format causes 500 on login
---

The api-server hashes passwords with Node's built-in `scrypt` via `crypto.scrypt()`.

**Format stored in DB:** `<64-byte-hex>.<16-byte-hex-salt>`

Example: `f55daf6d...128.7fd41f...86`

**Why:** `hashPassword()` in `auth.ts` uses `scrypt(password, salt, 64)` and `comparePasswords()` splits on `.` then does `timingSafeEqual`.

**How to apply:**
- To reset a password from the shell, use Node's built-in `crypto` module:
  ```bash
  node --input-type=module << 'EOF'
  import { scrypt, randomBytes } from 'crypto';
  import { promisify } from 'util';
  const scryptAsync = promisify(scrypt);
  const salt = randomBytes(16).toString('hex');
  const buf = await scryptAsync('NewPassword123', salt, 64);
  console.log(`${buf.toString('hex')}.${salt}`);
  EOF
  ```
  Then UPDATE users SET password = '<output>' WHERE username = 'admin';
- **Never** use pgcrypto `crypt()` or Node `bcrypt` to reset passwords — different format → 500 error on login attempt.
- If account is locked, also reset: `failed_attempts = 0, locked_until = NULL`
