# Design memory (`DESIGN.md`)

`DESIGN.md` at the repository root is the single source of truth for cross-session design memory. It records the visual identity, per-surface direction contracts, and dated user decisions so future sessions build on settled choices instead of drifting back to defaults or re-litigating past calls.

Keep everything in one human-readable Markdown file. Do not create a hidden dotfolder (`.design/`) or a parallel JSON mirror that can drift from `DESIGN.md`.

## When to write or update

- **If `DESIGN.md` already exists:** update it whenever a build establishes a new surface, changes the visual identity, adds an approved token or primitive, or settles a durable user decision. Preserve the file's existing structure and frontmatter rather than rewriting it from scratch.
- **If `DESIGN.md` does not exist:**
  - **New world build:** create `DESIGN.md` at the repo root after building the chosen direction so the new identity persists. Mention it in the final message.
  - **Explicit request** ("document the design", "create DESIGN.md", "record this direction"): inspect the real code (tokens, theme config, fonts, representative components) and write `DESIGN.md` from what actually ships.
  - **Small extension, variant, or move:** do not create `DESIGN.md` unasked.

## What to record

Record only what a future session needs to stay consistent:

- **Identity:** the visual world in a sentence or two, palette roles with real hex or token values, typography faces and roles, surface and motion treatment, and three to five core principles.
- **Surfaces:** one short block per designed surface, keyed by its route or source path, with its mode (`Persuade`, `Operate`, `Read`, or `Experience`) and its five-block direction contract (`THESIS`, `WORLD`, `STORY`, `FIRST VIEWPORT`, `SIGNATURE`). When a redesign replaces a surface, replace its entry.
- **Decisions:** dated one-liners for explicit user overrides, constraints, and settled tradeoffs — from board suggestions, Q&A answers, or chat. Include what was decided and why, if stated.

## What not to record

- Rejected preview options, round payloads, or temporary board files (those stay in the temp folder).
- Full CSS dumps, component boilerplate, or aspirational tokens that are not in the code.
- Screenshots or binary assets.

## Format

Use this structure when creating `DESIGN.md` from scratch. Keep it tight: a compact document that gets read beats a 90 KB encyclopedia that gets skipped.

```markdown
# Design: <Product Name>

One sentence naming the visual world and what makes it recognizable.

## Identity

- **Palette:** ground `#...`, surface `#...`, ink `#...`, muted `#...`, accent `#...` (note role for each)
- **Typography:** display face and role, body face and role, mono if used
- **Surfaces & motion:** corners, borders, shadows, and the signature motion rule
- **Principles:**
  - Concrete rule grounded in the product
  - Concrete rule grounded in the product

## Surfaces

### <Surface name> (`/route` or `src/path/to/file.tsx`)

- **Mode:** Persuade | Operate | Read | Experience
- **Targets:** `src/path/to/file.tsx`
- **THESIS:** ...
- **WORLD:** ...
- **STORY:** ...
- **FIRST VIEWPORT:** ...
- **SIGNATURE:** ...

## Decisions

- **YYYY-MM-DD:** <Concrete decision or override.> (<Reason or scope, if stated.>)
```

If the project already has a `DESIGN.md` in another format (for example, with YAML frontmatter or custom section headings), merge your updates into its existing conventions.

## Reading it in future sessions

- **Decisions are settled.** Do not undo, question, or re-ask a dated entry in `## Decisions` unless the user explicitly asks to revisit it.
- **Surface contracts govern refinements.** When refining or extending a surface listed under `## Surfaces`, keep its `THESIS` and `WORLD` intact. A redesign replaces them.
- **Code still wins on drift.** Run `bash <skill-path>/scripts/board.sh check <src>` (which checks `DESIGN.md` colors against scanned code automatically) when reading the room. If `DESIGN.md` and the shipped code disagree on a token value or font, note the discrepancy and ask or update `DESIGN.md` rather than silently copying stale values.
