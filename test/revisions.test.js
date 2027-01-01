// The Revisions page (2014to2026.html, built by tools/build-pages.js), at /2014to2026.
// Rules from docs/superpowers/specs/2026-11-21-revisions-mode-design.md, "Batch 1".
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read, pageReferences } = require('./helpers');

const html = read('2014to2026.html');

// Batch 1 removed the headshot; the draft editor brings it back under a red X (js/ink-photo.js).
test('revisions page shows the 2014 headshot under a red X', () => {
    assert.match(html, /<div class="headshot">\s*<ink-photo id="headshot">/);
});

test('revisions page loads css/revisions.css', () => {
    assert.ok(pageReferences('2014to2026.html').includes('css/revisions.css'));
});

// New sections open from a red proofreader's caret; the styles live in css/revisions.css.
test('css/revisions.css styles the caret-marked sections', () => {
    assert.match(read('css/revisions.css'), /\.revision-insert\b/);
});

test('revisions page has at least one caret-marked section', () => {
    assert.match(html, /<details class="revision-insert">\s*<summary>\s*<span class="revision-caret" aria-hidden="true">&#x2041;<\/span>/);
});
