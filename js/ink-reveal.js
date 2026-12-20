/* The attention cursor: a terminal's block cursor reads the intro like a person would, and the
 * red-pen marks happen as it goes. TRIAL (feature/attention-cursor): the intro only, to see how
 * it feels before the rest of the page gets the same treatment.
 *
 * Why: visitors found the fully marked-up page bewildering on arrival. Watching the marks happen,
 * one at a time and in reading order, explains them without a word of instruction.
 *
 * How it runs (only when <head> set html.ink-reveal, i.e. JS on and no reduced-motion request;
 * css/ink-reveal.css hides the marks until their part gets a class):
 *   1. wait until the page is settled: loaded, fonts in (js/ink-squiggle.js redraws every strike
 *      when they arrive, which would cut a drawing short), and the arrival prompt closed
 *   2. build the reading order: the photo first, then every word of the intro text, with a
 *      "mark" step right after the last struck word of each edit and of the stet, and a
 *      "check" step (a small double tick) right after the last word of Jared's name
 *   3. walk it. Each word: the cursor glides to just after it, then a beat (WORD_MS). Each mark:
 *        a. a short pause, as if reading the phrase again
 *        b. the cursor jumps back to the phrase's first word and selects it word by word, the
 *           way a person shift-selects text, then holds it selected while muttering (select,
 *           mutter). Jared, 2026-11-27: "as if I'm working through it"
 *        c. the selection clears and the strike draws on, stroke by stroke, at pen speed (.ink-struck)
 *        d. the handwriting is written in, stroke by stroke, by js/ink-pen.js (.ink-revealed)
 *   4. pacing follows the visitor (option 1 from the design talk, 2026-11-26):
 *        - it never reads below the bottom of the screen: it waits there, blinking, for a scroll
 *        - anything the visitor has already scrolled past goes by much faster (HURRY)
 *        - the mouse resting near the line it's reading slows it down (LINGER)
 *        - a hidden tab pauses it
 *   5. one way only: classes are only ever added. A click on the intro, or Publish, finishes
 *      everything at once, so the cursor never stands between the visitor and the editor
 *   6. at the end the cursor blinks a few times and fades away */
