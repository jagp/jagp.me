# Revisions editor, batch 4: readable marks, drafts on the page, Presently rewritten

Status: agreed in conversation 2026-11-22 (Jared said "begin the remainder of the build").
Builds on the batch 3 spec (`2026-11-22-revisions-editor-batch3-design.md`).

## Intent

The page should read like a real marked-up manuscript: the 2014 text stays legible under the
marks, the red pen squeezes into the space the 2014 layout already has, and a visitor sees the
draft they chose on the page, not only after Publish.

## Goals (Jared's asks)

1. **Drafts picker (In the Past, and now Presently):** clicking a draft only previews it; a
   **Use this draft** button confirms. The chosen text then shows on the page in red handwriting
   beside the struck paragraphs.
2. **Lighter cross-outs:** single words keep the multi-pass scribble. A struck sentence gets one
   light squiggle. A struck paragraph that a draft replaces gets one diagonal slash ("half an X")
   across the paragraph, one per paragraph.
3. **Click either layer to edit:** clicking the struck 2014 text opens editing too (ink-edit:
   starts editing the insert; ink-choice: opens the drafts window).
4. **Work list:** the "work to add" heading sits flush with the top of the work grid.
5. **Arrow:** one red line instead of separate arrows, like `}-->`: it runs from one + to the
   next, then sweeps over to the "work to add" text.
6. **Work picker:** about double the description text visible per item. The default list holds
   about half the 15 projects, an intelligent subset.
7. **Presently:** the whole body struck (one slash per paragraph) and replaced by 3 drafts for
   different audiences, like In the Past. Jared's notes inform the drafts: summarize recent
   consulting work briefly; "web development, search engine optimization, and (a phrase for DG +
   freelance)"; "2010-2014" -> "2010-2026"; a drafted ending for "Are you interested in...". The
   other drafts are written from his real info (identity-refresh wiki).
8. **Revisions never move the original text** (paper markup): inserts squeeze into existing
   space. Exception kept on purpose: the intro's opened-up spacing (Jared: there was unused
   vertical space anyway).

## Non-goals

- No change to the intro's double spacing, the social row, the gate, or Publish's guided pass.
- No new sections.

## Decisions

- **In the Past:** subheadline edits stay as they are; each of the two 2014 paragraphs gets its
  own slash; the bio drafts stay one editable text with a paragraph break baked in (a visitor may
  delete it in the edit window).
- **Where the chosen draft shows (Claude's call):** desktop/tablet: the empty right margin beside
  the struck paragraphs, in red handwriting. Phones (no margin): just below the struck block, the
  one place the page grows, because there is nowhere else to write.
- **Presently heading (Claude's call):** with the body now about today, the "In 2014, I was..."
  insert no longer fits; the heading returns to plain "Presently" and the subtitle ("I'm polishing
  my web design and development skills.") gets a red-pen word/line edit instead.
- **Batch 3 Presently edits removed:** job-hunt, job-title and the Code School link-rot note go
  with the old text (the block strike replaces them).
- **In the future:** keeps "Right now", the stet and the social-line edit, but the paragraph gets
  no extra spacing; the insert fits in the gap above its line.
- **Default work list (Claude's call), 8 of 15:** this site, curriculum suite, interface layer,
  omnilog, truename, gitflow-regulator, DGFW, PFA theme (client work plus the flagship tools).

## Approaches

- Reuse `<ink-choice>` for Presently (chosen): one component, same picker, same store key shape
  (`choice.now`, `text.now`; the id is "now"). A second bespoke component was rejected (duplication).
- Slash as a new squiggle style drawn per paragraph by `js/ink-squiggle.js` (chosen) versus a
  CSS background gradient (rejected: no hand-drawn wobble, does not match the other marks).

## Left to the builder

Exact slash curvature and opacity, the handwriting size in the margin, the confirm button's label
and placement inside the existing OS frame, the arrow's curve.
