# Three Modes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One `index.html`, three modes: the home page `/` is the site refreshed for 2026 (every
revision applied, no ink), `/?2014to2026` is Collaborative Revision (today's editor and attention
cursor), `/2014/` is the Wayback snapshot; an arrival chooser and the navbar slider move between them.

**Architecture:** A tiny synchronous `js/site-mode.js` in `<head>` decides the mode from the
address before first paint and marks `<html>`; the editor parts read it (the store goes
memory-only in 2026, Publish runs itself instantly in 2026, the reveal only runs in revisions).
A new `js/ink-chooser.js` replaces the "save changes?" gate. The slider's 2026 stop becomes a
real link and its "not built yet" routine goes.

**Tech Stack:** Plain JS custom elements and IIFEs, no build step; `node --test` with no DOM (pure
helpers exported under Node); a headless-Chrome CDP harness for browser checks.

**Spec:** `docs/superpowers/specs/2026-11-28-three-modes-design.md`

## Global Constraints

- Addresses: 2014 `/2014/`; Collaborative Revision `/?2014to2026` (a bare flag); 2026 `/`.
- Chooser heading "How would you like to see jagp.me?"; options, in order:
  - Wayback Machine (stop 2014): "My site exactly as I left it in 2014."
  - Collaborative Revision (stop: the pen): "Watch me revise my 2014 site, and try your own edits."
  - Refreshed for 2026 (stop 2026): "Portfolio site refreshed for 2026. No history (or fun.)"
- Nothing a visitor edits is sent anywhere, and no wording implies it.
- 2026 shows Jared's revisions only (his defaults and chosen drafts), never the visitor's edits.
- 2026 keeps the Publish bar in its finished state only: the floating "Meet me!" link.
- The chooser is the site's own panel, not the visitor's-OS window costume.
- The 2014 archive changes only its slider links; `ARCHIVE_HASH` is updated and the commit says why.
- One source: `index.html` holds all content; `2026/index.html` is generated from it by
  `npm run capture` and never edited by hand; a test fails when it's stale.
- No layout change to the 2014 text in any mode. Comment code thoroughly (project rule).

## Review Focus

1. A visitor with saved edits from `/?2014to2026` opens `/`: 2026 must show Jared's revisions,
   not theirs, and must not erase their saved edits (Task 1 test: memory-only session).
2. Blocked storage (private window): the chooser shows on each load, nothing throws (Task 4 test).
3. A part's publish throws in 2026: the visitor lands on the static copy, never a blank or
   half-published page (failsafe; Task 2 and Task 5 browser checks).
4. Back/forward cache after a slider click: the peg rests on the page's own mode again (Task 3
   browser check, existing `pageshow` handler, now with the 2026 stop).
5. Reduced motion in revisions mode: no cursor, marks shown, chooser still appears (Task 1 test).

---

### Task 1: The mode switch (`js/site-mode.js`)

**Files:**
- Create: `js/site-mode.js`, `test/site-mode.test.js`
- Modify: `index.html` (replace the inline `ink-reveal` script at the top of `<head>`'s scripts
  with `<script src="js/site-mode.js"></script>`, synchronous, before `js/ink-store.js`),
  `js/ink-store.js` (memory-only session in 2026)

**Interfaces:**
- Produces: `siteMode(search: string) -> 'revisions' | '2026'`;
  `modeHref(mode: '2014'|'revisions'|'2026', fromArchive: boolean) -> string`;
  `htmlClasses(mode, reducedMotion: boolean) -> string[]`; in the browser `window.SiteMode =
  { mode }` and those classes on `<html>`. `REVISIONS_FLAG = '2014to2026'`.

