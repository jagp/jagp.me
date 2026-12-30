# Changelog

## 1.4.0 — unreleased

### Added

- 'contact me directly' opens a real contact form, sent through Resend
- picked projects say 'Selected' over their artwork, Details sits on the title line, the grid starts centred, and the photo's note comes before its X
- hello-world and test-integrations are never work items; the GitHub snapshot is refreshed from the live profile
- struck draft blocks are selected and struck a paragraph at a time; 'Ancient history!!!'; larger margin drafts
- each margin draft paragraph lines up with the struck paragraph it answers; the note's arrow points back up at the old text
- the attention cursor reads and marks the whole page, with a pointer when it's off screen
- the editing presence sits right-aligned just above the Publish bar
- the editing presence floats just below the header, drops in, and pulses live
- the revisions header says "You are currently editing this document", Notion-style
- the work picker offers the grid's own squares, and a pick goes where its + is
- a wider, balanced intro column, so the revised lines stop breaking awkwardly
- the reveal ticks Jared's name with a small double check, and writes a third faster
- the draft keeps the X'd-out 2014 photo until Publish; its note reads "<-- Needs current headshot"
- after Publish the changed-text underlines are off, behind a "What's changed?" toggle
- the reveal runs 50% faster through one TEMPO knob
- an arrival chooser of the three modes replaces the save-changes prompt
- the slider's three stops are three real pages
- the revisions page lives at /2014to2026; deploys run the tests
- the 2026 page stands alone; pop-ups work without jQuery
- the 2026 home page and the revisions page, both built from the data
- compile one template and the revisions data into two pages
- every revision as structured data
- one renderer for the finished state of every revision
- social accounts to add are written words; the project picker says what it's for
- pen-written '<-- new photo' note, a quicker X, selection held through the writing
- write the red handwriting stroke by stroke, like a pen
- the attention cursor slows to reading pace and selects each phrase before striking it
- trial an attention cursor that reads the intro and makes the marks as it goes
- a bigger Publish button that wiggles for attention every few seconds
- tape the picked photo over the old one, askew, instead of waiting for Publish
- real headshots in the photo picker, and a 'new picture' note on the X
- brace arrow, flush list title, longer picker descriptions, half the work listed
- Presently rewritten as three saved drafts
- drafts preview until confirmed, and the chosen one shows beside the struck text
- clicking the struck text opens its edit
- slash struck paragraphs, single line through struck sentences
- red-pen marks on Presently and In the future
- closed social accounts on the 2014 archive
- social row with disabled accounts and an add-a-link picker
- squiggle-strike a whole icon box (.ink-strike-box)
- store visitor social links, http(s) only
- work list alongside the grid, below it on phones
- work picker dialog with listed items greyed out
- GitHub repos as first-class work items
- GitHub repo snapshot and date-ordered work items
- unsaved-draft gate on arrival
- Publish bar with a guided pass down the page
- bio versions shown as saved drafts with snippets
- editor windows wear the visitor's OS chrome
- truer red ink and seeded squiggle strikes
- Compile button, call to action and reset
- work-to-add list and picker on the revisions grid
- headshot picker over the 2014 photo
- bio editor with Jared's prewritten versions
- editable red-pen edits in the revisions intro
- edit store for the revisions draft editor
- 15 new projects at the top of the revisions work grid
- placeholder images for the 15 new work-grid projects
- new bio for the revisions intro and In the Past
- revisions page drops the headshot and gains caret-marked sections
- keep the header in place across the page switch
- three-stop edition toggle (2014 / revisions / 2026)
- per-page wording for the 2026 toast and console story
- freeze the 2014 page at /2014/ with its own stylesheets

### Fixed

- after Publish, each section's red ink goes as that section publishes
- the work grid wraps as a flex row, so no tile leaves holes
- the section outlines are margin notes, not drafts; the drafts window and the 2026 page get written copy again
- the editing presence hangs from the header bar and slides in and out with it
- the work picker lists the selected works first, in the list's order, so it matches 'work to add'
- the reveal skips a closed section's hidden text; the work list is written item by item, each x with its name; twice as fast while off screen
- the name's double check never adds a sideways scroll on narrow screens
- the reveal opens on the plain 2014 page, then pauses before the first mark
- the pen never measures an undrawn note, so handwriting no longer lands a line high
- find a pop-up by id, so an odd hash (#2014) can't stop the pop-up flag
- a pop-up opened by its address is handed to Bootstrap
- the final review's minors
- the pen also checks the note's own font stack names its font first
- keep unconfirmed typing in the drafts window; Presently subtitle insert stays in its column; struck links don't navigate
- In the future edits squeeze into the existing space
- keep social tooltips on screen on phones; picker focuses the checked icon
- finish publishing even if one part fails
- clean saved repos like live ones; never cache a failed GitHub request
- clear the arrow layer's size when the work list moves below
- mark disabled social icons aria-disabled
- keep intro insert specificity; Presently/future inserts in-flow on phones
- edit red-pen inserts in place without moving the page
- focus, paste, IME and ARIA issues from the final review
- hold the header after a switch without a blink, and survive blocked storage
- toggle links respect modifier clicks, Back, and keep the header shown

## 1.3.0 — 2026-11-14

### Added

- Google Analytics 4 tracking (G-L3YDQWWWTS)

### Fixed

- Removed the retired Universal Analytics tag (UA-23040358-1)
