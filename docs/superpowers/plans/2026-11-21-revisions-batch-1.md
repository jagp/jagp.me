# Revisions Mode, Batch 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split the site into a frozen 2014 archive at `/2014/` and a Revisions page at `/`, joined by a three-stop toggle (2014 / &#x270E; Revisions / 2026), with the headshot gone and the new-section caret ready for content.

**Architecture:** Two static pages. `2014/index.html` is the 2014 markup with its own frozen copies of the site's stylesheets and bundle; it shares images, fonts, vendor files and the toggle files with the root via `../`. The toggle files (`css/mode-toggle.css`, `js/mode-toggle.js`) read `data-stop` from the markup, so one copy serves both pages. Revisions-only styling lives in a new plain-CSS file, `css/revisions.css`, never in the CodeKit-compiled `css/portfolio.css`.

**Tech Stack:** Hand-written HTML, plain CSS, plain JS (no build step for new files), jQuery + Bootstrap 3 untouched, tests on `node --test` with no dependencies.

**Spec:** `docs/superpowers/specs/2026-11-21-revisions-mode-design.md` (batch 1 + "Pages and URLs" + "Toggle").

## Global Constraints

- Every loaded file is pure ASCII (no charset is declared). Non-ASCII text goes in as entities (`&#x270E;`, `&#x2041;`, `&#x1F6A7;`) or CSS escapes (`"\270E"`).
- Nothing outside the toggle may change how `/2014/` looks. The 2014 page loads no Revisions file.
- Revisions-only CSS goes in `css/revisions.css` (plain CSS). Do not hand-edit `css/portfolio.css` (CodeKit output, pinned by `test/fonts.test.js`).
- Links between pages are relative (`2014/` from root, `../` from the archive), so they work on Cloudflare and from a local static server.
- Placeholder copy may ship live; mark each one `<!-- PLACEHOLDER: what goes here -->` (HTML) or `/* PLACEHOLDER */` (CSS/JS).
- Comments per `~/.claude/rules/development.md`: a plain-language pseudo-code header on every function and section, line-end comments, `file#lines` pointers.
- Tiny Conventional Commits, one task (or less) per commit, each ending with the session's Co-Authored-By / Claude-Session trailers.
- `npm test` must pass at the end of every task.

## Review Focus

1. **Line endings vs. the archive pin.** Git on Windows checks files out with CRLF; Cloudflare's Linux build sees LF. A hash over raw bytes would pass on one and fail on the other. The pin hashes content with `\r\n` normalized to `\n` (Task 6 tests this directly).
2. **Asset paths from inside `2014/`.** `css/fontello.css` loads `url('../font/...')`; copied into `2014/css/` that resolves to `2014/font/`, which doesn't exist. The copy must point at `../../font/`. The two-page reference test (Task 1) covers HTML `src`/`href` but not CSS `url()`, so Task 2 adds a `url()` check for the archive stylesheets.
3. **In-page anchors on the archive.** `#about`, `#work`, `#contact` and the Bootstrap modal links (`href="#mml-info"`) must keep working at `/2014/`. That's why there is no `<base>` tag; Task 2 asserts there isn't one.
4. **Clicking a stop while the 2026 routine runs**, or double-clicking a stop link. The existing `busy` flag must cover navigation as well; a second click is ignored until the first finishes.
5. **Visitors who prefer reduced motion** must reach the other page immediately, with no 450 ms slide delay (Task 4 checks this in the browser).

---

## File map

| File | Change | Responsibility |
|---|---|---|
| `test/helpers.js` | modify | adds `PAGES` and `pageReferences(page)` |
| `test/site-files.test.js` | modify | runs every check for both pages; archive CSS `url()` check |
| `test/archive.test.js` | create | archive rules: no `<base>`, no red ink, frozen hash |
| `test/mode-toggle.test.js` | modify | new pure pieces; margin-override selector moves to the 2026 button |
| `2014/index.html` | create | the 2014 page, frozen |
| `2014/css/portfolio.css`, `2014/css/media-carousel.css`, `2014/css/fontello.css`, `2014/min/portfolio-min.js` | create | frozen copies |
| `index.html` | modify | Revisions: new toggle markup, no headshot, `revisions.css`, new-section slot |
| `css/mode-toggle.css` | modify | three stops, per-page rest position, cross-page View Transition |
| `js/mode-toggle.js` | modify | stop links navigate; 2026 routine runs from the current stop; per-page wording |
| `css/revisions.css` | create | Revisions-only layout: intro without headshot, caret sections |
| `.assetsignore` | modify | add `docs` |

