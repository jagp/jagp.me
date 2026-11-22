// js/ink-choice.js: the bio's versions shown as "Saved drafts" (spec batch 3, section 12).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { draftSnippet, formatSaved, splitParagraphs } = require('../js/ink-choice.js');

test('a snippet skips a greeting line, the way Gmail skips "Hi there,"', () => {
    assert.match(draftSnippet('Hi there,\n\nI build tools for agents.'), /^I build/);
});

test('a snippet skips a salutation at the start of the first sentence', () => {
    assert.match(draftSnippet('Dear reader, I build tools.'), /^I build/);
});

test('a snippet skips a "To:" addressing line', () => {
    assert.match(draftSnippet('To: anyone\nI build tools.'), /^I build/);
});

test('a snippet skips a lone name followed by a comma', () => {
    assert.match(draftSnippet('Sam,\nI build tools.'), /^I build/);
});

test('text without a greeting keeps its start', () => {
    assert.equal(draftSnippet('From 2015 to 2023 I built things.'), 'From 2015 to 2023 I built things.');
});

test('a long text is cut at a word boundary with an ellipsis', () => {
    const snippet = draftSnippet('word '.repeat(60));
    assert.ok(snippet.length <= 101, `${snippet.length} chars`);
    assert.ok(snippet.endsWith('\u2026'));
    assert.doesNotMatch(snippet, /wor\u2026$/);
});

test('a snippet joins paragraphs onto one line', () => {
    assert.equal(draftSnippet('One.\n\nTwo.'), 'One. Two.');
});

test('the saved time reads like a mail client\'s', () => {
    const label = formatSaved('2026-11-19T23:42', 'en-US');
    assert.match(label, /Nov 19/);
    assert.match(label, /11:42/);
});

/* --- Batch 4: the chosen draft, split into the paragraphs shown on the page ------------------ */

test('splitParagraphs splits on blank lines and drops empty ones', () => {
    assert.deepEqual(splitParagraphs('a\n\n\nb\n'), ['a', 'b']);
    assert.deepEqual(splitParagraphs('one line\nsame paragraph'), ['one line\nsame paragraph']);
    assert.deepEqual(splitParagraphs('  '), []);
});
