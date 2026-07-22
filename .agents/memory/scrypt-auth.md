---
name: Scrypt password format
description: API server uses Node crypto scrypt for passwords, not bcrypt; format is hex.salt
---

**Format:** `hexHash.hexSalt` (both hex-encoded), produced by `crypto.scrypt()` from Node's built-in `crypto` module.

**Why:** The auth.ts file hashes passwords with Node's `crypto.scrypt`. Using pgcrypto (bcrypt) produces an incompatible hash that causes 500 errors on login.

**How to apply:** To reset a password: use `node --input-type=module` with:
```js
import crypto from 'crypto';
const salt = crypto.randomBytes(16);
crypto.scrypt('NEW_PASSWORD', salt, 64, (err, hash) => {
  console.log(hash.toString('hex') + '.' + salt.toString('hex'));
});
```
Then SQL: `UPDATE users SET password_hash='<result>', failed_attempts=0, locked_until=NULL WHERE username='admin';`

Admin credentials: username `admin`, password `Ada201016.`
Account lockout: 5 failed attempts. Unlock with `failed_attempts=0, locked_until=NULL`.
