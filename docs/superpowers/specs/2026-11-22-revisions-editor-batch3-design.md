# Revisions editor, batch 3: Publish, live GitHub work, social row, and a more convincing editor

Status: draft for Jared's review (2026-11-22)
Builds on: `2026-11-22-revisions-editor-design.md` (the draft editor). Everything there stands unless
this document changes it. Branch: continue on `feature/revisions-editor`.

## Intent

The draft editor works, but it still reads like a web page pretending to be an editor. This batch makes
the pretence convincing (the visitor's own OS chrome, a real "Publish" moment, saved drafts, squiggly
pen strikes, edits that happen where the ink is) and widens what a visitor can add: every public repo
on Jared's GitHub becomes a work item they can pick, and the social row gets the same red "+".

Success: a visitor who lands on the page feels they've opened Jared's half-finished draft in a real
editor on their own computer, plays with it for a minute, and presses Publish because it is the most
inviting thing on the screen.

## Goals

1. Rename Compile to **Publish**, styled after editor publish controls (Notion, Medium, WordPress).
2. Publish brings each changed area into view before it animates.
3. Editor windows (photo picker, bio drafts, work picker, social picker, entry gate) wear the
   visitor's OS chrome: Windows or macOS, neutral elsewhere.
4. The work "+" opens a picker of every project, including ones already listed (greyed out).
5. The "work to add" list sits in the right margin when there's room, else below the grid; the red
   arrows stay attached to it.
6. Jared's public GitHub repos become pickable work items with full tiles and pop-ups, from a baked
   snapshot plus a live check for anything newer.
7. Reset becomes a bare link inside the Publish bar.
8. An entry dialog gates the page: "you are editing an unsaved draft", in the voice of famous
   software boilerplate.
9. Red-pen inserts are edited in place: entering edit mode moves nothing.
10. Ink is a truer red.
11. Strikes become squiggles with seeded random variation.
12. Bio versions are presented as "Saved drafts" with timestamp titles and Gmail-style snippets.
13. The social row gains disabled Facebook, Tumblr, Klout and Instagram icons (2026 page AND the 2014
    archive), Twitter becomes disabled on the 2026 page, and a red "+" lets visitors add icons.
14. The "Presently" and "In the future" sections get Jared's red-pen marks like the rest of the page.

## Non-goals

- Linux-specific chrome (Linux, phones and anything unrecognised get a neutral style).
- Opening the real OS file dialog (a site can't fill it with Jared's photos).
- Signing in to GitHub, private repos, or any GitHub data beyond public repo metadata and READMEs.
- Real screenshots of github.com. Repo images are drawn in a GitHub-like style from data.
- Anything a visitor adds leaving their browser. Edits stay in localStorage as before.

## Anti-goals

- The gate dialog becoming an obstacle: every button in it lets you in, and it shows at most once per
  browser session.
- A GitHub outage, rate limit or slow response delaying or breaking the page.
- Live GitHub text (descriptions, READMEs) ever reaching the page as HTML.
- Visitor-supplied social links being anything other than http(s).
- Strikes that change shape on every reload (variation is seeded, so each strike is stable).

## Constraints (carried over)

- Static site, native Web Components in the light DOM, no build step, `node --test` with no deps.
- Every top-level `js/*.js` and `css/*.css` is pure ASCII and parses as a classic script (IIFE,
  `module.exports` under Node for pure pieces).
- Visitor and network text goes in via `textContent` only.
- `prefers-reduced-motion`: no scrolling animation, no cascade; Publish is instant.
- The 2014 archive is hash-pinned (`test/archive.test.js`). Changing it is allowed for item 13 and
  means updating `ARCHIVE_HASH` in the same commit, with the commit message saying it's deliberate.

## Approaches considered

**GitHub data.** (A) a snapshot script baked into the site; (B) fetch live in the browser; (A+B)
both. Jared picked **A+B**: the snapshot ships with the page and a live request adds anything newer.
That forces one change: live repos can't have pre-made PNGs, so repo images are rendered in the
browser from HTML/CSS for snapshot and live repos alike. The snapshot therefore stores data only.

**Squiggles.** (A) generate an SVG path per strike from a seeded random generator; (B) rotate a few
pre-drawn squiggle images. Jared picked **A**: stable per element, varied across elements, redraws
cleanly when text wraps; B stretches visibly on long phrases.

**OS chrome.** One sensible way: detect the OS once at load, put `os-windows` / `os-mac` /
`os-other` on `<html>`, and let CSS theme the windows. Jared agreed.

## Design

