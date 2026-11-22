# Revisions editor, batch 3 - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the draft editor convincing (OS chrome, Publish, saved drafts, squiggles, in-place edits) and widen it (GitHub repos as work items, social row with its own "+", marks on Presently / In the future).

**Architecture:** Same as batch 1: light-DOM custom elements over real markup, one localStorage store, each part offering `publish(animate)`. New pure modules (`ink-squiggle`, `ink-os`, `ink-repos`, `ink-social`) export their pure pieces under Node for tests and publish a `window.Ink*` object in the browser. Repo tiles, pop-ups and their "images" are DOM built at runtime from a baked snapshot plus a live GitHub check.

**Tech Stack:** HTML, CSS, vanilla JS (classic scripts, IIFE), Bootstrap 3 + jQuery (existing modals/carousel), `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-22-revisions-editor-batch3-design.md` (builds on `2026-11-22-revisions-editor-design.md`).

## Global Constraints

- Every top-level `js/*.js` and `css/*.css` is pure ASCII and parses with `vm.Script` (classic script, IIFE, `module.exports` under Node for pure pieces). Non-ASCII goes in as `\uXXXX` escapes (in JS) or `\XXXX` (in CSS); write them with a script if the editor tool converts escapes.
- Visitor and network text enters the DOM only via `textContent` / `innerText` / attribute setters, never `innerHTML`.
- Every storage access in try/catch; failures degrade to in-memory.
- `prefers-reduced-motion: reduce`: no smooth scrolling, no cascade, Publish is instant.
- Part contract: `publish(animate: boolean): Promise<void>`; parts are found by the selector list in `js/ink-publish.js`.
- `2014/` changes only in Task 11, with `ARCHIVE_HASH` updated in the same commit.
- Commits: Conventional Commits, trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, on `feature/revisions-editor`. Never push.
- Gate copy (exact): title "jagp.me"; body "Do you want to save changes to jagp-me-FINAL-final-v3(4).html.bak?" / "Your changes will be lost if you don't save them."; buttons "Save", "Don't Save", "Cancel".
- Disabled social reasons (exact): Facebook "Closed 2014, Facebook is bad for you"; Twitter "Closed 2017 when I broke free from the politics rage machine"; Klout "revenue <- social rank was the worst"; Tumblr "RIP Tumblr 8'("; Instagram "yawn zzzz".
- Work list: `L = clamp(200px, 20vw, 300px)`, font `clamp(16px, 1.25vw, 22px)`, min tile 280 px, max 3 columns, below the grid under 576 px.

## Review Focus

1. GitHub live check returns junk, 403 (rate limit), or hangs: the page must show the snapshot and throw nothing (Task 7 `mergeRepos` junk test; Task 8 timeout).
2. A visitor types a very long insert at 800 px: nothing below it moves (Task 2 browser check compares bounding boxes).
3. A visitor enters `javascript:alert(1)` or `data:` as a social URL: rejected with an inline error (Task 11 `validSocialUrl` test).
4. Storage blocked: the gate shows each load without throwing; edits still work in memory (Task 6 `gateSeen` throwing-storage test).
5. Resizing across 576 px or across the true-margin threshold after the list was placed: placement and arrows follow (Task 10 `listPlacement` table test + resize check).

---

### Task 1: Truer red ink and squiggle strikes

**Files:**
- Create: `js/ink-squiggle.js`, `test/ink-squiggle.test.js`, `test/ink-color.test.js`
- Modify: `css/red-ink.css` (`--ink`, add `--ink-on-dark`), `css/ink-editor.css` (strike styles), `index.html` (load script after `ink-store.js`)

**Interfaces:**
- Produces: `hashSeed(text: string) -> uint32`; `rng(seed: uint32) -> () => number in [0,1)` (mulberry32); `squigglePath(width: number, height: number, seed: uint32, style?: 'scribble'|'wobble') -> string` (SVG `d`, all coordinates within `[0,width] x [0,height]`); browser `window.InkSquiggle = { hashSeed, rng, squigglePath, strike(element) }` where `strike(element)` (re)draws one `<svg class="ink-squiggle" aria-hidden="true">` per client rect inside the element, seeded by `hashSeed(id-or-text + ':' + lineIndex)`, and redraws on resize (one shared ResizeObserver) and `document.fonts.ready`.

