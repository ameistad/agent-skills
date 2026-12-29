# The preview board

A local page for showing design options and collecting the user's choice and suggestions. One script, no dependencies, nothing installed into the project.

## Contents

1. Session folder
2. Payload
3. Authoring previews
4. Commands and exit codes
5. Waiting
6. Handling the answer
7. Review rounds
8. Closing
9. Fallback

## 1. Session folder

Keep every board file outside the project's source tree so nothing can be committed by accident:

```bash
BOARD_DIR="$(mktemp -d)/design-board"; mkdir -p "$BOARD_DIR/round-1"
```

Use a scratch directory instead if your harness provides one. Give each round its own folder (`round-1/`, `round-2/`) holding that round's `round.json`, previews, and every file they load. The board serves the payload's folder and nothing above it.

Never edit an earlier round's folder. The board reads files from disk each time, and the user can go back and pick an option from an earlier round, so an edit there changes a design they have already seen.

If the user wants to keep the previews, copy them where they ask after the session. Do not create a folder in their project on your own.

## 2. Payload

One JSON file per round. `bash <skill-path>/scripts/board.sh schema` prints the full field list.

```json
{
  "title": "Pricing section: three directions",
  "question": "Which structure should carry the three plans?",
  "kind": "variants",
  "viewport": "desktop",
  "options": [
    {
      "id": "ledger",
      "name": "Ledger",
      "recommended": true,
      "summary": "One table, plans as columns, the differences in the rows. Reads like a comparison because it is one.",
      "axis": "Layout topology",
      "palette": ["#101418", "#f3efe6", "#c8402a"],
      "fonts": ["Söhne", "Söhne Mono for prices"],
      "risk": "Dense on phones. Needs a stacked fallback under 600px.",
      "file": "ledger.html"
    }
  ]
}
```

- **`kind`**: `directions` (new work), `variants` (takes on an existing element), or `review` (the built result, only when the user asks to see it on the board).
- **`viewport`**: `desktop` (1280 by 800), `tablet` (768 by 1024), `mobile` (390 by 844), or `{"width": n, "height": n}`. Choose the size the surface is mostly used at. The user can switch between desktop, tablet and mobile on the board.
- **`states`**: optional array of up to 8 state names (for example `["default", "empty", "loading", "error"]`). When present with two or more entries, the board shows a state switcher in the toolbar and sets `document.documentElement.dataset.state` on every preview iframe (`file` and `html` previews receive a tiny automatic bridge; style states in CSS with `html[data-state="empty"] ...`). Ideal for `Operate` surfaces.
- **`options`**: one to six. For `directions` and `variants` rounds, default to **at least three** non-reference options (excluding any `"reference": true` card) — only show fewer if the user explicitly asks. One option invites a rubber stamp, and more than four stops being a choice. `review` rounds use one result card (plus an optional `"Before"` reference card).
- **Each option** has `id`, `name`, and at most one preview: `file` (an HTML file next to the payload), `html` (a full document as a string), `url` (an http address, usually the dev server), or `image`. Set `"reference": true` on a card that is only there for comparison.
- **`recommended`**: set `"recommended": true` on the single non-reference option you recommend on every `directions` and `variants` board. The board highlights that card and shows a `Recommended` badge on the card and in the expanded lightbox. At most one option may be marked recommended, and never on a `"reference": true` card or on `review` rounds.
- **`summary`** is the idea in one or two sentences. Name what the option does, not a mood. "Plans as columns in one table" is a summary. "Clean and modern" is not.
- **`risk`** is the honest tradeoff. Every real option has one. If you cannot name it, you have not thought about the option yet.

## 3. Authoring previews

A preview is a real rendered page, not a wireframe and not a description.