### 1. Publish bar (replaces the Compile pill)

```
 draft:      ( * Unsaved draft    Reset    [  Publish  ] )   <- glow breathes on Publish
 published:  ( v Published                 [ Meet me! -> ] )
```

- Floating, bottom right, as today. A rounded bar on the page background colour with a hairline
  border and soft shadow, like an editor toolbar.
- Left: status, quiet grey small text with a dot ("Unsaved draft"). Middle: **Reset**, an unadorned
  text link (underline on hover only). Right: **Publish**, solid button in the ink red, white text.
  The existing breathing glow moves to this button and stops once pressed.
- After publishing: status becomes "Published" with a check, Reset disappears, the button is replaced
  in place by the CTA link (`data-cta-label` / `data-cta-href` as now). Live region says "Published."
- Rename throughout: element `<ink-publish>`, file `js/ink-publish.js`, part contract
  `publish(animate): Promise<void>`, body class `ink-published`. Tests and docs follow.

### 2. Publish brings each change into view

Publish runs as a guided pass down the page, section by section:

1. Group the parts by section (intro, "In the Past" bio, work grid, social row), in page order.
2. For each group: smooth-scroll it into view (skip the scroll if it's already fully visible), wait
   for the scroll to end (`scrollend`, with a ~700 ms timeout fallback), then run that group's
   cascade (STEP_MS 200 between parts, as today), then a short beat (~300 ms) before the next group.
3. After the last group, open the caret-marked sections, mark the page published, scroll the Publish
   bar's CTA into focus if the keyboard pressed Publish.

If the visitor scrolls during the pass, the pass keeps going (no fighting them). Reduced motion: no
scrolling, everything publishes at once. Builder's call: exact easing and timings, as long as the
whole pass stays under about 8 seconds.

### 3. OS chrome for editor windows

- `js/ink-os.js` exports `detectOS(navigatorLike) -> 'windows' | 'mac' | 'other'`, using
  `navigator.userAgentData.platform`, then `navigator.platform`, then the UA string. iPads reporting
  as Mac count as `other` when `maxTouchPoints > 1`. Sets the class on `<html>` before first paint
  (loaded with the other ink scripts; the class only matters once a window opens).
- One shared window frame (`.ink-window`: title bar, body, footer buttons) used by every editor
  window. Themes:
  - **Windows 11:** Segoe UI Variable/Segoe UI, title left-aligned, minimise/maximise/close glyphs on
    the right (close turns red on hover; only close works, the others are decoration and
    `aria-hidden`), 8 px radius, light Mica-style grey, accent-blue default button.
  - **macOS:** system-ui (-apple-system), red/yellow/green traffic lights on the left (only red
    closes), centred title, 10 px radius, translucent white with backdrop blur, blue default button.
  - **Other:** a neutral frame with a plain close button.
- Windows that wear it: photo picker, bio "Saved drafts" panel, work picker, social picker, entry
  gate. The red "+" marks and notes stay in ink: they are Jared's pen, the windows are the software.

### 4. Work picker dialog

- Any red "+" opens one modal `<dialog>` in the OS frame, titled "Add work".
- One list of every work item (the 15 projects and the GitHub repos from section 6, treated alike),
  newest first, each entry showing its shorthand name and a one-line description.
- Entries already on the list are greyed, show a small "on the list" tag with a check, and are
  `aria-disabled="true"` (still focusable, so screen readers hear why). Picking an available entry
  adds it to the end of the list and closes the dialog, focus back to the "+".
- This replaces the per-"+" dropdown and the "Everything is already on the list" dead end.

### 5. Where the work list sits

Jared wants the list **alongside the grid on everything but a phone**. The grid gives up width to
make the margin column when the real margin is too narrow.

- **List column width** `L = clamp(200px, 20vw, 300px)`. List font (Caveat) `clamp(16px, 1.25vw,
  22px)`; title proportionally larger. Caveat averages about 0.38 em per character, so at 16-22 px
  the longest grid shorthand ("fear-of-abandonment", 19 chars) is about 115-160 px; long repo names
  (up to 35 chars) wrap at hyphens within L.
- If the margin right of the container is at least `L + 20px`, the list sits in that true margin and
  the grid is untouched. Otherwise the work section's grid narrows by the shortfall and the list takes
  the freed column.
- Grid columns follow the grid's resulting width, with a minimum tile width of 280 px, capped at 3
  (drop a column rather than squeeze tiles below 280 px).
- Below 576 px of CSS width (a phone), the list flows **below** the grid instead.

Worked out at common widths (Bootstrap 3 containers; tile widths approximate):

| Viewport | Container | Right margin | List L | Grid width | Grid |
|---|---|---|---|---|---|
| 1920 | 1170 | 375 | 300 (true margin) | 1170 | 3 x 390 (unchanged) |
| 1440 | 1170 | 135 | 288 | ~1000 | 3 x ~333 |
| 1280 | 1170 | 55 | 256 | ~950 | 3 x ~316 |
| 1024 | 970 | 27 | 205 | ~770 | 2 x ~385 (already 2 today) |
| 800 | 750 | 25 | 200 | ~555 | 1 x 555 (was 2 x 375) |
| 375 phone | fluid | - | below grid | full | 1 column |

- **Phones need the viewport meta tag (Claude's call):** `index.html` has no
  `<meta name="viewport">`, so phones currently lay the page out at about 980 px and zoom out; the
  "below on phones" rule could never trigger. This batch adds
  `<meta name="viewport" content="width=device-width, initial-scale=1">` to `index.html` (not the
  2014 archive) and checks the whole page at 375 px, since every section's phone layout changes.
- Re-evaluated on resize (ResizeObserver on the section).
- The red arrows from each "+" to the list become one SVG overlay (`.ink-arrows`) drawn from the
  "+" positions to the list's nearest edge: hand-drawn-ish curves using the squiggle generator's
  seeded wobble, with arrowheads at the list. Redrawn whenever the layout changes.

### 6. GitHub repos as work items

**Snapshot.** `tools/github-snapshot.mjs` (Node, run by hand) calls the GitHub REST API for user
`jagp`'s public repos, drops forks, archived repos and anything already in the grid, and for each
keeps: `name`, `description`, `language`, `topics`, `stargazers_count`, `created_at`, `pushed_at`,
`html_url`, and the first ~12 meaningful lines of the README (badges, HTML and blank lines stripped).
It writes `js/github-snapshot.js` (`window.GitHubSnapshot = {...}`; ASCII-escaped, a classic script).

**Dedupe.** Grid items are matched by the GitHub links in their pop-ups plus an explicit alias map
for grid items whose pop-ups don't link a repo (`pfa-img.com` -> `pfa`,
`physicaltherapist-vite-site` -> `pt-framework`, `jagp.me` -> `jagp-revisions`). The same function
runs in the snapshot script and in the browser.

Today that leaves 8: claude-usage-balancer, Executive-Taskmaster-Claude-Harness,
skill-rental-car-quote, cc-remote-control-wakeup, jbot-ai, screeps, test-integrations, hello-world.

**Live check.** On load, one unauthenticated request to
`https://api.github.com/users/jagp/repos?per_page=100&type=owner`, cached in sessionStorage for an
hour. New repos (not in the snapshot, not excluded) join the work items in date order. Any
failure (offline, rate limit, CORS, bad JSON, slow beyond 4 s) is silent: the snapshot stands.
Snapshot entries are never removed by the live result (a deleted repo lingers until the next
snapshot run; acceptable).

**Tiles and pop-ups.** `js/ink-repos.js` builds, for each repo, a grid tile (hidden until published,
like the others, `data-ink-tile="gh-<name>"`) and a Bootstrap pop-up with the same structure as the
existing ones:
- Header: repo name; "Client: Open source". Sidebar: Work "Repository", Year (from `created_at`),
  Skills (language plus up to 3 topics).
- Body: the description (or "No description yet." if empty).
- Carousel, 3 slides, all rendered as HTML/CSS (no images):
  1. **Repo page** - a GitHub-style repo header (owner / name, Public badge, description, language
     dot, stars, "Updated <date>") over the top of the README.
  2. **README** - a terminal-style slide of the README opening, matching the existing terminal stubs.
  3. **Profile** - a GitHub-style profile page (avatar circle with initials, "jagp", a grid of pinned
     repo cards) with this repo's card bolded and outlined.
- Thumbnail: an HTML title card matching the existing `work-*-thumb.png` look (name, one-line
  description, language).
- Live READMEs are fetched from `raw.githubusercontent.com` only when that pop-up first opens (not
  rate-limited like the API); until then slides show the description.
- Every string from GitHub enters via `textContent`.
- **Picks survive a GitHub outage (Claude's call):** when a visitor picks a repo, the store keeps a
  copy of its data (new v1 key `repos`: name, description, language, topics, dates, url), so a repo
  first seen live still rebuilds its tile on a later visit when the live check fails. `ink-grid`
  waits for repo tiles to be built before reading the list.
- **First-class grid items (Jared):** repo tiles are not a separate block. They interleave with the
  15 projects by date, newest first, and the 2014 nine stay at the end as today. Every new-era tile
  gets a `data-date` (YYYY-MM): the 15 from their repo's creation month where they have a repo,
  else Jared's year with month 01 (Claude's call, marked PLACEHOLDER for Jared to correct); repos
  from `created_at`. `orderTiles` sorts by `data-date` instead of markup order.
- Repo pop-ups are marked `<!-- PLACEHOLDER -->`-equivalent in code comments: Jared can promote any
  repo to a hand-written item later.

### 7. Reset

Covered by section 1: a plain link inside the bar. Behaviour unchanged (clear the visitor's edits,
reload to Jared's draft with every edit pending). Builder's call whether to confirm first; default
is no confirmation, matching today.

### 8. Entry gate

- On load (JS only; no-JS visitors see the page as today), a modal `<dialog>` in the OS frame.
- Shown once per browser session (sessionStorage flag, try/catch; if storage fails it shows every
  load, which is fine).
- Every button dismisses it and leaves the page in draft mode. Escape too.
- Copy (Jared's pick, Word's unsaved-changes prompt): title "jagp.me", body "Do you want to save
  changes to jagp-me-FINAL-final-v3(4).html.bak? Your changes will be lost if you don't save them."
  Buttons **Save** / **Don't Save** / **Cancel**, all of which let you in.

### 9. Editing in place

Entering edit mode changes nothing about layout. The insert keeps its exact position (absolutely
positioned above its struck phrase in the intro; inline elsewhere) and size anchor:
- Intro inserts grow to the column width at most and wrap **upward** (they're anchored at their
  bottom edge), so text below never moves. While editing they get a faint paper background so any
  overlap with the line above stays readable.
- Line-kind inserts edit inline where they are; the dashed outline is drawn with `outline` (no box
  change).
- The "The page may shift while editing" rule in the current CSS goes away.

### 10. Ink colour

Move `--ink` from `#ff4b4b` towards true red, target around `#e5222a`. Requirement: at least 4.5:1
contrast on the page's white and at least 3:1 (large-ink sizes) on the dark blue banners (`#084c6e`,
`#0a5c86`). If one value can't satisfy both, use `--ink` for light sections and a lighter
`--ink-on-dark` for dark ones. Builder picks the exact values and reports them.

### 11. Squiggle strikes

- `js/ink-squiggle.js` exports `squigglePath(width, height, seed) -> string` (SVG path `d`),
  deterministic for the same inputs, using a small seeded PRNG (e.g. mulberry32) seeded from a hash
  of the element's id plus a line index. A strike is a loose zig-zag/scribble across the text with
  varying amplitude, wavelength and slight slope; roughly 2-4 passes for short phrases.
- Applies to: `del.ink-strike` (per line box via `getClientRects()` so wrapped strikes follow each
  line), the struck bio block (one squiggle per line of text), the headshot's X (two rough crossing
  strokes), and the arrows in section 5 (gentle wobble, not scribble).
