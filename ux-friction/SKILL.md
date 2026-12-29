---
name: ux-friction
description: Assess the UX of an existing product, prototype, or code change from different users' perspectives. Use mentalization (mentalisering) to explore what each person might believe, feel, or intend as they work through a task. Use for "audit the UX", "review this flow", "compare the admin and member experience", "where might users get stuck?", "find unnecessary restrictions", "why might people abandon onboarding?", or "check this PR for UX regressions". Return prioritized findings with evidence, tradeoffs, fixes, and ways to test them. Skip purely visual styling requests.
license: MIT
metadata:
  author: ameistad
  version: "1.2.0"
---

# UX Friction

Find the moment a person has a reason to stop, make a mistake, or dread doing this again. A task can succeed technically and still leave someone wondering whether it worked.

Practice **mentalization (mentalisering)** throughout every review. For each person, make the strongest case you can for why their actions might make sense from where they stand. Be as curious about your own assumptions as you are about their motives. Revise your interpretation as evidence changes.

Review by default. Change the product only when asked. If asked to fix issues too, use the same task to verify the changes.

## Choose the task

- Use the requested scope. For a project-wide audit, read the product docs, entry points, and relevant tests. Identify the main journeys and who takes part. For a PR, compare the affected journey before and after where possible.
- Prefer walking the running product with safe test data. Use project instructions and existing previews or test fixtures. Avoid real purchases, messages, or destructive actions. Trace inaccessible steps through components, handlers, persistence, and tests. If given only a screenshot, review the visible decision and identify what the next state would need to show.
- With no inspectable surface or task context, ask for the smallest missing artifact. Never invent a walkthrough.

## Decide whose experience to compare

Start with the people the user names. Look for others in product docs, research, permission checks, routes, fixtures, and notification templates. Include people affected outside the app when relevant. A role in code establishes access, but says little about someone's goals or familiarity.

For a broad review, cover each materially different perspective. For a focused request, stay within its scope. Choose differences that could change a decision or recommendation.

- **Responsibilities and power.** Who initiates, approves, receives, or must repair the outcome? Who bears the cost if it goes wrong?
- **Experience and frequency.** Compare someone learning the task with someone repeating it many times, or returning after a long absence.
- **Conditions of use.** Consider constraints such as interruption, limited language proficiency, assistive technology, or a shared device where they change what someone can know or do.

For each perspective, establish the goal, prior knowledge, available actions, stakes, and visible proof of success. Use project evidence and flag inferred scenarios. Avoid invented biographies and demographic stereotypes. When only one role is evident, look for meaningful differences within it. Don't force a second persona if the evidence supports only one.

If the project is large, prioritize consequential handoffs, frequent tasks, and people with the least ability to recover. Name important gaps in coverage. Ask a targeted question only if an unknown audience or goal would materially change the review and you cannot proceed usefully under stated assumptions.

## Walk the journey from each perspective

Start one step before the interaction and follow it through confirmation, handoff, or the next visit where relevant. At each consequential step compare **what the person can reasonably expect** with **what they can actually see or do**. Use their information at that moment. A developer can see the database write. Can the person tell it happened?

Record the cue, action, response, and remaining uncertainty. Include the route, exact wording, screenshot region, reproduction steps, or file and line that establish it. Distinguish what you exercised, what the implementation implies, and what people actually reported.

Use separate test accounts or fixtures when available. Judge each step using only the permissions and information that person has. At a handoff, compare what one side was promised with what the other side receives, knows, and can do. If you can inspect only one side, label the other unverified.

## Mentalize at consequential moments

Before recommending a change, reconstruct the decision as it looked **before the outcome was known**. Do this even when the person completed the task.

1. **Take their perspective.** What might they believe just happened? What are they hoping for or trying to protect? What might they expect another person to see, think, or do in response? Ground each possibility in a cue they had at the time.
2. **Question your first reading.** What do you know from the code or the team's goals that they couldn't know? Could stopping be a sensible choice? Consider a credible alternative, including a practical explanation such as an interruption, when it would change the fix.
3. **Look for evidence that could change your mind.** Check earlier steps, subsequent actions, or the person's own account. Say which explanation the evidence favors, if any. When the distinction matters, give an observation or neutral question that would help settle it.

### Primary and secondary emotions

A primary emotion is the initial response to an event. A secondary emotion arises in response to that first feeling. Someone who says “This is irritating” after a save error may be irritated by repeated work, or they may have first worried about losing a draft. The first explanation suggests reducing re-entry. The second suggests making the saved state verifiable. Check what actually survived.

