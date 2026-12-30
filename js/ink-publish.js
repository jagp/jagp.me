/* <ink-publish>: the Publish bar, the call to action it turns into, and Reset.
 *
 * Spec: docs/superpowers/specs/2026-11-22-revisions-editor-batch3-design.md (sections 1, 2, 7),
 * building on 2026-11-22-revisions-editor-design.md (its Reset and call-to-action sections).
 * Markup (end of index.html):
 *     <ink-publish data-cta-label="Meet me!" data-cta-href="#contact">
 *         <span class="ink-publish-status">Unsaved draft</span>
 *         <a href="#" class="ink-publish-reset" role="button">Reset</a>
 *         <button type="button" class="ink-publish-run">Publish</button>
 *         <p class="sr-only" aria-live="polite"></p>
 *     </ink-publish>
 *
 * Publish works like "accept all changes" in a word processor, as a guided pass down the page:
 *   1. every part (PARTS below) offers publish(animate), a promise that settles when its
 *      animation ends. The parts are grouped by the page section they sit in (groupParts)
 *   2. for each group, top to bottom:
 *        a. if its first part isn't on screen, scroll it into view and wait for the scroll to end
 *           (the 'scrollend' event, or SCROLL_WAIT_MS where browsers lack it), so no edit
 *           animates where nobody can see it
 *        b. the section's leftover ink (notes, the "keep", the + marks, the work list and its line,
 *           the name's double check) fades out as its parts start (.ink-clearing), and is taken
 *           away once they've landed (.ink-cleared). The work grid's goes first, since the tiles
 *           need the room
 *        c. cascade: each part starts STEP_MS after the one before, without waiting for it
 *        d. once the whole group has landed, a short BEAT_MS pause, then the next group
 *      If the visitor scrolls meanwhile, the pass carries on (it never fights them)
 *   3. a section inserted behind a red caret (details.revision-insert) is a part too: in its turn
 *      it becomes the ordinary, titled section the 2026 page has (js/ink-final.js finalInsert)
 *   4. body.ink-published: css/ink-editor.css makes sure no ink is left anywhere
 *   5. the status says "Published", the live region says "Published." for screen readers,
 *      Reset becomes a "What's changed?" toggle for the changed-text underlines (off at first),
 *      and the Publish button becomes the call to action, in place
 *   Reduced motion: no scrolling, no cascade, everything at once.
 * Publish is one-way (no "back to draft"); a reload shows the draft again, edits kept.
 * Reset forgets the visitor's edits and reloads: Jared's draft, every edit pending. */
