/* The attention cursor: a terminal's block cursor reads the page like a person would, and the
 * red-pen marks happen as it goes, top to bottom: the intro, then every later section's edits,
 * notes, drafts, the work list and its marks (Jared, 2026-12-21: "the rest of the site
 * revision / red pen content [should] not be on the site after reload immediately, but instead
 * get filled in over time just like the above the fold section").
 *
 * Why: visitors found the fully marked-up page bewildering on arrival. Watching the marks happen,
 * one at a time and in reading order, explains them without a word of instruction.
 *
 * How it runs (only when <head> set html.ink-reveal, i.e. JS on and no reduced-motion request;
 * css/ink-reveal.css hides the marks until the reveal reaches them):
 *   1. wait until the page is settled: loaded, fonts in (js/ink-squiggle.js redraws every strike
 *      when they arrive, which would cut a drawing short), and the arrival prompt closed
 *   2. build the reading order (readingOrder): the photo first, then, region by region (the
 *      intro's text, then each later section in page order), every word of the 2014 prose, with
 *        - a "mark" step right after the last struck word of each edit and stet; a struck draft
 *          block is one mark step where it starts, and isn't read word by word: each paragraph
 *          is selected whole and struck in turn (strikeParagraphs)
 *        - a "check" step (a small double tick) right after the last word of Jared's name
 *        - a "part" step at the end of a region for marks with no words of their own: the work
 *          list and its + marks, the social row's strikes and +, the "Since 2014" caret
 *   3. walk it. Each word: the cursor glides to just after it, then a beat (WORD_MS). Each mark:
 *        a. a short pause, as if reading the phrase again
 *        b. the cursor jumps back to the phrase's first word and selects it word by word (a long
 *           block in a dozen strides), the way a person shift-selects text, then holds it
 *           selected while muttering (select, mutter). Jared, 2026-11-27: "as if I'm working
 *           through it"
 *        c. the selection clears and the strikes draw on, stroke by stroke (drawStrokes, .ink-struck)
 *        d. the handwriting is written in, stroke by stroke, by js/ink-pen.js (writeIn, .ink-written)
 *   4. pacing follows the visitor (option 1 from the design talk, 2026-11-26):
 *        - it never reads below the bottom of the screen: it waits there, blinking, for a scroll
 *        - anything the visitor has already scrolled past goes by much faster (HURRY)
 *        - the mouse resting near the line it's reading slows it down (LINGER)
 *        - a hidden tab pauses it
 *      and whenever the cursor is off screen (above or below what the visitor is looking at),
 *      a "Content is being edited" pointer points the way to it (a click scrolls there), and
 *      everything runs twice as fast (AWAY) until the cursor is back in view
 *   5. one way only: classes are only ever added. Reaching for any red mark (a click or focus on
 *      one), or Publish, finishes everything at once, so the cursor never stands between the
 *      visitor and the editor
 *   6. at the end anything not reached shows (revealAll), and the cursor blinks and fades away */