- [ ] **Step 1: Failing tests.** `squigglePath(120, 20, 7)` equals itself on a second call; differs from seed 8; every number in the path is within the box; `'wobble'` path has fewer direction reversals than `'scribble'`. `ink-color.test.js` reads `--ink` and `--ink-on-dark` from `css/red-ink.css`, computes WCAG contrast: `--ink` vs `#ffffff` >= 4.5; `--ink-on-dark` vs `#084c6e` and `#0a5c86` >= 3; `--ink` hue within 8 degrees of 0 (true red) and saturation >= 70%.
- [ ] **Step 2: Run** `node --test test/ink-squiggle.test.js test/ink-color.test.js` - Expected: FAIL (module missing; `--ink-on-dark` missing).
- [ ] **Step 3: Implement.** `--ink` about `#e5222a` (adjust to pass), `--ink-on-dark` lighter red for `.banner` sections on dark blue. Replace the gradient pen-slash on `del.ink-strike`, `.ink-strike-block` and the headshot X with `strike()`-drawn SVGs (headshot: two `scribble` strokes corner to corner). Struck text keeps its `<del>`.
- [ ] **Step 4: Run** the two tests plus `npm test` - Expected: PASS, suite green.
- [ ] **Step 5: Commit** `feat: truer red ink and seeded squiggle strikes`.

### Task 2: Edit inserts in place

**Files:** Modify `css/ink-editor.css` (the `ink-edit.ink-editing ins.ink-insert` rule and intro insert rules), `js/ink-edit.js` (only if needed), `test/ink-markup.test.js`

- [ ] **Step 1: Failing test** `editing does not change an insert's layout`: the CSS rule for `ink-edit.ink-editing ins.ink-insert` contains no `position`, `translate`, `rotate`, `white-space` or `display` declarations.
- [ ] **Step 2: Run** - Expected: FAIL.
- [ ] **Step 3: Implement.** Intro inserts stay absolutely positioned, anchored at the bottom; while editing: `max-width` = the column width, `white-space: normal`-equivalent achieved on the base rule via `width: max-content; max-width: ...`, so wrapping grows upward; faint paper background (`background: rgb(255 255 255 / .85)`) and dashed `outline` only. Line-kind inserts: outline only. Remove the "page may shift" comment.
- [ ] **Step 4: Browser check** (CDP driver, 800 and 1280 px): record `getBoundingClientRect()` of the `.intro .text` block and the next section before editing, type 60 characters into role-1, record again - Expected: identical. Run `npm test` - green.
- [ ] **Step 5: Commit** `fix: edit red-pen inserts in place without moving the page`.

### Task 3: OS detection and the shared window frame

**Files:**
- Create: `js/ink-os.js`, `test/ink-os.test.js`
- Modify: `css/ink-editor.css` (`.ink-window` frame and three themes), `js/ink-photo.js` (picker uses the frame), `index.html` (load `ink-os.js` first among ink scripts)

**Interfaces:**
- Produces: `detectOS(nav: {userAgentData?, platform?, userAgent?, maxTouchPoints?}) -> 'windows'|'mac'|'other'`; browser sets `document.documentElement.classList.add('os-' + result)`; `window.InkOS = { detectOS, frame(title: string, options?: {closeLabel?: string}) -> {root: HTMLDialogElement, body: HTMLElement, footer: HTMLElement} }`. `frame` builds `<dialog class="ink-window">` with a title bar (`.ink-window-bar`: title span with an id for `aria-labelledby`, decorative controls `aria-hidden`, one working close button), body and footer; appended to `<body>`; close button calls `dialog.close()`.

