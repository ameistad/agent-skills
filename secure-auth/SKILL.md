---
name: secure-auth
description: Implement, review, or harden web app authentication. Use for "add auth", "set up login", session cookies, email verification, password reset, social sign-in (OAuth/OIDC), MFA, passkeys, or security reviews of those flows. Covers existing providers and app-managed auth. Excludes service-to-service credentials and unrelated permissions work.
license: MIT
---

# Secure web authentication

Start with the sign-in method the app supports. Trace how a request becomes authenticated, what it can access, and what ends that access.

## Decide what to change

Inspect the installed framework and auth SDK versions, provider configuration, middleware,
protected routes, user records, email delivery and tests. Identify which controls the provider
owns and which the app enforces.

Keep the existing provider unless migration is in scope. Use its supported flows, session APIs
and migrations. Check current documentation for version-specific behavior. Avoid parallel user
stores, password tables or sessions that duplicate an existing system.

| Request | Scope |
| --- | --- |
| Review | Report findings with file locations, impact and testable fixes. Leave code unchanged unless asked to fix it. |
| Targeted change | Implement the requested flow and flag adjacent gaps separately. |
| Prototype | Keep the requested scope and describe any production limitations. |
| New app | Prefer maintained framework or provider support. Honor the chosen sign-in method, registration policy and hosting constraints. |

For an open-ended “add auth” request, use the baseline below. When no method is specified or
implied by the app, default to email/password. If an unresolved product decision blocks progress,
ask about that decision.

## Baseline for a new browser app

- Connect sign-up, sign-in and sign-out to actual protected pages and server endpoints. Respect invite-only and SSO-only policies.
- For email/password, include verification and resend, forgot and reset password, authenticated password change and session revocation. Gate actions that rely on a verified address.
- For social login or passkeys, use the corresponding provider or factor flow. Plan how users regain access without introducing a weaker fallback.
- Include pending, expired, denied and retry states. Give users a safe way back to sign-in.
- Require recent authentication for changing credentials, linking accounts, replacing factors, viewing secrets and deleting accounts. Verify freshness on the server. Ordinary activity must never count as reauthentication.

## Enforce the boundaries

### Sessions and access

- Check identity and resource or tenant access server-side on every protected operation, including direct API calls. Derive the acting user from the validated session.
- For app-managed browser auth, prefer opaque server-side sessions. Issue a fresh identifier after authentication or privilege elevation. Generate secrets with a secure random source and store only their digest.
- Set host-only cookies with `Secure`, `HttpOnly`, `Path=/` and normally `SameSite=Lax`. Check cross-site callback requirements before changing cookie policy. Keep session secrets out of URLs, logs and browser local storage.
- Enforce idle and absolute expiration on the server. Sliding renewal must respect the absolute deadline. Revoke the session at logout and clear the cookie.
- On password reset, revoke all sessions and refresh tokens. On password, email, verification or privilege changes, invalidate stale sessions or claims. Reissue only after the appropriate checks.
- For provider tokens, check revocation and refresh semantics. Document any interval during which issued tokens still work and guard sensitive operations against stale claims.

### Requests and redirects

- Use framework CSRF protection on cookie-authenticated mutations, including login and logout. Keep ordinary GET routes read-only. Validate protocol callbacks using the protocol's transaction checks.
- Where an origin check is needed, compare the entire Origin against trusted configuration. Reject missing, opaque or untrusted origins under a strict policy. Never derive trust from arbitrary Host or forwarding headers.
- Map post-login destinations to approved local routes. Use a safe default when the selection is invalid. Keep the provider callback URL fixed and separate.
- If the stack lacks these helpers, [browser-guards.ts](assets/browser-guards.ts) illustrates strict origin checks and route selection. Adapt its route map and [tests](assets/browser-guards.test.mjs) together.

### Abuse and data handling

- Throttle login, registration, verification, recovery, resend and factor attempts by account and source. Use trusted proxy configuration and shared atomic limits across replicas. Bound delivery volume and allow legitimate retries.
- Keep public failure responses consistent across known and unknown accounts, including status and timing. Queue email when appropriate. Avoid exposing identifiers through different cooldown responses.
- Record security events without passwords, cookies, tokens, codes, or full callback URLs. Check application, proxy and analytics logging.

## Consult only the relevant guidance

| If the task involves | Use |
| --- | --- |
| Password policy, email verification or account recovery | [Passwords and recovery](references/passwords-and-recovery.md) |
| OAuth, OpenID Connect, social sign-in or account linking | [Federated sign-in](references/federated-sign-in.md) |
| MFA, TOTP, passkeys or factor recovery | [Additional factors and passkeys](references/factors.md) |

For session design questions, see [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) or [Pilcrow's Auth Book](https://auth.pilcrowonpaper.com/). Use the installed provider's documentation for its integration details.

## Verify the changed behavior

Use the project's test runner, isolated accounts, a test mail sink and a provider sandbox or mocks.
For implementation work, add regression tests for the relevant cases below. Check the resulting
session and persisted state as well as the response. For a review, report missing coverage.

| Exercise | Expected result |
| --- | --- |
| Complete sign-in and open a protected page | The correct user has access. The pre-login identifier cannot authenticate. Production cookies have the intended flags. |
| Access the API anonymously or as a different tenant | The server denies access without leaking data or changing state. |
| Sign out, then reuse the prior session | The protected request fails. Check server revocation independently of cookie deletion. |
| Advance a test clock past each session deadline | Idle sessions expire. Repeated activity cannot extend the absolute lifetime. |
| Change privileges or reset a password from a second device | The first device loses stale access. Verify refresh behavior too. |
| Attempt a sensitive action with stale authentication | The operation waits for a new challenge. Failure leaves the account unchanged. |
| Submit a mutation without valid CSRF proof | The request fails before any change takes effect. |
| Supply an external return destination | A valid login still ends at an approved route. |
| Exceed an attempt or delivery limit, then wait out the cooldown | Further attempts are throttled without extra mail or account disclosure. Legitimate requests resume afterward. |

Run applicable flow-specific checks in the selected reference. If a provider controls a result
you cannot exercise locally, distinguish documented behavior from observed behavior.

## Report the outcome

- Summarize changes or findings and identify which controls the app and provider each enforce.
- List tests run and results, required configuration or migrations, untested paths and remaining risks.
- Give concrete verification steps for outstanding integration work without printing secrets.