(function () {
    'use strict';

    /* Runs of consecutive parts that share a section, as lists of indexes:
       [{section: a}, {section: a}, {section: b}] -> [[0, 1], [2]]. */
    function groupParts(parts) {
        var groups = [];
        parts.forEach(function (part, index) {
            var last = groups[groups.length - 1];
            if (last && parts[last[0]].section === part.section) last.push(index);
            else groups.push([index]);
        });
        return groups;
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { groupParts: groupParts };              // Node (tests): the pure piece only
        return;
    }

    // Every element offering publish(animate), and the inserted section (publishPart does that one).
    var PARTS = 'ink-edit, ink-choice, ink-photo, ink-grid, ink-social, details.revision-insert';
    var CLEAR_MS = 200;                                           // a section's leftover ink fading out; = .ink-clearing in css/ink-editor.css
    var STEP_MS = 200;                                            // start-to-start gap between parts in a group
    var BEAT_MS = 200;                                            // pause between groups
    var SCROLL_WAIT_MS = 650;                                     // longest we wait for a smooth scroll to finish

    function wait(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

    /* 2a. Bring an element on screen (centred) and resolve once the scroll has settled. */
    function bringIntoView(element) {
        var box = element.getBoundingClientRect();
        if (box.top >= 0 && box.bottom <= window.innerHeight) return Promise.resolve();   // already visible
        return new Promise(function (resolve) {
            var done = function () { window.removeEventListener('scrollend', done); resolve(); };
            window.addEventListener('scrollend', done);
            setTimeout(done, SCROLL_WAIT_MS);
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
    }

    /* 3. An inserted section: its fold (handwritten title, caret, dashed edges) fades out, and the
       finished section fades in where it was. */
    function publishInsert(details, animate) {
        var play = window.InkEdit.play;
        var title = details.querySelector('summary').cloneNode(true);
        title.querySelector('.revision-caret').remove();
        var finished = window.InkFinal.toNodes(window.InkFinal.finalInsert({
            summary: title.textContent.trim(), body: details.querySelector('section').innerHTML,
        }))[0];
        return play(details, [{ opacity: 1 }, { opacity: 0 }], 200, animate).then(function () {
            details.replaceWith(finished);
            return play(finished, [{ opacity: 0 }, { opacity: 1 }], 250, animate);
        });
    }
    function publishPart(part, animate) {
        return part.matches('details') ? publishInsert(part, animate) : part.publish(animate);
    }

    class InkPublishElement extends HTMLElement {
        connectedCallback() {
            if (this.ready) return;
            this.ready = true;
            this.status = this.querySelector('.ink-publish-status');
            this.resetLink = this.querySelector('.ink-publish-reset');
            this.runButton = this.querySelector('.ink-publish-run');
            this.announcer = this.querySelector('[aria-live]');
            this.runButton.addEventListener('click', this.run.bind(this));
            var reset = function (event) {                        // 7. a link that acts as a button
                event.preventDefault();
                window.InkStore.session.clear();
                location.reload();
            };
            this.resetLink.addEventListener('click', reset);
            this.resetLink.addEventListener('keydown', function (event) { if (event.key === ' ') reset(event); });
        }

        run() {
            if (this.running) return;                             // a second press (or a double-click) does nothing
            this.running = true;
            this.hadFocus = document.activeElement === this.runButton;   // read before disabling: disabled drops focus
            this.runButton.disabled = true;
            this.runButton.setAttribute('aria-busy', 'true');
            this.status.textContent = 'Publishing\u2026';
            document.body.classList.add('ink-publishing');         // nobody is editing any more: the "currently editing" pill goes now
            var self = this;
            var animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            var parts = Array.prototype.slice.call(document.querySelectorAll(PARTS));   // document order = reading order
            var groups = groupParts(parts.map(function (part) {
                return { section: part.closest('section, header, details.revision-insert') || document.body };
            }));

            // 1-2. One group after another; reduced motion: every part at once.
            var pass = animate
                ? groups.reduce(function (previous, group) {
                    return previous.then(function () { return self.publishGroup(group.map(function (index) { return parts[index]; })); });
                }, Promise.resolve())
                : Promise.all(parts.map(function (part) { return publishPart(part, false); }));

            // A part that fails mid-animation is logged, and the page still finishes publishing.
            return pass.catch(function (error) { console.error(error); }).then(function () {
                document.body.classList.add('ink-published');      // 4.
                self.finish();                                     // 5.
            });
        }

        /* 2a-d. Scroll the group's first part into view, clear the section's leftover ink while its
           parts cascade, then a beat. */
        publishGroup(parts) {
            var section = parts[0].closest('section, header') || parts[0];
            var hasGrid = parts.some(function (part) { return part.matches('ink-grid'); });
            var cleared = function () { section.classList.add('ink-cleared'); };
            return bringIntoView(parts[0]).then(function () {
                section.classList.add('ink-clearing');
                return hasGrid ? wait(CLEAR_MS).then(cleared) : null;      // the list and + marks make way before the tiles arrive
            }).then(function () {
                return Promise.all(parts.map(function (part, index) {
                    return wait(index * STEP_MS).then(function () { return publishPart(part, true); });
                }));
            }).then(function () { cleared(); return wait(BEAT_MS); });
        }

        /* 5. Status, live region, Reset swapped for the "What's changed?" toggle, the button swapped
           for a link, focus carried along. */
        finish() {
            this.status.textContent = 'Published';
            this.announcer.textContent = 'Published.';
            this.resetLink.replaceWith(this.changesToggle());
            var link = document.createElement('a');
            link.className = 'ink-cta';
            link.href = this.dataset.ctaHref;
            link.textContent = this.dataset.ctaLabel;
            this.runButton.replaceWith(link);
            this.classList.add('ink-publish-done');
            if (this.hadFocus) link.focus();                      // keyboard users carry on from the call to action
        }

        /* "What's changed?": a toggle for the wavy underlines under every changed part (.ink-changed,
           css/ink-editor.css), off by default so the published page reads clean (Jared, 2026-12-21).
           Each press flips body.ink-show-changes, and aria-pressed tells screen readers its state. */
        changesToggle() {
            var toggle = document.createElement('button');
            toggle.type = 'button';
            toggle.className = 'ink-publish-changes';
            toggle.textContent = 'What\u2019s changed?';
            toggle.setAttribute('aria-pressed', 'false');
            toggle.addEventListener('click', function () {
                var showing = document.body.classList.toggle('ink-show-changes');
                toggle.setAttribute('aria-pressed', String(showing));
            });
            return toggle;
        }
    }

    customElements.define('ink-publish', InkPublishElement);
}());
