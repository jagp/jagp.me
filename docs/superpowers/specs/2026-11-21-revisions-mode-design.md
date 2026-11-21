# Revisions mode: design

Status: draft, awaiting approval. Branch: `feature/revisions-mode` (off `develop`).

## Intent

jagp.me is still the 2014 portfolio. A full redesign ("2026") is coming but not soon.
Revisions mode is the stopgap: the 2014 site with a red-pen editor's pass over it,
plus content that is now unavoidably out of date replaced, plus a handful of visible
changes that show how the web has moved since 2014. It is *neither* 2014 nor 2026,
"the space between them", and it is what visitors land on by default.

The toggle in the navbar becomes three stops: **2014 · &#x270E; Revisions · 2026**.

## Goals

- Revisions is the default page and the one most visitors see.
- The 2014 original stays reachable, unchanged, one click away.
- The 2026 stop keeps its existing "under construction" joke (parked).
- Out-of-date facts are gone from Revisions: bio, headshot, the 2014 job hunt, dead links.
- The changes read as big, deliberate moves, not subtle polish.

## Non-goals

- The 2026 redesign itself. The 2026 stop stays a tease.
- ⌘K command palette / "ask about my work" AI box. Last Revisions feature, not this phase,
  possibly folded into 2026.
- A build step. The site stays hand-written static files (CodeKit compiles the old SCSS only).

## Anti-goals (would be a failure even if it works)

- The 2014 page drifting: any visual change to the 2014 stop beyond the toggle itself.
- A teacher/student tone (why the letter grade is out of this phase).
- Red-ink marks that push the 2014 text around in the parts of the page that keep the
  2014 layout. Marks sit *on* the page, like ink, out of the text flow (as the existing
  caret does: `css/red-ink.css`, "Insertion").

## Constraints (from the project)

- **No charset declared** on the page; `test/site-files.test.js` requires every loaded file
  to be pure ASCII. Non-ASCII characters are written as HTML entities / CSS escapes.
- **Deploy** is an assets-only Cloudflare Worker serving the repo root (`wrangler.jsonc`).
  Anything not listed in `.assetsignore` is published. New folders (`2014/`, `docs/`) must
  be reviewed against it; `docs/` must be added to `.assetsignore`.
- **Tests** (`npm test`, `node --test`) read `index.html` directly and check that every
  local file it references exists. They must cover both pages after the split.
- Existing scripts: jQuery + Bootstrap 3 (`modal.js`, `carousel.js`), WOW.js, the CodeKit
  bundle `min/portfolio-min.js`, and the plain-JS `js/mode-toggle.js`.
- GitFlow: feature branches off `develop`, tiny Conventional Commits.

## Approaches considered

- **A. One page, three modes** via `data-mode` on `<html>`; every Revisions style scoped
  under it, old and new content side by side with one hidden. Instant switching, but
  `index.html` (1,100 lines) doubles, and "2014 untouched" only holds while nothing leaks.
- **B. Two pages (chosen).** Revisions becomes `index.html`; the 2014 original is frozen at
  `/2014/index.html`. The toggle navigates between them, smoothed by a cross-document View
  Transition. 2014 is protected by construction; Revisions can restyle freely.
  Cost: switching is a real page load (Firefox shows a plain load, no morph), and shared
  bits (navbar, toggle) exist in two files.
- **C. Content as JSON rendered by JS.** Rejected: adds a render step to a no-build site and
  paints an empty page first.

Jared picked **B**, built in **three batches**.

## The design

### Pages and URLs

| URL | File | What it is |
|---|---|---|
| `/` | `index.html` | Revisions (default) |
| `/2014/` | `2014/index.html` | The 2014 original, frozen |
| (any 404) | `404.html` | "Cut for length" page (batch 3) |

The URL *is* the mode. The only thing stored in the browser is a one-shot sessionStorage flag
(`jagp-edition-switch`) that the toggle sets just before switching pages, so the page it lands
on can keep its header shown through the switch; the landing page reads and deletes it at once.