- [ ] **Step 1: Write the failing tests** (`test/site-mode.test.js`)
  - `siteMode('?2014to2026')`, `siteMode('?x=1&2014to2026')`, `siteMode('?2014to2026=')` → `'revisions'`;
    `siteMode('')`, `siteMode('?mode=2026')`, `siteMode('?2014to20260')` → `'2026'`.
  - `modeHref`: root page → `'2014/'`, `'./?2014to2026'`, `'./'`; archive → `'./'`,
    `'../?2014to2026'`, `'../'` (for 2014, revisions, 2026).
  - `htmlClasses('2026', false)` and `('2026', true)` → `['mode-2026']`;
    `('revisions', false)` → `['ink-reveal']`; `('revisions', true)` → `[]` (Review Focus 5).
  - Store: `createSession(null)` reads nothing and `update` never touches storage (assert with a
    fake storage object whose methods throw if called, passed only to the revisions session) —
    and `ink-store.js` source chooses `createSession(null)` when `SiteMode.mode === '2026'`
    (Review Focus 1).
- [ ] **Step 2:** `node --test test/site-mode.test.js` → FAIL (module missing).
- [ ] **Step 3: Implement** `js/site-mode.js` (UMD-style like `js/ink-gate.js`: pure exports
  under Node; in the browser, set `window.SiteMode` and add `htmlClasses(...)` to `<html>`).
  The flag match: `/[?&]2014to2026(=|&|$)/`. In `js/ink-store.js`: `api.session =
  createSession(window.SiteMode && window.SiteMode.mode === '2026' ? null : storage)`.
- [ ] **Step 4:** `npm test` → all pass.
- [ ] **Step 5: Commit** `feat: decide the site's mode from the address before first paint`

### Task 2: Refreshed for 2026 renders itself

**Files:**
- Modify: `js/ink-publish.js` (factor `publishAll(animate) -> Promise` out of `run()`: the
  parts, the details opening, `body.ink-published`; `run()` calls it then `finish()`), and in 2026
  mode call `publishAll(false).then(finish)` as soon as the element connects; `css/ink-editor.css`
  or a new `css/site-mode.css` (linked in `<head>`) for the hide-until-ready rules
- Test: `test/ink-publish.test.js`, `test/site-mode.test.js`

**Interfaces:**
- Consumes: `html.mode-2026` (Task 1).
- Produces: `html.mode-2026-ready` once 2026 is drawn; `window.SiteMode.ready()` adds it;
  `FAILSAFE_MS = 3000` in `js/site-mode.js`: if 2026 isn't ready by then, the page replaces
  itself with `2026/` (`location.replace`), the static copy from Task 5.

- [ ] **Step 1: Failing tests**
  - source test: `js/ink-publish.js` defines `publishAll(` and calls it from `run()`;
  - CSS test: `html.mode-2026:not(.mode-2026-ready)` hides everything under `<body>` except the
    `<header>` (visibility, so the cross-page view transition still captures the navbar);
  - CSS test: in `html.mode-2026`, `ink-publish:not(.ink-publish-done)` is not displayed;
  - `site-mode.js` exports `FAILSAFE_MS === 3000` and its failsafe target is `'2026/'`.
- [ ] **Step 2:** run them → FAIL.
- [ ] **Step 3: Implement** as above. `finish()` in 2026 must not steal focus. `SiteMode.ready()`
  after `finish()` clears the failsafe; the failsafe timer starts in `js/site-mode.js` at load and
  only in 2026 mode (Review Focus 3). Until Task 5 lands, `2026/` doesn't exist yet: that's fine,
  the failsafe only fires on a broken page.
- [ ] **Step 4:** `npm test` → pass. Browser check (CDP, port 8766): `/` shows no `del`, no
  `.ink-note`, no `ins` text in red, the "Meet me!" link floating, no cursor; a part whose
  `publish` throws: check the failsafe after Task 5 (it navigates to `2026/` when `SiteMode.ready`
  is never called).
  `/?2014to2026` unchanged (draft, cursor runs after the chooser).
- [ ] **Step 5: Commit** `feat: the home page is the site refreshed for 2026, every revision in place`

### Task 3: The slider's three real stops

