# Single-Source Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One data file of revisions compiles, with one template, into the 2026 home page
(`index.html`, finished, works without JS) and the Collaborative Revision page
(`2014to2026.html`, the marked-up draft), with an arrival chooser and a three-stop slider.

**Architecture:** `content/revisions.js` (data) + `src/page.html` (template with `<rev>` markers and
`@draft`/`@final` fences) -> `tools/build-pages.js` (pure `compile()` + CLI) -> two committed pages.
`js/ink-final.js` renders the finished state for both the compiler and each editor part's
`publish()`. Draft rendering reproduces today's markup, so the editor parts don't change their
reading code.

**Tech Stack:** Plain JS (UMD-style modules: pure exports under Node), `node --test`, no deps;
headless-Chrome CDP harness (port 8766) for browser checks.

**Spec:** `docs/superpowers/specs/2026-11-28-single-source-design.md` (v3, verifier-approved),
plus the chooser and slider sections of `docs/superpowers/specs/2026-11-28-three-modes-design.md`.
Supersedes `docs/superpowers/plans/2026-11-28-three-modes.md`.

## Global Constraints

- Files: data `content/revisions.js`; template `src/page.html`; compiler `tools/build-pages.js`
  (`npm run build`); renderer `js/ink-final.js`; shared styles `css/finished.css`; chooser
  `js/mode-chooser.js` + `css/mode-chooser.css`.
- Pages: `index.html` = 2026 at `/`; `2014to2026.html` = revisions at `/2014to2026`; `/2014/` frozen.
- Revised values are plain text; the renderer escapes `& < > "` and writes non-ASCII as numeric
  entities. Originals are HTML fragments.
- Titles: "Jared Parmenter | Portfolio" (2026), "Jared Parmenter | 2014 to 2026, revised"
  (revisions); both canonical `https://jagp.me/`; a meta description on both.
- Chooser copy (three-modes design, verbatim): heading "How would you like to see jagp.me?";
  Wayback Machine "My site exactly as I left it in 2014."; Collaborative Revision "Watch me revise
  my 2014 site, and try your own edits."; Refreshed for 2026 "Portfolio site refreshed for 2026. No
  history (or fun.)"
- No visitor edit is sent anywhere; no wording implies it. 2026 never reads visitor edits.
- No placeholder text on the 2026 page; Claude-drafted copy is flagged `drafted: 'claude'` and
  printed by every build.
- No layout change to the 2014 text on the revisions page. Comment thoroughly; tiny commits.

## Order and the release unit (verifier plan review, important 5)

Tasks 4-8 change what `/` is, so they land together: the branch is never deployed between them
(nothing on it is merged or pushed until the final verifier approval). Within that, the finished
stylesheet comes before the pages are generated (Task 4 now does the CSS split first), and the
template carries the final slider hrefs and stops from Task 3 on, so only the joke's removal and
the archive edit wait for Task 8.

## Review Focus

1. A data edit without a rebuild: the freshness test must fail (Task 4).
2. jQuery failing to load on `/`: project pop-ups still open via `:target` (Task 5 browser check:
   block `code.jquery.com`).
3. Publish on the revisions page with Jared's defaults vs the 2026 page: same text per part
   (Task 6 parity tests through `js/ink-final.js`).
4. Old links: `/?2014to2026`, `index.html#about`, `2014/` -> pen: each lands on the right page and
   hash (Task 7 browser check).
5. A visitor's saved edits (localStorage) never change the 2026 page, which loads no editor part
   (Task 5 test names the editor scripts: `js/ink-store.js`, `ink-edit`, `ink-choice`, `ink-photo`,
   `ink-grid`, `ink-social`, `ink-publish`, `ink-reveal`, `ink-pen`; Task 4 freshness covers content).

---

### Task 1: The finished-state renderer (`js/ink-final.js`)