- **One HTML file per option,** with its own CSS inline or in a file beside it, plus any files the round shares (see below). Fonts may load from a CDN. No build step.
- **Real content.** The product's actual name, copy, numbers, and labels. Lorem ipsum makes every option look the same.
- **Show the decision in context.** For a whole page, render the first viewport and the start of what follows. For a component, render it inside a slice of its real surroundings so scale and neighbors are honest.
- **Equal fidelity.** Every option gets the same care. Mark your favorite explicitly with `"recommended": true` — never by shipping one polished option next to two sketches.
- **Use the project's own tokens** when the work sits inside an existing identity: run `bash <skill-path>/scripts/board.sh tokens <project-dir> --out "$BOARD_DIR/round-1/base.css"` and add `<link rel="stylesheet" href="base.css">` to each preview so every option shares the exact CSS custom properties and fonts without duplicating CSS. Font files keep the paths they had in the project, so copy them into the round folder and fix the `url()` values. Otherwise every option silently falls back to the wrong typeface. For a running app, you can also link the dev server's compiled stylesheet by URL.
- **Author previews in parallel when possible.** If your harness supports parallel subagents, generate the three independent preview HTML files concurrently to cut wait time. Finish the shared files first and tell the subagents not to edit them.
- **Run a quick static check before opening.** Run `bash <skill-path>/scripts/board.sh check "$BOARD_DIR/round-1" --no-drift` to catch banned kickers, missing `alt`, contrast issues, default AI fonts, or shared files that will not load before the user sees the board. It also reads scripts the previews load by relative path.
- **Works at all three frame sizes.** Keep the same facts and primary action visible as the layout changes. Plan the tablet layout and the phone crop. The user can also toggle Squint (blur) and Grayscale to inspect hierarchy.
- **Apply the craft floor while writing.** Contrast, spacing, and type rules apply to previews too. Full verification happens once, on the option that gets built.

Do not screenshot and QA every option before showing it. The board is the review channel. Write the options, post them, and let the user look. The one exception is a round with shared files, covered next.

### Sharing files between previews

Write what is the same in every option once, and spend the effort on what differs. What may be shared depends on the round:

| Round | Share | Write in full for each option |
|---|---|---|
| Variants, moves, extensions | Tokens, fonts, images, the real content, and the unchanged page around the target | The whole target: markup, layout, styles, states |
| Structures for a new surface in an existing identity | Tokens, fonts, images, the real content, and existing components that ship unchanged | The whole composition of the page |
| Directions for a new world | Images and factual data only | Everything else: type, color, layout, navigation, controls |

Sharing must never make an option worse:

- **Never share the thing being compared.** One card renderer with three stylesheets gives you one design in three skins. Each option writes its own markup for the target.
- **The option wins over the shared file.** If a shared piece does not suit an option, write that option's own version. Never bend a design to fit a helper.
- **Shared surroundings are the real ones.** Copy them from the project's source at full detail. They are written once, so there is no reason to simplify them.
- **File size is not a goal.** Never cut content, states, interaction, or responsive behavior to make a preview shorter.
- **Share only what repeats.** For a small element with little around it, a shared `base.css` is enough.

Keep shared files plain: CSS in a `.css` file, and repeated content or markup in a classic `<script src="shared.js">`. ES modules and `fetch` break when a preview is opened straight from disk. Previews run in a sandbox, so `localStorage` and cookies throw.

A mistake in a shared file breaks every option at once. When previews share more than `base.css`, run `start` without `--open`, then `bash <skill-path>/scripts/board.sh inspect <previewUrls of one option> --out "$BOARD_DIR/inspect"`. Look at the screenshot for the size the board opens at, confirm the shared parts and fonts render, and then open the board. If `inspect` cannot run, load that one preview in a browser tool.

## 4. Commands and exit codes

```bash
bash <skill-path>/scripts/board.sh start  --payload <file> [--open]
bash <skill-path>/scripts/board.sh wait   [--timeout <seconds>]
bash <skill-path>/scripts/board.sh update --payload <file>
bash <skill-path>/scripts/board.sh status
bash <skill-path>/scripts/board.sh stop   [--message "<text shown on the closed board>"]
bash <skill-path>/scripts/board.sh check  <path...> [--design-md <file>] [--no-drift]
bash <skill-path>/scripts/board.sh inspect <http(s)-url> [--out <directory>]
bash <skill-path>/scripts/board.sh tokens <project-dir> --out <file>
```