---

### Task 1: Tests that cover both pages

**Files:**
- Modify: `test/helpers.js`, `test/site-files.test.js`

**Interfaces:**
- Produces: `PAGES = ['index.html', '2014/index.html']`; `pageReferences(page) -> string[]` (every `src`/`href` value outside HTML comments, in `test/helpers.js`); `resolveFrom(page, url) -> string` (root-relative path, using `path.posix.join(path.posix.dirname(page), url)`).

- [ ] **Step 1:** Move the reference-extraction code from `test/site-files.test.js:11-14` into `helpers.js` as `pageReferences(page)` and `resolveFrom(page, url)`. Leave `isExternal` in `site-files.test.js`.
- [ ] **Step 2:** Wrap the two page-level tests (`every local file ... references exists`, `no URL is missing the colon`) in `for (const page of PAGES)`, naming each `${page}: ...`. The existence check resolves through `resolveFrom(page, url)`.
- [ ] **Step 3:** Extend the ASCII and parse loops to also cover `listFiles('2014/css', '.css')` and `2014/min/portfolio-min.js` **when `exists('2014')`** (so this task passes before the archive exists).
- [ ] **Step 4:** Run `npm test`. Expected: `2014/index.html` tests fail with ENOENT (the archive doesn't exist yet); everything else passes. *Commit:* `test: run the page checks for both index.html and 2014/index.html`. (The commit lands red on purpose; Task 2 turns it green. If the executor prefers green-only commits, fold this commit into Task 2's.)

### Task 2: The 2014 archive

**Files:**
- Create: `2014/index.html`, `2014/css/{portfolio,media-carousel,fontello}.css`, `2014/min/portfolio-min.js`
- Create: `test/archive.test.js`
- Modify: `.assetsignore`

**Interfaces:**
- Consumes: `PAGES`, `pageReferences`, `resolveFrom` (Task 1).

- [ ] **Step 1: Write `test/archive.test.js`** with:
  - `archive has no <base> tag` - `assert.doesNotMatch(html, /<base\b/i)`
  - `archive has no red ink` - no `red-ink.css` link, no `class="red-ink"`, no `ink-strike`/`ink-insert`; contains `<h1>Presently<small>I'm polishing my web design and development skills.</small></h1>`
  - `archive loads no Revisions file` - no reference matches `/revisions\.css/`
  - `archive stylesheets' url() targets exist` - for each `2014/css/*.css`, every `url('...')` (query/hash stripped) resolves from that file's folder to an existing file
- [ ] **Step 2:** Run `npm test`. Expected: the new tests fail (no `2014/`).
- [ ] **Step 3: Build the archive.**
  - `git mv`-free copy: `cp index.html 2014/index.html`; copy the four frozen files.
  - In `2014/index.html`: restore the original heading (exact text above); remove the `red-ink.css` link, the Caveat font link and its comment, and `class="red-ink"` (with its comment) from `<body>`; prefix `../` on every local `src`/`href` except the four frozen files, which stay as `css/...` and `min/...` (now resolving inside `2014/`).
  - In `2014/css/fontello.css`: `../font/` becomes `../../font/` (all six `url()`s).
  - Add a comment under `<!DOCTYPE html>`: the archive is frozen, pinned by `test/archive.test.js`, and only the toggle may change.
- [ ] **Step 4:** Add `docs` to `.assetsignore` under "Source and working notes".
- [ ] **Step 5:** Run `npm test`. Expected: all pass. Then `npx serve .` (or `python -m http.server`), open `/2014/`, and check that the fonts/icons, the grid, one popup carousel and the `#about` link work, and that the page looks the same as `/` minus the red ink.
- [ ] **Step 6: Commit** `feat: freeze the 2014 page at /2014/ with its own stylesheets`.

### Task 3: Toggle wording per page (pure JS)

**Files:**
- Modify: `js/mode-toggle.js`, `test/mode-toggle.test.js`

**Interfaces:**
- Produces (exported under Node, next to the existing exports): `toastHtml(stop: '2014' | 'revisions') -> string`; `stayLine(stop) -> string` (the console line that replaces `'2014 mode currently accepting revisions, see below'` at `js/mode-toggle.js:76`); `LEAVE_MS` added to `timing` if it isn't already there (it is).

- [ ] **Step 1: Failing tests:**
  - `toastHtml('revisions') === '&#x1F6A7; 2026 refresh coming soon! Revisions are the current edition &#x270E;'`
  - `toastHtml('2014') === '&#x1F6A7; 2026 refresh coming soon! Meanwhile, see the revisions &#x270E;'`
  - `stayLine('revisions') === 'Site stays in revisions mode (the 2014 build, marked up), see below'`
  - `stayLine('2014') === 'Site stays in 2014 mode (the archive); revisions are one stop over'`
  - Every returned string is pure ASCII.