`2014/index.html` is the original 2014 markup (the "Presently" heading as it was, without
the red-ink `del`/`ins` or the `red-ink` body class: red ink belongs to Revisions now) plus
the new three-stop toggle. A `<base>` tag is ruled out because it would make `#about`-style
in-page links leave the page.

**Asset sharing** *(builder-check call)*. Revisions will edit the site's own stylesheets and
bundle (dark-mode variables, red-ink growth), so 2014 must not share them:
- **Frozen copies** under `2014/`: `css/portfolio.css`, `css/media-carousel.css`,
  `css/fontello.css`, `min/portfolio-min.js`. 2014 references these locally.
- **Shared** via `../`: `img/`, `font/`, `bower_components/` (vendor and images, never edited)
  and the toggle's `css/mode-toggle.css` + `js/mode-toggle.js` (the toggle is the one thing
  allowed to change on both pages).
- After batch 1, a test pins a hash of everything under `2014/`, so any later edit fails
  `npm test` until the pin is deliberately updated.

### Toggle (three stops)

- Three positions on the existing pill track: 2014 (left), Revisions (middle), 2026 (right).
  The pencil (`&#x270E;`, or an inline SVG if the glyph renders poorly) sits **in the track
  at the middle stop**. *(Builder's call between "in the bar or under it"; in the bar keeps
  the navbar height unchanged.)*
- 2014 and Revisions are real links (`/2014/` and `/`): the peg slides to the clicked stop,
  then the browser navigates. Works without JS as plain links.
- 2026 keeps today's whole routine (struggle, "!", toast, console story), played from the
  *current page's* stop: the peg strains from its resting stop toward 2026, turns into the
  "!" partway there, then springs back to where it started. *(Builder-check call.)*
  Toast and console wording differ per page: on Revisions they say Revisions is current and
  2026 is coming; on 2014 they point to Revisions (the old "site stays in 2014 mode" line
  no longer fits either page).