**Files:**
- Modify: `index.html` and `2014/index.html` (the `.mode-toggle` block: the 2026 stop becomes
  `<a class="mode-toggle-stop" data-stop="2026" href="...">2026</a>` using `modeHref`'s values; the
  pen's href likewise; the toast panel `#mode-toggle-panel` goes), `js/mode-toggle.js` (remove the
  2026 routine and its helpers: `daysSince`, `pendingPhrase`, `WORDING`, `toastHtml`, `stayLine`,
  the fake request; on the root page read `SiteMode.mode` and set `data-stop` and `aria-current`
  to match; on any slider navigation also set sessionStorage `jagp-modes-chosen` = `'1'`, guarded),
  `css/mode-toggle.css` (add `.mode-toggle[data-stop="2026"] { --peg-rest: var(--peg-travel); }`,
  remove the toast/bang rules), `test/mode-toggle.test.js` (drop tests of removed helpers),
  `test/archive.test.js` (`ARCHIVE_HASH`)

**Interfaces:**
- Consumes: `window.SiteMode.mode` (Task 1). Produces: sessionStorage key
  `MODES_CHOSEN_KEY = 'jagp-modes-chosen'` (Task 4 reads it).

- [ ] **Step 1: Failing tests** (`test/mode-toggle.test.js`): both pages' 2026 stop is an `<a>`
  with the right href (`./` and `../`) and the pen's href is `./?2014to2026` / `../?2014to2026`;
  neither page has `mode-toggle-panel`; `js/mode-toggle.js` no longer contains `/api/site`;
  the CSS has the 2026 peg rest; `js/mode-toggle.js` sets `jagp-modes-chosen`.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3: Implement.** Search every file for other uses of the removed helpers and for
  `#mode-toggle-panel` before deleting. Also search for in-page links to the revisions page itself (`href="./"`,
  `index.html`, `location.href`) and give them the `?2014to2026` flag (spec: they must never drop a
  visitor into 2026); `location.reload()` (Reset) already keeps the address.
- [ ] **Step 4:** `npm test` → pass after updating `ARCHIVE_HASH` to the new value printed by the
  failing archive test. Browser: from `/`, the peg rests on 2026; clicking the pen springs and
  lands on `/?2014to2026` with the peg on the pen; back button restores 2026 (Review Focus 4).
- [ ] **Step 5: Commit** `feat: the slider's 2026 stop is the refreshed site; the archive links to it`
  (body explains the deliberate archive edit and the new hash).

### Task 4: The arrival chooser (replaces the gate)

**Files:**
- Create: `js/ink-chooser.js`, `css/chooser.css`, `test/ink-chooser.test.js`
- Delete: `js/ink-gate.js`, `test/ink-gate.test.js`, the `.ink-gate` rules in `css/ink-window.css`
- Modify: `index.html` (script and stylesheet links)

**Interfaces:**
- Consumes: `modeHref`, `SiteMode.mode` (Task 1), `jagp-modes-chosen` (Task 3).
- Produces: `CHOOSER_COPY = { heading, options: [{ mode, name, line, stop }] }`,
  `chooserSeen(storage) -> boolean`, `markChooserSeen(storage)` (same guarded behaviour as the
  gate's helpers; key `jagp-modes-chosen`).

- [ ] **Step 1: Failing tests** (`test/ink-chooser.test.js`): `CHOOSER_COPY` equals the Global
  Constraints copy exactly, in order, with modes `'2014'`, `'revisions'`, `'2026'`; no option line
  matches `/send|share|submit|saved for|Jared will/i`; seen/mark helpers as the gate's tests did,
  including storage that throws (Review Focus 2); `index.html` no longer loads `ink-gate.js`.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3: Implement.** A modal `<dialog class="mode-chooser">` built with textContent:
  heading, three option buttons (name, line, and the stop label `2014` / the pen `&#x270E;` /
  `2026`), Collaborative Revision focused. Choosing the current mode closes it; another mode marks
  seen then navigates to `modeHref(mode, false)`. Escape/close marks seen and stays. Skipped when
  `chooserSeen`. Styled in `css/chooser.css` in the site's look (brandon-grotesque, the site's
  blues, a centered card, options stacked on phones).