- [ ] **Step 2:** `npm test` fails with "toastHtml is not a function".
- [ ] **Step 3:** Implement both as lookups in `js/mode-toggle.js`, marked `/* PLACEHOLDER: Jared may reword */`.
- [ ] **Step 4:** `npm test` passes. *Commit:* `feat: per-page wording for the 2026 toast and console story`.

### Task 4: Three-stop toggle on both pages

**Files:**
- Modify: `index.html:65-80`, `2014/index.html` (same block), `css/mode-toggle.css`, `js/mode-toggle.js`, `test/mode-toggle.test.js`

**Interfaces:**
- Consumes: `toastHtml`, `stayLine` (Task 3).
- Produces: markup contract read by the JS/CSS:
  ```html
  <div class="mode-toggle" data-stop="revisions" role="group" aria-label="Site edition">
    <a class="mode-toggle-stop" data-stop="2014" href="2014/">2014</a>
    <span class="mode-toggle-track">
      <a class="mode-toggle-stop mode-toggle-pencil" data-stop="revisions" href="./" aria-label="Revisions" aria-current="page">&#x270E;</a>
      <span class="mode-toggle-peg" aria-hidden="true"></span>
    </span>
    <button type="button" class="mode-toggle-stop" data-stop="2026" aria-controls="mode-toggle-panel">2026</button>
  </div>
  ```
  On `2014/index.html`: `data-stop="2014"` on the wrapper, `href="./"` on 2014 with `aria-current="page"`, `href="../"` on the pencil with no `aria-current`. The current stop's label gets `.is-current` styling via `[aria-current="page"]`.

