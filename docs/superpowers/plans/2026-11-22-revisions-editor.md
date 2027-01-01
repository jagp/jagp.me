# Revisions Draft Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Revisions page into Jared's saved-but-uncompiled draft: red-pen edits the visitor can change, and a Compile button that plays the edits into the finished page.

**Architecture:** Native custom elements in the light DOM wrap real markup in `index.html` (so the draft reads without JS). A shared store holds only the visitor's overrides in `localStorage`. `<ink-compile>` asks each part, in document order, to swap its edit in for the 2014 original.

**Tech Stack:** Hand-written HTML/CSS/JS, classic scripts (no modules, no build), Bootstrap 3 page, `node --test` with no dependencies.

**Spec:** `docs/superpowers/specs/2026-11-22-revisions-editor-design.md` (read it first; it extends `2026-11-21-revisions-mode-design.md`).

## Global Constraints

- No build step, no framework, no dependencies. Plain files the browser loads as-is.
- Every file under `js/` and `css/` must be pure ASCII: non-ASCII goes in as HTML entities or `\u` escapes (`test/site-files.test.js`). Keep new files **flat** in `js/` and `css/`: that test only scans those folders' top level.
- Scripts are **classic scripts, not ES modules**: `site-files.test.js` parses every `js/*.js` with `vm.Script`, which rejects `import`/`export`. Use the `js/mode-toggle.js` pattern: an IIFE that exports its pure pieces with `module.exports` under Node and touches the page only in the browser.
- `2014/index.html` and everything under `2014/` must not change (hash-pinned by `test/archive.test.js`). The 2014 page loads none of the new files.
- Visitor text is written only with `textContent`, never `innerHTML`. Editable fields use `contenteditable="plaintext-only"`.
- Field caps: role word 40 characters, line 120, bio 1,200.
- All `localStorage` access is in try/catch; the page must work with storage blocked.
- `prefers-reduced-motion: reduce` means Compile applies everything at once, no animation.
- Copy not yet supplied by Jared ships as placeholder, marked `<!-- PLACEHOLDER: ... -->` in HTML.
- GitFlow: work on `feature/revisions-editor`, branched off `feature/revisions-work-grid` (it needs the 15 batch 2a tiles). Tiny Conventional Commits, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Storage blocked or throwing** (private window, blocked site data): the page still edits and compiles; edits just last for the visit. Pinned in Task 1 (`createSession` with a throwing storage).
2. **Stale or junk saved data** (an old version number, an id that no longer exists, non-JSON): ignored silently, never an error. Pinned in Task 1 (`parseState`) and Task 5 (`orderTiles` drops unknown ids).
3. **Pasting a paragraph into a role word**: it becomes one line, clamped to the cap. Pinned in Task 1 (`normalizeText`).
4. **A visitor clears a field completely**: Compile uses Jared's edit for that field rather than leaving a hole ("I am an , , and"). Pinned in Task 1 (`withText` drops empty overrides).
5. **Pressing Compile twice, or during its animation**: it runs once. Pinned in Task 6 (browser check, with a `running` guard in the component).

---

### Task 1: The edit store

**Files:**
- Create: `js/ink-store.js`
- Test: `test/ink-store.test.js`

**Interfaces:**
- Produces (Node: `require('../js/ink-store.js')`; browser: `window.InkStore`):
  - `STORAGE_KEY = 'jagp-revisions-edits'`, `VERSION = 1`, `LIMITS = { word: 40, line: 120, bio: 1200 }`
  - `type State = { v: 1, text: {[id]: string}, choice: {[id]: string}, list: {[id]: string[]} }`
  - `emptyState(): State`
  - `parseState(raw: string | null): State`: anything that is not a version-1 object of the right shape gives `emptyState()`
  - `normalizeText(text: string, kind: 'word' | 'line' | 'bio'): string`: `word`/`line` collapse every whitespace run (newlines included) to one space; `bio` keeps paragraph breaks (3+ newlines become 2) and collapses other runs; all trim, then clamp to `LIMITS[kind]`
  - `withText(state, id, text, kind): State` (normalizes; an empty result deletes the key), `withChoice(state, id, value): State`, `withList(state, id, ids: string[]): State` (dedupes, keeps order). All return new objects and never mutate.
  - `createSession(storage: Storage | null): { get(): State, update(fn: (State) => State): void, clear(): void }`: reads once, keeps state in memory, writes on every `update` (no debounce: the writes are tiny and synchronous). Every storage call is in try/catch; on failure it keeps working in memory.
  - Browser only: `InkStore.session`, created from `window.localStorage` (itself read inside try/catch, falling back to `null`).

