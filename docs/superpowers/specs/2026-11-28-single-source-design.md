# One source of revisions, two pages: Collaborative Revision and Refreshed for 2026

Status: draft v3, 2026-11-28 (v1 and v2 reviewed by the Fable verifier: CHANGES REQUIRED both
times; every finding is answered below, marked v1/v2). Branch `feature/attention-cursor`. Supersedes the "Addresses" and "Refreshed
for 2026" sections of `2026-11-28-three-modes-design.md`; its chooser and slider sections stand,
with the addresses below. Its plan (`plans/2026-11-28-three-modes.md`) is superseded.

Review loop (Jared, 2026-11-28): every stage goes to a Fable-model verifier for a
counter-perspective; its issues are fixed and it reviews again, until it approves a shippable
release.

## Intent

Jared: "capture a static version of the 2026 site to be rendered in the event of a JS fail. Then
refactor the revisions page and the 2026 version pages to ingest the content from a new data
source containing structured representations of the revisions (and therefore compile-able to the
final end state) so that both work off the same set of edits/content so a change to one is
reflected in both."

## Goals

1. **One data source**, `content/revisions.js`: every revision as structured data.
2. **One template**, `src/page.html`: today's page with each revision replaced by a marker.
3. **A compiler**, `tools/build-pages.js` (`npm run build`), writing from template + data:
   - `index.html`, **Refreshed for 2026**, the home page: every revision applied, no ink, no
     editor; content readable with JavaScript off (see "No-JS" for the one exception's fix).
   - `2014to2026.html`, **Collaborative Revision**: the marked-up draft the editor parts read today.
4. **One renderer for the finished state** (v1 blocker 2): `js/ink-final.js`, pure functions that
   return the finished HTML for each kind. The compiler calls them for `index.html`; each editor
   part's `publish()` calls the same function with the visitor's current values. So what Publish
   produces for Jared's defaults is, by construction, what the 2026 page shows, apart from one
   documented difference: Publish adds `class="ink-changed"` (its wavy "this changed" underline,
   `css/ink-editor.css:138`) and the 2026 page does not.
   The renderer's contract (v2 minor): it escapes plain text (`& < > "`) and writes every
   non-ASCII character as a numeric entity (`&#8217;`), since the pages declare no charset.
   One exception, stated (v2 minor): the grid. Publish un-hides figures that are already in the
   page (`js/ink-grid.js` ~398), while the compiler emits only the listed figures; both use the
   same ordering rule (`orderTiles`, already shared and tested). The revisions page still emits
   all 15 tiles, hidden, because visitors add from them.
5. **Freshness is tested**: a test compiles in memory and compares with both committed pages
   (CRLF-normalised, as `test/archive.test.js` does), so a data edit can't ship half-applied.

## Addresses

| Mode | File | Address | Slider stop |
|---|---|---|---|
| Wayback (2014) | `2014/index.html` (frozen) | `/2014/` | left pole |
| Collaborative Revision | `2014to2026.html` | `/2014to2026` | center, the pen |
| Refreshed for 2026 | `index.html` | `/` | right pole |

- Why a separate file (v1 overstated "a static host can't"): client-side modes were possible (the
  three-modes design did it), but a 2026 page that works with JS off has to be its own finished
  file. A root-level file (not a folder) keeps every relative path working unchanged.
- Cloudflare (verified by the reviewer): `html_handling: "auto-trailing-slash"` is the default and
  serves `/2014to2026` from `2014to2026.html` (`.html` and trailing-slash forms redirect to it).
  Pinned explicitly in `wrangler.jsonc` so a default change can't break it.
- In-page links to the revisions page use the extensionless `2014to2026`. `tools/serve.py` serves
  an extensionless path from its `.html` file (like Cloudflare), and `test/site-files.test.js`
  resolves extensionless page links the same way.
- `/?2014to2026` (Jared's first address; never shipped) forwards with `location.replace`, keeping
  any hash. With JS off it shows 2026: accepted.
- **Open item for Jared:** the move from `/?2014to2026` to `/2014to2026` was Claude's call
  while Jared was away (he asked for the verifier loop rather than answering). He confirms or
  reverses it when he reviews; a verifier's approval is not his sign-off.

## Styles: a shared "finished" stylesheet (v1 blocker 1)

The finished look of the edited parts lives today in editor stylesheets: the social flex row and
`.social-svg`, the disabled icons and their tooltips (`css/ink-editor.css` ~578-661), the inserted
section (`css/revisions.css` 17-47). These rules move to a new `css/finished.css`, loaded by both
pages; `css/ink-editor.css` and `css/revisions.css` keep only draft-time rules and stay
revisions-only. Rule: anything visible on the 2026 page is styled by `css/finished.css` or the
2014 stylesheets, never by an editor stylesheet.

## The data (`content/revisions.js`)

A CommonJS module (commented) exporting `{ revisions: { <id>: entry }, tiles: [ ... ] }`.
Revised values are **plain text** (the renderer escapes them), matching Publish, which inserts
visitor text with `textContent`. Originals (the 2014 side) are HTML fragments, since the 2014 copy
has markup in it (bold, links).

| kind | fields | draft (`2014to2026.html`) | final (`js/ink-final.js`) |
|---|---|---|---|
| `edit` | `style: 'word'\|'line'`, `original` (HTML), `revised` (text), `readonly?` | `<ink-edit>` with `<del>`/`<ins>` | the revised text |
| `stet` | `text` | `<span class="ink-stet">` | the text |
| `choice` | `original` (HTML paragraphs), `options` (key, label, saved, paragraphs as text, one `default`) | `<ink-choice>` as today | the default option's paragraphs |
| `photo` | `original {src, alt}`, `options` (key, src, filename, one `default`) | `<ink-photo>` as today | `<img>` of the default, `alt="Jared Parmenter"` (as Publish) |
| `grid` | `list` (tile ids, Jared's order) | the list and + marks | the listed tiles, newest first |
| `social` | `items` (network, state `kept`\|`struck`\|`added`, reason, label, icon, href?) | the row as today | the row as Publish leaves it (`disabledIcon` markup for struck/added) |
| `insert` | `summary`, `body` (HTML) | `<details class="revision-insert">` | the section, no caret |

- **Notes** (margin commentary: "new picture", "work to add", the bio's note) are not a kind:
  they are draft-only text in the template, inside a draft fence (v1: over-built). `finalTag` is
  dropped (no use today).
- **Tiles** (v1 important 5): the 15 new work tiles' data (id, date, shorthand, thumb, alt, modal
  id) move into `tiles`; the compiler emits both the `<figure>`s and the list. The tile copies in
  `index.html` and `NEW_PROJECTS` in `test/helpers.js` go: tests read the data. The 2026 page emits
  only the listed tiles; their modals stay in the template (unlisted tiles' modals are inert there,
  noted as Minor, not fixed now).
- **Drafted copy** (v1 important 4): no placeholder may reach the home page. Three exist:
  - line 3's ending "(...)",
  - the "Since 2014" section ("Coming in the next revision"),
  - the site modal's "a 2026 edition still in the works".
  Claude drafts real copy for each, from the bio and the site's own history, each flagged
  `drafted: 'claude'` in the data so Jared can find and rewrite them. Every build prints the
  drafted entries (v2 minor), so they are seen at each release until Jared rewrites them. A test fails if the final page
  contains "(...)", "PLACEHOLDER", "Coming in the next revision" or "still in the works". The
  site modal's sentence is not a revision (v2 important 2: an `edit` would put red ink inside a
  modal): it becomes one neutral sentence in the template, true on both pages, describing the three
  editions without saying which one the reader is on.

## The template and the compiler

- Markers: `<rev id="role-1"></rev>`; every marker has an entry and every entry a marker (tested).
- Fences: `<!-- @draft -->...<!-- @end -->` (revisions page only: editor scripts and styles,
  notes, the Publish bar, `body class="red-ink"`) and `<!-- @final -->...<!-- @end -->` (2026 only).
- Page fields (v1 minor): `{{stop}}` (data-stop), `{{title}}`, and the slider's `aria-current`
  set per stop by the compiler, not one placeholder.
- `compile(template, data) -> { draft, final }` is pure and exported; the CLI writes the files,
  each starting with a "generated by tools/build-pages.js, do not edit" comment.
- First build check (v2 minor): a one-off test asserts, part by part, that each compiled draft
  fragment equals that part's markup in today's `index.html` (HTML comments and whitespace
  between tags ignored). It is deleted once the new pages are committed and the freshness test
  takes over.

## SEO (v1 important 9)

- `index.html`: title "Jared Parmenter | Portfolio", a meta description, canonical
  `https://jagp.me/`.
- `2014to2026.html`: title "Jared Parmenter | 2014 to 2027, revised", canonical to
  `https://jagp.me/` (absolute, v2 minor).

## No-JS (v1 blocker 3)

The project modals need Bootstrap's jQuery. Fix: each tile's link already targets its modal's id
(`href="#jagp-revisions-info"`); `css/finished.css` adds a `:target` fallback that shows the modal
and a close link. It applies unless `html.modals-ready` is set, and that class is set by a
one-line script placed after the Bootstrap scripts, only if `window.jQuery && jQuery.fn.modal`
exists (v2 important 1: this covers jQuery failing to load from its CDN, the likeliest "JS fail",
not only JS being off). The fallback also undoes Bootstrap's `.fade` opacity and the
`.modal.fade .modal-dialog` transform. With Bootstrap working, its handler calls
`preventDefault` on the tile links (`bower_components/bootstrap/js/modal.js` ~269), so the hash
never changes and nothing conflicts.

Third-party scripts (v2 minor): the jQuery chain (jQuery, Bootstrap's modal and carousel,
animatescroll, `min/portfolio-min.js`) gets `defer`, which keeps their order, if no inline script
needs jQuery while the page parses (the builder checks); Typekit stays as the 2014 page loads it
(accepted: its `Typekit.load()` call is synchronous by design).

## Publishing safety (v1 important 6, 7)

- `.assetsignore` gains `src` and `content` (`tools` and `test` are already listed).
- The tests are the gate. `wrangler.jsonc` gains `"build": { "command": "npm test" }` (v2
  important 4; Cloudflare's custom-builds docs: the command "will be run as part of `wrangler dev`
  and `npx wrangler deploy`"). The docs don't say a failing command stops the deploy or that it
  runs for an assets-only Worker, so the builder verifies both with `npx wrangler deploy
  --dry-run` and a deliberately failing command; if either doesn't hold, the line is removed and
  the gap noted for Jared. The gitflow release steps run `npm test` too.

## The 2026 page's behaviour (restored, v2 important 3)

- Loads: the 2014 stylesheets, `css/mode-toggle.css`, `css/mode-chooser.css`, `css/finished.css`; the
  2014 scripts (Typekit, the jQuery chain, the REM polyfill), Google Analytics, `js/mode-toggle.js`,
  `js/mode-chooser.js`. Not loaded: the pen font, every `js/ink-*.js` editor part, `css/red-ink.css`,
  `css/ink-editor.css`, `css/revisions.css`, `css/ink-window.css`, `css/ink-reveal.css`.
- Shows Jared's revisions only: it is compiled from his data and never reads a visitor's edits.
- A floating "Meet me!" link to `#contact`, fixed at the bottom right where the Publish bar sits on
  the revisions page, styled like the finished bar's call to action (in `css/finished.css`).
- The chooser appears on arrival, as on the revisions page (three-modes design).

## Non-goals

- No server; no sending of visitors' edits anywhere, and no wording implying it.
- The 2014 archive is not generated; its `ARCHIVE_HASH` changes only for the slider links (the
  hash doesn't cover the shared `../js/mode-toggle.js`: noted).
- No dependencies: plain Node.

## Constraints

- No layout change to the 2014 text on the revisions page.
- Pages declare no charset: ASCII checks extend to `content/` and `tools/` (v1 minor).
- Comment code thoroughly; tiny commits; `node --test`, no DOM.
- Test churn is real (v1 minor): the seven test files and `PAGES` that name `index.html` are
  retargeted per page, by intent (draft markup tests -> `2014to2026.html`; finished-page tests ->
  `index.html`).

## Left to the builder

Field names within the table above, the string-walking approach, the floating "Meet me!" link's
styling (a static copy of the finished Publish call to action), and the `:target` modal styling.
