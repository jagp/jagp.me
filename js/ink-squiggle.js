/* Squiggle strikes: hand-drawn pen strokes through struck text, slightly different every time
 * but the SAME every reload (spec batch 3, section 11).
 *
 * How "random but stable" works:
 *   1. each strike gets a seed from a hash of something stable about it (its element id or text,
 *      plus which line of the text it covers): hashSeed("role-1:0")
 *   2. a tiny seeded random generator (mulberry32) turns that seed into a repeatable stream of
 *      numbers, so the wobbles come out identical on every visit
 *   3. squigglePath() spends those numbers drawing an SVG path inside a width x height box
 *
 * Styles:
 *   scribble  2-3 back-and-forth zig-zag passes over the words (a firm cross-out)
 *   wobble    one gently wavering line (struck sentences, arrows, the headshot's X)
 *   slash     one diagonal pen stroke across a whole paragraph, bottom-left to top-right
 *             ("half an X": the editor's mark for "this paragraph goes", light enough to read through)
 *   cross     an X: a slash and its mirror image, two strokes (a struck icon, .ink-strike-box)
 *
 * Under Node (test/ink-squiggle.test.js) only the pure pieces are exported. In the browser it
 * publishes window.InkSquiggle and draws every struck element already on the page. */
(function () {
    'use strict';

    /* FNV-1a: a short, well-spread 32-bit hash of a string. */
    function hashSeed(text) {
        var hash = 0x811c9dc5;
        for (var index = 0; index < text.length; index++) {
            hash ^= text.charCodeAt(index);
            hash = Math.imul(hash, 0x01000193);
        }
        return hash >>> 0;
    }

    /* mulberry32: a seeded generator returning numbers in [0, 1). */
    function rng(seed) {
        var state = seed >>> 0;
        return function () {
            state = (state + 0x6D2B79F5) >>> 0;
            var mixed = Math.imul(state ^ (state >>> 15), state | 1);
            mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
            return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
        };
    }

    /* An SVG path "d" drawn inside a width x height box (every point is clamped into it).
     *   wobble:            ~one segment per 40px, each bending a little above or below the middle
     *   slash:             ~one segment per 120px along the box's diagonal (see the slash branch)
     *   scribble:          the pen sweeps across, dipping between an upper and a lower band of the
     *                      line (about 30% and 70% of its height), each turn a little irregular;
     *                      then sweeps back (and maybe forth again) over the same words */
    function squigglePath(width, height, seed, style) {
        var random = rng(seed);
        var boxWidth = Math.max(width, 1), boxHeight = Math.max(height, 1);
        var middle = boxHeight / 2;
        function point(x, y) {                                    // "x y", clamped and rounded
            var clampedX = Math.min(boxWidth, Math.max(0, x));
            var clampedY = Math.min(boxHeight, Math.max(0, y));
            return (Math.round(clampedX * 10) / 10) + ' ' + (Math.round(clampedY * 10) / 10);
        }

        // slash: the diagonal from near the bottom-left corner to near the top-right, in
        // ~120px segments, each bending a little to one side of the straight line
        if (style === 'slash') {
            var steps = Math.max(2, Math.min(8, Math.round(boxWidth / 120)));
            var fromX = boxWidth * 0.02, fromY = boxHeight * 0.92, toX = boxWidth * 0.98, toY = boxHeight * 0.08;
            var slash = 'M' + point(fromX, fromY);
            for (var step = 1; step <= steps; step++) {
                var along = step / steps, half = (step - 0.5) / steps;
                var bend = (random() - 0.5) * boxHeight * 0.08;       // sideways wander, at most 4% of the height
                slash += ' Q' + point(fromX + (toX - fromX) * half, fromY + (toY - fromY) * half + bend) +
                    ' ' + point(fromX + (toX - fromX) * along, fromY + (toY - fromY) * along);
            }
            return slash;
        }

        if (style === 'wobble') {
            var segments = Math.max(3, Math.min(12, Math.round(boxWidth / 40)));
            var wobble = 'M' + point(0, middle + (random() - 0.5) * boxHeight * 0.2);
            for (var segment = 1; segment <= segments; segment++) {
                var endX = boxWidth * segment / segments;
                var bendX = endX - boxWidth / segments / 2;
                wobble += ' Q' + point(bendX, middle + (random() - 0.5) * boxHeight * 0.5) +
                    ' ' + point(endX, middle + (random() - 0.5) * boxHeight * 0.2);
            }
            return wobble;
        }

        var passes = boxWidth < 120 ? 2 : 3;
        var wavelength = boxHeight * (1 + random() * 0.4);   // between turns: loose enough to read through
        var turns = Math.max(2, Math.round(boxWidth / wavelength));
        var slope = (random() - 0.5) * boxHeight * 0.15;          // the whole stroke drifts a little
        var path = '', up = random() < 0.5;
        for (var pass = 0; pass < passes; pass++) {
            var forward = pass % 2 === 0;                         // passes alternate direction
            for (var turn = 0; turn <= turns; turn++) {
                var progress = turn / turns;
                var x = (forward ? progress : 1 - progress) * boxWidth + (random() - 0.5) * wavelength * 0.3;
                var band = up ? 0.3 : 0.7;
                var y = boxHeight * (band + (random() - 0.5) * 0.12) + slope * (x / boxWidth - 0.5);
                if (pass === 0 && turn === 0) path = 'M' + point(forward ? 0 : boxWidth, y);
                else if (!(pass > 0 && turn === 0)) path += ' L' + point(x, y);   // a new pass continues from the last point
                up = !up;
            }
        }
        return path;
    }

    var api = { hashSeed: hashSeed, rng: rng, squigglePath: squigglePath };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;                                      // Node (tests): pure pieces only
        return;
    }

    /* --- Browser: drawing strikes on the page ------------------------------------------------ */

    var SVG = 'http://www.w3.org/2000/svg';
    var drawn = new Set();                                         // every element strike() has drawn on

    /* The text's line boxes inside an element: one rectangle per visual line, found by measuring
       each text node and merging the pieces that sit on the same line. */
    function lineRects(element) {
        var lines = [];
        var walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        var range = document.createRange();
        for (var node = walker.nextNode(); node; node = walker.nextNode()) {
            if (!node.textContent.trim() || node.parentNode.closest('svg')) continue;
            range.selectNodeContents(node);
            Array.prototype.forEach.call(range.getClientRects(), function (rect) {
                if (!rect.width) return;
                var line = lines.filter(function (other) { return Math.abs(other.top - rect.top) < rect.height / 2; })[0];
                if (!line) { lines.push({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }); return; }
                line.left = Math.min(line.left, rect.left);
                line.right = Math.max(line.right, rect.right);
                line.top = Math.min(line.top, rect.top);
                line.bottom = Math.max(line.bottom, rect.bottom);
            });
        }
        return lines;
    }

    /* (Re)draw the squiggles over one struck element: one SVG per line of its text.
     *   1. remove any squiggles from an earlier draw
     *   2. find the origin the SVGs are positioned from: the element's padding box (block) or its
     *      first line box (inline; that's how browsers place absolute children of a wrapped inline)
     *   3. for each line (or the whole box, for .ink-strike-box), an absolutely positioned SVG with a seeded path, drawn in currentColor
     *      (the element's CSS sets color: var(--ink) on .ink-squiggle) */
    function strike(element, style) {
        Array.prototype.forEach.call(element.querySelectorAll(':scope > svg.ink-squiggle'), function (svg) { svg.remove(); });
        if (!element.isConnected) { drawn.delete(element); return; }
        drawn.add(element);
        element.dataset.squiggle = style || element.dataset.squiggle || 'scribble';
        var look = getComputedStyle(element);
        var inline = look.display === 'inline';
        // What the SVG is placed from: the element itself, or (on phones, where a struck icon isn't
        // positioned so its tooltip can use the whole row, css/finished.css) the box around it.
        var box = look.position === 'static' && element.offsetParent || element;
        var origin = inline && box === element ? element.getClientRects()[0] : box.getBoundingClientRect();
        if (!origin) return;
        var name = element.id || element.dataset.network || element.closest('[id]') && element.closest('[id]').id || element.textContent.slice(0, 40);
        // What gets one stroke each: an icon's whole box (no text lines to measure, e.g. a font
        // glyph), a struck block's paragraphs (one slash per paragraph), else each line of text.
        var lines = element.classList.contains('ink-strike-box') ? [element.getBoundingClientRect()]
            : element.classList.contains('ink-strike-block') ? Array.prototype.map.call(element.querySelectorAll(':scope > p'), function (paragraph) { return paragraph.getBoundingClientRect(); })
            : lineRects(element);
        lines.forEach(function (line, index) {
            var width = line.right - line.left + 6, height = line.bottom - line.top;
            var svg = document.createElementNS(SVG, 'svg');
            svg.setAttribute('class', 'ink-squiggle');
            svg.setAttribute('aria-hidden', 'true');
            svg.setAttribute('focusable', 'false');
            svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
            svg.style.left = (line.left - origin.left - 3) + 'px';
            svg.style.top = (line.top - origin.top) + 'px';
            svg.style.width = width + 'px';
            svg.style.height = height + 'px';
            // One path per pen stroke, so the attention cursor draws them one after the other. A
            // cross is two slashes, the first mirrored left to right.
            var cross = element.dataset.squiggle === 'cross';
            (cross ? ['a', 'b'] : ['']).forEach(function (stroke) {
                var path = document.createElementNS(SVG, 'path');
                path.setAttribute('d', squigglePath(width, height, hashSeed(name + ':' + index + stroke), cross ? 'slash' : element.dataset.squiggle));
                if (stroke === 'a') path.setAttribute('transform', 'translate(' + width + ' 0) scale(-1 1)');
                svg.appendChild(path);
            });
            element.appendChild(svg);
        });
    }

    /* Redraw everything drawn so far (after a resize or once the handwriting font arrives),
       at most once per frame. */
    var pending = false;
    function redrawAll() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(function () {
            pending = false;
            drawn.forEach(function (element) { strike(element); });
        });
    }

    // Every strike already in the page (batch 4, kept light enough to read through):
    //   single words: a scribble; whole sentences (line edits): one wavering line per line of
    //   text; struck paragraph blocks: one slash per paragraph; struck icons: an X.
    Array.prototype.forEach.call(document.querySelectorAll('.red-ink del.ink-strike'), function (element) {
        strike(element, element.classList.contains('ink-strike-box') ? 'cross' : element.closest('ink-edit[kind="line"]') ? 'wobble' : 'scribble');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.red-ink del.ink-strike-block'), function (element) { strike(element, 'slash'); });
    if (window.ResizeObserver) new ResizeObserver(redrawAll).observe(document.body);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(redrawAll);
    window.addEventListener('load', redrawAll);

    window.InkSquiggle = { hashSeed: hashSeed, rng: rng, squigglePath: squigglePath, strike: strike, redrawAll: redrawAll };
}());