- [ ] **Step 1: Failing tests:** `{userAgentData:{platform:'Windows'}}` -> windows; `{platform:'MacIntel', maxTouchPoints:0}` -> mac; `{platform:'MacIntel', maxTouchPoints:5}` -> other (iPad); `{userAgent:'... Windows NT 10.0 ...'}` -> windows; `{userAgent:'... Linux x86_64 ...'}` -> other; `{}` -> other.
- [ ] **Step 2: Run** `node --test test/ink-os.test.js` - Expected: FAIL.
- [ ] **Step 3: Implement** `detectOS` and `frame`; CSS themes `.os-windows .ink-window` (Segoe UI, left title, min/max/close glyphs right, close hover `#c42b1c`, 8 px radius, `#f3f3f3`, accent `#0067c0` default button), `.os-mac .ink-window` (system-ui, traffic lights left `#ff5f57 #febc2e #28c840`, centered title, 10 px radius, translucent white + `backdrop-filter: blur(20px)`, default button `#0a84ff`), `.os-other` neutral. Default buttons are `.ink-window-default`. Move the photo picker into `frame('Choose a photo')`.
- [ ] **Step 4: Run** tests + `npm test`; browser check the photo picker with `os-windows`, `os-mac`, `os-other` forced (screenshots) - Expected: three distinct frames, picker still works.
- [ ] **Step 5: Commit** `feat: editor windows wear the visitor's OS chrome`.

### Task 4: Bio "Saved drafts"

**Files:** Modify `js/ink-choice.js`, `index.html` (each bio `<template>` gets `data-saved="YYYY-MM-DDTHH:MM"`), `css/ink-editor.css`, `test/ink-markup.test.js`; Create `test/ink-choice.test.js`

**Interfaces:**
- Consumes: `InkOS.frame` (Task 3).
- Produces (Node-exported): `draftSnippet(text: string, max?: number = 100) -> string`; `formatSaved(iso: string, locale?: string) -> string` (`Intl.DateTimeFormat` month short, day, hour, minute).

- [ ] **Step 1: Failing tests:** `draftSnippet('Hi there,\n\nI build tools for agents.')` starts with "I build"; `draftSnippet('Dear reader, I build tools.')` starts with "I build"; `draftSnippet('To: anyone\nI build tools.')` starts with "I build"; text without salutation is unchanged at the start; a 300-char text yields <= 101 chars ending in an ellipsis at a word boundary. `formatSaved('2026-11-19T23:42', 'en-US')` contains "Nov 19" and "11:42". Markup: every bio template has a valid `data-saved`, all distinct.
- [ ] **Step 2: Run** - Expected: FAIL.
- [ ] **Step 3: Implement.** The panel becomes a non-modal frame titled "Saved drafts", positioned over the struck block as today. Each draft row: bold `formatSaved` title + grey `draftSnippet`; `data-label` is never shown. When the visitor has typed text, a first row "Current draft (edited)" is pressed. Rows keep `aria-pressed`.
- [ ] **Step 4: Run** tests + `npm test` - green; browser check the panel.
- [ ] **Step 5: Commit** `feat: bio versions shown as saved drafts with snippets`.

### Task 5: Publish bar and the guided pass

**Files:**
- Create: `js/ink-publish.js` (replaces `js/ink-compile.js`, deleted), `test/ink-publish.test.js`
- Modify: every part's `compile(animate)` -> `publish(animate)` (`ink-edit`, `ink-choice`, `ink-photo`, `ink-grid`); `body.ink-compiled` -> `body.ink-published` in CSS/JS; `index.html` (`<ink-publish>` markup, script tag); `test/ink-markup.test.js` (compile tests -> publish); `css/ink-editor.css`; doc comments that say "compile".

**Interfaces:**
- Produces: `<ink-publish data-cta-label data-cta-href>` containing `.ink-publish-status`, `a.ink-publish-reset` (href `#`, role button behavior), `button.ink-publish-run`, `p.sr-only[aria-live]`. Node-exported `groupParts(parts: {section: string}[]) -> number[][]` (consecutive runs of the same section, in order) used to build the pass. `PARTS` selector list includes later parts (`ink-social`, added in Task 11).