**Files:** Create `js/ink-final.js`, `test/ink-final.test.js`.
**Produces:** `escapeText(text) -> string` (escapes `& < > "`, non-ASCII -> `&#N;`);
`finalEdit(text, opts?) -> html`; `finalParagraphs(texts, opts?) -> html` (one `<p>` each);
`finalPhoto(option) -> html` (`<img class="ink-original" src alt="Jared Parmenter">`);
`finalSocialItem(item) -> html` (kept: as given; struck/added: the `disabledIcon` markup of
`js/ink-social.js` ~89, with `data-disabled-reason`); `finalInsert(entry) -> html`.
`opts.changed` adds `class="ink-changed"` (Publish only). Exported under Node, `window.InkFinal`
in the browser (guard like `js/ink-publish.js` ~47).
- [ ] Step 1: tests: `escapeText('a & b <c> "d" ’')` === `'a &amp; b &lt;c&gt; &quot;d&quot; &#8217;'`;
  `finalEdit('x')` === `'x'`, `finalEdit('x', {changed: true})` === `'<span class="ink-changed">x</span>'`;
  `finalParagraphs(['a','b'])` === `'<p>a</p><p>b</p>'`; photo alt; a struck social item's markup
  matches the string `disabledIcon` builds today (copy its structure into the expected value);
  hostile input (verifier plan review, important 4): `escapeText('<img src=x onerror=alert(1)>')`
  contains no `<`; a social reason with `"` and `<` stays inside its `data-disabled-reason`
  attribute (no early `"`); `escapeText('&lt;')` === `'&amp;lt;'` (text is text, even when it looks
  encoded).
- [ ] Step 2: run, FAIL. Step 3: implement. Step 4: `npm test` pass. Step 5: commit
  `feat: one renderer for the finished state of every revision`.

### Task 2: The data (`content/revisions.js`)

**Files:** Create `content/revisions.js`, `test/revisions-data.test.js`.
**Produces:** `module.exports = { revisions: {id: entry}, tiles: [{id, date, shorthand, thumb, alt, modal}] }`
with entry shapes per the spec's table (`edit`, `stet`, `choice`, `photo`, `grid`, `social`, `insert`).
- [ ] Step 1: tests: ids equal the current set (`role-1..3, line-2, line-3-verb, line-3-end,
  past-verb, past-noun, presently-sub, future-head, future-social`, stets, `bio`, `now`,
  `headshot`, `work-list`, `social`, `since-2014`); every `choice`/`photo` has exactly one default;
  every grid list id is a tile id; tiles are newest first; the file is ASCII; the drafted entries
  are exactly `line-3-end`, `since-2014` (and the site-modal sentence lives in the template, not here);
  the ASCII and parse checks (`test/site-files.test.js`) extend to `content/revisions.js`,
  `tools/build-pages.js`, `js/ink-final.js` and, from Task 4, both generated pages.
- [ ] Step 2: FAIL. Step 3: transcribe every value from today's `index.html` (originals as HTML,
  revised as text), and draft the two placeholder replacements (`line-3-end`: a real ending for
  "I enjoy puzzles, problem solving, and ..."; `since-2014`: a short "Since 2014" section from the
  bio drafts), each `drafted: 'claude'`. Step 4: pass. Step 5: commit
  `feat: every revision as structured data`.

### Task 3: Template and compiler

**Files:** Create `src/page.html` (from `index.html`), `tools/build-pages.js`,
`test/build-pages.test.js`; modify `package.json` (`"build": "node tools/build-pages.js"`).
**Consumes:** Tasks 1-2. **Produces:** `compile(template, data) -> { draft, final }`;
`renderDraft(id, entry, data) -> html`; CLI writes `index.html` (final) and `2014to2026.html`
(draft), each starting `<!-- Generated by tools/build-pages.js from src/page.html and
content/revisions.js. Do not edit by hand. -->`, and prints the drafted entries.
- [ ] Step 1: tests: every `<rev id>` has an entry and vice versa; fences strip correctly
  (`@draft` blocks absent from final, `@final` absent from draft); `{{title}}`/`{{stop}}` filled; the
  slider's `aria-current` lands on the page's own stop; **one-off parity test** (deleted in Task 4):
  for every id, `renderDraft` equals that part's markup in the current `index.html`, comparing
  with HTML comments removed and whitespace between tags collapsed, and the 15 compiler-emitted
  `<figure>`s equal today's 15 (verifier minor).
