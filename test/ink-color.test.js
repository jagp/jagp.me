// The red pen's colours in css/red-ink.css (spec batch 3, section 10): a truer red, still readable.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');

const css = read('css/red-ink.css');
const variable = (name) => {
    const match = css.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
    assert.ok(match, `css/red-ink.css does not set ${name}`);
    return match[1];
};

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const luminance = (hex) => {
    const [r, g, b] = channels(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
};
const hsl = (hex) => {
    const [r, g, b] = channels(hex);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    if (!d) return { h: 0, s: 0, l };
    const s = d / (1 - Math.abs(2 * l - 1));
    let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    return { h, s, l };
};
const hueDistanceFromRed = (hex) => { const { h } = hsl(hex); return Math.min(h, 360 - h); };

test('--ink is a true, saturated red', () => {
    const ink = variable('--ink');
    assert.ok(hueDistanceFromRed(ink) <= 8, `${ink} is ${hueDistanceFromRed(ink)} degrees off red`);
    assert.ok(hsl(ink).s >= 0.7, `${ink} is not saturated enough`);
    assert.ok(hsl(ink).l <= 0.5, `${ink} is light enough to read pink`);
});

test('--ink reads on the light sections (white, the intro grey) at 4.5:1', () => {
    const ink = variable('--ink');
    for (const background of ['#ffffff', '#ededed']) {
        assert.ok(contrast(ink, background) >= 4.5, `${ink} on ${background}: ${contrast(ink, background).toFixed(2)}`);
    }
});

test('--ink-on-dark is a true red, at least as readable on the dark sections as the old pink', () => {
    const ink = variable('--ink-on-dark');
    assert.ok(hueDistanceFromRed(ink) <= 8, `${ink} is ${hueDistanceFromRed(ink)} degrees off red`);
    for (const background of ['#084c6e', '#0a5c86', '#555555', '#000000']) {
        assert.ok(contrast(ink, background) >= Math.min(contrast('#ff4b4b', background), 4.5) - 0.05,
            `${ink} on ${background}: ${contrast(ink, background).toFixed(2)} (old: ${contrast('#ff4b4b', background).toFixed(2)})`);
    }
});

test('the dark sections switch the pen to --ink-on-dark', () => {
    assert.match(css, /\.red-ink \.past,\s*\.red-ink \.present,\s*\.red-ink \.future,\s*\.red-ink \.socialmedia\s*\{\s*--ink: var\(--ink-on-dark\)/);
});
