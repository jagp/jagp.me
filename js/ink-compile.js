/* <ink-compile>: the floating Compile button, the call to action it turns into, and Reset.
 *
 * Spec: docs/superpowers/specs/2026-11-22-revisions-editor-design.md ("Compile and Reset",
 * "After Compile", "Scope of Compile").
 * Markup (end of index.html):
 *     <ink-compile data-cta-label="Meet me!" data-cta-href="#contact">
 *         <p class="ink-compile-note ink-note">unsaved draft</p>
 *         <button class="ink-compile-run">Compile</button>
 *         <button class="ink-compile-reset">Reset</button>
 *         <p class="sr-only" aria-live="polite"></p>
 *     </ink-compile>
 *
 * Compile works like "accept all changes" in a word processor:
 *   1. every part on the page (ink-edit, ink-choice, ink-photo, ink-grid), in reading order, plays
 *      its edit into place: each offers compile(animate), returning a promise that settles when
 *      its animation ends (js/ink-edit.js and friends). The parts cascade: each starts STEP_MS
 *      after the one before without waiting for it to finish, so it still reads top to bottom,
 *      one by one, but the whole page lands in about 3 seconds
 *   2. sections inserted behind a red caret (details.revision-insert) open in place
 *   3. body.ink-compiled: css/ink-editor.css removes what's left of the ink (notes, the stet mark)
 *   4. the live region says "Compiled." for screen readers
 *   5. the Compile button becomes the call to action, in place
 * Compile is one-way (no "back to draft"); a reload shows the draft again, edits kept.
 * Reset forgets the visitor's edits and reloads: Jared's draft, every edit pending. */
(function () {
    'use strict';

    var PARTS = 'ink-edit, ink-choice, ink-photo, ink-grid';   // every element that offers compile(animate)
    var STEP_MS = 200;                                         // start-to-start gap between parts (~3 s in all)

    function wait(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

    class InkCompileElement extends HTMLElement {
        connectedCallback() {
            if (this.ready) return;
            this.ready = true;
            this.runButton = this.querySelector('.ink-compile-run');
            this.announcer = this.querySelector('[aria-live]');
            this.runButton.addEventListener('click', this.run.bind(this));
            this.querySelector('.ink-compile-reset').addEventListener('click', function () {
                window.InkStore.session.clear();
                location.reload();
            });
        }

        run() {
            if (this.running) return;                     // a second press (or a double-click) does nothing
            this.running = true;
            this.hadFocus = document.activeElement === this.runButton;   // read before disabling: disabled drops focus
            this.runButton.disabled = true;
            this.runButton.setAttribute('aria-busy', 'true');
            var self = this;
            var animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            var parts = Array.prototype.slice.call(document.querySelectorAll(PARTS));   // document order = reading order

            // 1. A cascade, top to bottom (everything at once, no animation, for reduced motion).
            var sequence = Promise.all(parts.map(function (part, index) {
                return wait(animate ? index * STEP_MS : 0).then(function () { return part.compile(animate); });
            }));

            return sequence.then(function () {
                // 2. Inserted sections open in place.
                Array.prototype.forEach.call(document.querySelectorAll('details.revision-insert'), function (details) {
                    details.open = true;
                });
                document.body.classList.add('ink-compiled');      // 3.
                self.announcer.textContent = 'Compiled.';         // 4.
                self.becomeCallToAction();                        // 5.
            });
        }

        /* 5. Swap the Compile button for a link, in the same spot, focus moved along with it. */
        becomeCallToAction() {
            var link = document.createElement('a');
            link.className = 'ink-cta';
            link.href = this.dataset.ctaHref;
            link.textContent = this.dataset.ctaLabel;
            this.runButton.replaceWith(link);
            this.classList.add('ink-compile-done');
            if (this.hadFocus) link.focus();             // keyboard users carry on from the call to action
        }
    }

    customElements.define('ink-compile', InkCompileElement);
}());