All commands print one line of JSON. With one board running you never need `--key`. With several, pass the `key` that `start` printed.

| Exit code | Meaning | What to do |
|---|---|---|
| 0 | Success. For `wait`: the answer is on stdout. | Continue. |
| 1 | Bad usage or an invalid payload. The message lists every problem. | Fix the payload and rerun. |
| 2 | `start` could not open a board, or `inspect` could not complete. | For `start`, use section 9. For `inspect`, check the page manually. |
| 3 | `wait` timed out. No answer yet. | See section 5. |
| 4 | No board is running. | Start a new one if you still need an answer. |

**Inspecting a build.** `inspect` runs independently of the board. Point it at the served app route after building, or before editing for a redesign baseline. It opens the URL once per preset in a temporary signed-out Chromium profile. Set `CHROME_PATH` if the browser is in a nonstandard location. Each viewport reports findings for page overflow, broken images, possible clipped headings or buttons, an apparently empty page, and HTTP errors when the browser exposes the status. Exit 0 means the run completed. Check `total` and `viewports[].findings`. With `--out`, each run saves first-viewport PNGs in a new subfolder and returns their paths. Use a scratch directory outside the project.

The inspector measures CSS viewport sizes after load and font readiness. Check delayed content, lazy images, interactions, zoom and device behavior yourself. It never submits a board answer.

**Opening the board.** For a choice, open the `url` from `start` with a browser tool or the system's open command, or pass `--open` to do it in one step. Verify the board loads and share its clickable URL in one line. If the browser cannot launch, check the URL with a GET request and share it if it returns HTTP 200 and `text/html`.

`start`, `update` and a running board's `status` return `url` for the whole board and `previewUrls` keyed by option ID for the current round. The payload's `file` field is input to the server. Never use it or a `file://` URL as a preview link in chat.

The server listens on 127.0.0.1 only, behind a random key in the URL. It shuts itself down after four hours without activity.

### Serving a standalone preview

Use the project's running HTTP(S) route if available. For an existing HTML prototype or a custom comparison with its own controls, the board can also serve the page directly.

1. Copy the preview and its dependencies into a fresh session folder, preserving relative paths. Only include files intended for preview. The server exposes the payload directory and its subdirectories.
2. Save a payload alongside the preview, for example `{"kind":"review","title":"Preview","options":[{"id":"page","name":"Preview","file":"index.html"}]}`. Run `bash <skill-path>/scripts/board.sh start --payload <session-folder>/review.json`.
3. Use the returned `previewUrls.page` for this example. Keep the `key` for cleanup. To resume, run `status --key <key>` and use the current link. If the session expired, restart it from the saved files.
4. Check the exact link with a GET request for HTTP 200 and `text/html`. Verify the rendered page and a key interaction in a browser when available. Share the working HTTP(S) link even if the browser cannot launch.
5. A standalone page has its own controls and does not submit board answers. Skip the board wait loop. Leave the session available during review, mention the idle timeout and follow section 8 when review ends. Recheck old URLs before sharing them again.

## 5. Waiting

`wait` blocks until the user answers, for up to 540 seconds by default.

- Run it with your tool's longest timeout, or as a background task if your harness notifies you when a background command finishes. Do not poll on a short timer.
- **Exit 3** returns `{"type":"timeout","pageSeen":..,"pageOpen":..}`. The user is still deciding. Run `wait` again.
- After three timeouts in a row, stop waiting. Tell the user the board is still open at its URL and to tell you once they have answered, then end your turn. Their answer is held by the server. When they come back, one `wait` collects it.
- If `pageSeen` is false after the first timeout, the page never opened. Give the user the URL again.

Never start a second board while one is waiting on the same decision, and never fall back to chat while the tab is open. Either one leaves the user looking at a board that will never update.