- [ ] **Step 1: Create the branch**

Run: `git checkout -b feature/revisions-editor feature/revisions-work-grid`
Expected: `Switched to a new branch 'feature/revisions-editor'`

- [ ] **Step 2: Write the failing tests** in `test/ink-store.test.js`

```js
const store = require('../js/ink-store.js');
test('parseState gives an empty state for null, junk, old versions and wrong shapes', () => {
    for (const raw of [null, '', 'not json', '[]', '{"v":0,"text":{}}', '{"v":1,"text":"x"}'])
        assert.deepEqual(store.parseState(raw), store.emptyState());
});
test('state survives a save and load', () => {
    let s = store.withText(store.emptyState(), 'role-1', 'Tinkerer', 'word');
    s = store.withChoice(s, 'bio', 'recruiter');
    s = store.withList(s, 'work', ['dgfw', 'pfa', 'dgfw']);
    assert.deepEqual(store.parseState(JSON.stringify(s)),
        { v: 1, text: { 'role-1': 'Tinkerer' }, choice: { bio: 'recruiter' }, list: { work: ['dgfw', 'pfa'] } });
});
test('normalizeText makes pasted paragraphs one line in a role word, and clamps', () => {
    assert.equal(store.normalizeText('  web\n\n  wizard  ', 'word'), 'web wizard');
    assert.equal(store.normalizeText('x'.repeat(500), 'word').length, 40);
    assert.equal(store.normalizeText('x'.repeat(500), 'line').length, 120);
});
test('normalizeText keeps paragraph breaks in the bio', () => {
    assert.equal(store.normalizeText('One.\n\n\n\nTwo   words.', 'bio'), 'One.\n\nTwo words.');
});
test('a field cleared to nothing falls back to Jared\'s edit (no override kept)', () => {
    const s = store.withText(store.withText(store.emptyState(), 'role-1', 'X', 'word'), 'role-1', '  \n ', 'word');
    assert.deepEqual(s.text, {});
});
test('a session keeps working when storage throws', () => {
    const throwing = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
    const session = store.createSession(throwing);
    session.update((s) => store.withChoice(s, 'headshot', 'funny'));
    assert.equal(session.get().choice.headshot, 'funny');
    assert.doesNotThrow(() => session.clear());
});
test('a session writes to and clears its storage key', () => { /* fake Map-backed storage: update -> getItem(STORAGE_KEY) parses back; clear -> null */ });
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `node --test test/ink-store.test.js`
Expected: FAIL, `Cannot find module '../js/ink-store.js'`

- [ ] **Step 4: Implement `js/ink-store.js`** to the Interfaces above (IIFE, Node export like `js/mode-toggle.js:237`).

- [ ] **Step 5: Run the whole suite**

Run: `npm test`
Expected: all pass, including the new file's ASCII and parse checks in `site-files.test.js`.

- [ ] **Step 6: Commit**

```bash
git add js/ink-store.js test/ink-store.test.js
git commit -m "feat: edit store for the revisions draft editor"
```

---

### Task 2: `<ink-edit>` and the intro's red-pen edits

**Files:**
- Create: `js/ink-edit.js`, `css/ink-editor.css`
- Modify: `index.html` (head: load the new CSS/JS; intro section lines 86-96; "In the Past" `<h1>` line 99; "Presently" `<h1>` line 243)
- Test: `test/ink-markup.test.js` (new; later tasks add to it)

**Interfaces:**
- Consumes: `InkStore.session`, `InkStore.withText`, `InkStore.normalizeText` (Task 1).
- Produces:
  - Markup contract: `<ink-edit id="..." kind="word|line"><del class="ink-strike">original</del><ins class="ink-insert">Jared's edit</ins></ink-edit>`. With a `readonly` attribute the part compiles but is never editable.
  - `<span class="ink-stet">word</span>`: double underline plus a handwritten "keep" (CSS `::after`, content as a `\` escape if non-ASCII). Not a part; it simply loses its marks under `body.ink-compiled`.
  - Every part element (this one and Tasks 3-5) implements `compile(animate: boolean): Promise<void>`. It swaps the edit in for the original, wraps the new text in `<span class="ink-changed">`, and resolves when its animation ends (at once if `animate` is false).
  - CSS hooks used by later tasks: `body.ink-compiled` (set by Task 6 once Compile finishes), `.ink-changed` (faint wavy underline), `.ink-note` (commentary; `display: none` under `body.ink-compiled`).

The editable spots, from the spec's table (placeholder copy where marked):

| id | kind | `<del>` (2014) | `<ins>` (Jared) |
|---|---|---|---|
| `role-1` | word | full stack developer | AI consultant |
| `role-2` | word | writer | full stack developer |
| `role-3` | word | digital media | open-source toolmaker |
| `line-2` | line | minimal, responsive designs which put content first | engineering systems which allow people to transform their own lives |
| `line-3-verb` | word | love | enjoy |
| `line-3-end` | line | bringing technology to life | (...) PLACEHOLDER |
| `past-verb` | word, readonly | created | compiled |
| `past-noun` | word, readonly | content | sources |
| `presently` | word, readonly | Presently | In 2014, I was... |

The intro returns to the 2014 sentence shapes ("I am a ... specialist.", "I have a passion for ...", "I love puzzles, problem solving, and ..."), with "puzzles" wrapped in `.ink-stet`. The headshot is added in Task 4; leave the spot marked with a comment.

- [ ] **Step 1: Write the failing markup tests** in `test/ink-markup.test.js`

```js
const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '');
const parts = [...html.matchAll(/<ink-edit id="([^"]+)" kind="(word|line)"( readonly)?>\s*<del class="ink-strike">[^<]+<\/del>\s*<ins class="ink-insert">[^<]+<\/ins>\s*<\/ink-edit>/g)];
test('the intro, subtitle and Presently edits are ink-edit parts with one del and one ins', () => {
    assert.deepEqual(parts.map((m) => m[1]),
        ['role-1', 'role-2', 'role-3', 'line-2', 'line-3-verb', 'line-3-end', 'past-verb', 'past-noun', 'presently']);
});
test('only the subtitle and Presently edits are readonly', () => {
    assert.deepEqual(parts.filter((m) => m[3]).map((m) => m[1]), ['past-verb', 'past-noun', 'presently']);
});
test('"puzzles" carries the keep mark', () => assert.match(html, /<span class="ink-stet">puzzles<\/span>/));
test('the editor loads on Revisions and never on 2014', () => {
    for (const f of ['css/ink-editor.css', 'js/ink-store.js', 'js/ink-edit.js']) {
        assert.ok(pageReferences('index.html').includes(f), f);
        assert.ok(!pageReferences('2014/index.html').some((u) => u.includes('ink-')), '2014 loads ink files');
    }
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `node --test test/ink-markup.test.js`
Expected: FAIL (no `<ink-edit>` in the page yet)

- [ ] **Step 3: Rewrite the markup** in `index.html` per the table. Load `css/ink-editor.css` after `css/revisions.css`, and the scripts with `defer` in this order: `ink-store.js`, then the part scripts, then (Task 6) `ink-compile.js`.

- [ ] **Step 4: Implement `<ink-edit>` in `js/ink-edit.js` and its styles in `css/ink-editor.css`**

  - On connect: apply any stored override to the `<ins>`. Unless `readonly`, make the `<ins>` a focusable control (`tabindex="0"`, `role="textbox"`, `aria-label="Edit: replacement for '<del text>'"`).
  - Click or Enter switches on `contenteditable="plaintext-only"` and places the caret. Enter or Escape ends editing (Enter never inserts a break). On `input`, save `withText(...)`. On blur, write the normalized text back.
  - Long edits wrap (`white-space: normal`, max-width of the line), never moving the 2014 text. Phones wrap above the struck phrase. While editing, the field may enter the flow; it returns to its overlay on blur.
  - `compile(animate)` per the Interfaces contract. One part's animation: the strike completes, the `<del>` collapses, the red text settles into the line in the page's type. About 350 ms per part.

- [ ] **Step 5: Run the suite**

Run: `npm test`
Expected: all pass. Update `test/revisions.test.js` only if a batch 1 assertion now contradicts the spec (the headshot test changes in Task 4).

- [ ] **Step 6: Check it in a browser** (dev server: `npx wrangler dev`, or any static server at the repo root)

Expected: the draft shows 2014 text struck with red edits above. Clicking `role-2` gives a cursor in red handwriting. Pasting two paragraphs gives one line. Reloading keeps the edit. The readonly edits cannot be focused. Typing `<b>x</b>` shows those characters literally.

- [ ] **Step 7: Commit**

```bash
git add index.html js/ink-edit.js css/ink-editor.css test/ink-markup.test.js
git commit -m "feat: editable red-pen edits in the revisions intro"
```

---

### Task 3: `<ink-choice>`, the bio

**Files:**
- Create: `js/ink-choice.js`
- Modify: `index.html` ("In the Past" section, lines 98-102), `css/ink-editor.css`
- Test: `test/ink-markup.test.js`

**Interfaces:**
- Consumes: `InkStore.session`, `withText(..., 'bio')`, `withChoice` (Task 1). Part contract and `.ink-note` (Task 2).
- Produces markup contract:
```html
<ink-choice id="bio">
  <del class="ink-strike-block"> <!-- the 2014 "In the Past" paragraphs, verbatim from 2014/index.html:101-102 --> </del>
  <ins class="ink-note">add in DG here</ins>          <!-- PLACEHOLDER wording; arrow drawn in CSS/SVG -->
  <template data-option="open-source" data-label="Open source" data-default>...</template>
  <template data-option="recruiter" data-label="Recruiter">...</template>
  <template data-option="consulting" data-label="Consulting">...</template>
</ink-choice>
```
Each `<template>` holds `<p>` paragraphs of plain text. The bio text is the stored `text.bio` if present, else the template named by `choice.bio`, else the `data-default` one.

- [ ] **Step 1: Write the failing tests**: `bio is an ink-choice with the 2014 paragraphs struck as a block`; `it offers 3 or 4 bio options, exactly one default, each with a label`; `each bio option is short: no more words than the 2014 paragraphs it replaces` (count words in the `<del>` against each template).
- [ ] **Step 2: Run to verify they fail.** `node --test test/ink-markup.test.js`: FAIL.
- [ ] **Step 3: Write the markup.** Use 3 placeholder bios drafted from the batch 1 "In the Past" copy, each marked PLACEHOLDER.
- [ ] **Step 4: Implement `<ink-choice>`.**
  - The note is a focusable button. Activating it opens a non-modal `popover` anchored over the struck block: an options strip (one button per template, `aria-pressed` on the current one) above a `contenteditable="plaintext-only"` area with an accessible name.
  - Picking an option saves `withChoice` and clears `text.bio`. Typing saves `withText(..., 'bio')`. Escape closes and returns focus to the note.
  - `compile(animate)` replaces the struck block with the bio's paragraphs, each wrapped in `.ink-changed`.
- [ ] **Step 5: `npm test`.** Expected: all pass.
- [ ] **Step 6: Browser check.** Expected: the note opens the panel without pushing the page down; picking "Recruiter" fills the area; typing over it survives a reload; Escape returns focus.
- [ ] **Step 7: Commit:** `feat: bio editor with Jared's prewritten versions`

---

### Task 4: `<ink-photo>`, the headshot

**Files:**
- Create: `js/ink-photo.js`
- Modify: `index.html` (intro: restore the 2014 `.headshot` block), `css/ink-editor.css`, `test/revisions.test.js` (replace `revisions page has no headshot`)
- Test: `test/ink-markup.test.js`

**Interfaces:**
- Consumes: `InkStore.session`, `withChoice` (Task 1). Part contract (Task 2).
- Produces markup contract:
```html
<div class="headshot"><ink-photo id="headshot">
  <img class="ink-original" src="img/headshot-square.png" alt="My Headshot">
  <template>
    <button data-photo="professional" data-src="img/headshot-square.png" data-filename="jared-professional.jpg" data-default></button>
    <!-- funny, college, engineering: PLACEHOLDER, all pointing at img/headshot-square.png until Jared supplies files -->
  </template>
</ink-photo></div>
```

- [ ] **Step 1: Write the failing tests**:
  - `the headshot is an ink-photo over the 2014 photo`
  - `it offers at least 4 photos, exactly one default, each with a filename`
  - `every data-src file exists` (the page-reference test only checks `src`/`href`, so check `data-src` here)
  - in `test/revisions.test.js`: `revisions page shows the 2014 headshot under a red X` (replaces `revisions page has no headshot`)
- [ ] **Step 2: Run to verify they fail.**
- [ ] **Step 3: Write the markup.**
- [ ] **Step 4: Implement `<ink-photo>`.**
  - A red X is drawn over the image in CSS. The photo is a button labelled "Choose a different photo".
  - Activating it opens a modal `<dialog>` styled as a generic "choose a file" window: a title bar, a folder path ("Pictures > Jared"), a grid of thumbnails with file names, and Open and Cancel buttons. It must not copy any real OS's look.
  - Open saves `withChoice('headshot', key)`. Nothing visible changes until Compile.
  - `compile(animate)` crossfades to the chosen `data-src` and removes the X.
- [ ] **Step 5: `npm test`.**
- [ ] **Step 6: Browser check.** Expected: the dialog traps focus and Esc closes it; the choice survives a reload; the photo is unchanged before Compile.
- [ ] **Step 7: Commit:** `feat: headshot picker over the 2014 photo`

---

### Task 5: `<ink-grid>`, work to add

**Files:**
- Create: `js/ink-grid.js`
- Modify: `index.html` (`#work` section: wrap the grid, mark the 15 new tiles), `css/ink-editor.css`
- Test: `test/ink-markup.test.js`, `test/ink-grid.test.js` (new)

**Interfaces:**
- Consumes: `InkStore.session`, `withList` (Task 1). Part contract and `.ink-note` (Task 2).
- Produces:
  - `orderTiles(listIds: string[], markupOrder: string[]): string[]` (Node-exported): the ids of `markupOrder` that are in `listIds`, in markup order. Unknown ids are dropped.
  - Markup: each of the 15 batch 2a tiles gets `data-ink-tile="<id>" data-shorthand="<short name>" hidden` (id = its modal id minus `-info`). An `<ol class="ink-list ink-note">` with `<li data-project="<id>">shorthand</li>` for Jared's default list (all 15, newest first) sits to the right under the handwritten heading "work to add". Three `<button class="ink-plus">` (accessible name "Add work") sit above the columns, with red SVG arrows linking them (`aria-hidden`).

- [ ] **Step 1: Write the failing tests.**
  - `test/ink-grid.test.js`: `orderTiles keeps markup order and drops unknown ids`
  ```js
  assert.deepEqual(grid.orderTiles(['pfa', 'gone', 'dgfw'], ['dgfw', 'unscroll', 'pfa']), ['dgfw', 'pfa']);
  ```
  - `test/ink-markup.test.js`: `the 15 new tiles are hidden in the draft, each with a shorthand`; `the default work-to-add list names the same 15, newest first` (compare with `NEW_PROJECTS` from `test/work-grid.test.js`, exported from there or moved to `helpers.js`); `there are three add marks`.
- [ ] **Step 2: Run to verify they fail.**
- [ ] **Step 3: Write the markup** (shorthand names PLACEHOLDER).
- [ ] **Step 4: Implement `<ink-grid>`.**
  - It renders the list from `list.work` when stored, else from markup. Each item has a strike button ("Remove <name>").
  - Any `.ink-plus` opens one `popover` menu of the tiles not on the list. Picking adds the item to the end of the list and saves `withList`.
  - `compile(animate)` un-hides the tiles `orderTiles` returns, staggered top to bottom, and leaves the others hidden.
- [ ] **Step 5: `npm test`.** Expected: all pass, including the existing `test/work-grid.test.js`, since tile order in the markup is unchanged.
- [ ] **Step 6: Browser check.** Expected: the 2014 nine show alone; removing "DGFW" then adding it back puts it last on the list, but Compile still shows it in newest-first position.
- [ ] **Step 7: Commit:** `feat: work-to-add list and picker on the revisions grid`

---

### Task 6: `<ink-compile>`, Compile, the call to action and Reset

**Files:**
- Create: `js/ink-compile.js`
- Modify: `index.html` (one `<ink-compile>` before `</body>`), `css/ink-editor.css`
- Test: `test/ink-markup.test.js`

**Interfaces:**
- Consumes: the part contract `compile(animate)` on `ink-edit, ink-choice, ink-photo, ink-grid` (Tasks 2-5); `InkStore.session.clear()` (Task 1); the hooks `body.ink-compiled`, `.ink-note`, `.ink-changed` (Task 2).
- Produces markup contract:
```html
<ink-compile data-cta-label="Meet me!" data-cta-href="#contact"> <!-- PLACEHOLDER: Jared picks newsletter or contact; neither page exists yet -->
  <button class="ink-compile-run">Compile</button>
  <button class="ink-compile-reset">Reset</button>
  <p class="sr-only" aria-live="polite"></p>
</ink-compile>
```
Hidden until defined (`ink-compile:not(:defined) { display: none }`), so visitors without JS never see it.

- [ ] **Step 1: Write the failing tests**: `the page has one ink-compile with Compile and Reset buttons and a live region`; `its call to action points at a local anchor or page that exists`.
- [ ] **Step 2: Run to verify they fail.**
- [ ] **Step 3: Write the markup.**
- [ ] **Step 4: Implement `<ink-compile>`.**
  - Compile, guarded by a `running` flag so a second press does nothing, does this in order:
    1. For each part in document order, `await part.compile(animate)` with a 150 ms gap, keeping the whole run under about 3 s. `animate` is `!matchMedia('(prefers-reduced-motion: reduce)').matches`, and when it's false there is no gap.
    2. Set `open` on every `details.revision-insert`.
    3. Add `body.ink-compiled`.
    4. Announce "Compiled." in the live region.
    5. Replace the Compile button, in place, with `<a class="ink-cta" href="data-cta-href">data-cta-label</a>`.
  - Reset calls `session.clear()` and then `location.reload()`, so the page returns to Jared's draft with every edit pending. It's available before and after Compile.
  - The floating button's look: a must-click control in the red-ink language, fixed to the right edge, clear of the toggle and modals. The rest is the builder's call.
- [ ] **Step 5: `npm test`.**
- [ ] **Step 6: Browser check, covering Review Focus 1 and 5.**
  - Compile plays the parts top to bottom and ends with no red ink, the "Since 2014" section open, faint wavy underlines on changed text, and the call-to-action button in place.
  - A double-click runs it once.
  - With reduced motion emulated, it's instant.
  - With storage blocked (DevTools > Application, or a private window), editing and Compile still work.
  - Reset returns to the draft with Jared's edits.
  - A reload after Compile shows the draft again, with the visitor's edits still in red.
- [ ] **Step 7: Commit:** `feat: Compile button, call to action and reset`

---

### Task 7: Whole-branch check

- [ ] **Step 1:** `npm test`. Expected: all pass. `test/archive.test.js` must pass unchanged (2014 untouched).
- [ ] **Step 2:** `git diff feature/revisions-work-grid --stat -- 2014/`. Expected: no output.
- [ ] **Step 3:** `grep -n PLACEHOLDER index.html`. Expected: one hit per item in the spec's "Content Jared supplies", plus the batch 2a ones.
- [ ] **Step 4:** Browser pass at 375 px and 1280 px wide. Expected: no horizontal scroll; long edits wrap without moving the 2014 text; the + marks and the list fit; the call to action doesn't cover content.
- [ ] **Step 5:** Commit any fixes. Don't merge: batch 1 is still waiting on `release/1.3.0`.
