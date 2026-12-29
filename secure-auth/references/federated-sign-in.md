# Federated sign-in and linking

Use the provider's supported SDK or a maintained protocol client. Check which validations it performs for the installed version and how it binds each attempt to the browser.

## Sign-in transaction

1. Prefer OpenID Connect (OIDC) for identity. For OAuth-only providers, use the documented authenticated identity endpoint and stable provider user ID. An access token alone does not identify the user to the app.
2. Use the authorization code flow with PKCE S256 where supported. Register exact callback URLs. Store short-lived, single-use state bound to the initiating browser, expected provider, PKCE verifier, intended action and approved destination. Include a fresh nonce for OIDC.
3. Validate the transaction before exchanging a code. Use the original verifier, configured token endpoint and registered redirect URI. Bind multi-provider callbacks to the expected issuer using issuer validation or distinct callback routes.
4. Have the OIDC client verify the ID token signature, allowed algorithm, issuer, audience, authorized party when applicable, expiry and nonce. Match any UserInfo subject to the ID token. Request minimal scopes and retain provider tokens only when needed.
5. Resolve identity using the unique pair of issuer and subject, or provider and stable ID. Rotate the app session after successful sign-in. Clear transaction data and redirect away from callback parameters.

## Linking and unlinking

Never merge accounts solely on matching email, even when marked verified. Require recent authentication to the existing account, explicit linking intent and proof of control of the new identity. Bind the callback to that same signed-in account. Enforce unique identity ownership in storage. Keep at least one usable sign-in method after unlinking.

## Acceptance checks

- Complete a valid callback. Cancellation, replay, wrong browser, wrong issuer, mismatched state or invalid nonce must leave no new session or link.
- Repeat sign-in after a provider email change. The stable identity still resolves to the same user. A different subject with the same email stays separate.
- Switch local accounts during a link attempt. Confirm the callback cannot attach the identity to either account. Reject attempts to unlink the last sign-in method.

Consult [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html) and [OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0.html) for protocol details.
