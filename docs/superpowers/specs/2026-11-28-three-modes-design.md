# Three modes: Wayback (2014), Collaborative Revision, Refreshed for 2026

Status: draft for Jared's approval, 2026-11-28. Branch: `feature/attention-cursor` (builds on the
revisions editor and the attention cursor).

## Intent

Visitors found the site bewildering on arrival, and the arrival prompt (a Word-style "Do you want
to save changes to jagp-me-FINAL-final-v3(4).html.bak?") read as malware to at least one. Instead,
the site greets a visitor with a plain choice of three ways to see it, each obvious about what
it shows, and the navbar slider offers the same three at any time.

## Goals (Jared's words in quotes)

1. Replace the arrival prompt with a choice of 3 modes:
   - **Wayback Machine snapshot (2014)**: the frozen 2014 site (`/2014/`, as today).
   - **Collaborative Revision** ("watch me revise my old site"): today's page, with the
     attention cursor and the editor.
   - **Refreshed for 2026**: the page with every revision in place (Jared: "correct, the version
     with the revisions in place").
   "They should be obvious what I want to see in each of them."
2. The slider keeps its 2014 and 2026 poles, loads the matching content, and still offers the pen
   (revisions) mode in its center.

## Non-goals

- No separately designed 2026 site; 2026 is the revisions accepted.
- No change to the attention cursor, the pen, or Publish's guided pass in revisions mode.
- Anti-goal: nothing a visitor edits is sent to Jared or anywhere else, and no wording implies it.

## Approaches

1. **One page, three modes (chosen by Jared).** 2026 is `index.html` as it opens at `/`,
   applying every revision at load through Publish's no-animation path; revisions mode is the same
   page at `/?2014to2026`. Always in step with the
   revisions, no build step. Costs: 2026 visitors load the editor scripts; same address as the
   revisions page for search engines.
2. A generated `2026/index.html` (a script renders the published page to static HTML). Clean
   page and address, but a build step that goes stale between regenerations.

**Then (Jared, 2026-11-28): both.** 1 is the live 2026 page; 2 is kept as the static copy for
when JavaScript fails, made from the same source and guarded against going stale by a test.

## The design

### Addresses

| Mode | Address | Slider stop |
|---|---|---|
| Wayback (2014) | `/2014/` | left pole, "2014" |
| Collaborative Revision | `/?2014to2026` | center, the pen |
| Refreshed for 2026 | `/` (the home page) | right pole, "2026" |

Jared, 2026-11-28: "Make revisions /?2014to2026 and 2026 be /". The home page is the refreshed
site; the revisions experience is the one with its own address. `?2014to2026` is a bare flag
(no value); the page treats any address carrying it as revisions mode.

### The chooser (replaces `js/ink-gate.js`)

- Shown on arrival at `/` or `/?2014to2026` once per browser session (sessionStorage, as the gate
  did), and not when the visitor arrived through the slider.
- **Claude's call:** styled as the site's own panel, not the visitor's-OS window costume the gate
  used (the OS costume on arrival is what read as malware). A modal `<dialog>`, centered, with a
  short heading and three large options, each with its name, one line of what you'll see, and the
  slider stop it matches:
  - **Wayback Machine** (2014): "My site exactly as I left it in 2014."
  - **Collaborative Revision** (the pen): "Watch me revise my 2014 site, and try your own edits."
    Jared, 2026-11-28: keep the name "Collaborative", but visitors' edits are never sent anywhere,
    and no copy may suggest they will be (they stay in the visitor's own browser, as today).
  - **Refreshed for 2026** (2026): "Portfolio site refreshed for 2026. No history (or fun.)"
    (Jared's wording, 2026-11-28)
  Heading (Claude's call): "How would you like to see jagp.me?"
- Collaborative Revision is focused by default (Claude's call: it's the one worth showing off).
  Escape or closing the panel = stay on the mode of the address the visitor arrived at (at `/`,
  that's 2026). Picking the mode already open just closes the panel (in revisions mode the
  attention cursor then starts; it already waits for an open dialog to close); picking another
  navigates there, with the slider's existing spring animation and view transition.
- PLACEHOLDER copy for Jared to adjust.

### Refreshed for 2026 (`/`)

- An inline script in `<head>` (where `html.ink-reveal` is set today) checks the address before
  first paint: with `?2014to2026` it sets `html.ink-reveal` as today (revisions mode); without
  it, `html.mode-2026`.
- On load, every editor part publishes at once, without animation (the reduced-motion branch of
  `js/ink-publish.js` run, factored so it can run without the button), `body.ink-published` is
  set, and the cursor and chooser never appear.
- **Claude's call:** the Publish bar shows only in its finished state, the floating "Meet me!"
  call to action (no status, no Reset): it is the site's only floating link to the contact
  section, and 2026 is the page most visitors will treat as the real site.
- No flash of the marked-up draft: `html.mode-2026` keeps the page invisible until the publish
  finishes (with a short failsafe timeout so a script error can never leave a blank page).
- **Claude's call:** 2026 shows Jared's own revisions (his defaults and chosen drafts), never the
  visitor's unsaved edits from revisions mode: it is his refreshed site, not their draft.

### One source, and a static 2026 for when JavaScript fails

Jared, 2026-11-28: "capture a static version of the 2026 site to be rendered in the event of a JS
fail. Then refactor the revisions page and 2026 version to work off the same set of edits/content
so a change to one is reflected in both."

- **One source:** `index.html` (its struck text, inserts, drafts, defaults and work list) is the
  only place content is written. The live 2026 page is that same file, published at load; it
  cannot drift.
- **The static copy:** `npm run capture` (`tools/capture-2026.mjs`) serves the repo, opens `/` in
  headless Chrome, waits for `html.mode-2026-ready`, and saves the finished page as
  `2026/index.html`: no scripts, no editor-only elements, links and the slider as plain links,
  marked "generated by npm run capture; do not edit". It also works as an address of its own,
  `/2026/`.
- **When it's used:** JavaScript off at `/`: a `<noscript>` refresh sends the visitor to `2026/`.
  JavaScript on but broken: if 2026 isn't ready within the failsafe time, the page replaces
  itself with `2026/` (so a script error never leaves a blank or half-published page).
- **Never stale:** the copy records a fingerprint (SHA-256) of the files it was made from
  (`index.html`, `css/*.css`, `js/*.js`, `js/vendor/*`). A test recomputes it; if any changed since
  the last capture, `npm test` fails with "the static 2026 page is stale: run npm run capture".
  So a change to the revisions page reaches the live 2026 page at once, and the suite won't pass
  until the static copy matches too.
- **Claude's call:** with JavaScript off, `/?2014to2026` also lands on the static 2026 page (a
  `<noscript>` can't read the address); the revisions experience needs JavaScript anyway.

### The slider

- The 2026 stop becomes a real link to `/` (the "not built yet" routine goes).
- The pen links to `/?2014to2026`; 2014 to `/2014/`. `aria-current="page"` marks the current mode.
- Links inside the page that point at the revisions page itself (a Reset reload, for one) keep
  the `?2014to2026` flag, so they never drop the visitor into 2026 by accident.
- The 2014 archive's own slider gets the same 2026 link. That is a deliberate edit to the frozen
  archive: its pinned hash (`test/archive.test.js`) is updated, and the commit says why.

## Constraints

- Plain JS, no build step; tests run under Node with no DOM (pure helpers exported, as today).
- No layout change to the 2014 text in any mode.
- Works with JS off: both addresses show the static 2026 page (see "One source" above).
- The capture needs Chrome on the machine that runs it (a dev step, not a deploy step: the static
  copy is committed).
- Reduced motion: no spring, no cursor; the chooser still appears.

## Verification

Beyond the tests and the builder's own browser checks: a Fable agent reviews the finished modes
for UX and UI (the chooser, the 2026 page, the slider, the static copy, at desktop and phone
widths). Each round's issues are fixed, then it reviews again, until it agrees to ship (Jared,
2026-11-28: "loop until the advisor agrees to ship").

## Left to the builder

The panel's exact styling within the site's look, the option layout on phones, how the publish
path is factored, the failsafe timeout length, and test structure.