## 6. Handling the answer

```json
{"type":"answer","round":1,"action":"pick","optionId":"ledger","optionName":"Ledger",
 "suggestion":"use the red from Poster for the selected plan","notes":{"poster":"too loud for us"},"viewport":"desktop"}
```

- **`pick`**: build `optionId`. The pick is the approval: after building, `stop` the board and report, with no review round. If `fromRound` is present, the user flipped back in round history and chose an option from that earlier round—build that round's option, not the latest round's. The `suggestion` is a set of tweaks to that option. Notes on the other options are still useful: they say what to avoid. Read the whole answer before writing code.
- **`revise`**: the user wants another round before choosing. Copy the round into a new folder (`cp -R "$BOARD_DIR/round-1" "$BOARD_DIR/round-2"`), apply the suggestion and per-option notes there, then `update` with the new folder's payload. Edit the copied files for contained changes. When a note changes an option's structure, or an option combines two others, write that preview again from scratch: a patched layout looks patched. Keep the options the user did not criticize, change the ones they did, and say what changed in each option's `notes`. If the suggestion asks to combine options ("the layout of A with the colors of C"), make that combination one of the new options and name it plainly.
- **`reroll`**: none of these. Deal a fresh set in a new round folder. Carry over only the files the table in section 3 lets you share, never an old preview. Options already shown are spent and never come back, including in disguise. If there is a `suggestion`, it is a steer for the new set. After two rerolls in a row, stop and ask in chat what quality is missing. More options will not find it.

A suggestion is the user's ceiling on direction, not a hint. If it conflicts with a commitment in `DESIGN.md` or something they pinned earlier, do not quietly pick one: say what conflicts in the next round's `question` line and show the option both ways if you can.

After `update`, run `wait` again. The tab the user already has open shows the new round on its own.

## 7. Review rounds

Use these only when the user asks to see the built result on the board. A pick on a `directions` or `variants` round is already the approval, so never post one on your own.

```json
{
  "title": "Pricing section: Ledger, built",
  "question": "This is the real page. Approve it, or say what to change.",
  "kind": "review",
  "viewport": "desktop",
  "options": [
    {"id": "after", "name": "Now", "url": "http://localhost:5173/pricing",
     "notes": ["Plans are columns in one table", "Selected plan uses the brand red", "Stacks into cards under 600px"]},
    {"id": "before", "name": "Before", "reference": true, "image": "before.png"}
  ]
}
```

- Prefer `url` on the result card so the user sees the real, running page. Some dev servers refuse to be framed. If the preview comes up blank, the user still has the "New tab" link on the card, and you can switch to a screenshot `image` or a standalone `file` for the next round.
- A "before" card needs something captured before you edited: take a screenshot first, or keep a copy of the old markup as an HTML file. Skip the card if you have neither.
- `notes` are the changelog for this round, three to five short lines. On later rounds, list only what changed since the previous one.
- `pick` on the result card means approved. `revise` means make those changes in source, then post the next review round.

## 8. Closing

Run `stop` when the decision is final and the user has finished viewing the previews. A preview link delivered for review must remain live after the reply. The open board tab shows the closing message and stops polling.

Then delete the session folder unless the user asked to keep the previews.

## 9. Fallback

When `start` exits 2, or you are in an environment with no browser on the same machine:

1. Say in one line that the preview board is not available here.
2. Save the previews and show rendered screenshots if available. For self-contained files, put a browser launch command in a code block, for example `open -a "Google Chrome" "/absolute/path/index.html"` on macOS. For pages requiring HTTP, provide the project's local serving command and route. Omit preview links until a live HTTP(S) page is verified.
3. Present the options in chat: name (clearly marking your recommended option), summary, palette, tradeoff. If a structured question tool is available, use it with one choice per option and put the recommended option first with `(Recommended)`.
4. Ask for a choice and for changes in the same message. Treat the reply exactly like a board answer.
