/* <ink-choice>: the bio, struck as a block, with Jared's prewritten versions to choose from.
 *
 * Spec: docs/superpowers/specs/2026-11-22-revisions-editor-design.md ("Bio").
 * Markup (index.html "In the Past"), which is also what visitors without JS see:
 *     <ink-choice id="bio">
 *         <del class="ink-strike-block"><p>2014...</p></del>        layer 1: the 2014 paragraphs
 *         <ins class="ink-note">add in DG here</ins>                Jared's margin note (commentary)
 *         <template data-option="open-source" data-label="Open source" data-default><p>...</p></template>
 *         <template data-option="recruiter" data-label="Recruiter"><p>...</p></template>
 *     </ink-choice>
 * The bio text (layer 2) is, in order of preference:
 *   the visitor's typed text (store text.bio) > the version they picked (choice.bio) > the data-default one.
 *
 * What it does:
 *   1. the margin note becomes a button; activating it opens a panel laid OVER the struck block
 *      (absolutely positioned, so the page never shifts): a strip of version buttons above a
 *      plain-text editing area
 *   2. picking a version fills the area and forgets any typed text; typing saves as you go
 *   3. Escape, or a click outside, closes the panel and returns focus to the note
 *   4. compile(animate) -> the struck block and the note go, the bio's paragraphs take their place */
(function () {
    'use strict';

    var InkStore = window.InkStore;
    var play = window.InkEdit.play;                      // js/ink-edit.js: run an animation, resolve when done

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

            // 1. The note is the way in: a focusable button that opens the panel.
            this.note.tabIndex = 0;
            this.note.setAttribute('role', 'button');
            this.note.setAttribute('aria-expanded', 'false');
            this.note.setAttribute('aria-label', 'Edit the bio (note: ' + this.note.textContent + ')');
            this.note.addEventListener('click', this.open.bind(this));
            this.note.addEventListener('keydown', function (event) {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.open(); }
            }.bind(this));
            this.buildPanel();
        }

        /* The current version's key: the visitor's pick if it still exists, else Jared's default. */
        currentOption() {
            var picked = InkStore.session.get().choice[this.id];
            var exists = this.options.some(function (option) { return option.dataset.option === picked; });
            if (exists) return picked;
            var fallback = this.options.filter(function (option) { return option.hasAttribute('data-default'); })[0] || this.options[0];
            return fallback.dataset.option;
        }

        /* Layer 2: typed text if any, else the current version's text. */
        currentText() {
            var typed = InkStore.session.get().text[this.id];
            if (typed !== undefined) return typed;
            var key = this.currentOption();
            return templateText(this.options.filter(function (option) { return option.dataset.option === key; })[0]);
        }

        /* The panel: version buttons + a plain-text area. Built once, hidden until opened. */
        buildPanel() {
            var self = this;
            this.panel = document.createElement('div');
            this.panel.className = 'ink-choice-panel';
            this.panel.hidden = true;

            var strip = document.createElement('div');
            strip.className = 'ink-choice-options';
            strip.setAttribute('role', 'group');
            strip.setAttribute('aria-label', 'Versions of this bio');
            this.optionButtons = this.options.map(function (option) {
                var button = document.createElement('button');
                button.type = 'button';
                button.textContent = option.dataset.label;
                button.addEventListener('click', function () { self.pick(option.dataset.option); });
                strip.appendChild(button);
                return button;
            });

            this.area = document.createElement('div');
            this.area.className = 'ink-choice-area';
            this.area.setAttribute('role', 'textbox');
            this.area.setAttribute('aria-multiline', 'true');
            this.area.setAttribute('aria-label', 'Bio text');
            window.InkEdit.makeEditable(this.area);
            this.area.addEventListener('input', function () {
                var text = self.area.innerText;          // innerText keeps the line breaks the visitor typed
                InkStore.session.update(function (state) { return InkStore.withText(state, self.id, text, 'bio'); });
                self.markPressed(null);                  // typed text belongs to no version
            });

            this.panel.append(strip, this.area);
            this.panel.addEventListener('keydown', function (event) {
                if (event.key === 'Escape') { event.preventDefault(); self.close(); }
            });
            // A click elsewhere closes the panel WITHOUT moving focus back to the note: that focus()
            // would scroll the page back here and the visitor's click would land on something else.
            this.onOutsideClick = function (event) { if (!self.contains(event.target)) self.close(true); };
            this.appendChild(this.panel);
        }

        /* aria-pressed on the version shown (none when the visitor has typed their own). */
        markPressed(key) {
            this.optionButtons.forEach(function (button, index) {
                button.setAttribute('aria-pressed', String(this.options[index].dataset.option === key));
            }, this);
        }

        open() {
            if (this.compiled || !this.panel.hidden) return;
            this.area.textContent = this.currentText();  // textContent: never parsed as HTML (pre-wrap shows the breaks)
            var typed = InkStore.session.get().text[this.id] !== undefined;
            this.markPressed(typed ? null : this.currentOption());
            this.panel.hidden = false;
            this.note.setAttribute('aria-expanded', 'true');
            this.area.focus();
            window.InkEdit.caretToEnd(this.area);
            document.addEventListener('pointerdown', this.onOutsideClick);
        }

        close(leaveFocus) {
            if (this.panel.hidden) return;
            this.panel.hidden = true;
            this.note.setAttribute('aria-expanded', 'false');
            document.removeEventListener('pointerdown', this.onOutsideClick);
            if (!leaveFocus) this.note.focus();          // Escape: back to the note (keyboard users)
        }

        /* 2. A version picked: show it and forget any typed text. */
        pick(key) {
            var id = this.id;
            InkStore.session.update(function (state) {
                var next = InkStore.withChoice(state, id, key);
                return InkStore.withText(next, id, '', 'bio');   // empty -> the typed override is dropped
            });
            this.area.textContent = this.currentText();
            this.markPressed(key);
        }

        /* 4. Replace the struck block (and the note) with the bio's paragraphs. */
        compile(animate) {
            if (this.compiled) return Promise.resolve();
            if (!this.panel.hidden) this.close(true);
            this.compiled = true;
            var self = this;
            var paragraphs = this.currentText().split(/\n{2,}/).map(function (text) {
                var paragraph = document.createElement('p');
                paragraph.className = 'ink-changed';
                paragraph.textContent = text;            // textContent only
                return paragraph;
            });
            return Promise.all([
                play(this.original, [{ opacity: 1 }, { opacity: 0 }], 250, animate),
                play(this.note, [{ opacity: 1 }, { opacity: 0 }], 250, animate),
            ]).then(function () {
                self.replaceChildren.apply(self, paragraphs);
                return Promise.all(paragraphs.map(function (paragraph) {
                    return play(paragraph, [{ opacity: 0 }, { opacity: 1 }], 250, animate);
                }));
            });
        }
    }

    customElements.define('ink-choice', InkChoiceElement);
}());