- [ ] Step 2: FAIL. Step 3: build the template by replacing each part in a copy of `index.html`
  with its marker; notes and other draft-only markup inside `@draft` fences; the site modal's
  "2026 edition still in the works" sentence rewritten as one neutral sentence about the three
  editions; the slider block written with its final hrefs (2014 `2014/`, pen `2014to2026`, 2026
  `./`) and `{{stop}}` (important 5). Step 4: pass. Step 5: commit `feat: compile one template and the revisions data into two pages`.

### Task 4: The finished stylesheet, then generate the two pages and retarget their readers

**Files:** first create `css/finished.css` and move the finished-state rules out of
`css/ink-editor.css` and `css/revisions.css` (it must style the inserted section in both shapes:
Publish's open `<details>` and the compiler's bare section), linked from both pages in the
template; then the generated `index.html`, `2014to2026.html`; modify every reader of `index.html`:
the tests (`ink-markup`, `revisions`, `site-files`, `mode-toggle`, `fonts`, `google-analytics`,
`work-grid`, `ink-repos` (~53, ~75), `ink-social` (~15, ~50), `helpers.js` `PAGES`/`NEW_PROJECTS`)
and `tools/github-snapshot.mjs` (~28: its exclusion list must come from `2014to2026.html` or the
data, or the unlisted projects' repos would be offered twice); create `test/pages-fresh.test.js`;
delete Task 3's parity test. Analytics and file-existence tests run on all three pages (minor).
- [ ] Step 1: tests: freshness (compile in memory, compare to both files, CRLF-normalised); the
  2026 page contains none of `(...)`, `PLACEHOLDER`, `Coming in the next revision`,
  `still in the works`, `ink-strike`, `<ink-`; draft-markup tests read `2014to2026.html`;
  `NEW_PROJECTS` comes from `content/revisions.js`.
- [ ] Step 2: FAIL. Step 3: `npm run build`; retarget each test by intent. Step 4: `npm test` pass;
  browser: `/2014to2026.html` looks and runs as today's page did (cursor, chooser later).
  Step 5: commit `feat: the 2026 home page and the revisions page, both built from the data`.

### Task 5: The 2026 page stands on its own

**Files:** `src/page.html` (load lists per the spec's "2026 page's behaviour";
titles, description, canonical; the floating "Meet me!" link inside `@final`; `defer` on the jQuery
chain; a small deferred `js/modals-ready.js` after the chain that sets `html.modals-ready` only if
`window.jQuery && jQuery.fn.modal`); rebuild.
- [ ] Step 1: tests: `index.html` loads none of the editor scripts named in Review Focus 5, no `red-ink.css`/`ink-editor.css`/
  `revisions.css`/`ink-window.css`/`ink-reveal.css`, no pen font, and loads `css/finished.css`;
  `2014to2026.html` loads `js/ink-final.js` before every `js/ink-` part; `js/modals-ready.js` comes
  after `min/portfolio-min.js`; `css/finished.css` has `html:not(.modals-ready) .modal:target` and
  undoes `.fade` opacity and the `.modal.fade .modal-dialog` transform; both titles and canonicals.
- [ ] Step 2: FAIL. Step 3: implement. Decision (verifier v3 minor 2): a direct visit to a modal's
  hash opens it only in the fallback state; with Bootstrap working it does not (as today).
  Step 4: pass; browser at `/`: finished page, social row and inserted section styled, no ink;
  with `code.jquery.com` blocked (CDP `Network.setBlockedURLs`) a tile click opens its pop-up;
  375px no sideways scroll. Step 5: commit `feat: the 2026 page stands alone, pop-ups work without jQuery`.

### Task 6: Publish renders through `js/ink-final.js`

**Files:** modify `js/ink-edit.js`, `js/ink-choice.js`, `js/ink-photo.js`, `js/ink-social.js`
(each `publish()` builds its finished markup with the matching `InkFinal` function, `changed: true`
where it marks changes today); tests in `test/ink-final.test.js`.
- [ ] Step 1: tests (source-level, no DOM): each of the four files calls its `InkFinal.` function in
  `publish`; and for each data entry, `InkFinal` with the entry's default equals the fragment the
  2026 page contains for it (parity, Review Focus 3).
- [ ] Step 2: FAIL. Step 3: implement (keep `textContent` safety: `InkFinal` escapes). Step 4: pass;
  browser parity (verifier plan review, important 2: the source-level test is circular, the real
  risk is `publish()` passing different arguments from the DOM, e.g. social's glyph `outerHTML` and
  trimmed label, `js/ink-social.js` ~258-266): fresh profile, reduced motion, Publish on
  `/2014to2026.html`; for each part compare its markup, with `ink-changed` classes and spans
  removed, against the same part on `/`. Every part must match. Step 5: commit
  `refactor: Publish draws the finished state with the same renderer as the 2026 page`.

### Task 7: Addresses and publishing safety

**Files:** `wrangler.jsonc` (`"assets": {..., "html_handling": "auto-trailing-slash"}`,
`"build": {"command": "npm test"}`), `.assetsignore` (`src`, `content`), `tools/serve.py`
(extensionless -> `.html`), `test/site-files.test.js` (resolve extensionless page links),
`src/page.html` (`@final` head forward: `if (/[?&]2014to2026(=|&|$)/.test(location.search))
location.replace('2014to2026' + location.hash)`).
- [ ] Step 1: tests for the forward script's presence and pattern, `.assetsignore` entries,
  `wrangler.jsonc` keys, extensionless link resolution.
- [ ] Step 2: FAIL. Step 3: implement. Step 4: pass; `npx wrangler deploy --dry-run` with the
  build command passing, then with a deliberately failing one: record whether it stops (UNVERIFIED
  for Workers Builds previews: Jared to try a failing preview branch; Claude does not push).
  Accepted: `build.command` also runs on `wrangler dev`, so local dev starts run the suite (a few
  seconds); `tools/serve.py` is the everyday dev server anyway.
  Step 5: commit `feat: the revisions page lives at /2014to2026; deploys run the tests`.

### Task 8: The slider's three real stops (from the three-modes plan, Task 3)

**Files:** `src/page.html` and `2014/index.html` toggle blocks (2014 `2014/` | pen `2014to2026` |
2026 `./`; from the archive `./`, `../2014to2026`, `../`), `js/mode-toggle.js` (remove the 2026 joke:
`daysSince`, `pendingPhrase`, `WORDING`, `toastHtml`, `stayLine`, the fake request; on navigation
set sessionStorage `jagp-modes-chosen`), `css/mode-toggle.css` (2026 peg rest
`var(--peg-travel)`; drop toast/bang rules), `#mode-toggle-panel` removed, tests, `ARCHIVE_HASH`.
- [ ] Steps: failing tests (hrefs, no panel, no `/api/site`, 2026 peg rest, `jagp-modes-chosen`
  set) -> implement -> rebuild -> pass (new hash from the failing archive test) -> browser: springs
  between all three, back button restores the peg -> commit
  `feat: the slider's three stops are three real pages` (body explains the archive edit).

### Task 9: The arrival chooser (from the three-modes plan, Task 4)

**Files:** create `js/mode-chooser.js`, `css/mode-chooser.css`, `test/mode-chooser.test.js`; delete
`js/ink-gate.js`, `test/ink-gate.test.js`, `.ink-gate` rules in `css/ink-window.css`; load the
chooser on both pages.
**Produces:** `CHOOSER_COPY`, `chooserSeen(storage)`, `markChooserSeen(storage)` (key
`jagp-modes-chosen`, guarded like the gate's helpers).
- [ ] Steps: failing tests (copy verbatim and ordered; no line matches
  `/send|share|submit|Jared will/i`; seen/mark with throwing storage; no page loads `ink-gate.js`)
  -> implement (site-styled modal `<dialog>`, Collaborative focused, current mode closes, others
  navigate, Escape stays) -> pass -> browser on both pages, fresh profile, 375px -> commit
  `feat: an arrival chooser of the three modes replaces the save-changes prompt`.

### Final: Fable verifier, until APPROVED

Send the branch diff (`git diff <base>..HEAD --stat` plus the files) to the Fable verifier with this
plan's Review Focus; fix its findings; repeat until it approves a shippable release.
