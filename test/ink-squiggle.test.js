// js/ink-squiggle.js: the seeded, hand-drawn strike paths (spec batch 3, section 11).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { hashSeed, rng, squigglePath } = require('../js/ink-squiggle.js');

/* The path's coordinates as [x, y] pairs (every command in it is absolute M/L/Q). */
const points = (d) => {
    const numbers = d.match(/-?\d+(\.\d+)?/g).map(Number);
    const pairs = [];
    for (let i = 0; i < numbers.length; i += 2) pairs.push([numbers[i], numbers[i + 1]]);
    return pairs;
};

/* How many times the pen turns back horizontally. */
const xReversals = (d) => {
    const xs = points(d).map((pair) => pair[0]);
    let turns = 0, last = 0;
    for (let i = 1; i < xs.length; i++) {
        const step = Math.sign(xs[i] - xs[i - 1]);
        if (step && last && step !== last) turns++;
        if (step) last = step;
    }
    return turns;
};

test('the same box and seed always give the same squiggle', () => {
    assert.equal(squigglePath(120, 20, 7), squigglePath(120, 20, 7));
});

test('a different seed gives a different squiggle', () => {
    assert.notEqual(squigglePath(120, 20, 7), squigglePath(120, 20, 8));
});

test('every point stays inside the box', () => {
    for (const [w, h, seed] of [[120, 20, 7], [12, 30, 1], [600, 14, 99], [1, 1, 3]]) {
        for (const style of ['scribble', 'wobble', 'slash']) {
            for (const [x, y] of points(squigglePath(w, h, seed, style))) {
                assert.ok(x >= 0 && x <= w && y >= 0 && y <= h, `${style} ${w}x${h}: (${x}, ${y}) is outside`);
            }
        }
    }
});

test('a scribble doubles back across the words; a wobble never does', () => {
    assert.ok(xReversals(squigglePath(200, 20, 5, 'scribble')) >= 1);
    assert.equal(xReversals(squigglePath(200, 20, 5, 'wobble')), 0);
    assert.equal(xReversals(squigglePath(200, 20, 5, 'slash')), 0);
});

test('hashSeed is stable and spreads nearby strings apart', () => {
    assert.equal(hashSeed('role-1:0'), hashSeed('role-1:0'));
    assert.notEqual(hashSeed('role-1:0'), hashSeed('role-1:1'));
});

test('rng gives numbers in [0, 1), the same sequence for the same seed', () => {
    const a = rng(42), b = rng(42);
    for (let i = 0; i < 50; i++) {
        const value = a();
        assert.equal(value, b());
        assert.ok(value >= 0 && value < 1);
    }
});

/* --- Batch 4: a struck paragraph gets one slash, half an X, corner to corner ------------------ */

test('a slash runs from near the bottom-left corner to near the top-right', () => {
    const d = squigglePath(400, 100, 7, 'slash');
    const pairs = points(d);
    const [firstX, firstY] = pairs[0];
    const [lastX, lastY] = pairs[pairs.length - 1];
    assert.ok(firstX <= 20 && firstY >= 80, `starts at ${firstX},${firstY}`);
    assert.ok(lastX >= 380 && lastY <= 20, `ends at ${lastX},${lastY}`);
    for (const [x, y] of pairs) assert.ok(x >= 0 && x <= 400 && y >= 0 && y <= 100, `${x},${y} outside`);
    assert.equal(squigglePath(400, 100, 7, 'slash'), d);
});
