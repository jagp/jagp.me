/* <ink-choice>: the bio, struck as a block, with Jared's versions offered as "Saved drafts".
 *
 * Spec: docs/superpowers/specs/2026-11-22-revisions-editor-design.md ("Bio") and the batch 3 spec
 * (section 12, "Saved drafts").
 * Markup (index.html "In the Past"), which is also what visitors without JS see:
 *     <ink-choice id="bio">
 *         <del class="ink-strike-block"><p>2014...</p></del>                         layer 1: the 2014 paragraphs
 *         <ins class="ink-note">add in DG here</ins>                                 Jared's margin note (commentary)
 *         <template data-option="open-source" data-label="Open source" data-saved="2026-11-19T23:42" data-default>
 *             <p>...</p>
 *         </template>
 *         ...
 *     </ink-choice>
 * data-label is an internal name only (who that version is for); visitors see each version as a
 * saved draft: its data-saved time as the title, and the start of its text as a grey snippet,
 * the way a mail client lists drafts.
 * The bio text (layer 2) is, in order of preference:
 *   the visitor's typed text (store text.bio) > the version they picked (choice.bio) > the data-default one.
 *
 * What it does:
 *   1. the margin note becomes a button; activating it (or clicking the struck block) opens a small window (js/ink-os.js frame,
 *      shown in place, laid OVER the struck block so the page never shifts): the list of saved
 *      drafts above a plain-text editing area
 *   2. picking a draft only PREVIEWS it in the area; typing edits the preview, and a "Current
 *      draft (edited)" row appears at the top of the list. Nothing is saved until "Use this draft"
 *      (batch 4): that saves the previewed draft (or the typed text), shows it on the page in red
 *      handwriting beside the struck block (div.ink-choice-current), and closes the window
 *   3. Cancel, Escape, the window's close control, or a click outside closes it WITHOUT saving
 *      (Escape and Cancel return focus to the note)
 *   4. publish(animate) -> the struck block and the note go, the bio's paragraphs take their place */
