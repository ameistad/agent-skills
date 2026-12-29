# MFA, passkeys and recovery

Use a maintained provider or library. Decide whether the method is a primary credential, a second factor or a step-up challenge for a specific operation. Enforce that distinction server-side.

## Enrollment and use

- Require recent authentication before adding, replacing or removing a factor. For changes to existing MFA, challenge an enrolled factor or use a separately verified recovery process. Notify the account owner of changes.
- Scope pending challenges to the account, browser, operation and expiry. Issue full access only after all required factors succeed. A pending session must not authorize protected API calls.
- For passkeys, configure the relying party ID and allowed origins explicitly. Use fresh, single-use challenges. Have the WebAuthn library validate the challenge, ceremony type, origin, RP ID, user presence and required user verification. Bind each credential to its owner and verify assertions using the stored public key. Require user verification when relying on the passkey for multiple factors.
- For TOTP, protect seeds with encryption and separate key management. Confirm enrollment with a valid code before activation. Limit clock drift and attempts, and atomically prevent reuse of an accepted time step.
- Provide an appropriate recovery path. Show high-entropy recovery codes once, store only digests, consume each once and revoke the previous set on regeneration. Password or email recovery alone must not silently disable MFA.

## Acceptance checks

- Try accessing a protected endpoint before completing the second factor and after an expired challenge. Both requests fail.
- Verify valid enrollment and sign-in. Reject a replayed challenge, mismatched origin, wrong credential owner or missing required user verification.
- Submit the same TOTP or recovery code twice concurrently. Only one submission succeeds. Regenerated codes invalidate the old set.
- Confirm factor changes require fresh proof and trigger a notification. Check that a lost device has a documented recovery path.

See [OWASP Multifactor Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html) and [WebAuthn](https://www.w3.org/TR/webauthn-3/).
