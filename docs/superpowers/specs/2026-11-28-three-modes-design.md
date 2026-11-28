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
- No generated static 2026 page (approach 2 below, maybe later for search engines).
- No change to the attention cursor, the pen, or Publish's guided pass in revisions mode.
- Anti-goal: nothing a visitor edits is sent to Jared or anywhere else, and no wording implies it.

## Approaches

1. **One page, three modes (chosen by Jared).** 2026 is `index.html` opened as `/?mode=2026`,
   applying every revision at load through Publish's no-animation path. Always in step with the
   revisions, no build step. Costs: 2026 visitors load the editor scripts; same address as the
   revisions page for search engines.
2. A generated `2026/index.html` (a script renders the published page to static HTML). Clean
   page and address, but a build step that goes stale between regenerations. Not now.

## The design

### Addresses

| Mode | Address | Slider stop |
|---|---|---|
| Wayback (2014) | `/2014/` | left pole, "2014" |
| Collaborative Revision | `/` | center, the pen |
| Refreshed for 2026 | `/?mode=2026` | right pole, "2026" |

### The chooser (replaces `js/ink-gate.js`)

- Shown on arrival at `/` once per browser session (sessionStorage, as the gate did), and not
  when the visitor arrived through the slider, or at `/?mode=2026`.
- **Claude's call:** styled as the site's own panel, not the visitor's-OS window costume the gate
  used (the OS costume on arrival is what read as malware). A modal `<dialog>`, centered, with a
  short heading and three large options, each with its name, one line of what you'll see, and the
  slider stop it matches:
  - **Wayback Machine** (2014): "My site exactly as I left it in 2014."
  - **Collaborative Revision** (the pen): "Watch me revise my 2014 site, and try your own edits."
    Jared, 2026-11-28: keep the name "Collaborative", but visitors' edits are never sent anywhere,
    and no copy may suggest they will be (they stay in the visitor's own browser, as today).
  - **Refreshed for 2026** (2026): "The finished site, with every revision in place."
  Heading (Claude's call): "How would you like to see jagp.me?"
- Collaborative Revision is focused by default; Escape or closing it = stay in Collaborative
  Revision. Picking 2014 or 2026 navigates there (with the slider's existing spring animation and
  view transition); picking revisions closes the panel and the attention cursor starts (it already
  waits for an open dialog to close).
- PLACEHOLDER copy for Jared to adjust.

### Refreshed for 2026 (`/?mode=2026`)

- An inline script in `<head>` (where `html.ink-reveal` is set today) reads `?mode=2026` before
  first paint and sets `html.mode-2026` instead of `ink-reveal`.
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

### The slider

- The 2026 stop becomes a real link to `/?mode=2026` (the "not built yet" routine goes).
- The pen links to `/`; 2014 to `/2014/`. `aria-current="page"` marks the current mode.
- The 2014 archive's own slider gets the same 2026 link. That is a deliberate edit to the frozen
  archive: its pinned hash (`test/archive.test.js`) is updated, and the commit says why.

## Constraints

- Plain JS, no build step; tests run under Node with no DOM (pure helpers exported, as today).
- No layout change to the 2014 text in any mode.
- Works with JS off: `/` shows the draft as today; `/?mode=2026` without JS shows the draft too
  (accepted: a no-JS 2026 would need approach 2).
- Reduced motion: no spring, no cursor; the chooser still appears.

## Left to the builder

The panel's exact styling within the site's look, the option layout on phones, how the publish
path is factored, the failsafe timeout length, and test structure.