(function () {
    'use strict';

    var root = document.documentElement;
    if (!root.classList.contains('ink-reveal')) return;           // reduced motion or no JS: marks are just there

    // Pace (Jared, 2026-11-27: the first trial was "too fast even in default scanning mode")
    var WORD_MS = 260;               // a beat per word: about 230 words a minute, an easy read
    var REREAD_MS = 450;             // the pause on a struck phrase, as if reading it again
    var SELECT_START_MS = 300;       // the cursor back at the phrase's start, before selecting
    var SELECT_WORD_MS = 140;        // each stride added to the selection
    var SELECT_STRIDES = 12;         // a long struck block is selected in at most this many strides
    var SELECT_HOLD_MS = 700;        // the phrase held selected (the mutter plays here)
    var AFTER_MARK_MS = 450;         // the pause once a mark is done
    var PEN_PX_PER_MS = 0.45;        // how fast a strike is drawn, in screen pixels
    var X_TIME = 0.75;               // the photo's X takes 75% of a strike's time (Jared, 2026-11-27)
    var HURRY = 0.15;                // time multiplier for parts the visitor has scrolled past
    var LINGER = 1.6;                // time multiplier while the mouse rests near the line
    var BOTTOM_MARGIN = 16;          // px: the cursor waits this far above the screen's bottom edge
    var HEADER_PX = 70;              // px: the fixed header covers this much of the screen's top
    var GRID_SHIFT_MS = 650;         // the work grid easing over for its list (css/ink-editor.css, .ink-grid-arrived)
    var AWAY = 0.5;                  // time multiplier while the cursor is off screen: twice as fast, back to normal once it's in view (Jared, 2026-12-21)
    var START_MS = 1500;             // the untouched 2014 page, on its own, before the first mark (Jared, 2026-12-21: "a brief pause to get going")

    /* The one speed knob for the whole reveal (Jared, 2026-12-20: "speed the overall animated
       editing effect by 50%"). Every pace above is divided by it: the beats (beat), the strikes
       (drawStrokes) and the handwriting (writeIn's InkPen speed). 1 = the 2026-11-27 pacing. */
    var TEMPO = 1.5;
    var HAND_TEMPO = 8 / 3;          // the handwriting alone, on top of TEMPO (Jared, 2026-12-21: "33% faster", then twice that again); writeIn

    /* The sound slots: which mark mutters what. Jared records these (2026-11-26: things like
       "no, no no..."); until a clip exists at sounds/<name>.mp3 its slot is silent.
       PLACEHOLDER: Jared's recordings. */
    var SOUNDS = { headshot: 'no-no-no', 'role-1': 'hm', 'line-2': 'sigh', 'line-3-end': 'ugh' };

    /* What the reveal works on (css/ink-reveal.css hides the same things):
         PARTS        everything that gets marked; reaching for one finishes the reveal (5)
         HANDWRITING  the red text the pen writes in; each gets .ink-written as it's written
         STROKES      the drawn marks; each part's show at .ink-struck, drawn on by dash */
    var PARTS = 'ink-edit, ink-photo, .ink-stet, ink-choice, ink-social, section.work-grid, details.revision-insert';
    var HANDWRITING = 'ins.ink-insert, ins.ink-insert-icon, .ink-note, .ink-plus, .ink-list > li, details.revision-insert > summary';
    var STROKES = '.ink-squiggle path, .ink-photo-x path, .ink-checks path, .ink-arrows path';

    var intro = document.querySelector('.intro');
    var finished = false;
    var pointerY = -1000;                                          // the mouse's last height on screen
    var cursor, pointer;
    var checks = null;                                             // the double check after Jared's name, once drawn (drawChecks)
    var CHECK_TIME = 0.6;            // the checks are quick ticks: 60% of a strike's pen time

    function wait(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
    function all(scope, selector) { return Array.prototype.slice.call(scope.querySelectorAll(selector)); }
    function shown(element) { return element.getClientRects().length > 0; }

    /* A beat of `ms`, stretched or squeezed by where the visitor is (4), paused while the tab is
       hidden, and skipped entirely once everything has been finished (5). */
    function beat(ms, rect) {
        if (finished) return Promise.resolve();
        var factor = 1;
        if (rect && rect.bottom < 0) factor = HURRY;                                  // already scrolled past
        else if (rect && Math.abs(pointerY - (rect.top + rect.bottom) / 2) < 60) factor = LINGER;
        return untilVisibleTab().then(function () { return wait(ms * factor * away() / TEMPO); });
    }
    /* AWAY while the cursor is off screen (the pointer is showing), else 1. Read at each beat,
       stroke and piece of handwriting, so the pace changes as soon as the visitor scrolls. */
    function away() { return pointer && !pointer.hidden ? AWAY : 1; }
    function untilVisibleTab() {
        if (!document.hidden) return Promise.resolve();
        return new Promise(function (resolve) {
            document.addEventListener('visibilitychange', function check() {
                if (!document.hidden) { document.removeEventListener('visibilitychange', check); resolve(); }
            });
        });
    }

    /* 4. Hold the cursor (blinking) while its next stop is below the screen. */
    function untilOnScreen(getRect) {
        return new Promise(function (resolve) {
            (function check() {
                if (finished || getRect().bottom <= window.innerHeight - BOTTOM_MARGIN) {
                    cursor.classList.remove('is-waiting');
                    return resolve();
                }
                cursor.classList.add('is-waiting');
                requestAnimationFrame(check);
            }());
        });
    }

    /* Put the cursor just after a rectangle (a word, a mark), as tall as it, in page
       coordinates so it scrolls with the text; then re-aim the pointer (4). */
    function moveCursor(rect, sizeFrom) {
        cursor.style.fontSize = getComputedStyle(sizeFrom).fontSize;
        var edge = document.documentElement.clientWidth - cursor.offsetWidth;                     // past it, a phone widens the page to fit
        cursor.style.left = (Math.min(rect.right + 2, edge) + window.scrollX) + 'px';
        cursor.style.top = (rect.top + window.scrollY) + 'px';
        cursor.style.height = rect.height + 'px';
        aimPointer();
    }

    /* 4. "Content is being edited": shown while the cursor is above or below what the visitor can
       see, pinned to that edge of the screen (data-direction up / down, css/ink-reveal.css), and
       hidden while the cursor is in view or once the reveal is done. A click brings it into view. */
    function buildPointer() {
        var SVG = 'http://www.w3.org/2000/svg';
        pointer = document.createElement('button');
        pointer.type = 'button';
        pointer.className = 'ink-reveal-pointer';
        pointer.hidden = true;
        var label = document.createElement('span');
        label.textContent = 'Content is being edited';
        var arrow = document.createElementNS(SVG, 'svg');            // a drawn arrow, turned by CSS to point up or down
        arrow.setAttribute('viewBox', '0 0 16 16');
        arrow.setAttribute('aria-hidden', 'true');
        arrow.setAttribute('focusable', 'false');
        var path = document.createElementNS(SVG, 'path');
        path.setAttribute('d', 'M8 2 V14 M3 9 L8 14 L13 9');
        arrow.appendChild(path);
        pointer.append(label, arrow);
        pointer.addEventListener('click', function () { cursor.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
        document.body.appendChild(pointer);
        window.addEventListener('scroll', aimPointer, { passive: true });
        window.addEventListener('resize', aimPointer);
    }
    function aimPointer() {
        if (!pointer) return;
        var box = cursor && cursor.isConnected ? cursor.getBoundingClientRect() : null;
        var direction = finished || !box ? '' : box.bottom < HEADER_PX ? 'up' : box.top > window.innerHeight ? 'down' : '';
        pointer.hidden = !direction;
        if (!direction) return;
        pointer.dataset.direction = direction;
        pointer.setAttribute('aria-label', 'Content is being edited ' + (direction === 'up' ? 'above' : 'below') + ': scroll to it');
    }

    /* 2. The reading order. Regions in page order: the intro's text, then each later section (and
       the "Since 2014" insert). Words come from each region's 2014 prose, skipping the red text
       (inserts, notes, drafts: not written yet), buttons and links, and anything not drawn
       (a closed section, a hidden tile). */
    function readingOrder() {
        var steps = [];
        var photo = intro.querySelector('ink-photo');
        if (photo) steps.push({ kind: 'part', part: photo, rect: function () { return besidePart(photo); } });
        var regions = [intro.querySelector('.text')].concat(all(document, 'body > section:not(.intro), body > details.revision-insert'));
        regions.forEach(function (region) {
            readWords(region, steps);
            partsWithoutWords(region).forEach(function (part) { steps.push(part); });
        });

        // The name read through: a double check right after its last word (Jared, 2026-12-21:
        // "small double checkmarks when the cursor finishes processing my name").
        var name = intro.querySelector('h1 small');
        var lastNameWord = -1;
        steps.forEach(function (step, index) { if (step.kind === 'word' && name && name.contains(step.node)) lastNameWord = index; });
        if (lastNameWord >= 0) steps.splice(lastNameWord + 1, 0, { kind: 'check', name: name });
        return steps;
    }

    /* One region's words, and a mark step after the last struck word of each owner: an edit or a
       draft block (whose struck words sit in a <del>), or a stet. */
    function readWords(region, steps) {
        var walker = document.createTreeWalker(region, NodeFilter.SHOW_TEXT, {
            acceptNode: function (node) {
                var parent = node.parentElement;
                if (parent.closest('ins, button, script, summary, .ink-note, .ink-list-box, .ink-checks')) return NodeFilter.FILTER_REJECT;
                if (parent.closest('a') && !parent.closest('ink-edit > del')) return NodeFilter.FILTER_REJECT;   // links are skipped, unless struck with their line
                if (parent.closest('details:not([open])')) return NodeFilter.FILTER_REJECT;   // a closed section still reports boxes for its hidden text
                return shown(parent) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
            },
        });
        var open = null, openWords = [];                           // the owner whose words we're in, and its words
        var blocks = [];                                           // struck draft blocks already given their mark step
        for (var node = walker.nextNode(); node; node = walker.nextNode()) {
            var struck = node.parentElement.closest('del');
            // A struck draft block (ink-choice) isn't read word by word: it's marked a paragraph at a
            // time instead (marksOf), so its words only mark where its one step goes (Jared, 2026-12-21).
            var block = struck && struck.closest('ink-choice');
            if (block) {
                if (open) { steps.push({ kind: 'mark', part: open, words: openWords }); open = null; openWords = []; }
                if (blocks.indexOf(block) === -1) { blocks.push(block); steps.push({ kind: 'mark', part: block, words: null }); }
                continue;
            }
            var owner = struck ? struck.closest('ink-edit') : node.parentElement.closest('.ink-stet');
            for (var match of node.textContent.matchAll(/\S+/g)) {
                if (open && owner !== open) { steps.push({ kind: 'mark', part: open, words: openWords }); open = null; openWords = []; }   // left a struck phrase: mark it
                var word = { kind: 'word', node: node, start: match.index, end: match.index + match[0].length };
                steps.push(word);
                if (owner) { open = owner; openWords.push(word); }
            }
        }
        if (open) steps.push({ kind: 'mark', part: open, words: openWords });
    }

    /* The region's marks that have no words to read: each is a "part" step, with the rectangle
       the cursor goes to (the first + for the work list, the row for the social links, the
       caret line for the "Since 2014" insert). */
    function partsWithoutWords(region) {
        var parts = [];
        if (region.matches('details.revision-insert')) {
            var summary = region.querySelector('summary');
            parts.push({ kind: 'part', part: region, rect: function () { return summary.getBoundingClientRect(); } });
        }
        if (region.querySelector('ink-grid')) {
            parts.push({ kind: 'part', part: region, rect: function () {
                var plus = all(region, '.ink-plus-row .ink-plus').filter(shown)[0];
                return (plus || region.querySelector('ink-grid')).getBoundingClientRect();
            } });
        }
        all(region, 'ink-social').forEach(function (social) {
            parts.push({ kind: 'part', part: social, rect: function () { return social.getBoundingClientRect(); } });
        });
        return parts;
    }

    /* Where the cursor waits by a part without words (the photo): one text line tall, at its
       right edge, halfway down. */
    function besidePart(part) {
        var box = part.getBoundingClientRect(), middle = (box.top + box.bottom) / 2;
        return { left: box.right, right: box.right + 6, top: middle - 12, bottom: middle + 12, height: 24 };
    }

    function wordRect(step) {
        var range = document.createRange();
        range.setStart(step.node, step.start);
        range.setEnd(step.node, step.end);
        var rects = range.getClientRects();
        return rects[rects.length - 1] || range.getBoundingClientRect();
    }

    /* 3a. The muttered sound for this mark, if it has one. Browsers only allow sound after the
       visitor has clicked or pressed a key on the page, so before that it stays silent. */
    function mutter(id) {
        var name = SOUNDS[id];
        if (!name) return;
        console.debug('[ink-reveal] sound slot:', name);
        if (!(navigator.userActivation && navigator.userActivation.hasBeenActive)) return;
        var audio = new Audio('sounds/' + name + '.mp3');
        audio.volume = 0.5;
        audio.play().catch(function () {});                       // no clip yet, or blocked: silence
    }

    /* A path's length in screen pixels. The photo's X is a 100-unit SVG stretched over the photo,
       drawn with vector-effect: non-scaling-stroke, which also measures its dashes in screen
       pixels, so its dash has to be the on-screen length too. The strikes are drawn 1:1 already. */
    function screenLength(path) {
        var svg = path.ownerSVGElement, box = svg.viewBox.baseVal;
        var scale = path.getAttribute('vector-effect') === 'non-scaling-stroke' && box && box.width ? svg.getBoundingClientRect().width / box.width : 1;
        return path.getTotalLength() * scale;
    }

    /* 3c. Draw strokes on one after another, like a pen: hide each path behind its own dash
       (length = the path's length), show the part's strokes, then slide each dash in at pen speed. */
    function drawStrokes(part, paths, time) {                     // time: a multiplier on the pen's time (default 1)
        paths = paths.filter(function (path) { return shown(path.ownerSVGElement); });
        paths.forEach(function (path) {
            var length = screenLength(path);
            path.style.strokeDasharray = length;
            path.style.strokeDashoffset = length;
        });
        part.classList.add('ink-struck');
        return paths.reduce(function (previous, path) {
            return previous.then(function () {
                if (finished) return null;
                var length = screenLength(path);
                return path.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }],
                    { duration: length / PEN_PX_PER_MS * (time || 1) * away() / TEMPO, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(function () {});
            });
        }, Promise.resolve()).then(function () {
            paths.forEach(function (path) {                        // back to a plain path (no dash) for later redraws
                path.getAnimations().forEach(function (animation) { animation.cancel(); });
                path.style.strokeDasharray = '';
                path.style.strokeDashoffset = '';
            });
        });
    }

    /* 3d. Write one piece of handwriting in with the pen (js/ink-pen.js). The pen hides the real
       letters the moment it starts, so marking it written (.ink-written, which shows it) never
       flashes the finished text; it hurries for parts the visitor has scrolled past. */
    function writeIn(element, order) {
        if (!element) return Promise.resolve();
        if (finished || !window.InkPen || !shown(element)) { element.classList.add('ink-written'); return Promise.resolve(); }
        var write = window.InkPen.write(element, { speed: (element.getBoundingClientRect().bottom < 0 ? 1 / HURRY : 1) / away() * TEMPO * HAND_TEMPO, order: order });
        element.classList.add('ink-written');
        return write;
    }
    function writeEach(elements, follow) {                        // several pieces, one after another
        return elements.reduce(function (previous, element) {
            return previous.then(function () {
                if (finished) return null;
                if (follow && shown(element)) moveCursor(element.getBoundingClientRect(), element);   // the cursor goes along, just after each piece
                return writeIn(element);
            });
        }, Promise.resolve());
    }

    /* The stet's "keep" is CSS-made text (.ink-stet::after), which the pen can't measure. While it's
       written, a real copy (.ink-stet-keep, styled the same in css/ink-reveal.css) stands in for it;
       then the copy goes and the CSS one shows, in the same place. */
    function writeKeep(stet) {
        var keep = document.createElement('span');
        keep.className = 'ink-stet-keep';
        keep.setAttribute('aria-hidden', 'true');
        keep.textContent = 'keep';
        stet.appendChild(keep);
        stet.classList.add('ink-stet-writing', 'ink-revealed');    // the underline shows; the CSS "keep" waits
        return writeIn(keep).then(function () {
            keep.remove();
            stet.classList.remove('ink-stet-writing');
        });
    }

    /* 3b. Select the struck phrase the way a person would: back to its first word, then extend
       the selection to its end (word by word, or for a long block in at most SELECT_STRIDES
       strides), then hold it while muttering. It's drawn with the CSS Custom Highlight API
       (::highlight(ink-select) in css/ink-reveal.css), so the visitor's own selection is never
       touched. Browsers without that API skip straight to the mutter. */
    function select(part, words) {
        var canHighlight = window.CSS && CSS.highlights && typeof Highlight === 'function';
        if (!canHighlight || !words || !words.length) { mutter(part.id); return beat(SELECT_HOLD_MS); }
        var first = words[0], startRect = wordRect(first);
        var stride = Math.max(1, Math.ceil(words.length / SELECT_STRIDES));
        var stops = words.filter(function (word, index) { return (index + 1) % stride === 0 || index === words.length - 1; });
        moveCursor({ right: startRect.left - 4, top: startRect.top, height: startRect.height }, first.node.parentElement);   // just before the first word
        return beat(SELECT_START_MS, startRect).then(function () {
            return stops.reduce(function (previous, word) {
                return previous.then(function () {
                    if (finished) return null;
                    var range = document.createRange();
                    range.setStart(first.node, first.start);
                    range.setEnd(word.node, word.end);
                    CSS.highlights.set('ink-select', new Highlight(range));
                    var wordBox = wordRect(word);
                    moveCursor(wordBox, word.node.parentElement);
                    return beat(SELECT_WORD_MS, wordBox);
                });
            }, Promise.resolve());
        }).then(function () {
            mutter(part.id);
            return beat(SELECT_HOLD_MS, startRect);
        });                                                        // still selected: mark() clears it once the writing is done
    }
    function clearSelection() { if (window.CSS && CSS.highlights) CSS.highlights.delete('ink-select'); }

    /* The photo note, "<-- Needs current headshot": a person writes the words, then draws the arrow back toward
       the photo. So: the words first, then the arrow's characters from its tail to its head. */
    function arrowLast(plan) {
        var arrow = [], words = [];
        plan.forEach(function (step) { (/[<-]/.test(step.letter.character) && !words.length ? arrow : words).push(step); });
        return words.concat(arrow.reverse());
    }

    /* The double check after the name: two small ticks, drawn on like the strikes, then the
       cursor steps past them. An absolutely placed span with no offsets sits exactly where the
       text ends but takes no room, so the centred heading doesn't shift (css/ink-reveal.css). */
    function addChecks(name) {
        if (checks) return checks;
        var SVG = 'http://www.w3.org/2000/svg';
        checks = document.createElement('span');
        checks.className = 'ink-checks';
        checks.setAttribute('aria-hidden', 'true');
        var svg = document.createElementNS(SVG, 'svg');
        svg.setAttribute('viewBox', '0 0 26 14');
        svg.setAttribute('focusable', 'false');
        ['M1 8 L5 12 L13 2', 'M9 9 L12 12 L22 2'].forEach(function (d) {   // the first tick, then the second overlapping it
            var path = document.createElementNS(SVG, 'path');
            path.setAttribute('d', d);
            path.setAttribute('vector-effect', 'non-scaling-stroke');   // screenLength measures it in screen pixels
            svg.appendChild(path);
        });
        checks.appendChild(svg);
        name.appendChild(checks);
        return checks;
    }
    function drawChecks(name) {
        var part = addChecks(name);
        return drawStrokes(part, all(part, 'path'), CHECK_TIME).then(function () {
            if (!finished) moveCursor(part.getBoundingClientRect(), name);
            return beat(AFTER_MARK_MS, part.getBoundingClientRect());
        });
    }

    /* A struck draft block, paragraph by paragraph (Jared, 2026-12-21: "highlight each paragraph
       and X it out before moving on"):
         1. the cursor goes to the end of the paragraph and the whole paragraph is selected at once
         2. a held beat, then that paragraph's strike is drawn (its squiggle: the one that starts
            within the paragraph's lines, js/ink-squiggle.js draws one per paragraph)
         3. the selection clears, a short beat, and on to the next paragraph */
    function strikeParagraphs(choice) {
        var canHighlight = window.CSS && CSS.highlights && typeof Highlight === 'function';
        var squiggles = all(choice, 'del .ink-squiggle');
        choice.classList.add('ink-struck');                        // every strike hidden behind its dash first (drawStrokes)
        squiggles.forEach(function (svg) { all(svg, 'path').forEach(function (path) { var length = screenLength(path); path.style.strokeDasharray = length; path.style.strokeDashoffset = length; }); });
        return all(choice, 'del > p').reduce(function (previous, paragraph) {
            return previous.then(function () {
                if (finished) return null;
                var box = paragraph.getBoundingClientRect();
                var range = document.createRange();
                range.selectNodeContents(paragraph);
                var lines = range.getClientRects();                                           // the text's own line boxes, not the block's
                moveCursor(lines[lines.length - 1] || box, paragraph);                        // 1. after the paragraph's last word
                if (canHighlight) CSS.highlights.set('ink-select', new Highlight(range));
                var mine = squiggles.filter(function (svg) {
                    var top = svg.getBoundingClientRect().top;
                    return top >= box.top - 2 && top < box.bottom;
                });
                return beat(SELECT_HOLD_MS, box).then(function () {                          // 2.
                    return drawStrokes(choice, mine.reduce(function (paths, svg) { return paths.concat(all(svg, 'path')); }, []));
                }).then(function () { clearSelection(); return beat(AFTER_MARK_MS, box); }); // 3.
            });
        }, Promise.resolve());
    }

    /* 3c-d. What marking each kind of part draws and writes, in order. */
    function marksOf(part) {
        var squiggles = function () { return drawStrokes(part, all(part, '.ink-squiggle path')); };
        if (part.matches('ink-photo')) {                           // the note first, then the X through the face (Jared, 2026-12-21)
            return writeIn(part.querySelector('.ink-photo-note'), arrowLast)
                .then(function () { return drawStrokes(part, all(part, '.ink-photo-x path'), X_TIME); });
        }
        if (part.matches('.ink-stet')) return writeKeep(part);
        if (part.matches('ink-edit')) return squiggles().then(function () { return writeIn(part.querySelector('ins.ink-insert')); });
        if (part.matches('ink-choice')) {                          // the struck block a paragraph at a time, its note, then the draft beside it
            return strikeParagraphs(part).then(function () { return writeEach(all(part, ':scope > ins.ink-note, .ink-choice-current')); });
        }
        if (part.matches('ink-social')) return squiggles().then(function () { return writeEach(all(part, 'ins.ink-insert-icon, .ink-social-plus')); });   // the strikes, the accounts to add, then its +
        if (part.matches('details.revision-insert')) return writeIn(part.querySelector('summary'));
        if (part.matches('section.work-grid')) {                   // the grid makes room, then the + marks, the line joining them, the list
            part.classList.add('ink-grid-arrived');                // js/ink-grid.js place(): from its centred layout to the one with the list beside it
            all(part, 'ink-grid').forEach(function (grid) { if (grid.place) grid.place(); });
            return wait(GRID_SHIFT_MS / away()).then(function () {
                return all(part, '.ink-plus-row .ink-plus').filter(shown).reduce(function (previous, plus) {
                    return previous.then(function () {
                        if (finished) return null;
                        moveCursor(plus.getBoundingClientRect(), plus);
                        return writeIn(plus);
                    });
                }, Promise.resolve());
            }).then(function () {
                var arrows = part.querySelector('.ink-arrows');
                if (!arrows) return null;
                arrows.classList.add('ink-written');               // its paths are hidden behind their dashes first (drawStrokes)
                return drawStrokes(part, all(arrows, 'path'));
            }).then(function () {                                  // the heading, then each project in turn, its x with it
                var list = part.querySelector('.ink-list');
                if (list) list.classList.add('ink-written');       // the list shows; its items stay hidden until written
                return writeEach(all(part, '.ink-list-title, .ink-list > li'), true);
            });
        }
        return Promise.resolve();
    }

    /* One mark, start to finish (3a-d). A part with no struck words (the photo, the work list)
       just gets its mutter. The selection stays up through the strikes and the writing. */
    function mark(part, words) {
        var rect = part.getBoundingClientRect();
        return beat(REREAD_MS, rect).then(function () {
            return words && words.length ? select(part, words) : mutter(part.id);
        }).then(function () { return marksOf(part); })
            .then(clearSelection).then(function () { return beat(AFTER_MARK_MS, rect); });
    }

    /* Every mark showing and every running animation done: the end of the walk (6), or a
       finish (5). */
    function revealAll() {
        root.classList.add('ink-reveal-done');                     // css/ink-reveal.css hides nothing from here on, even marks made later
        clearSelection();
        if (window.InkPen) window.InkPen.finish();                // any writing in progress: the real text, now
        all(document, '.ink-stet-keep').forEach(function (keep) { keep.remove(); });
        all(document, '.ink-stet-writing').forEach(function (stet) { stet.classList.remove('ink-stet-writing'); });
        all(document, PARTS).forEach(function (part) { part.classList.add('ink-struck', 'ink-revealed'); });
        all(document, 'section.work-grid').forEach(function (section) { section.classList.add('ink-grid-arrived'); });
        all(document, 'ink-grid').forEach(function (grid) { if (grid.place) grid.place(); });   // the grid's full layout, list beside it
        all(document, HANDWRITING).forEach(function (element) { element.classList.add('ink-written'); });
        var name = intro.querySelector('h1 small');
        if (name) addChecks(name).classList.add('ink-struck');      // the name counts as read
        all(document, STROKES).forEach(function (path) {
            path.getAnimations().forEach(function (animation) { animation.cancel(); });
            path.style.strokeDasharray = '';
            path.style.strokeDashoffset = '';
        });
    }

    /* 5. Everything at once, and the cursor and pointer gone. */
    function finish() {
        if (finished) return;
        finished = true;
        revealAll();
        if (cursor) cursor.remove();
        aimPointer();
    }

    /* 3. Walk the reading order. */
    function run() {
        if (finished) return null;                                 // published (or a mark reached for) before the cursor got going: it never starts
        cursor = document.createElement('span');
        cursor.className = 'ink-reveal-cursor';
        cursor.setAttribute('aria-hidden', 'true');
        document.body.appendChild(cursor);
        buildPointer();
        var steps = readingOrder();
        return steps.reduce(function (previous, step) {
            return previous.then(function () {
                if (finished) return null;
                if (step.kind === 'mark') return mark(step.part, step.words);
                if (step.kind === 'check') return drawChecks(step.name);
                var getRect = step.kind === 'part' ? step.rect : function () { return wordRect(step); };
                return untilOnScreen(getRect).then(function () {
                    var rect = getRect();
                    moveCursor(rect, step.kind === 'part' ? step.part : step.node.parentElement);
                    if (step.kind === 'part') return mark(step.part);
                    return beat(WORD_MS, rect);
                });
            }).catch(function (error) { console.error('[ink-reveal]', error); finish(); });
        }, Promise.resolve()).then(function () {
            if (finished) return;
            revealAll();                                           // 6. anything not reached shows now
            finished = true;
            aimPointer();
            cursor.classList.add('is-done');                       // read everything: blink, fade, go
            setTimeout(function () { cursor.remove(); }, 5000);
        });
    }

    // 4-5. What the visitor does that the cursor listens to.
    document.addEventListener('pointermove', function (event) { pointerY = event.clientY; }, { passive: true });
    function reachedForAMark(event) {                             // reaching for an edit: don't make them wait
        if (event.target.closest && event.target.closest(PARTS + ', .ink-list-box, .ink-plus')) finish();
    }
    document.addEventListener('pointerdown', reachedForAMark);
    document.addEventListener('focusin', reachedForAMark);
    document.addEventListener('click', function (event) {
        if (event.target.closest('.ink-publish-run')) finish();
    }, true);

    /* 1. Settled: loaded, fonts in, and no prompt open (the arrival prompt is a modal <dialog>). */
    function untilNoDialog() {
        return new Promise(function (resolve) {
            (function check() {
                if (!document.querySelector('dialog[open]')) return resolve();
                setTimeout(check, 150);
            }());
        });
    }
    var loaded = document.readyState === 'complete' ? Promise.resolve()
        : new Promise(function (resolve) { window.addEventListener('load', resolve, { once: true }); });
    loaded.then(function () { return document.fonts ? document.fonts.ready : null; })
        .then(function () { return wait(300); })                 // let the font-driven strike redraw land
        .then(untilNoDialog)
        .then(function () { return wait(START_MS); })            // the 2014 page on its own for a moment, then the editing starts
        .then(run);
}());