(function () {
    'use strict';

    var root = document.documentElement;
    if (!root.classList.contains('ink-reveal')) return;           // reduced motion or no JS: marks are just there

    // Pace (Jared, 2026-11-27: the first trial was "too fast even in default scanning mode")
    var WORD_MS = 260;               // a beat per word: about 230 words a minute, an easy read
    var REREAD_MS = 450;             // the pause on a struck phrase, as if reading it again
    var SELECT_START_MS = 300;       // the cursor back at the phrase's start, before selecting
    var SELECT_WORD_MS = 140;        // each word added to the selection
    var SELECT_HOLD_MS = 700;        // the phrase held selected (the mutter plays here)
    var AFTER_MARK_MS = 450;         // the pause once a mark is done
    var PEN_PX_PER_MS = 0.45;        // how fast a strike is drawn, in screen pixels
    var X_TIME = 0.75;               // the photo's X takes 75% of a strike's time (Jared, 2026-11-27)
    var HURRY = 0.15;                // time multiplier for parts the visitor has scrolled past
    var LINGER = 1.6;                // time multiplier while the mouse rests near the line
    var BOTTOM_MARGIN = 16;          // px: the cursor waits this far above the screen's bottom edge
    var START_MS = 1500;             // the untouched 2014 page, on its own, before the first mark (Jared, 2026-12-21: "a brief pause to get going")

    /* The one speed knob for the whole reveal (Jared, 2026-12-20: "speed the overall animated
       editing effect by 50%"). Every pace above is divided by it: the beats (beat), the strikes
       (drawStrokes) and the handwriting (writeIn's InkPen speed). 1 = the 2026-11-27 pacing. */
    var TEMPO = 1.5;
    var HAND_TEMPO = 4 / 3;          // the handwriting alone, on top of TEMPO (Jared, 2026-12-21: "33% faster"); writeIn

    /* The sound slots: which mark mutters what. Jared records these (2026-11-26: things like
       "no, no no..."); until a clip exists at sounds/<name>.mp3 its slot is silent.
       PLACEHOLDER: Jared's recordings. */
    var SOUNDS = { headshot: 'no-no-no', 'role-1': 'hm', 'line-2': 'sigh', 'line-3-end': 'ugh' };

    var intro = document.querySelector('.intro');
    var finished = false;
    var pointerY = -1000;                                          // the mouse's last height on screen
    var cursor;
    var checks = null;                                             // the double check after Jared's name, once drawn (drawChecks)
    var CHECK_TIME = 0.6;            // the checks are quick ticks: 60% of a strike's pen time

    function wait(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

    /* A beat of `ms`, stretched or squeezed by where the visitor is (4), paused while the tab is
       hidden, and skipped entirely once everything has been finished (5). */
    function beat(ms, rect) {
        if (finished) return Promise.resolve();
        var factor = 1;
        if (rect && rect.bottom < 0) factor = HURRY;                                  // already scrolled past
        else if (rect && Math.abs(pointerY - (rect.top + rect.bottom) / 2) < 60) factor = LINGER;
        return untilVisibleTab().then(function () { return wait(ms * factor / TEMPO); });
    }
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

    /* Put the cursor just after a rectangle (a word, or the photo), as tall as it, in page
       coordinates so it scrolls with the text. */
    function moveCursor(rect, sizeFrom) {
        cursor.style.fontSize = getComputedStyle(sizeFrom).fontSize;
        cursor.style.left = (rect.right + window.scrollX + 2) + 'px';
        cursor.style.top = (rect.top + window.scrollY) + 'px';
        cursor.style.height = rect.height + 'px';
    }

    /* 2. The reading order. Words come from the intro's text, skipping the red inserts (they
       aren't written yet), the button, and anything else that isn't 2014 prose. */
    function readingOrder() {
        var steps = [];
        var photo = intro.querySelector('ink-photo');
        if (photo) steps.push({ kind: 'photo', part: photo });
        var walker = document.createTreeWalker(intro.querySelector('.text'), NodeFilter.SHOW_TEXT, {
            acceptNode: function (node) {
                return node.parentElement.closest('ins, a, button, script') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
            },
        });
        var open = null, openWords = [];                           // the edit or stet whose words we're in, and its words
        for (var node = walker.nextNode(); node; node = walker.nextNode()) {
            var owner = node.parentElement.closest('del.ink-strike') ? node.parentElement.closest('ink-edit')
                : node.parentElement.closest('.ink-stet');
            var words = node.textContent.matchAll(/\S+/g);
            for (var match of words) {
                if (open && owner !== open) { steps.push({ kind: 'mark', part: open, words: openWords }); open = null; openWords = []; }   // left a struck phrase: mark it
                var word = { kind: 'word', node: node, start: match.index, end: match.index + match[0].length };
                steps.push(word);
                if (owner) { open = owner; openWords.push(word); }
            }
        }
        if (open) steps.push({ kind: 'mark', part: open, words: openWords });

        // The name read through: a double check right after its last word (Jared, 2026-12-21:
        // "small double checkmarks when the cursor finishes processing my name").
        var name = intro.querySelector('h1 small');
        var lastNameWord = -1;
        steps.forEach(function (step, index) { if (step.kind === 'word' && name && name.contains(step.node)) lastNameWord = index; });
        if (lastNameWord >= 0) steps.splice(lastNameWord + 1, 0, { kind: 'check', name: name });
        return steps;
    }

    /* Where the cursor waits by the photo: one text line tall, at the photo's right edge, halfway down. */
    function besidePhoto(photo) {
        var box = photo.getBoundingClientRect(), middle = (box.top + box.bottom) / 2;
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

    /* 3b. Draw strokes on one after another, like a pen: hide each path behind its own dash
       (length = the path's length), show the part, then slide each dash in at pen speed. */
    function drawStrokes(part, paths, time) {                     // time: a multiplier on the pen's time (default 1)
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
                    { duration: length / PEN_PX_PER_MS * (time || 1) / TEMPO, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(function () {});
            });
        }, Promise.resolve()).then(function () {
            paths.forEach(function (path) {                        // back to a plain path (no dash) for later redraws
                path.getAnimations().forEach(function (animation) { animation.cancel(); });
                path.style.strokeDasharray = '';
                path.style.strokeDashoffset = '';
            });
        });
    }

    /* 3d. Write the handwriting in with the pen (js/ink-pen.js). The pen hides the real letters
       the moment it starts (so showing the part never flashes the finished text), and hurries
       for parts the visitor has scrolled past. */
    function writeIn(part, element, order) {
        if (!element || finished || !window.InkPen) { part.classList.add('ink-revealed'); return Promise.resolve(); }
        var write = window.InkPen.write(element, { speed: (part.getBoundingClientRect().bottom < 0 ? 1 / HURRY : 1) * TEMPO * HAND_TEMPO, order: order });
        part.classList.add('ink-revealed');
        return write;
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
        stet.classList.add('ink-stet-writing');                    // hides the CSS "keep" meanwhile
        return writeIn(stet, keep).then(function () {
            keep.remove();
            stet.classList.remove('ink-stet-writing');
        });
    }

    /* 3b. Select the struck phrase the way a person would: back to its first word, then extend
       the selection word by word to its end, then hold it while muttering. It's drawn with the
       CSS Custom Highlight API (::highlight(ink-select) in css/ink-reveal.css), so the visitor's
       own selection is never touched. Browsers without that API skip straight to the mutter. */
    function select(part, words) {
        var canHighlight = window.CSS && CSS.highlights && typeof Highlight === 'function';
        if (!canHighlight || !words || !words.length) { mutter(part.id); return beat(SELECT_HOLD_MS); }
        var first = words[0], startRect = wordRect(first);
        moveCursor({ right: startRect.left - 4, top: startRect.top, height: startRect.height }, first.node.parentElement);   // just before the first word
        return beat(SELECT_START_MS, startRect).then(function () {
            return words.reduce(function (previous, word) {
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
        });                                                        // still selected: mark() clears it once the note is written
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
        return drawStrokes(part, Array.prototype.slice.call(part.querySelectorAll('path')), CHECK_TIME).then(function () {
            if (!finished) moveCursor(part.getBoundingClientRect(), name);
            return beat(AFTER_MARK_MS, part.getBoundingClientRect());
        });
    }

    /* One mark, start to finish (3a-d). The photo has no words to select: it just gets its mutter.
       The selection stays up through the strike and the writing, and clears once the note is done. */
    function mark(part, words) {
        var rect = part.getBoundingClientRect();
        return beat(REREAD_MS, rect).then(function () {
            return part.matches('ink-photo') ? mutter(part.id) : select(part, words);
        }).then(function () {
            if (part.matches('ink-photo')) {
                return drawStrokes(part, Array.prototype.slice.call(part.querySelectorAll('.ink-photo-x path')), X_TIME)
                    .then(function () { var note = part.querySelector('.ink-photo-note'); return writeIn(part, note, arrowLast); });
            }
            if (part.matches('.ink-stet')) return writeKeep(part);
            return drawStrokes(part, Array.prototype.slice.call(part.querySelectorAll('.ink-squiggle path')))
                .then(function () { var insert = part.querySelector('ins.ink-insert'); return writeIn(part, insert); });
        }).then(clearSelection).then(function () { return beat(AFTER_MARK_MS, rect); });
    }

    /* 5. Everything at once: every mark showing, every running animation done. */
    function finish() {
        if (finished) return;
        finished = true;
        clearSelection();
        if (window.InkPen) window.InkPen.finish();                // any writing in progress: the real text, now
        Array.prototype.forEach.call(intro.querySelectorAll('.ink-stet-keep'), function (keep) { keep.remove(); });
        Array.prototype.forEach.call(intro.querySelectorAll('.ink-stet-writing'), function (stet) { stet.classList.remove('ink-stet-writing'); });
        Array.prototype.forEach.call(intro.querySelectorAll('ink-edit, ink-photo, .ink-stet'), function (part) {
            part.classList.add('ink-struck', 'ink-revealed');
        });
        var name = intro.querySelector('h1 small');
        if (name) addChecks(name).classList.add('ink-struck');      // the name counts as read
        Array.prototype.forEach.call(intro.querySelectorAll('.ink-squiggle path, .ink-photo-x path, .ink-checks path'), function (path) {
            path.getAnimations().forEach(function (animation) { animation.cancel(); });
            path.style.strokeDasharray = '';
            path.style.strokeDashoffset = '';
        });
        if (cursor) cursor.remove();
    }

    /* 3. Walk the reading order. */
    function run() {
        cursor = document.createElement('span');
        cursor.className = 'ink-reveal-cursor';
        cursor.setAttribute('aria-hidden', 'true');
        document.body.appendChild(cursor);
        var steps = readingOrder();
        return steps.reduce(function (previous, step) {
            return previous.then(function () {
                if (finished) return null;
                if (step.kind === 'mark') return mark(step.part, step.words).catch(function (error) { console.error('[ink-reveal]', error); finish(); });
                if (step.kind === 'check') return drawChecks(step.name);
                var getRect = step.kind === 'photo' ? function () { return besidePhoto(step.part); } : function () { return wordRect(step); };
                return untilOnScreen(getRect).then(function () {
                    var rect = getRect();
                    moveCursor(rect, step.kind === 'photo' ? intro.querySelector('.text p') : step.node.parentElement);
                    if (step.kind === 'photo') return mark(step.part);
                    return beat(WORD_MS, rect);
                });
            });
        }, Promise.resolve()).then(function () {
            if (finished) return;
            finished = true;                                       // 6. read everything: blink, fade, go
            cursor.classList.add('is-done');
            setTimeout(function () { cursor.remove(); }, 5000);
        });
    }

    // 4-5. What the visitor does that the cursor listens to.
    document.addEventListener('pointermove', function (event) { pointerY = event.clientY; }, { passive: true });
    intro.addEventListener('pointerdown', finish);                // reaching for an edit: don't make them wait
    intro.addEventListener('focusin', finish);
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
