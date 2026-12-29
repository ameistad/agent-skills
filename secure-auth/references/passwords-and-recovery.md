# Passwords, email verification and recovery

Keep provider-owned credentials, tokens and email flows with the provider. Check the configured policy, allowed callback URLs, session revocation and delivery limits. Apply the following defaults where the app owns these decisions.

When the provider hosts reset but the app owns sessions, use a verified completion signal, such as a signed provider event or a server-checked credential change timestamp, to revoke old app sessions. A reset request or browser redirect alone cannot establish success. Test that revocation works even if the user closes the hosted page before returning.

## Setting or changing a password

- Follow [NIST SP 800-63B-4 §3.1.1](https://pages.nist.gov/800-63-4/sp800-63b.html#passwords). Use a minimum of 15 characters for password-only authentication. Allow a minimum as low as eight only when every password sign-in also requires another factor. Optional MFA does not qualify.
- Accept at least 64 characters, count Unicode code points, permit spaces, paste and password managers. Never silently trim or truncate. Keep Unicode handling consistent across enrollment and login.
- Reject common, expected and compromised passwords against a blocklist when setting a password. Explain the rejection. Avoid composition rules and routine forced rotation. Keep existing credentials usable during policy upgrades unless compromised.
- Use a maintained password hasher with per-password salts. Prefer Argon2id, or scrypt where Argon2id is unavailable. Follow [OWASP storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) and benchmark the cost under load. Upgrade legacy hashes on successful sign-in.

## Verification and reset links

1. Bind each challenge to its purpose, account, intended address and expiry. Revoke obsolete challenges on replacement or identity changes. Keep a pending email separate until verified. Notify the previous address of a change.
2. For app-issued links, generate a high-entropy random token and store its SHA-256 digest. Short numeric codes need stronger protection, such as a keyed digest with a separately stored key, plus a strict attempt cap and short lifetime.
3. Construct links from a configured HTTPS origin. Set `Referrer-Policy: no-referrer` and `Cache-Control: no-store` on landing pages. Omit third-party resources and redact link secrets from logs.
4. Let GET display the confirmation or reset form without consuming the challenge. Require deliberate submission. Atomically consume a valid, unused challenge with its intended change so concurrent submissions cannot both succeed.
5. After reset, revoke outstanding reset challenges and sessions, notify the owner and require normal sign-in including enrolled factors. A reset link grants only the right to reset the password.

## Acceptance checks

- Exercise both sides of the password length boundary, a blocklisted password and a long passphrase with spaces.
- Compare reset requests for registered and unknown addresses. Only the eligible account receives mail.
- Simulate a mail preview, then submit the link twice concurrently. Only one update commits. Expired, superseded, wrong-purpose and wrong-address challenges leave the account unchanged.
- Verify that the old password and sessions fail after reset. Confirm MFA still applies and unverified addresses cannot recover an account.

See [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) for recovery design.
