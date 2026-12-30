# Revisions as an editor: design

Status: draft, awaiting approval. Extends `2026-11-21-revisions-mode-design.md` and replaces
parts of its batch 1 (see "What this changes in the earlier design").

## Intent

The Revisions page (`/`, `index.html`) stops being a snapshot and becomes a small editing app.
The story it tells: Jared opened his 2014 profile in an editor, marked it up in red pen, and
walked away before pressing Compile. The visitor finds that saved draft.

- **Draft (landing state).** The 2014 intro and bio, with Jared's red-pen edits on top: struck
  2014 phrases with his replacements written above them, a red X over the 2014 headshot, and
  shorthand margin notes ("add in DG here", with an arrow) that describe changes without
  showing them.
- **Compile.** A floating button. Pressing it plays the substitutions in place, one by one.
- **Compiled.** The finished 2026 text, with no red ink left. This *is* the 2026 version of the
  intro and bio; there is no other route to it.
- **The visitor as editor.** The visitor can change Jared's *edits* (never the 2014 original),
  then press Compile and get a page built from their choices. They slip into the editor's chair
  in his place. It is a bit of a Mad Lib, on purpose.

The metaphor under it is compilation, the thread of Jared's bio: raw source, marked up, rebuilt
into something new. Here the source is visible, editable, and anyone's.

## Goals