- [ ] **Step 4:** `npm test` → pass. Browser: fresh profile at `/` → chooser over the 2026 page;
  Escape → stays on 2026; reload → no chooser; fresh at `/?2014to2026` → chooser, choosing
  Collaborative closes it and the cursor starts; choosing 2014 lands on `/2014/`; 375px fits.
- [ ] **Step 5: Commit** `feat: an arrival chooser of the three modes replaces the save-changes prompt`

### Task 5: The static 2026 copy, from the same source

**Files:**
- Create: `tools/capture-2026.mjs`, `2026/index.html` (generated), `test/capture.test.js`
- Modify: `package.json` (`"capture": "node tools/capture-2026.mjs"`), `index.html`
  (`<noscript><meta http-equiv="refresh" content="0; url=2026/"></noscript>` in `<head>`)

**Interfaces:**
- Consumes: `html.mode-2026-ready` (Task 2), the CDP approach of the existing harness.
- Produces: `sourceFingerprint(root: string) -> string` (SHA-256 hex over `index.html`,
  `css/*.css`, `js/*.js`, `js/vendor/*`, sorted paths, CRLF normalised like `archiveHash`),
  exported from `tools/capture-2026.mjs` (or a small CommonJS helper it and the test share,
  `tools/fingerprint.js`); the copy carries `<meta name="generated-from" content="<fingerprint>">`.

- [ ] **Step 1: Failing tests** (`test/capture.test.js`): `2026/index.html` exists; it has no
  `<script` (except none: analytics too are left out, Claude's call: a fallback page needn't count
  visits twice); no `<del`, no `ink-note`, no `ink-publish-run`; it has the "Meet me!" link and the
  slider with plain links (`../2014/`, `../?2014to2026`, `./`... relative to `2026/`); its
  `generated-from` equals `sourceFingerprint(repo root)`, else the message "the static 2026 page
  is stale: run npm run capture"; `index.html` has the noscript refresh to `2026/`;
  `sourceFingerprint` changes when one source file's content changes and ignores CRLF vs LF.
- [ ] **Step 2:** `node --test test/capture.test.js` → FAIL.
- [ ] **Step 3: Implement** the capture: serve the repo (port 8767), open `/` in headless Chrome
  (fresh profile), wait for `mode-2026-ready`, then in the page: remove every `<script>`, the
  `<noscript>`, dialogs, `<template>`s, `ink-reveal`/cursor leftovers; rewrite relative URLs for
  the `2026/` folder (prefix `../` to relative `src`/`href`, leaving `#`, absolute and `mailto:`
  alone); point the slider's 2026 stop at `./`... (the copy is the 2026 stop's no-JS
  stand-in; it marks itself current); add the generated-from meta and a "generated, do not
  edit" comment; save `outerHTML` with a doctype. Then run `npm run capture`.
- [ ] **Step 4:** `npm test` → pass. Browser: `/2026/` with JavaScript disabled looks like `/`
  with it (screenshots side by side, desktop and 375px); `/` with JS disabled lands on `/2026/`;
  a page whose publish throws lands on `/2026/` (Review Focus 3); change one word in
  `index.html`, `npm test` fails as stale, `npm run capture` fixes it, revert.
- [ ] **Step 5: Commit** `feat: a static 2026 page captured from the same source, for when JavaScript fails`

### Final: whole-branch review, then the Fable UX/UI loop

1. Run the review package for this plan's range and dispatch the final code reviewer (most
   capable model) with this plan's Review Focus verbatim; one fix pass for Critical/Important.
2. Then (Jared, 2026-11-28: "employ a fable agent for verification especially wrt UX and UI.
   Loop until the advisor agrees to ship, implementing fixes for found issues each round"):
   a Fable agent (`model: fable`) reviews the running site for UX and UI with screenshots from the
   CDP harness: the chooser, `/`, `/?2014to2026`, `/2014/`, `/2026/`, the slider, at 1200px and
   375px, plus keyboard and reduced-motion passes. It returns issues ranked and a ship / don't
   ship verdict. Fix every issue it ranks as blocking or important (tests first where testable),
   recapture, and send it the new screenshots; repeat until it says ship. Then the advisor.
