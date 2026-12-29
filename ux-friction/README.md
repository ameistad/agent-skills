# ux-friction

What looks finished to one person can leave someone else waiting. This skill follows a task from each side, finds where people might hesitate or lose trust, and recommends changes you can test.

## Installation

```bash
npx skills add https://github.com/ameistad/agent-skills --skill ux-friction
```

From a local checkout, run this in the project you want to review.

```bash
npx skills add /path/to/agent-skills --skill ux-friction
```

## Usage

Ask for a UX audit or name the skill directly. A goal and a starting point help the agent choose what to inspect.

- `$ux-friction Audit this app for a first-time visitor. What would you fix first?`
- `$ux-friction Compare onboarding for an invited teammate and the admin who invited them.`
- `Review the UX of logging a delivery on the first day and on the fiftieth stop of a shift.`
- `Review this PR for UX regressions when a customer changes a booking.`
- `$ux-friction Find unnecessary restrictions in the meeting flow. Who should decide when people can join?`
- `$ux-friction Where might someone hesitate on this screenshot?`
- `We saw people leave during onboarding. Compare these session notes with the signup flow and suggest a test.`

The agent can use a running app, source code, prototypes, screenshots, or research notes. It tells you what it could verify and where it's making an inference. It leaves the project unchanged unless you ask for implementation.

## Whose perspective?

You can name the people you want to focus on or let the agent infer them from project docs, permissions, tests, and the interface. It looks for differences that affect the task, including how often someone uses the product, what they can see, and what happens if something goes wrong. It flags assumptions and gaps in coverage.

## How the skill interprets behavior

The skill uses **mentalization (mentalisering)** to ask what might make an action reasonable from each person's point of view. It also challenges the reviewer's first explanation.

Suppose a learner skips a diary entry. A guide sees a blank day and considers sending a reminder. The learner may be tired, unsure who can read the entry, or planning to finish later. A reminder could help someone who forgot and add pressure for someone worried about being judged. The review should identify what evidence would distinguish those possibilities.

Two ideas help the agent decide what to check.

- **Window of tolerance (toleransevinduet).** Can the same person still understand the choice and recover from a mistake on a difficult day?
- **Primary and secondary emotions.** Did the repeated prompt itself cause irritation, or might the irritation have followed an earlier worry? The agent looks for clues in the sequence and leaves room for the person's own explanation.

## When the product blocks an action

Suppose a meeting runs late and a participant loses their connection. The host is still leading the discussion, but the app says the meeting has ended. The skill asks what the cutoff protects, who should decide when the meeting ends, and what happens if someone is locked out. If the host controls access, the review should check that invited participants can rejoin until the host ends the meeting.

## Example

> $ux-friction Review the UX of requesting access to a shared folder.

**Fix the misleading confirmation first.** A request looks like a grant.

| Perspective | What happens | What's at stake |
| --- | --- | --- |
| New teammate | “Request access” shows “You're all set.” Reopening the folder shows “Request access” again. | They may suspect they did something wrong and try again. |
| Folder owner | Each attempt creates a separate approval in the inbox. | The owner has to work out whether the requests are duplicates. |

**Reuse the pending request** and show “Waiting for the folder owner to approve your request” on return. Keep the owner's approval step.

**Check both sides.** Request access, reload, and open the link again. The teammate should see who acts next. The owner should see one request. After approval, the same link should open the folder.

## License

MIT
