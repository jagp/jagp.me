/* InkPen: writes red handwriting stroke by stroke, like a pen, over the real text.
 *
 * Why: the red pen's font (Shadows Into Light) is stored, like every font, as filled outlines,
 * with no record of how a hand moves. Its pen-path tracing (js/vendor/shadows-into-light.strokes.json,
 * from the MIT-licensed Vara library, traced from the OFL font) has each letter as the pen
 * strokes that make it. Jared, 2026-11-27: the wipe "looks very artificial and not like a person
 * writes"; he picked this ("A").
 *
 * InkPen.write(element, options) -> Promise, resolved when the writing is done:
 *   1. measure where every letter of the element's text sits, with the element's tilt (rotate)
 *      switched off for a moment, so positions are in the element's own, untilted frame
 *   2. hide the real letters (.ink-pen-writing: transparent text, the caret ^ kept) and lay an
 *      SVG over the element, inside it, so it tilts with it
 *   3. for each letter that has a tracing, centre the traced strokes on the real letter, at the
 *      font's scale, on its baseline (UNITS_PER_EM, BASELINE: matched by eye against the real
 *      font, 2026-11-27)
 *   4. draw the strokes in order at pen speed, with a short lift between letters and a longer
 *      one between words (the stroke-dash trick, as in js/ink-reveal.js)
 *   5. done: the SVG goes and the real text shows, identical letters in the same place, so the
 *      hand-off doesn't show, and the text is ordinary (editable, selectable) text again
 * Letters with no tracing (anything outside plain ASCII) just appear with the rest at the end.
 * InkPen.finish() ends every writing in progress at once (5). */
