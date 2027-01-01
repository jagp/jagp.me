# Revisions editor, batch 4 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Readable red-pen marks, chosen drafts visible on the page, a confirm step in the drafts window, Presently rewritten as three drafts, and work-grid polish.

**Architecture:** Extends the existing custom elements in place: `js/ink-squiggle.js` (new `slash` style, per-paragraph strikes), `js/ink-choice.js` (preview + confirm, on-page draft), `js/ink-edit.js` (struck text also starts editing), `js/ink-grid.js` (one brace arrow, defaults). Presently reuses `<ink-choice>`.

**Tech Stack:** Static HTML, vanilla JS custom elements, CSS; `node --test` (`npm test`); browser checks with the CDP harness (`C:\Users\jared\.claude\jobs\df4feb85\tmp\cdp.mjs`, fresh `prof` per run, 5 s load wait, dismiss the gate).

**Spec:** `docs/superpowers/specs/2026-11-22-revisions-editor-batch4-design.md`

## Global Constraints

- Revisions never move the original 2014 text; inserts squeeze into existing space. Exceptions: the intro's existing spacing (kept), and a chosen draft shown below its struck block when there is no margin (under 1000px).
- Visitor text only ever reaches the page through `textContent`.
- Never name a client publicly (no CF Cold Storage, Costas, Sophia's, nor the OT/PT clinic). Describe clients generically.
- Every draft and bio text stays within `LIMITS.bio` (1200 characters).
- Drafts copy is PLACEHOLDER for Jared (marked in a comment), written from the identity-refresh wiki.

## Review Focus

1. Escape / outside click after previewing a draft: the page keeps the previously confirmed draft (nothing saved).
2. A visitor who typed in the window and pressed **Use this draft**: the typed text is what shows and publishes.
3. Resizing across 1000px with a draft shown: the on-page draft moves between margin and below without overlapping the struck text.
4. Clicking struck text inside a link-free sentence starts editing; clicking a struck word that is also inside a link (none today) is out of scope.
5. A saved `choice.now` / `text.now` from this batch survives reload and publishes.

---

### Task 1: Lighter strikes (slash per paragraph, single line per sentence)

**Files:** Modify `js/ink-squiggle.js`, `test/ink-squiggle.test.js`

**Interfaces:**
- Produces: `squigglePath(width, height, seed, 'slash')` -> path from near bottom-left to near top-right; strikes: `del.ink-strike-block` draws one `slash` SVG per child `<p>` box; `ink-edit[kind="line"] del.ink-strike` uses `wobble`; other `del.ink-strike` keep `scribble`.

- [ ] **Step 1: Failing tests** `slash goes corner to corner`: parse the path's first and last points for a 400x100 box: first x <= 20 and y >= 80; last x >= 380 and y <= 20; all points in the box; same seed -> same path.
- [ ] **Step 2: Run** `node --test test/ink-squiggle.test.js` - Expected: FAIL.
- [ ] **Step 3: Implement** `slash`: ~one gentle bend per 120px along the diagonal (wobble perpendicular to it, at most 4% of the height). In `strike()`, a `.ink-strike-block` element measures `:scope > p` boxes instead of line rects; the startup selectors pick `wobble` for line-kind strikes and `slash` for blocks.
- [ ] **Step 4: Run** `npm test` - PASS. Browser: In the Past shows two slashes, the intro's line-2 a single wavy line, role words still scribbled.
- [ ] **Step 5: Commit** `feat: slash struck paragraphs, single line through struck sentences`

### Task 2: Click the struck text to edit

**Files:** Modify `js/ink-edit.js`, `js/ink-choice.js`, `css/ink-editor.css`

- [ ] **Step 1:** In `ink-edit`, a click on the `del` (not readonly) starts editing exactly like a click on the `ins`; `del` gets `cursor: text`. In `ink-choice`, a click on the struck block opens the window (the note stays the keyboard way in; the block gets `cursor: pointer`).
- [ ] **Step 2: Browser:** clicking struck "writer" puts the caret in its insert; clicking the struck bio paragraphs opens Saved drafts. `npm test` PASS.
- [ ] **Step 3: Commit** `feat: clicking the struck text opens its edit`

### Task 3: Preview, confirm, and the draft on the page

**Files:** Modify `js/ink-choice.js`, `css/ink-editor.css`, `test/ink-choice.test.js`

**Interfaces:**
- Produces: `<p class="ink-choice-current ink-note">` (one per paragraph inside a `div.ink-choice-current`) rendered from `currentText()`; methods `preview(key)`, `confirm()`; the window footer gains **Use this draft** (`.ink-window-default`) and **Cancel**.
- Pure: `splitParagraphs(text) -> string[]` (exported for Node): split on blank lines, trim, drop empties.

- [ ] **Step 1: Failing test** `splitParagraphs('a\n\n\nb\n') -> ['a','b']`, `splitParagraphs('  ') -> []`.
- [ ] **Step 2: Implement.** Clicking a draft row only previews (fills the area, marks the row); typing only edits the area. **Use this draft** saves (the previewed key via `withChoice` + clear typed text, or the typed text via `withText(..., 'bio')` when the area differs from every template), re-renders the on-page draft, closes. Cancel, Escape and outside click discard the preview. `publish()` uses `splitParagraphs`.
- [ ] **Step 3: CSS.** `ink-choice` is the positioning box; at 1000px and wider `.ink-choice-current` sits absolutely at `left: calc(100% + 2rem)`, `top: 0`, `width: min(26rem, 75%)` of the remaining margin, red handwriting (`var(--ink-font)`, `color: var(--ink)`, ~1.05em, tight line-height); under 1000px it is in flow below the block. Hidden on publish (`.ink-note`).
- [ ] **Step 4: Run** `npm test`; browser: pick -> nothing on page changes; Use this draft -> margin text updates; Escape after preview -> unchanged; 375px -> draft below the slashes.
- [ ] **Step 5: Commit** `feat: drafts preview until confirmed, and the chosen one shows beside the struck text`

### Task 4: Presently as three drafts

**Files:** Modify `index.html`, `test/ink-markup.test.js`, `css/ink-editor.css`

- [ ] **Step 1: Failing tests:** `<ink-choice id="now">` in `.present` wraps a `del.ink-strike-block` holding the five 2014 paragraphs, an `ins.ink-note`, and three templates (`data-default` on exactly one), each under 1200 characters; the heading is plain `Presently` (no `ink-edit id="presently"`); the subtitle is `<ink-edit id="presently-sub" kind="line">`; `job-hunt`, `job-title`, `ink-tick`, `link-rot` are gone. Update the edit-id list and readonly list (now `past-verb`, `past-noun`).
- [ ] **Step 2: Run** - FAIL.
- [ ] **Step 3: Implement** the markup. Drafts (audience labels internal): `clients` (default; follows Jared's spot notes: recent consulting in brief, "web development, search engine optimization, and digital presence for small businesses", 2010-2026, a drafted ending to "Are you interested in..."), `hiring` (recruiters: lead developer at Doctor Genius 2015-2023, 500+ client sites, team of 4, now independent), `builders` (open-source peers: Claude Code plugins, own marketplace, tools built for himself first). Subtitle insert: "I'm building tools and teaching teams to use them." The 2014 note: "rewrite for now". Remove the `.ink-tick` / `.link-rot` CSS; the `.social-note` rule keeps only its own selector.
- [ ] **Step 4: Run** `npm test` PASS; browser: five slashes, margin draft, publish shows the default draft.
- [ ] **Step 5: Commit** `feat: Presently rewritten as three saved drafts`

### Task 5: Revisions never move the 2014 text (In the future)

**Files:** Modify `css/ink-editor.css`

- [ ] **Step 1:** Delete the draft-only spacing rules for `.present`/`.future` paragraphs (desktop and phone) and the phone in-flow insert rules. The future paragraph's insert is positioned from the paragraph (`.future p` relative, its `ink-edit` static) at `bottom: 100%`, `left: 0`, `max-width: 100%`, small handwriting (~.8em), so it sits in the gap above the line at every width.
- [ ] **Step 2: Browser:** the future section's bounding boxes match `body.ink-published` minus the published text change (heading/paragraph tops unchanged before vs. after publish at 1200 and 375); no horizontal overflow; "keep" and the insert legible.
- [ ] **Step 3: Commit** `fix: In the future edits squeeze into the existing space`

### Task 6: Work list, brace arrow, picker text, defaults

**Files:** Modify `js/ink-grid.js`, `css/ink-editor.css`, `index.html`, `test/ink-markup.test.js` (or the grid test that pins the default list)

- [ ] **Step 1: Failing test:** the markup list holds exactly `jagp-revisions, curriculum-suite, interface-layer, omnilog, truename, gitflow-regulator, dgfw, pfa`, in that order.
- [ ] **Step 2: Implement.** List: the title's top aligns with the first grid row's top (drop its rotation offset and top margin in margin/squeeze modes). Arrow: one path, `drawArrows` builds a single wobbly polyline through the visible + marks (left to right, at their vertical middles), then a curve up and right to `.ink-list-title`'s left middle, with one arrowhead there. Picker: `.ink-work-picker` width `min(44rem, 94vw)`; descriptions wrap to two lines (`-webkit-line-clamp: 2`, no `nowrap`), at 375px too.
- [ ] **Step 3: Run** `npm test`; browser at 1200: title flush with the grid top, one continuous arrow; picker shows ~2x description words.
- [ ] **Step 4: Commit** `feat: brace arrow, flush list title, longer picker descriptions, half the work listed`

### Final

`npm test`, browser pass at 1200 / 800 / 375, then report. (A whole-branch review runs only if Jared asks.)
