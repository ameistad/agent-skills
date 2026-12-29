# secure-auth

A skill for implementing and reviewing authentication in browser apps. It helps an agent identify what the identity provider handles, implement the app’s share of the flow and test what happens when credentials, sessions or permissions change.

## Installation

```bash
npx skills add https://github.com/ameistad/agent-skills --skill secure-auth
```

This replaces the former `lucia-auth` skill. If you installed it previously, remove the old skill from the same project or global scope to avoid duplicate triggers. The rename requires no changes to your application’s auth dependencies.

## Usage

Ask your agent to “add auth”, “review our login flow”, “implement password reset” or “add passkeys”. Mention any sign-in restrictions or provider requirements. You can also ask for `secure-auth` by name.

For a new app, the skill covers the full sign-in lifecycle. For an existing app, it keeps the change focused and uses the existing framework and provider. A review produces findings and test cases. An implementation report explains what changed, which checks ran and what still needs provider configuration or integration testing.

## Examples

| Request | What to expect |
| --- | --- |
| “Add email and password login to our app.” | Sign-up, verification, recovery, protected routes and sign-out, including a check that an old session fails after logout. |
| “Add password reset to our invite-only app using the hosted provider.” | A provider-backed recovery flow that preserves the invitation policy and checks that old app sessions stop working after reset. |
| “Review our Google account linking without editing files.” | Findings about identity matching, callback validation and how to test account switching during linking. |

## Testing the example

The optional [TypeScript example](assets/browser-guards.ts) checks request origins and maps destination IDs to local routes. To run its tests from this directory with Node.js 24, use the following command.

```bash
node --test assets/browser-guards.test.mjs
```

The example tests cover those two helpers. Run the [workflow checks](SKILL.md#verify-the-changed-behavior) against the app itself to verify integration.

## License

MIT
