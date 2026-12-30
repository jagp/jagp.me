// js/ink-publish.js: Publish's guided pass down the page (spec batch 3, section 2).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { groupParts } = require('../js/ink-publish.js');

test('parts in the same section, one after another, publish as one group', () => {
    assert.deepEqual(groupParts([{ section: 'a' }, { section: 'a' }, { section: 'b' }, { section: 'a' }]), [[0, 1], [2], [3]]);
});

test('no parts, no groups', () => {
    assert.deepEqual(groupParts([]), []);
});

/* --- The red ink's life after Publish (Jared, 2026-12-22: marks "hanging around too long") ----- */

const { read } = require('./helpers');

// Notes, the "keep", the + marks, the work list and its line used to wait for the end of the whole
// pass; each section's ink now goes as that section publishes.
test('each section clears its own leftover ink as it publishes, not at the end of the pass', () => {
    const js = read('js/ink-publish.js'), css = read('css/ink-editor.css').replace(/\r\n/g, '\n');
    assert.match(js, /classList\.add\('ink-clearing'\)/);
    assert.match(js, /classList\.add\('ink-cleared'\)/);
    for (const mark of ['.ink-note', '.ink-stet::after', '.revision-caret', '.social-row::after']) {
        assert.ok(css.includes(`body.ink-published ${mark},\n.ink-cleared ${mark}`), mark);
    }
    assert.match(read('css/ink-reveal.css'), /\.ink-cleared \.ink-checks \{ display: none; \}/);
});

test('an inserted section publishes in its turn, drawn like the 2026 page\'s', () => {
    const js = read('js/ink-publish.js');
    assert.match(js, /PARTS = '[^']*details\.revision-insert'/);
    assert.match(js, /InkFinal\.finalInsert\(/);
});

// Publishing before the cursor had started left a cursor blinking on the published page for good.
test('the cursor never starts once Publish has finished the reveal', () => {
    assert.match(read('js/ink-reveal.js'), /function run\(\) \{\s*if \(finished\) return null;/);
});

test('"What\'s changed?" marks everything that changed: words, photo, tiles, accounts, new section', () => {
    const css = read('css/ink-editor.css');
    for (const changed of ['.ink-changed', '.ink-photo-published img', '.is-disabled', 'figure[data-ink-tile] img', '.revision-inserted']) {
        assert.match(css, new RegExp(`body\\.ink-show-changes [^{]*${changed.replace(/[.[\]]/g, '\\$&')}`), changed);
    }
});