- A visitor understands within seconds that this is a draft mid-edit, and that Compile finishes it.
- Compile is a pleasant, must-click control. If a visitor never presses it, they never see the
  clean version, and that is accepted (Jared's call).
- Visitor edits persist in their own browser, and a Reset puts Jared's draft back.
- The page stays static: hand-written HTML, CSS and JS, no build step, no framework.
- Without JS the page still reads as Jared's marked-up draft.

## Non-goals

- Sharing or publishing visitor edits. Nobody sees anyone else's version.
- Editing anything beyond the named parts below (Mad Lib rule: few, named blanks).
- Moderation. Defacement is an accepted risk; edits stay local to the visitor anyway.
- Batch 2b (bento grid, dialog morph, swipe slider, dark mode). Separate work.
- Link previews (LinkedIn, Slack) showing the compiled text. They will show the draft; accepted.

## Anti-goals

- The 2014 original becoming editable. Struck 2014 text is the record and never changes.
- The draft revealing the finished copy in full before Compile (the notes hint, they don't spell out).
- Red ink pushing the 2014 layout around in the draft (rule kept from `css/red-ink.css`).
- A teacher/student or "gotcha" tone in the interactions.

## Constraints

- Everything in the earlier design's Constraints section still holds, in particular: no charset
  declared, so every file must be pure ASCII (`test/site-files.test.js`); escape non-ASCII as
  entities or `\u` escapes. Visitor-typed text lives only in browser storage, so it is exempt.
- The 2014 page (`2014/index.html`) is hash-pinned and must not change. All of this is Revisions only.
- Tests are plain `node --test` with no dependencies.

## Approaches considered

- **A. One plain script over static markup.** Smallest; same style as `js/mode-toggle.js`.
  All behavior in one growing file, no seams between the parts.
- **B. Native Web Components, no build (chosen).** A's approach organized as custom elements
  that wrap real markup in the light DOM. Clear seams per editable part, still static, still
  readable without JS.
- **C. React/Preact.** Needs a build step or a CDN runtime and moves content into JS, so the page
  paints empty first. Rejected: solves nothing B doesn't, and breaks the no-build rule.

Jared picked **B** ("I've always wanted to use contenteditable").

## The design

### Three layers

Every editable part has three layers, and the code keeps them separate:

1. **Original**: the 2014 text or photo. Static markup, never editable, never stored.
2. **Edit**: Jared's red-pen replacement, as authored in the HTML. The visitor may override it;
   only overrides are stored.
3. **Compiled**: what Compile produces from the current edit layer.

Saving stores only visitor overrides of layer 2. Reset deletes them. Compile reads layer 2
(override if present, else Jared's) and swaps it in for layer 1.

### The editable parts (intro and bio)

The intro returns to its 2014 shape, headshot included, with Jared's marks over it.

| Part | 2014 original (struck) | Jared's edit (red pen) | Visitor can |
|---|---|---|---|
| Headshot | 2014 photo, red X over it | his chosen 2026 photo | open a fake file picker and choose another of Jared's photos |
| Role word 1 | full stack developer | AI consultant | type anything |
| Role word 2 | writer | full stack developer | type anything |
| Role word 3 | digital media (specialist) | open-source toolmaker | type anything |
| Intro line 2 | minimal, responsive designs which put content first | engineering systems which allow people to transform their own lives | type anything |
| Intro line 3, verb | love | enjoy | type anything |
| Intro line 3, "puzzles" | (kept) | double underline plus a red "keep" (stet) mark; not editable | nothing |
| Intro line 3, ending | bringing technology to life | (...) ending still to come from Jared | type anything |
| "In the Past" subtitle | created / content | compiled / sources (fixed strikes, not editable) | nothing |
| Bio ("In the Past") | the 2014 paragraphs | a shorthand margin note with an arrow ("add in DG here") | open the bio editor |

Line 3 is two `<ink-edit>` parts plus a stet mark; "problem solving, and" is unchanged 2014
text. The subtitle strikes are plain red ink that Compile resolves like the rest, but the visitor
cannot edit them. *(Builder-check calls.)*

**Placeholder copy.** The "Jared's edit" column is the red-pen text of the incoming revision:
what the visitor sees penned over the 2014 lines in the draft, and what Compile writes in.
Where it differs from what's live in `index.html` today (batch 1's "Over 8 years..." and
"These days my idea of fun..." lines), the table wins; the batch 1 lines leave the page. The
role words keep batch 1's copy. Batch 1's
two "In the Past" paragraphs are raw material for the bio variants, not a variant themselves:
every variant must fit the space the 2014 paragraphs take up. Anything not final is marked
PLACEHOLDER (see Content Jared supplies).

**Role words and intro lines (`<ink-edit>`).** Wraps one `<del>` (original) and one `<ins>`
(Jared's edit). Clicking the red `<ins>` text makes it editable in place: a cursor appears, still
in red handwriting. Only the `<ins>` is ever editable. One field per role word.

**Long edits and layout** *(builder-check call)*. In the draft, ink still never moves the
2014 text. A long edit (intro line 2) may wrap across the margin and the space between lines,
instead of the single `nowrap` line `css/red-ink.css` uses for short inserts; on phones it wraps
above the struck phrase. While a visitor is actively editing a field, the page *may* reflow to
fit it (editing is deliberate, so motion is expected); it settles back when editing ends.

**Bio (`<ink-choice>`).** The 2014 "In the Past" paragraphs stay, struck as a block. Jared's red
margin note is the edit. Clicking the note opens the bio editor: a free-text area with a
blinking cursor, and above it a strip of 3-4 prewritten bios (open-source community, recruiter,
consulting client, and maybe one more). Picking one fills the area; the visitor can then type
over it. Jared's own pick is the default. The editor is a floating panel anchored over the struck bio
block (a non-modal popover), so opening it never pushes the page down *(builder-check call)*.
The new bio is *drastically shorter* than today's
two paragraphs: it should sit in the space the 2014 copy occupies, so the compiled page looks
like the 2014 design.

**Headshot (`<ink-photo>`).** The 2014 photo with a red X across it. Clicking it opens a
simulated "choose a file" dialog (a `<dialog>`): an explorer-style window whose folder holds
Jared's photos as "versions of himself" (professional = his pick, funny, college, engineering,
etc.). It is generic in look, not a copy of any real OS dialog. Choosing a photo makes it the
pending replacement; nothing visible changes until Compile.

**Compile and Reset (`<ink-compile>`).** A floating button on the right edge, always in reach.
Pressing it:
- asks each part for its current edit,
- plays the substitutions one at a time in reading order (headshot, role words, lines, bio):
  the strike completes, the original collapses away, the red text settles into the line and
  turns into the page's normal type,
- ends on the clean page.

**After Compile** the page has transformed, and the Compile button itself becomes a call to
action, in place: for example "Sign up for the JAGP newsletter!" (to a newsletter signup page)
or "Meet me!" (to a contact page). The intro's existing "Meet Me" button stays where it is.
Compile is one-way: there is no "back to draft" toggle. Neither destination page exists yet;
the builder ships the CTA with a PLACEHOLDER label and link until Jared picks one.

**Reset** (a secondary control, available in the draft and after Compile) deletes the visitor's
overrides and returns the page to its original state: Jared's draft with every edit pending.
It never goes to a mark-free 2014 page (that is the 2014 stop's job).

**Scope of Compile** *(Claude's call, open to Jared's correction)*: Compile works like "accept
all changes" in a word processor. Every change mark on the Revisions page resolves, including
the "Presently / In 2014, I was..." heading, the "Since 2014" caret section (it opens in place
and the caret goes) and, later, any batch 3 strike or insert. Pure
commentary (batch 3's queries, margin notes and dialogue) disappears with them, since a
compiled page carries no notes. Each batch 3 mark therefore needs a defined compiled state.

**After Compile** the clean page shows each changed spot with a faint squiggly underline, like a
word processor marking changed text *(builder's call to keep or drop once seen; Jared said
"or maybe")*. Hovering or focusing a changed spot does nothing else.

### The work grid (`<ink-grid>`)

**Draft.** The grid shows only the 2014 nine tiles. A big red **+** sits above each of the three
columns, with red arrows linking them. To the right, a handwritten list titled **"work to add"**
holds Jared's shorthand for each new project ("gitflow-regulator", "TUI dashboard", "DGFW",
"PT site", ...): his 15 batch 2a projects.

**Editing.** Free text is impossible here (a typed phrase can't become a real tile), so the edit
layer is a set of project ids, edited by picking:
- Clicking any **+** opens a menu of the 15 projects not already on the list. Picking one adds
  its shorthand to the list in red pen.
- A visitor can strike any item off the list, Jared's included.
- The menu offers **only Jared's 15**. The projects he left out of batch 2a are not included
  (Jared: simplicity).
- The three **+** marks are visual; they all open the same menu. Compile places tiles newest
  first (the batch 2a order) regardless of which one was used *(builder-check call)*.

**Compile** reveals the listed projects' tiles above the 2014 nine, in batch 2a order. The 15
tiles and their modals already exist in `index.html`; Compile shows, hides and orders existing
markup and never builds a tile at runtime. Without JS, the draft shows the list and marks, and
the new tiles stay hidden.

### Persistence

- One `localStorage` entry (e.g. `jagp-revisions-edits`), a versioned JSON object of overrides
  keyed by each part's id, plus the chosen bio option and photo id. Every read and write is
  wrapped in try/catch; the page works with storage blocked (edits then last only for the visit).
- Edits save as the visitor types (debounced).
- **On reload the page opens as the draft again**, with the visitor's overrides showing in red,
  not compiled. Compile stays the payoff on every visit. *(Builder-check call; see below.)*

### Without JS

The components wrap real markup, so the draft renders fully from HTML: strikes, red edits, X over
the photo, margin note. Nothing is editable, and the Compile button is not shown (it only appears
once its element is defined).

### Accessibility and motion

- Each editable spot is a real focusable control with an accessible name ("Edit: replacement for
  'writer'"). Enter or Escape ends editing in single-line fields; Enter never inserts a line break
  there. The bio editor and photo dialog are focus-managed (`<dialog>` handles focus trap and Esc).
- Struck text stays exposed to screen readers as deleted (`<del>`), edits as inserted (`<ins>`).
- `prefers-reduced-motion`: Compile applies all substitutions at once, no animation.
- Compile announces completion through a polite live region.

### Safety

Visitor text is only ever written with `textContent` (never `innerHTML`), and pasted content is
plain text only (`contenteditable="plaintext-only"`). Each field has a length cap (role word ~40
characters, line ~120, bio ~1,200).

### What this changes in the earlier design

- Batch 1 removed the headshot and replaced the intro and "In the Past" copy outright. Both
  return to the 2014 text as the struck original; the batch 1 copy becomes the source for
  Jared's red-pen edits and the default compiled result.
- The "Since 2014" caret section and the "Presently / In 2014, I was..." heading are untouched.
- The three-stop toggle is unchanged. The pencil stop is this page; the 2026 stop stays a tease.

## Left to the builder

- File layout (e.g. `js/ink/*.js` per component plus a shared store, `css/ink-editor.css`), as
  long as the 2014 page loads none of it and each file is ASCII.
- Whether the store logic is a plain module that `node --test` can import directly.
- Exact animation timing and easing, within "one by one, pleasant, under ~3 seconds total".
- The Compile button's look, within "must-click" and the red-ink visual language.
- Exact length caps.

## Content Jared supplies

1. Final red-pen edits for the three role words and the two intro lines (placeholders above).
2. The ending of "I enjoy puzzles, problem solving, and (...)" (Claude offered 2-3 drafts).
3. The margin note wording for the bio ("add in DG here" and anything else).
4. 3-4 bio variants, each about the length of the 2014 "In the Past" copy (Claude can draft from
   the identity-refresh KB).
5. 4 or so headshots (professional already exists; funny, college, engineering, ...), with a
   file name for each to show in the fake picker.

6. Shorthand names for the 15 projects on the "work to add" list.

Until these arrive, the builder ships placeholders marked `<!-- PLACEHOLDER: ... -->`.

7. The post-Compile call to action: which one (newsletter signup or "Meet me!" contact), and
   the page it leads to (neither exists yet).