- Drawn as an absolutely positioned inline SVG inside each struck element, `aria-hidden`, stroke
  `var(--ink)`. Redrawn on resize and font load. Struck text stays `<del>` for assistive tech.

### 12. Bio "Saved drafts"

- The panel's title bar reads **Saved drafts** (OS frame). Each version is a row like a Gmail inbox
  line: a bold timestamp title, then a grey snippet of the body.
- Templates carry `data-saved="2026-11-19T23:42"`; the title is formatted with `Intl.DateTimeFormat`
  in the visitor's locale (e.g. "Nov 19, 11:42 PM"). `data-label` stays as an internal name only and
  is no longer shown.
- Snippet: the first ~100 characters of the body after skipping an opening salutation or addressing
  line (a first sentence or line starting with Hi / Hello / Hey / Dear / To: / Greetings / a lone
  name followed by a comma), cut at a word boundary with an ellipsis. Exported as
  `draftSnippet(text) -> string` for tests.
- Typed text still beats a picked draft. When the visitor has typed their own, a top row "Current
  draft (edited)" is shown selected.

### 13. Social row

**Markup, 2026 page** (`section.socialmedia`): GitHub, LinkedIn and email stay live. Twitter, plus new
Facebook, Tumblr, Klout and Instagram, are **disabled**: no link, greyed, `aria-disabled`, a
tooltip (and `title`/visually-hidden text for assistive tech) with the reason:
- Facebook: "Closed 2014, Facebook is bad for you"
- Twitter: "Closed 2017 when I broke free from the politics rage machine"
- Klout: "revenue <- social rank was the worst"
- Tumblr: "RIP Tumblr 8'("
- Instagram: "yawn zzzz"