- [ ] **Step 1: Failing tests:** `groupParts([{section:'a'},{section:'a'},{section:'b'},{section:'a'}])` deep-equals `[[0,1],[2],[3]]`. Markup: one `<ink-publish>` with status text "Unsaved draft", a reset link (not a button) reading "Reset", a run button reading "Publish", a live region; no `ink-compile` anywhere; `js/ink-publish.js` loads last among ink scripts; no file under `js/` or `css/` contains the word "compile" (case-insensitive).
- [ ] **Step 2: Run** - Expected: FAIL.
- [ ] **Step 3: Implement.** Pass: group parts by their closest `section` (or `header`); for each group, if not fully in view, `scrollIntoView({behavior:'smooth', block:'center'})` and await `scrollend` or 700 ms; cascade STEP_MS 200; 300 ms beat; then open `details.revision-insert`, add `body.ink-published`, live region "Published.", status "Published" with a check, remove Reset, swap button for the CTA (focus moves if the keyboard pressed it). Reduced motion: no scroll, all at once. Bar styles per spec section 1; glow on `.ink-publish-run` until pressed.
- [ ] **Step 4: Run** tests + `npm test`; browser check: pressing Publish at the bottom of the page scrolls to the intro first and the intro's first insert starts animating only after the scroll ends; total under 8 s.
- [ ] **Step 5: Commit** `feat: Publish bar with a guided pass down the page`.

### Task 6: Entry gate

**Files:** Create `js/ink-gate.js`, `test/ink-gate.test.js`; Modify `index.html` (script), `css/ink-editor.css`

**Interfaces:**
- Consumes: `InkOS.frame`.
- Produces (Node-exported): `GATE_COPY = {title, lines: [string, string], buttons: ['Save', "Don't Save", 'Cancel']}` (exact copy from Global Constraints); `gateSeen(storage) -> boolean` and `markGateSeen(storage) -> void`, key `jagp-revisions-gate`, both swallow storage errors (`gateSeen` returns false on throw).

- [ ] **Step 1: Failing tests:** copy matches exactly; `gateSeen` false on empty storage, true after `markGateSeen`; with a storage whose methods throw, `gateSeen` returns false and `markGateSeen` doesn't throw.
- [ ] **Step 2: Run** - Expected: FAIL.
- [ ] **Step 3: Implement.** On DOMContentLoaded, unless `gateSeen(sessionStorage)`: `frame(GATE_COPY.title)` with a warning icon, the two lines, three buttons (Save is `.ink-window-default` and focused); any button, Escape or the close control closes it and calls `markGateSeen`.
- [ ] **Step 4: Run** tests + `npm test`; browser check: gate shows on first load, not after reload, shows again in a new session.
- [ ] **Step 5: Commit** `feat: unsaved-draft gate on arrival`.

### Task 7: Work-item data: dates, snapshot, dedupe and merge

**Files:**
- Create: `js/ink-repos.js` (pure part in this task), `tools/github-snapshot.mjs`, `js/github-snapshot.js` (generated), `test/ink-repos.test.js`
- Modify: `index.html` (`data-date="YYYY-MM"` on the 15 new tiles; load `github-snapshot.js` and `ink-repos.js` before `ink-grid.js`), `js/ink-grid.js` (`orderTiles` by date), `test/ink-grid.test.js`, `js/ink-store.js` (`repos` key), `test/ink-store.test.js`