- Accessibility: a labelled group of two links plus one button, with `aria-current="page"`
  on the active stop. (Today's `role="switch"` no longer fits three states.)
- Both pages opt in to `@view-transition { navigation: auto; }` and give the navbar a
  shared `view-transition-name`, so it stays put while the page body crossfades.

### Batch 1: toggle, page split, bio, headshot

1. Copy today's page to `2014/index.html` (path rewrite, no red-ink class); add the new
   toggle to both pages; hash-pin test; tests cover both pages; `.assetsignore` gains `docs`.
2. Revisions `index.html`:
   - Headshot removed. The intro section is re-laid-out without it.
   - New bio copy in the intro and "In the Past" banner.
   - The existing red-ink layer stays on (`body.red-ink`) and grows to cover the other
     dated copy: the 2014 job-hunt paragraph, Code School / Hack Design links, the
     Twitter bird and old LinkedIn URL in the social row. *How* each is marked (struck,
     replaced, annotated) is decided per item with Jared when the copy arrives.
   - **New sections** that didn't exist in 2014. Each is collapsed by default behind a red
     proofreader's insertion mark (caret, `&#x2041;`) in the margin; clicking it opens the
     section (native `<details>`/`<summary>`, so it works without JS and with the keyboard).
     The section content comes from Jared.

### Batch 2: work grid and the industry-shift moves (Revisions only)

All nine 2014 projects stay in the Revisions grid. New work is added **first, in the
existing format**, and the format is modernized **afterward**, for old and new alike
(Jared: "start by adding the new content quickly, then convert the format").

1. **Work content (2a).** New projects are added exactly as the 2014 ones are built today:
   a Bootstrap grid tile opening a Bootstrap modal with title, client, sidebar facts, body
   copy and a carousel of captioned images. Per project, Jared supplies: title, client,
   sidebar facts, body copy, thumbnail, 3-8 slide images with captions, and whether it's a
   featured (large) tile. New projects go at the top of the grid, ahead of the 2014 nine.
   This ships before steps 2-5.

Steps 2-5 (2b) then convert every project, old and new:

2. **Bento grid** replaces the uniform 3-column Bootstrap grid: CSS Grid with mixed tile
   sizes (1x1, 2x1, 2x2) and `grid-auto-flow: dense`. Size is set per tile with a class.
   Masonry was considered and dropped: it reads as 2014 (the 2014 author's own notes hold
   `jquery.grid-a-licious.js`).
3. **Tile to popup morph.** Popups become native `<dialog>` elements; opening one runs a
   same-document View Transition so the thumbnail grows into the popup's lead image.
   Browsers without View Transitions just open the dialog. Bootstrap `modal.js` is no
   longer loaded by the Revisions page.
4. **Swipe slider.** The carousel becomes a horizontal scroll-snap strip (swipe on touch,
   trackpad scroll, arrow buttons that scroll one slide). Bootstrap `carousel.js` is no
   longer loaded by the Revisions page.
5. **Dark mode** follows the visitor's system setting (`prefers-color-scheme`). Colors move
   to CSS custom properties; the red ink gets a dark-mode shade that keeps its contrast.
   No manual switch.

### Batch 3: red-ink marks (Revisions only)

All are overlays in the red-ink style. Any animation respects `prefers-reduced-motion`
(those visitors see the finished mark). Where a mark needs words, Jared writes them; the
builder ships each mark with placeholder copy clearly flagged for him.

| Mark | Behavior |
|---|---|
| Stet | Red "stet" beside a 2014 claim that still holds; tap shows "still true" / "sort of". |
| AU: queries | Copy-editor questions in the margin ("AU: is 'front-end' still the word?"). |
| Transpose arc | Curved swap mark over two words; hover/tap shows the swapped reading. |
| Circled words | Hand-drawn red loop around a word, with a short note on hover/tap. |
| Numbered margin notes | Small red numbers beside paragraphs, each opening a short 2026 note. |
| Margin dialogue | Note-and-reply exchanges between 2014 Jared and 2026 Jared. |
| Errata slip | Rotated pink slip of corrections pinned to a corner ("Bootstrap 3: retired."). |
| Commit history | Hovering a heading shows the real commit message that shaped it (hand-copied from `git log` into the markup; no build step). |
| Old wording showing through | Earlier wording shows faintly behind a heading on hover. |
| Revision date | Handwritten "rev. 2014" that flips to "rev. 2026" with a live count of days since Revisions went live (a fixed date set when batch 1 merges; reuses `daysSince` from `js/mode-toggle.js` rather than duplicating it). |
| PROOF stamp | Rotated "PROOF, NOT FOR PRINT" rubber stamp with the same days count. |
| Print reveals the proof | Print stylesheet adds crop marks and "do not distribute to 2014". |
| 404 as a cut passage | `404.html` styled as a passage marked "cut for length"; needs `"not_found_handling": "404-page"` in `wrangler.jsonc`. |
| Ink draws itself | Strikes, loops and underlines draw in as they scroll into view (CSS scroll-driven animation; browsers without it show finished marks). |
| Blackout poem | A "Redact" button blacks out most of a paragraph, leaving a found poem. Which words survive is authored, not random. |

Out of this phase: letter grade (may return reframed as a personal look back, not
teacher/student), letter to 2014 me, blank page for visitor notes.
Scrapped: editor notes hidden in the page source.

## Left to the builder

- File layout for new CSS/JS (one stylesheet per batch or per feature), as long as the
  2014 page loads none of it.
- Exact tile-size mix in the bento grid once the project count is known.
- Placement of each red-ink mark on the page.
- Whether jQuery/WOW stay on the Revisions page after batch 2 (drop them only if nothing
  still needs them).

## Shipping

Each batch (and 2a separately from 2b) merges and goes live as soon as it's finished.
Placeholder copy may be live; every placeholder is marked in the source with
`<!-- PLACEHOLDER: ... -->` (or `/* PLACEHOLDER */` in CSS/JS) so one search finds them all.

## Content Jared supplies

Batch 1: new bio copy; the new sections' titles and text; replacement links/handles for
the social row. Batch 2: the per-project kit listed above. Batch 3: the words for stet,
AU:, margin notes/dialogue, errata, transpose pairs, circled-word notes, blackout survivors.