(function () {
    'use strict';

    /* --- Pure pieces (also tested under Node: test/ink-choice.test.js) ------------------------ */

    /* A mail-client style preview of a draft's text:
     *   1. drop an opening that only addresses the reader: "Hi there," / "Dear reader," /
     *      "To: anyone" / a lone "Sam," line (whatever follows it on the line is kept)
     *   2. join everything onto one line
     *   3. if it's longer than `max`, cut at the last whole word and add an ellipsis */
    function draftSnippet(text, max) {
        max = max || 100;
        var body = String(text)
            .replace(/^\s*(?:(?:hi|hello|hey|dear|greetings)\b[^,\n!:]*[,!:]?|to:[^\n]*|[A-Z][a-z]+,[ \t]*\n)\s*/i, '')   // 1.
            .replace(/\s+/g, ' ').trim();                                                                               // 2.
        if (body.length <= max) return body;
        var cut = body.slice(0, max);                                                                                   // 3.
        var lastSpace = cut.lastIndexOf(' ');
        return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.]+$/, '') + '\u2026';
    }

    /* "2026-11-19T23:42" -> "Nov 19, 11:42 PM" (in the visitor's own locale and clock). */
    function formatSaved(iso, locale) {
        return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
            .format(new Date(iso));
    }

    /* A draft's text -> its paragraphs: split at blank lines, trimmed, empty ones dropped
       (a single line break stays inside its paragraph). */
    function splitParagraphs(text) {
        return String(text).split(/\n\s*\n/).map(function (part) { return part.trim(); }).filter(Boolean);
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { draftSnippet: draftSnippet, formatSaved: formatSaved, splitParagraphs: splitParagraphs };   // Node: pure pieces only
        return;
    }

    /* --- The element -------------------------------------------------------------------------- */

    var InkStore = window.InkStore;
    var play = window.InkEdit.play;                      // js/ink-edit.js: run an animation, resolve when done
    var TYPED = '';                                      // the list's key for the visitor's own typed draft

    /* A template's paragraphs as plain text, one blank line between them. */
    function templateText(template) {
        return Array.prototype.map.call(template.content.querySelectorAll('p'), function (paragraph) {
            return paragraph.textContent.replace(/\s+/g, ' ').trim();
        }).join('\n\n');
    }

    class InkChoiceElement extends HTMLElement {
        connectedCallback() {
            if (this.ready) return;
            this.ready = true;
            this.original = this.querySelector(':scope > del');
            this.note = this.querySelector(':scope > ins.ink-note');
            this.options = Array.prototype.slice.call(this.querySelectorAll(':scope > template[data-option]'));
            this.intent = this.querySelector(':scope > template[data-intent]');   // Jared's notes on what the section needs (may be absent)

            // 1. The note is the way in: a focusable button that opens the window.
            this.note.tabIndex = 0;
            this.note.setAttribute('role', 'button');
            this.note.setAttribute('aria-expanded', 'false');
            this.note.setAttribute('aria-label', 'Edit this section (note: ' + this.note.textContent + ')');
            this.note.addEventListener('click', this.open.bind(this));
            this.original.addEventListener('click', function (event) {      // the struck paragraphs open it too (batch 4); the note stays the keyboard way in
                if (event.target.closest('a')) event.preventDefault();        // a struck 2014 link (dead Code School...) is text now, not a way off the page
                this.open();
            }.bind(this));
            this.note.addEventListener('keydown', function (event) {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.open(); }
            }.bind(this));
            this.buildPanel();
            this.renderCurrent();
            var align = this.alignDraft.bind(this);           // fonts and widths move the struck lines: line the draft up again
            if (window.ResizeObserver) new ResizeObserver(align).observe(this.original);
            if (document.fonts) document.fonts.ready.then(align);
        }

        /* The saved draft on the page, in red handwriting beside the struck block (css places it
           in the margin on wide screens, below the block on narrow ones). textContent only. */
        renderCurrent() {
            if (!this.current) {
                this.current = document.createElement('div');
                this.current.className = 'ink-choice-current ink-note';
                this.current.addEventListener('click', this.open.bind(this));   // the red draft is a way in too
                this.note.after(this.current);
            }
            // The margin shows Jared's notes on what the section needs (the intent) until the visitor
            // picks or types a draft; then it shows their draft. The notes are never a draft: the
            // window lists only the written drafts, and Publish uses the default draft, not the notes.
            var text = this.intent && !this.visitorChose() ? templateText(this.intent) : this.currentText();
            this.current.classList.toggle('is-intent', text !== this.currentText());
            this.current.replaceChildren.apply(this.current, splitParagraphs(text).map(function (text) {
                var paragraph = document.createElement('p');
                paragraph.textContent = text;
                return paragraph;
            }));
            this.alignDraft();
        }

        /* In the margin (wide screens, where css/ink-editor.css lays the draft beside the block),
           each draft paragraph starts level with the struck paragraph it answers: the first beside
           the first, the second beside the second (Jared, 2026-12-21: "ancient history" next to
           the first paragraph, the transitions line "below it a ways so it's near the second").
             1. clear any earlier spacing, so the draft is measured as it flows
             2. walk the draft's paragraphs alongside the struck ones; each gets a top margin that
                brings it down to its partner's top, never pulling it up over the one before
             3. extra draft paragraphs (more than struck ones) just follow on
           Below the block (narrow screens) the draft simply flows: there's nothing to line up with. */
        alignDraft() {
            var paragraphs = Array.prototype.slice.call(this.current.children);
            paragraphs.forEach(function (paragraph) { paragraph.style.marginTop = ''; });        // 1.
            if (getComputedStyle(this.current).position !== 'absolute') return;
            var partners = Array.prototype.slice.call(this.original.querySelectorAll(':scope > p'));
            paragraphs.forEach(function (paragraph, index) {                                     // 2.
                var partner = partners[index];
                if (!partner) return;                                                             // 3.
                var gap = partner.getBoundingClientRect().top - paragraph.getBoundingClientRect().top;
                if (gap > 0) paragraph.style.marginTop = gap + 'px';
            });
        }

        typed() { return InkStore.session.get().text[this.id]; }

        /* Has the visitor picked a draft or typed their own? */
        visitorChose() {
            var state = InkStore.session.get();
            return state.text[this.id] !== undefined || state.choice[this.id] !== undefined;
        }

        /* The current version's key: the visitor's pick if it still exists, else Jared's default. */
        currentOption() {
            var picked = InkStore.session.get().choice[this.id];
            var exists = this.options.some(function (option) { return option.dataset.option === picked; });
            if (exists) return picked;
            var fallback = this.options.filter(function (option) { return option.hasAttribute('data-default'); })[0] || this.options[0];
            return fallback.dataset.option;
        }

        optionText(key) {
            return templateText(this.options.filter(function (option) { return option.dataset.option === key; })[0]);
        }

        /* Layer 2: typed text if any, else the current version's text. */
        currentText() {
            var typed = this.typed();
            return typed !== undefined ? typed : this.optionText(this.currentOption());
        }

        /* The window: a frame (js/ink-os.js) titled "Saved drafts", moved inside <ink-choice> so it
           can sit over the struck block, holding the drafts list and the plain-text area. */
        buildPanel() {
            var self = this;
            var frame = window.InkOS.frame('Saved drafts');
            this.panel = frame.root;
            this.panel.classList.add('ink-choice-panel');

            this.list = document.createElement('div');
            this.list.className = 'ink-choice-drafts';
            this.list.setAttribute('role', 'group');
            this.list.setAttribute('aria-label', 'Saved drafts');

            this.area = document.createElement('div');
            this.area.className = 'ink-choice-area';
            this.area.setAttribute('role', 'textbox');
            this.area.setAttribute('aria-multiline', 'true');
            this.area.setAttribute('aria-label', 'Draft text');
            window.InkEdit.makeEditable(this.area);
            this.area.addEventListener('input', function () {
                self.previewKey = TYPED;                 // the area now holds the visitor's own text (saved on "Use this draft")
                self.draftText = self.area.innerText;    // kept while the window is open, so previewing another draft never loses it
                self.renderList();                       // the "Current draft (edited)" row appears / updates
            });

            frame.body.append(this.list, this.area);
            var use = document.createElement('button');
            use.type = 'button';
            use.className = 'ink-window-default';
            use.textContent = 'Use this draft';
            use.addEventListener('click', function () { self.confirm(); });
            var cancel = document.createElement('button');
            cancel.type = 'button';
            cancel.textContent = 'Cancel';
            cancel.addEventListener('click', function () { self.close(); });
            frame.footer.append(use, cancel);
            this.panel.addEventListener('keydown', function (event) {
                if (event.key === 'Escape') { event.preventDefault(); self.close(); }
            });
            this.panel.addEventListener('close', function () { self.closed(); });   // the frame's own close control
            // A click elsewhere closes the window WITHOUT moving focus back to the note: that focus()
            // would scroll the page back here and the visitor's click would land on something else.
            this.onOutsideClick = function (event) { if (!self.contains(event.target)) self.close(true); };
            this.appendChild(this.panel);
        }

        /* 2. The drafts, newest first: the visitor's typed one (if any) on top, then Jared's.
           Each row: a bold saved-time title and a grey snippet; the shown one is aria-pressed. */
        renderList() {
            var self = this;
            var typed = this.draftText !== undefined ? this.draftText : this.typed();   // unconfirmed typing first, else the saved typed text
            var rows = this.options.slice().sort(function (a, b) {
                return a.dataset.saved < b.dataset.saved ? 1 : -1;
            }).map(function (option) {
                return { key: option.dataset.option, title: formatSaved(option.dataset.saved), text: templateText(option) };
            });
            if (typed !== undefined) rows.unshift({ key: TYPED, title: 'Current draft (edited)', text: typed });
            var shown = this.previewKey;
            this.list.replaceChildren.apply(this.list, rows.map(function (row) {
                var button = document.createElement('button');
                button.type = 'button';
                button.className = 'ink-choice-draft';
                button.setAttribute('aria-pressed', String(row.key === shown));
                var title = document.createElement('strong');
                title.textContent = row.title;           // textContent only: typed text never becomes markup
                var snippet = document.createElement('span');
                snippet.textContent = draftSnippet(row.text);
                button.append(title, snippet);
                button.addEventListener('click', function () { self.pick(row.key); });
                return button;
            }));
        }

        open() {
            if (this.published || this.panel.open) return;
            this.draftText = undefined;                  // a fresh window: no unconfirmed typing yet
            this.previewKey = this.typed() !== undefined ? TYPED : this.currentOption();
            this.area.textContent = this.currentText();  // textContent: never parsed as HTML (pre-wrap shows the breaks)
            this.renderList();
            this.panel.show();                           // in place, not modal: it belongs to this spot on the page
            this.note.setAttribute('aria-expanded', 'true');
            this.area.focus();
            window.InkEdit.caretToEnd(this.area);
            document.addEventListener('pointerdown', this.onOutsideClick);
        }

        /* 3. Close: Escape returns focus to the note (keyboard users); an outside click leaves it. */
        close(leaveFocus) {
            if (!this.panel.open) return;
            this.leaveFocus = leaveFocus;
            this.panel.close();                          // fires 'close' -> closed()
        }

        closed() {
            this.note.setAttribute('aria-expanded', 'false');
            document.removeEventListener('pointerdown', this.onOutsideClick);
            if (!this.leaveFocus && !this.published) this.note.focus();
            this.leaveFocus = false;
        }

        /* 2. A draft picked: preview it in the area (nothing saved yet). The "Current draft
           (edited)" row brings back the visitor's typing (this window's, else their saved text). */
        pick(key) {
            this.previewKey = key;
            var typed = this.draftText !== undefined ? this.draftText : this.typed();
            this.area.textContent = key === TYPED ? (typed || '') : this.optionText(key);
            this.renderList();
            this.list.querySelector('[aria-pressed="true"]').focus();   // the rows were rebuilt: keep focus (and Escape) in the window
        }

        /* 2. "Use this draft": save what the area shows, put it on the page, close.
              A previewed draft -> remember its key and forget any typed text;
              typed text -> save it (cleaned like any bio text; js/ink-store.js normalizeText). */
        confirm() {
            var id = this.id, key = this.previewKey, text = this.area.innerText;
            InkStore.session.update(function (state) {
                if (key === TYPED) return InkStore.withText(state, id, text, 'bio');
                return InkStore.withText(InkStore.withChoice(state, id, key), id, '', 'bio');   // empty -> the typed override is dropped
            });
            this.renderCurrent();
            this.close();
        }

        /* 4. Replace the struck block (and the note) with the bio's paragraphs. */
        publish(animate) {
            if (this.published) return Promise.resolve();
            if (this.panel.open) this.close(true);
            this.published = true;
            this.panel.remove();
            var self = this;
            // The finished draft, drawn by the renderer the 2026 page is built with (js/ink-final.js),
            // which escapes the text: one <p class="ink-changed"> per paragraph.
            var paragraphs = window.InkFinal.toNodes(window.InkFinal.finalParagraphs(splitParagraphs(this.currentText()), { changed: true }));
            // Only the struck text fades here: the note and the margin draft are the section's leftover
            // ink, already fading (js/ink-publish.js .ink-clearing). Fading them again made them blink back.
            return play(this.original, [{ opacity: 1 }, { opacity: 0 }], 250, animate).then(function () {
                self.replaceChildren.apply(self, paragraphs);
                return Promise.all(paragraphs.map(function (paragraph) {
                    return play(paragraph, [{ opacity: 0 }, { opacity: 1 }], 250, animate);
                }));
            });
        }

    }

    customElements.define('ink-choice', InkChoiceElement);
}());