Take people's descriptions seriously. A pause, expression, or funnel exit alone cannot identify an emotion. Never claim to have uncovered a hidden feeling or let speculation override a person's account. A confirmed defect warrants action even when its emotional effect is unknown.

### Window of tolerance (toleransevinduet)

Revisit the hardest step with less attention or energy available. Compare the demands someone arrives with against those the product adds. Several small demands can accumulate. Where might someone rush, retry, or accept a default? Where might they disengage, postpone, or start over?

Try a plausible constraint such as an interruption, slow response, invalid entry, small screen, or keyboard navigation. Check whether the person can still understand the stakes, choose safely, pause, and recover. Follow recovery through to the outcome. Use this lens to assess the demands of the task. Avoid diagnosing anyone's emotional state.

## Explain the friction

Use these questions to decide what deserves a finding. Skip irrelevant ones.

- **What must they trust?** Check whether the service delivers its promise, whether someone competent can resolve mistakes, whose interests a request serves, and what happens to invested work over time. Look for evidence at the decision point. A reassuring sentence cannot substitute for working recovery.
- **Who benefits from the pressure?** Watch for manufactured urgency, guilt about declining, or errors that imply personal failure. Preserve pauses that protect informed choice. Make refusal straightforward and explain how to repair a mistake without blame.
- **Where is relief possible?** Address the cause of the discomfort before adding encouragement or celebration. Match the tone to the stakes. Check the most difficult moment and the ending separately. What will the person expect on their next visit?

When interpreting interviews, support conversations, or session observations, or designing a follow-up study, read [Testing a hypothesis](references/testing.md).

## Question restrictions and preserve agency

When the product blocks an action, question the rule before improving the error message. Code and tests can show what the product enforces. Look for separate evidence of why the rule exists.

- **What does the restriction protect?** Identify the requirement, dependency, or concrete harm it addresses and who benefits. Flag uncertain business rules as assumptions.
- **When would the blocked action make sense?** Try an ordinary change of plans, delay, interruption, or correction. Compare the consequences of allowing the action with the cost of blocking it, including missed opportunities and workarounds.
- **Who should decide?** Consider who has the information and authority to make the call. Whose choices would an override affect?
- **Could the product allow more flexibility?** Consider removing the restriction or replacing it with a default, warning, reversible action, or override. Preserve necessary protections for security, privacy, consent, safety, and data integrity.

For example, a meeting can run past its scheduled end. If the host decides when it ends, check that an invited participant who loses connection can rejoin while the meeting is still open. Verify that the same link stops admitting participants once the host ends it.

## Check the tradeoff

Compare the same decision across perspectives. Does a shortcut transfer work, risk, or uncertainty to someone else? Does guidance for a first visit slow someone down on every return? Prefer a shared solution where possible. Recommend different behavior only when a concrete difference warrants it.

For example, a scheduler may need to move many shifts quickly. A worker needs to know which hours changed and whether a response is due. A single review of the batch plus a personal summary for each worker could meet both needs. Check that the scheduler can spot an unintended change and that each worker can identify their own new hours without seeing anyone else's.

## Report the result

Lead with the most consequential finding and who it affects. For multiple perspectives, briefly show how the task differs for each, using a compact table if useful. Identify shared problems, conflicts, and what already works for one group that a fix should preserve.

Rank by consequence, difficulty of recovery, and frequency where known. A block for one group still matters when everyone else succeeds. Keep strength of evidence separate from impact. Group symptoms that share a cause. Avoid a composite score or a quota of issues.

Make each finding actionable.

1. **Moment and evidence.** Where does the expectation break? Give a reproducible observation or a precise source.
2. **Consequence.** Explain in plain language how the situation might look to each affected person, what they might do next, and at what cost. Separate reported experiences from hypotheses. Include competing explanations when they lead to different decisions.
3. **Change.** Recommend the smallest change that addresses the cause. Give exact wording when copy is the problem. Only promise behavior the system supports.
4. **Check.** Give an observable success condition for each affected perspective, including anyone who could lose out from the change. Distinguish behavior a regression test can verify from questions that need real people.

Close with relevant limits and the most useful unanswered question, if any. If nothing material surfaced, say what worked, what you checked, and what remains unverified. Include a journey map when requested or when it helps explain how friction builds across steps.
