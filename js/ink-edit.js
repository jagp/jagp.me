/* <ink-edit>: one struck 2014 phrase with Jared's red-pen replacement written above it.
 *
 * Spec: docs/superpowers/specs/2026-11-22-revisions-editor-design.md ("Role words and intro lines").
 * Markup (index.html), which is also what visitors without JS see:
 *     <ink-edit id="role-2" kind="word">
 *         <del class="ink-strike">writer</del>                    layer 1: the 2014 original, never editable
 *         <ins class="ink-insert">a full-stack developer</ins>    layer 2: Jared's edit, the visitor may override it
 *     </ink-edit>
 *   kind      "word" or "line": which length cap and clean-up applies (js/ink-store.js LIMITS)
 *   data-link-class, data-link-href   once published, the new words are this link (the last section's
 *             "reach out and say hello"); in the draft they stay an ordinary editable note
 *   readonly  the edit still publishes, but nobody can change it (the subtitle and "Presently")
 *
 * What it does:
 *   1. on connect, shows the visitor's saved override (if any) in place of Jared's text
 *   2. click / Enter on the red text (or a click on the struck 2014 words) -> editable in
 *      place (plain text only), cursor at the end
 *   3. every keystroke saves; Enter or Escape ends editing; leaving the field shows the cleaned text
 *   4. publish(animate) -> the strike completes, the 2014 phrase goes, and the red text settles
 *      into the line as ordinary type, wrapped in <span class="ink-changed"> (layer 3)
 * Every part element (this one, ink-choice, ink-photo, ink-grid) offers the same publish(animate):
 * js/ink-publish.js calls it on each part in document order. */
(function () {
    'use strict';

    var FADE_MS = 200;                                   // the struck phrase and the red text fade out...
    var SETTLE_MS = 150;                                 // ...then the new text settles in (about 350 ms per part)

    /* Run an element animation and resolve when it ends (at once when animate is off or the
       Web Animations API is missing). Shared by the other part scripts as InkEdit.play. */
    function play(element, keyframes, duration, animate) {
        if (!animate || !element.animate) return Promise.resolve();
        return element.animate(keyframes, { duration: duration, easing: 'ease-out', fill: 'forwards' }).finished
            .catch(function () { /* cancelled: carry on */ });
    }

    /* Make an element editable as plain text. Browsers without "plaintext-only" throw on it, so
       fall back to "true" and turn pastes into plain text by hand. */
    function makeEditable(element) {
        try {
            element.contentEditable = 'plaintext-only';
        } catch (error) {
            element.contentEditable = 'true';
            element.addEventListener('paste', function (event) {
                event.preventDefault();
                document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
            });
        }
    }

    /* Put the caret at the end of an element's text. */
    function caretToEnd(element) {
        var range = document.createRange();
        range.selectNodeContents(element);
        range.collapse(false);
        var selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
    }

    class InkEditElement extends HTMLElement {
        connectedCallback() {
            if (this.ready) return;                      // connect once (moving the node re-runs this)
            this.ready = true;
            this.original = this.querySelector(':scope > del');
            this.edit = this.querySelector(':scope > ins');
            this.kind = this.getAttribute('kind') || 'word';
            this.jaredText = this.edit.textContent;      // Jared's red-pen text, as authored
            this.edit.textContent = this.currentText();  // 1. the visitor's override, if they saved one
            if (this.hasAttribute('readonly')) return;

            // The red text becomes a focusable control with a name a screen reader can say.
            this.edit.tabIndex = 0;
            this.edit.setAttribute('role', 'textbox');
            this.edit.setAttribute('aria-label', 'Edit: replacement for "' + this.original.textContent + '"');
            this.edit.addEventListener('click', this.startEditing.bind(this));
            // The struck 2014 words are a way in too (batch 4): a click there edits the red text.
            // mousedown is held back so the click doesn't first blur the field being started.
            this.original.addEventListener('mousedown', function (event) { event.preventDefault(); });
            // A live link in the struck words (the 2014 contact link) still works: it isn't a way in.
            this.original.addEventListener('click', function (event) {
                if (!event.target.closest('a')) this.startEditing();
            }.bind(this));
            this.edit.addEventListener('keydown', this.onKeydown.bind(this));
            this.edit.addEventListener('input', this.onInput.bind(this));
            this.edit.addEventListener('blur', this.stopEditing.bind(this));
        }

        /* The edit layer for this part: the visitor's saved text, else Jared's. */
        currentText() {
            var saved = window.InkStore.session.get().text[this.id];
            return saved === undefined ? this.jaredText : saved;
        }

        /* 2. Start editing in place. */
        startEditing() {
            if (this.editing || this.published) return;
            this.editing = true;
            this.classList.add('ink-editing');           // css/ink-editor.css outlines the field in place (no layout change)
            makeEditable(this.edit);
            this.edit.focus();
            caretToEnd(this.edit);
        }

        /* 3. Enter starts editing; while editing, Enter or Escape ends it (Enter never makes a new line). */
        onKeydown(event) {
            if (event.isComposing) return;               // Enter that confirms an IME composition (Japanese, Chinese...) is typing, not "done"
            if (event.key !== 'Enter' && event.key !== 'Escape') return;
            if (!this.editing) {
                if (event.key === 'Enter') { event.preventDefault(); this.startEditing(); }
                return;
            }
            event.preventDefault();
            this.edit.blur();                            // -> stopEditing
        }

        onInput() {
            // innerText, not textContent: a line break the browser stored as <br> becomes a space
            // (via normalizeText) instead of vanishing and fusing two words together.
            var id = this.id, text = this.edit.innerText, kind = this.kind;
            window.InkStore.session.update(function (state) { return window.InkStore.withText(state, id, text, kind); });
        }

        stopEditing() {
            if (!this.editing) return;
            this.editing = false;
            this.edit.contentEditable = 'false';
            this.classList.remove('ink-editing');
            this.edit.textContent = this.currentText();  // the cleaned text (or Jared's, if the field was emptied)
        }

        /* 4. Swap the edit in for the 2014 phrase. Resolves when the animation ends. */
        publish(animate) {
            if (this.published) return Promise.resolve();
            this.stopEditing();
            this.published = true;
            var self = this;
            var link = this.dataset.linkHref ? { href: this.dataset.linkHref, className: this.dataset.linkClass } : null;
            // The finished text, drawn by the renderer the 2026 page is built with (js/ink-final.js);
            // it escapes the visitor's text, so typed markup stays text.
            var changed = window.InkFinal.toNodes(window.InkFinal.finalEdit(this.currentText(), { changed: true, link: link }))[0];
            var fadeOut = [{ opacity: 1 }, { opacity: 0 }];
            return Promise.all([
                play(this.original, fadeOut, FADE_MS, animate),
                play(this.edit, fadeOut, FADE_MS, animate),
            ]).then(function () {
                self.replaceChildren(changed);
                return play(changed, [{ opacity: 0, transform: 'translateY(-.4em)' }, { opacity: 1, transform: 'none' }], SETTLE_MS, animate);
            });
        }
    }

    window.InkEdit = { play: play, makeEditable: makeEditable, caretToEnd: caretToEnd };   // shared with the other part scripts
    customElements.define('ink-edit', InkEditElement);
}());