**Interfaces:**
- Produces: `GRID_ALIASES = {'pfa-img.com':'pfa', 'physicaltherapist-vite-site':'pt-framework', 'jagp.me':'jagp-revisions'}`; `gridRepoNames(html: string) -> string[]` (repo names from `github.com/jagp/<name>` links plus alias keys); `cleanRepos(apiList: any, exclude: string[]) -> Repo[]` (drops non-arrays, entries without a string `name`, forks, archived, private, excluded; keeps `{name, description, language, topics, stars, created, pushed, url}` with strings coerced and `topics` an array of strings); `mergeRepos(snapshot: Repo[], live: Repo[]) -> Repo[]` (snapshot order kept, new live names appended, never removes); `readmeExcerpt(markdown: string, lines?: number = 12) -> string[]` (drops badge lines, HTML tags, blank lines, leading `#`); `orderTiles(listIds: string[], tiles: {id: string, date: string}[]) -> string[]` (listed ids, date descending, ties in input order). Store: `state.repos: {[name]: Repo}`, `withRepo(state, repo) -> State`; `parseState` accepts `repos` as a map of objects with a string `name`, dropping invalid entries instead of the whole state.
- Snapshot script: `node tools/github-snapshot.mjs` fetches `https://api.github.com/users/jagp/repos?per_page=100&type=owner` and each repo's README from `https://raw.githubusercontent.com/jagp/<name>/HEAD/README.md`, applies `cleanRepos` with `gridRepoNames(index.html)`, adds `readme: readmeExcerpt(...)`, writes `js/github-snapshot.js` as `window.GitHubSnapshot = {generated: '<ISO>', repos: [...]};` with every non-ASCII char escaped.