- [ ] **Step 1: Test update.** Change the margin test to match the new selector: `/\.mode-toggle \.mode-toggle-stop\s*\{\s*margin-right:\s*0 !important;/` (the 2026 control is still a `<button>`, so `_header.scss`'s `.navbar button` margin still applies). Add `css declares a cross-page view transition`: `assert.match(css, /@view-transition\s*\{\s*navigation:\s*auto;/)`. Run: both fail.
- [ ] **Step 2: CSS.**
  - The badge frame/shadow moves from `.mode-toggle-switch` to `.mode-toggle` (the wrapper), with the same values.
  - Track width becomes `4.5rem`; the `--peg-travel` formula updates to match.
  - New vars: `--peg-rest` (`0` for `[data-stop="2014"]`, `calc(var(--peg-travel) * .5)` for `[data-stop="revisions"]`) and `--peg-giveup: calc(var(--peg-travel) * .75)` (between Revisions and 2026 on both pages). Rename `--peg-stop` to `--peg-giveup` everywhere (the "!" bar's `left` included).
  - Resting peg: `translate: var(--peg-rest)`. Struggle keyframes: each `calc(var(--peg-stop) * f)` becomes `calc(var(--peg-rest) + (var(--peg-giveup) - var(--peg-rest)) * f)`.
  - Pencil: centered in the track at the Revisions stop. It must stay legible whether or not the peg is resting there (the builder's call, checked in the browser: for example, the peg passes behind a pencil drawn on top in `#2f2f2f`, or the peg hides at the pencil's stop and the pencil turns accent blue). Take a screenshot of both pages for Jared.
  - Navigation: `@view-transition { navigation: auto; }` and `header.fixer { view-transition-name: site-header; }`, with a comment that both pages load this file (that's how the header stays put across the page change).
- [ ] **Step 3: JS.** Replace the single-switch wiring in `init()`:
  - The 2026 button runs today's timeline unchanged, except that the toast uses `toastHtml(stop)` and the console uses `stayLine(stop)`, where `stop = toggle.dataset.stop`.
  - The stop links (`a.mode-toggle-stop` without `aria-current`): on click, if `busy`, `preventDefault` and return. Otherwise set `busy`, `preventDefault`, set `toggle.dataset.stop = link.dataset.stop` (the CSS slides the peg with its springy 450 ms return), then after `LEAVE_MS` set `location.href = link.href`. If `matchMedia('(prefers-reduced-motion: reduce)').matches`, navigate at once.
  - Links stay real `<a href>`, so the toggle works without JS.
  - Update the file header comment: three stops, the `data-stop` contract and the two pages.
- [ ] **Step 4:** Apply the markup on both pages. `npm test` passes.
- [ ] **Step 5: Browser check** (Playwright or DevTools MCP, desktop and 375 px): Revisions to 2014 and back (peg slides, header holds still in Chrome), 2026 from each page (struggle from the resting stop, "!" at 3/4, springs back to the resting stop, per-page toast), a double click on a stop does nothing extra, reduced motion navigates at once, keyboard Tab reaches all three stops. Screenshot both pages at rest.
- [ ] **Step 6: Commit** in two parts: `feat: three-stop edition toggle (2014 / revisions / 2026)` and `feat: keep the header in place across the page switch`. Split them where a reviewer could reject one and keep the other.

### Task 5: Revisions page: headshot out, caret sections in

**Files:**
- Create: `css/revisions.css`
- Modify: `index.html` (head + `section.intro` lines 84-96 + a new section after `section.past`)

**Interfaces:**
- Produces: the new-section component, reused for every section Jared adds:
  ```html
  <details class="revision-insert">
    <summary><span class="revision-caret" aria-hidden="true">&#x2041;</span> Section title</summary>
    <section class="banner">...</section>
  </details>
  ```

- [ ] **Step 1: Test** (append to `test/archive.test.js`, or a new `test/revisions.test.js`): `index.html` has no `headshot`; `index.html` links `css/revisions.css`; `css/revisions.css` styles `.revision-insert`. Run: fails.
- [ ] **Step 2:** Remove the `.headshot` div from `index.html`. In `css/revisions.css` (header comment: Revisions-only, loaded only by `index.html`), lay out `.intro .text` full width and centered at all three breakpoints that `css/portfolio.css:273-300` defines, so nothing sits where the photo was.
- [ ] **Step 3:** Style `.revision-insert`: `summary` hides the default marker (`list-style: none` plus `::-webkit-details-marker { display: none }`); a red caret (the red-ink color from `css/red-ink.css`, in the Caveat hand) sits in the left margin; open/closed states are visible; the `:focus-visible` outline matches the toggle (`3px solid #0a5c86`).
- [ ] **Step 4:** Add one `revision-insert` after `section.past` holding `<!-- PLACEHOLDER: first new section (title + copy from Jared) -->` and a short neutral placeholder line. Also put `<!-- PLACEHOLDER: correction pending -->` above the job-hunt paragraph, the Code School / Hack Design paragraph and the social row in `index.html` (Task 7 finds them this way).
- [ ] **Step 5:** `npm test` passes; browser check at desktop and 375 px (the intro reads well without the photo, the caret opens and closes by mouse and keyboard).
- [ ] **Step 6: Commit** in two parts: `feat: drop the headshot from the revisions page` and `feat: caret-marked expandable sections for new content`.

### Task 6: Pin the archive

**Files:**
- Modify: `test/archive.test.js`

- [ ] **Step 1:** Add `archiveHash()` to the test file: sorted list of files under `2014/` (recursive), each read as UTF-8 with `\r\n` replaced by `\n`, fed with its path into one SHA-256. Test `archive is frozen`: `assert.equal(archiveHash(), ARCHIVE_HASH, 'the 2014 archive changed; if on purpose, update ARCHIVE_HASH')`.
- [ ] **Step 2:** Test `archiveHash ignores CRLF vs LF`: compute it over a temp copy with LF and one with CRLF line endings (use `fs.mkdtempSync` under `os.tmpdir()`, parameterizing `archiveHash(root)`) and assert they're equal.
- [ ] **Step 3:** Run once, paste the printed hash into `ARCHIVE_HASH`, run again: all pass. Edit one character in `2014/index.html`: the test fails. Revert it.
- [ ] **Step 4: Commit** `test: pin the 2014 archive so it can't drift`.

### Task 7: Bio and dated copy (waits on Jared's words)

Not buildable until Jared supplies: the new bio (intro + "In the Past"), the first new section's title and text, and replacement social links (the Twitter bird, the old LinkedIn URL). With those in hand, each correction is one small commit using the existing red-ink classes (`del.ink-strike` / `ins.ink-insert`, `css/red-ink.css`). How each dated item is marked (struck, replaced, annotated) is decided with Jared per item, per the spec. The job-hunt paragraph and the Code School / Hack Design links are flagged `<!-- PLACEHOLDER: correction pending -->` in Task 5's commit so they can be found.

---

## Done for batch 1 when

`npm test` is green; `/` shows Revisions with the three-stop toggle resting on the pencil; `/2014/` shows the original resting on 2014; switching works both ways; and Jared has the screenshots and the list of placeholders (`grep -rn PLACEHOLDER index.html css js`).