The row becomes a flexbox with space distributed evenly, so any number of icons fits.

**Draft vs published (Claude's call, following the rest of the page):** these are Jared's edits, so
in the draft they appear as red-pen marks: Twitter's icon struck with a squiggle and its reason as a
small margin note, the four new icons drawn in red ink with a caret as pending inserts. Publish
applies them (the row is an ink part with its own `publish()`, in its own group in section 2). No-JS
visitors see the draft marks, as they do in the intro.

**LinkedIn:** the link is still the 2014 `profile/view?id=73410531` URL; the current URL replaces it
(open question 5).

**2014 archive:** same four disabled icons added with the same tooltips, using inline SVG (the
archive's fontello font has only 4 glyphs). Twitter in the archive stays live, as it was in 2014.
`ARCHIVE_HASH` updated in the same commit.

**Icons:** inline SVGs (single-colour, `currentColor`) for Facebook, Tumblr, Klout, Instagram and the
picker library; existing fontello glyphs stay for the original four.

**Red "+" (2026 draft only):** a red ink "+" at the end of the row opens the **Add a link** window
(OS frame):
- An icon library grid of about 12: Mastodon, Bluesky, Threads, YouTube, TikTok, Twitch, Discord,
  Reddit, Medium, Substack, Dribbble, Behance (plus a generic link icon).
- A URL field (required unless "display disabled" is checked). Only `http:` / `https:` accepted;
  anything else shows an inline error.
- A checkbox **Display disabled** with a small text box beside it, placeholder "Reason:", which keeps
  its space whether or not the box is checked (enabled only when checked).
- **Add** saves to the store (`social` list, new key in the v1 state, normalised on parse); the new
  icon appears in the row in red ink with a caret as a pending insert, removable with a red x.
- On Publish the pending icons drop into the row as normal icons; enabled ones link out
  (`target="_blank" rel="noopener nofollow"`), disabled ones get the reason tooltip.

### 14. Red-pen marks on "Presently" and "In the future"

Both sections are still untouched 2014 text. The "Presently" heading already carries the readonly
insert "In 2014, I was...", which recasts that section as history, so it needs targeted marks, not a
rewrite. All wording below is placeholder for Jared (marked `PLACEHOLDER` in the markup, like the
intro); the mechanics use existing pieces (`ink-edit` line kind, squiggle strikes, margin notes).

- **Presently, Code School paragraph:** the four links stay but each dead or dated one gets a small
  red margin tick and a shared note, e.g. "link rot: Code School closed 2018". Readonly (commentary).
- **Presently, job-hunt paragraph:** "I'm currently looking for full-time employment, as of November
  2014." is struck; an editable line insert above it, e.g. "Not job hunting these days, but always up
  for an interesting project." "Junior Front-End Developer" is struck with an editable word insert,
  e.g. "AI consultant & open-source toolmaker" (matching the intro's role words).
- **In the future banner:** "In the future" is struck with an editable insert "Right now"; the
  subtitle "I'd love to work with you." gets a "stet" (keep) mark like "puzzles". In the paragraph,
  "on social media" is struck with an insert "on GitHub or LinkedIn (the rest are closed, see above)".
- All of these publish like other parts (they're ink-edits, so they join the guided pass in
  section 2 under their own groups).

## Testing

- Node tests for every pure piece: `detectOS`, `squigglePath` (deterministic, bounded to its box),
  `draftSnippet`, repo dedupe/merge (snapshot + live, aliases, forks/archived dropped), social URL
  validation, store normalisation of the new `social` key, the margin-or-below decision function.
- Markup tests: Publish bar contract, social row (disabled icons and reasons), 2014 archive icons,
  saved-draft templates carry `data-saved`.
- Browser checks with the CDP driver as before: each OS class, Publish pass timing and scroll order,
  in-place editing with zero layout shift (compare bounding boxes before and after entering edit
  mode), list placement at 1280 and 1920 widths, GitHub failure path (blocked request).

## Left to the builder

Exact timings and easing, the squiggle's shape parameters, exact red values (reported), window
dimensions, icon artwork, how the arrow overlay chooses its curve, file split beyond the names above.

## Open questions for Jared

1. The red-pen wording for section 14 (Jared is reviewing; placeholders ship until then).
2. Jared's current LinkedIn URL (or drop LinkedIn from the row). Until answered, the 2014 URL stays
   with its PLACEHOLDER comment.