(function () {
    'use strict';

    var SVG = 'http://www.w3.org/2000/svg';
    var UNITS_PER_EM = 46;            // tracing units per em of the real font
    var BASELINE = 16;                // tracing units from the tracing's origin up to its baseline
    var STROKE = 1.15;                // pen width, in tracing units (matches the font's line weight)...
    var MIN_STROKE_PX = 1.2;          // ...but never thinner on screen than the browser draws small text
    var PEN_EM_PER_MS = 0.012;        // writing speed: ems of stroke per millisecond
    var LETTER_LIFT_MS = 35;          // the pen lifting between letters...
    var WORD_LIFT_MS = 140;           // ...and between words

    var font = null;                  // the tracing, once loaded
    var running = [];                 // writings in progress, for finish()
    var ready = fetch('js/vendor/shadows-into-light.strokes.json')
        .then(function (response) { if (!response.ok) throw new Error(response.status); return response.json(); })
        .then(function (data) { font = data; })
        .catch(function (error) { console.error('[ink-pen] no tracing, handwriting will just appear', error); });

    function wait(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

    /* Is the pen's own font actually in use, for this element? Its font stack must name it first,
       and the font must have loaded. If the browser fell back to another font (a stale cached
       page or stylesheet, a blocked font request), the traced strokes wouldn't match the letters they
       hand over to, so the text just appears instead. (Seen 2026-11-27: Segoe Print, the next
       font in --ink-font, showing up bigger and higher than the strokes.) */
    function fontLoaded(element) {
        var stack = getComputedStyle(element).fontFamily;          // a stale stylesheet can still name an older font first
        if (stack.replace(/["']/g, '').split(',')[0].trim() !== 'Shadows Into Light') return false;
        var found = false;
        if (document.fonts) document.fonts.forEach(function (face) {    // a set, not a list: forEach, not some()
            if (face.family.replace(/["']/g, '') === 'Shadows Into Light' && face.status === 'loaded') found = true;
        });
        return found;
    }

    /* Where the baseline sits in a line of the real font, as a fraction of the font size down
       from the top of a letter's box. Measured once: a zero-height inline box sits on the baseline. */
    var baselineRatio = null;
    function measureBaseline(sample) {
        var probe = document.createElement('span');
        probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:inherit;';
        probe.textContent = 'x';
        var marker = document.createElement('span');
        marker.style.cssText = 'display:inline-block;width:0;height:0;';
        probe.appendChild(marker);
        sample.appendChild(probe);
        var range = document.createRange();
        range.selectNodeContents(probe.firstChild);
        var size = parseFloat(getComputedStyle(probe).fontSize);
        baselineRatio = (marker.getBoundingClientRect().bottom - range.getBoundingClientRect().top) / size;
        probe.remove();
    }

    /* 1. Every letter's box, relative to the element, with its tilt switched off while measuring. */
    function measureLetters(element) {
        var tilt = element.style.rotate;
        element.style.rotate = '0deg';
        var origin = element.getBoundingClientRect();
        var letters = [];
        var walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        for (var node = walker.nextNode(); node; node = walker.nextNode()) {
            var size = parseFloat(getComputedStyle(node.parentElement).fontSize);
            for (var index = 0; index < node.textContent.length; index++) {
                var range = document.createRange();
                range.setStart(node, index);
                range.setEnd(node, index + 1);
                var box = range.getBoundingClientRect();
                letters.push({
                    character: node.textContent[index],
                    centre: (box.left + box.right) / 2 - origin.left,
                    baseline: box.top - origin.top + baselineRatio * size,
                    size: size,
                });
            }
        }
        element.style.rotate = tilt;
        return letters;
    }

    /* 3. One letter's strokes, centred on the real letter, in the overlay SVG. */
    function placeLetter(svg, letter) {
        var glyph = font.c[letter.character.charCodeAt(0)];
        if (!glyph) return [];
        var outer = document.createElementNS(SVG, 'g');
        var inner = document.createElementNS(SVG, 'g');
        outer.appendChild(inner);
        var paths = glyph.paths.map(function (part) {
            var path = document.createElementNS(SVG, 'path');
            path.setAttribute('d', part.d);
            path.setAttribute('transform', 'translate(' + part.mx + ' ' + -part.my + ')');
            inner.appendChild(path);
            return path;
        });
        svg.appendChild(outer);
        var bounds = inner.getBBox();                              // the strokes' own extent, to centre them
        var scale = letter.size / UNITS_PER_EM;
        outer.style.strokeWidth = Math.max(STROKE, MIN_STROKE_PX / scale);   // in tracing units, so it scales with the letter
        outer.setAttribute('transform', 'translate(' + letter.centre + ' ' + letter.baseline + ') scale(' + scale + ') translate(' +
            -(bounds.x + bounds.width / 2) + ' ' + BASELINE + ')');
        paths.forEach(function (path) {                            // hidden behind its own dash until drawn (4)
            var length = path.getTotalLength();
            path.style.strokeDasharray = length;
            path.style.strokeDashoffset = length;
        });
        return paths.map(function (path) { return { path: path, scale: scale }; });
    }

    /* The whole writing: 1-5. options.speed multiplies the pen speed (the reveal hurries
       through parts the visitor has scrolled past); options.order(plan) -> plan reorders the
       letters ({letter: {character, ...}, strokes}), for notes not written left to right. */
    function write(element, options) {
        options = options || {};
        element.classList.add('ink-pen-writing');                      // 2. right away, so the finished text never flashes
        return ready.then(function () {
            // Nothing to write: no tracing, the wrong font, no text, or the element isn't drawn at all
            // (display: none, e.g. a note hidden by the stylesheet). An undrawn element
            // measures as all zeros, and measureBaseline caches its one measurement for every later
            // writing, so measuring one would put all the handwriting a line too high (2026-12-21).
            if (!font || !fontLoaded(element) || !element.textContent.trim() || !element.getClientRects().length) { element.classList.remove('ink-pen-writing'); return null; }
            if (baselineRatio === null) measureBaseline(element);
            var letters = measureLetters(element);
            // The overlay is placed from the element's own corner, so the element must be its
            // containing block: an unpositioned one (a work-list item) is made relative while written.
            var unpositioned = getComputedStyle(element).position === 'static';
            if (unpositioned) element.style.position = 'relative';
            var svg = document.createElementNS(SVG, 'svg');
            svg.setAttribute('class', 'ink-pen');
            svg.setAttribute('aria-hidden', 'true');
            element.appendChild(svg);
            var job = { done: false, element: element, svg: svg, unpositioned: unpositioned };
            running.push(job);
            var speed = PEN_EM_PER_MS * (options.speed || 1);
            var plan = letters.map(function (letter) { return { letter: letter, strokes: placeLetter(svg, letter) }; });
            if (options.order) plan = options.order(plan);             // e.g. the photo note: its arrow last
            return plan.reduce(function (previous, step) {             // 4. letter after letter, stroke after stroke
                return previous.then(function () {
                    if (job.done) return null;
                    if (/\s/.test(step.letter.character)) return wait(WORD_LIFT_MS / (options.speed || 1));
                    return step.strokes.reduce(function (before, stroke) {
                        return before.then(function () {
                            if (job.done) return null;
                            var length = stroke.path.getTotalLength();
                            var ems = length * stroke.scale / step.letter.size;
                            return stroke.path.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }],
                                { duration: ems / speed, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(function () {});
                        });
                    }, Promise.resolve()).then(function () { return wait(LETTER_LIFT_MS / (options.speed || 1)); });
                });
            }, Promise.resolve()).then(function () { end(job); });
        });
    }

    /* 5. Hand over to the real text. */
    function end(job) {
        if (job.done) return;
        job.done = true;
        job.svg.remove();
        if (job.unpositioned) job.element.style.position = '';
        // The 2014 stylesheet fades every span's colour (css/portfolio.css 'a, span' transition), which
        // would fade the real text in from transparent: switch transitions off for the hand-off itself.
        var element = job.element, transition = element.style.transition;
        element.style.transition = 'none';
        element.classList.remove('ink-pen-writing');
        void getComputedStyle(element).color;                      // apply the colour now, with no transition...
        element.style.transition = transition;                      // ...then put transitions back
        running = running.filter(function (other) { return other !== job; });
    }

    function finish() { running.slice().forEach(end); }

    window.InkPen = { write: write, finish: finish, ready: ready };
}());
