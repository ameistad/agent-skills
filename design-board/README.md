# design-board

A design skill that works like a studio review. The agent decides a direction before it writes code, shows you real options side by side in your browser, and builds the one you pick.

- **Preview board.** By default, every design task — new pages, extensions, variants, and visual moves — opens a board with at least three live, scrollable previews, a clear `Recommended` badge on the agent's pick, desktop, tablet and mobile frames, Squint & Grayscale inspection toggles, UI state switching (`default`/`empty`/`loading`/`error`), mix-and-match suggestion chips, and round history before touching source.
- **Narrow the comparison.** Click **Hide** on a card or in an expanded preview. The remaining options fill the space. Use **Show** above Suggestions to bring a preview and its notes back. Hidden notes stay out of feedback. Each round remembers what you hid until you reload the page.
- **Your pick is the approval.** Choose a preview and the agent builds it, checks it in the browser itself, and reports. There is no second round to approve the result unless you ask for one.
- **Direction from the subject.** Each section starts with a visitor question and the material that answers it. Options explore different ways to present that evidence.
- **Named moves.** Bolder, quieter, distill, typeset, colorize, layout, animate, delight, clarify, harden, polish.
- **Zero-dependency static checks & token extraction.** `board.sh check` catches AI-slop patterns, a11y/contrast issues, missing local files, and `DESIGN.md` drift deterministically; `board.sh tokens` extracts project CSS variables and fonts into a shared `base.css` for previews.
- **Previews share what is the same.** Real content and the surrounding page are written once per round, so the agent spends its effort on what differs. The design being compared is always written in full for each option.
- **Browser checks.** Compare an existing page with its redesign at the same three sizes. The optional `inspect` command flags horizontal overflow, broken images and possible clipping in headings and buttons.
- **Critique.** A scored review combining design judgment with deterministic mechanical checks.
- **Cross-session memory.** Records visual identity, per-surface direction contracts, and dated user decisions in `DESIGN.md` so future sessions stay consistent without extra dotfolders or duplicate JSON files.

All scripts are zero-dependency Node.js. Nothing is installed into your project and preview files stay in a temp folder.

## Installation

```bash
npx skills add https://github.com/ameistad/agent-skills --skill design-board
```

Requires Node.js 18 or newer for the preview board. Without it, the skill presents options in chat.

## Usage

Ask for design work in plain language or invoke the skill by name. In [Codex](https://developers.openai.com/codex/app/slash-commands/), type `$` and select **Design Board**.

```text
$design-board show me three variants of the pricing cards
$design-board critique the onboarding flow
$design-board polish the settings screen
```

In clients that support slash commands for skills, use `/design-board`.

```text
/design-board design a landing page for the bakery
/design-board make the hero bolder
/design-board document the design system
```

Invoking the skill without a task asks it to suggest two or three design improvements for the current project.

Other phrases that trigger it: "redesign this", "give me some options", "this looks generic", "make it calmer", "fix the typography".

For dialing in an exact value by feel (a color, a radius, a duration), the skill works with [design-jig](../design-jig). When a request calls for it and design-jig is installed, the agent asks whether you want a temporary panel of live controls instead of more preview rounds. It never adds one without asking.

## Examples

**New page.** You ask for a landing page. The agent asks two or three questions about who it is for and what it must prove, derives directions from the subject, and opens a board with three of them. You pick "Quay ledger" and type "use the yellow from Oven door as the accent". The agent builds it, checks it at desktop, tablet and phone sizes, and tells you where to open it.

**Variants.** You ask for options on the pricing cards. The agent records what the current identity is, then shows three takes that each change one thing (layout, hierarchy, density) while staying on brand, next to the current version. Your pick is written into the real stylesheet and component, with nothing from the preview left behind.

**Critique.** You ask what is wrong with a screen. You get a heuristic score, the three to five issues that matter most with a fix for each, and a question about which to tackle first.

## The board on its own

```bash
bash scripts/board.sh schema                       # payload format
bash scripts/board.sh start --payload round.json --open
bash scripts/board.sh wait                         # prints the answer as JSON
bash scripts/board.sh update --payload round-2.json
bash scripts/board.sh stop
bash scripts/board.sh check src/                   # static craft-floor, a11y & DESIGN.md drift check
bash scripts/board.sh inspect http://localhost:5173/ --out "$(mktemp -d)"
bash scripts/board.sh tokens . --out /tmp/base.css # extract CSS custom properties & fonts
```

`start`, `update` and `status` on a running board return a board link in `url` and direct links in `previewUrls` by option ID. Use the board link to choose a design or a direct link to open a standalone preview. Both use HTTP so Codex can open the rendered page. A local HTML file link can open the source code.

The server listens on 127.0.0.1 only, behind a random key in the URL, and shuts down after four hours without activity. Keep it running while reviewing local previews.

`inspect` works without an open board. It needs Chrome, Chromium or Edge (set `CHROME_PATH` if needed). It loads the page signed out at 1280×800, 768×1024 and 390×844. Read `total` and the per-size findings in the JSON. The optional `--out` flag saves first-screen screenshots. For signed-in pages or delayed content, check the live session manually.

## Credits

The design flows are adapted from [Impeccable](https://github.com/pbakaus/impeccable) by Paul Bakaus and from Anthropic's [frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) skill. The section planning and browser checks were inspired by [Taste Skill](https://github.com/Leonxlnx/taste-skill). See [NOTICE.md](NOTICE.md). The preview board is original to this skill.

## License

Apache-2.0. See [LICENSE.txt](LICENSE.txt).