- [ ] **Step 1: Failing tests:** `cleanRepos` on a fixture with a fork, an archived repo, a private one, `omnilog` (excluded) and two good ones returns the two; `cleanRepos(null)`, `cleanRepos({message:'API rate limit exceeded'})`, `cleanRepos([{}, 42])` all return `[]`; a description containing `<img src=x onerror=1>` is kept verbatim as a string (escaping is the renderer's job). `mergeRepos` keeps snapshot order and appends only new names. `gridRepoNames(read('index.html'))` includes `omnilog`, `cc-gitflow-regulator`, `pfa-img.com`, `jagp.me`. `readmeExcerpt` drops `[![badge](...)](...)` lines and `<p align=center>`. `orderTiles(['a','b','c'], [{id:'a',date:'2025-01'},{id:'b',date:'2026-03'},{id:'c',date:'2026-03'}])` -> `['b','c','a']`. Store: a saved state with a junk `repos` entry keeps its `text` and good repos.
- [ ] **Step 2: Run** - Expected: FAIL.
- [ ] **Step 3: Implement**, add `data-date` to the 15 tiles (repo creation month from `gh api repos/jagp/<name>`; tiles without a repo: `<year>-01` with a PLACEHOLDER comment), run the snapshot script, commit its output.
- [ ] **Step 4: Run** tests + `npm test` (the existing grid-order test now checks date order) - green. Check `js/github-snapshot.js` lists the 8 repos named in the spec.
- [ ] **Step 5: Commit** `feat: GitHub repo snapshot and date-ordered work items`.

### Task 8: Repo tiles, pop-ups and the live check

**Files:** Modify `js/ink-repos.js` (browser part), `css/ink-editor.css` (repo card, mock GitHub page, terminal slide, profile mock), `js/ink-grid.js` (waits for repos)

**Interfaces:**
- Consumes: Task 7 pure functions, `window.GitHubSnapshot`, `InkStore.session` (`repos`).
- Produces: `window.InkRepos = { ready: Promise<Repo[]> }`. For each repo, a `<figure class="col-xs-12 col-sm-6 col-lg-4" data-ink-tile="gh-<name>" data-shorthand="<name>" data-date="<created YYYY-MM>" hidden>` inserted among the grid's new-era tiles, and a Bootstrap modal `#gh-<name>-info` with the same structure as existing pop-ups; slides are `.repo-mock-page`, `.repo-mock-terminal`, `.repo-mock-profile` DOM blocks (no `<img>`). Ids sanitised to `[a-z0-9-]`. `ready` resolves after snapshot + stored repos are built; live additions build later and dispatch `ink-repos-added` on `document`.

- [ ] **Step 1: Failing test** (Node): `repoId('Executive-Taskmaster-Claude-Harness')` -> `'gh-executive-taskmaster-claude-harness'`; `repoId('pfa-img.com')` -> `'gh-pfa-img-com'`.
- [ ] **Step 2: Run** - Expected: FAIL.
- [ ] **Step 3: Implement.** Build snapshot + stored repos synchronously at connect; live check with `fetch` + `AbortController` (4 s), sessionStorage cache key `jagp-gh-repos` with timestamp (1 h); merge; build new ones. README for live repos fetched on first `show.bs.modal`. All GitHub strings via `textContent`. `ink-grid` reads `InkRepos.ready` before rendering and re-collects tiles on `ink-repos-added`.
- [ ] **Step 4: Run** `npm test`; browser checks: snapshot repos appear in the picker and publish into the grid with working pop-ups; with `api.github.com` blocked (CDP `Network.setBlockedURLs`) no console errors and the snapshot stands.
- [ ] **Step 5: Commit** `feat: GitHub repos as first-class work items`.

### Task 9: Work picker dialog

**Files:** Modify `js/ink-grid.js` (replace `buildMenu`/`openMenu`/`closeMenu` with a frame dialog), `css/ink-editor.css`

**Interfaces:**
- Consumes: `InkOS.frame('Add work')`, tile list from Tasks 7-8.

- [ ] **Step 1: Failing test** (markup/CSS contract): `css/ink-editor.css` no longer styles `.ink-grid-menu`; `js/ink-grid.js` contains no "Everything is already on the list".
- [ ] **Step 2: Run** - Expected: FAIL.
- [ ] **Step 3: Implement.** One modal frame; one list of every work item, date descending: shorthand + one-line description (repo description, or the tile's pop-up first paragraph). Listed items: greyed, check + "on the list", `aria-disabled="true"`, focusable, inert on click. Picking adds to the end, closes, focus returns to the "+".
- [ ] **Step 4: Run** `npm test`; browser check: all 15 + 8 shown, listed ones greyed, picking works.
- [ ] **Step 5: Commit** `feat: work picker dialog with listed items greyed out`.

### Task 10: Work list alongside the grid, arrows, viewport meta

**Files:** Modify `js/ink-grid.js`, `css/ink-editor.css`, `index.html` (viewport meta), `test/ink-grid.test.js`

**Interfaces:**
- Produces (Node-exported): `listPlacement({viewport: number, container: number}) -> {mode: 'margin'|'squeeze'|'below', listWidth: number, gridWidth: number, columns: 1|2|3}` implementing spec section 5 (L = clamp(200, 0.2*viewport, 300); margin = (viewport - container)/2; `margin` when margin >= L + 20; `below` when viewport < 576; columns = min(3, max(1, floor(gridWidth / 280)))).

- [ ] **Step 1: Failing tests:** the spec's table: (1920,1170) -> margin, 3; (1440,1170) -> squeeze, 3; (1280,1170) -> squeeze, 3; (1024,970) -> squeeze, 2; (800,750) -> squeeze, 1; (375,375) -> below, 1. Markup: `index.html` has `<meta name="viewport" content="width=device-width, initial-scale=1">`; `2014/index.html` does not gain one.
- [ ] **Step 2: Run** - Expected: FAIL.
- [ ] **Step 3: Implement.** Apply placement via a class + CSS custom properties on the work section (`--ink-list-w`, grid width, column class override); ResizeObserver; arrows as one `svg.ink-arrows` overlay from each "+" centre to the list's nearest edge using `squigglePath(..., 'wobble')` plus an arrowhead, redrawn on placement change. Add the viewport meta.
- [ ] **Step 4: Run** `npm test`; browser checks at 1920/1440/1280/1024/800/375 (screenshots): list placement and columns match the table, arrows touch the list, no horizontal scroll; whole page at 375 has no horizontal scroll and nothing clipped.
- [ ] **Step 5: Commit** `feat: work list alongside the grid, below it on phones`.

### Task 11: Social row

**Files:**
- Create: `js/ink-social.js`, `test/ink-social.test.js`, `img/social/*.svg` only if inline SVG proves impractical (prefer inline)
- Modify: `index.html` (social row), `2014/index.html` + `2014/css/` (four disabled icons), `test/archive.test.js` (`ARCHIVE_HASH`), `js/ink-store.js` (`social` key), `test/ink-store.test.js`, `css/ink-editor.css`, `js/ink-publish.js` (`PARTS` gains `ink-social`), `test/ink-markup.test.js`

**Interfaces:**
- Produces (Node-exported): `SOCIAL_LIBRARY: {id, label, path}[]` (about 12 + `link`); `validSocialUrl(text) -> string|null` (trimmed, `http:`/`https:` only via `new URL`, else null); store `state.social: {icon, url, disabled, reason}[]`, `withSocial(state, list)`, invalid entries dropped on parse. `<ink-social id="social">` wraps the row; its `publish(animate)` applies Jared's marks (Twitter struck -> disabled; the four pending icons -> disabled) and the visitor's pending icons.

- [ ] **Step 1: Failing tests:** `validSocialUrl('javascript:alert(1)')`, `('data:text/html,x')`, `('ftp://x')`, `('')` -> null; `(' https://bsky.app/profile/x ')` -> `'https://bsky.app/profile/x'`. Markup (index.html): the row is an `ink-social`; icons for facebook, tumblr, klout, instagram and twitter each carry `data-disabled-reason` with the exact reasons; none of those five has an `href`; GitHub, LinkedIn and mail keep theirs; the "correction pending (Twitter bird, old LinkedIn URL)" comment is gone. 2014: the four new icons exist, disabled, with the same reasons; Twitter still links. Store: a state with a `social` entry whose url is `javascript:` drops that entry.
- [ ] **Step 2: Run** - Expected: FAIL.
- [ ] **Step 3: Implement.** Row as flex `justify-content: space-evenly`. Disabled icons: greyed, `aria-disabled`, tooltip (CSS on hover/focus from `data-disabled-reason`, plus visually hidden text). Draft marks: Twitter squiggle-struck with its reason as a margin note; the four new ones red-ink with a caret; red "+" at the row end opens `frame('Add a link')`: icon grid (radio group), URL field, "Display disabled" checkbox + reason box (placeholder "Reason:", space always reserved, enabled when checked), Add (`.ink-window-default`) / Cancel, inline URL error. Pending visitor icons render in red ink with a remove "x". 2014: inline SVGs greyed with `title` tooltips; update `ARCHIVE_HASH`; commit message says the archive change is deliberate.
- [ ] **Step 4: Run** tests + `npm test`; browser check: tooltips, adding a Bluesky link, a disabled one with a reason, publishing.
- [ ] **Step 5: Commit** `feat: social row with disabled accounts and an add-a-link picker` (archive note in body).

### Task 12: Red-pen marks on Presently and In the future

**Files:** Modify `index.html`, `css/ink-editor.css` (margin ticks/note), `test/ink-markup.test.js`

- [ ] **Step 1: Failing tests:** new ink-edits exist: `job-hunt` (line), `job-title` (word), `future-head` (word), `future-social` (line), all editable; the "In the future" subtitle carries `ink-stet`; the Code School paragraph has a readonly link-rot note; the two old PLACEHOLDER "correction pending" comments for these paragraphs are replaced by PLACEHOLDER comments naming the drafted wording. Update the first markup test's id list.
- [ ] **Step 2: Run** - Expected: FAIL.
- [ ] **Step 3: Implement** with the spec's placeholder wording (section 14).
- [ ] **Step 4: Run** `npm test`; browser check: marks render, edit in place, publish in their groups.
- [ ] **Step 5: Commit** `feat: red-pen marks on Presently and In the future`.

### Final

Whole-branch review (fresh reviewer, most capable model) from the merge base `3b230b6`, then one fix pass per executing-plans.
