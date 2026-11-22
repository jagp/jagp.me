// The draft editor's markup in index.html: the parts the custom elements (js/ink-*.js) bring to life.
// Spec: docs/superpowers/specs/2026-11-22-revisions-editor-design.md ("The editable parts").
// The components wrap real markup, so these checks also pin what visitors without JS see.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read, pageReferences } = require('./helpers');

// The page without its HTML comments (commented-out markup never renders).
const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '');

/* --- <ink-edit>: one struck 2014 phrase + Jared's red-pen replacement ------------------------ */

// <ink-edit id="role-1" kind="word"> <del class="ink-strike">2014</del> <ins class="ink-insert">Jared</ins> </ink-edit>
const edits = [...html.matchAll(/<ink-edit id="([^"]+)" kind="(word|line)"( readonly)?>\s*<del class="ink-strike">[^<]+<\/del>\s*<ins class="ink-insert">[^<]+<\/ins>\s*<\/ink-edit>/g)];

test('the intro, subtitle and Presently edits are ink-edit parts with one del and one ins', () => {
    assert.deepEqual(edits.map((match) => match[1]),
        ['role-1', 'role-2', 'role-3', 'line-2', 'line-3-verb', 'line-3-end', 'past-verb', 'past-noun', 'presently']);
});

test('only the subtitle and Presently edits are readonly', () => {
    assert.deepEqual(edits.filter((match) => match[3]).map((match) => match[1]), ['past-verb', 'past-noun', 'presently']);
});

test('"puzzles" carries the keep mark', () => {
    assert.match(html, /<span class="ink-stet">puzzles<\/span>/);
});

/* --- Loading: Revisions only ----------------------------------------------------------------- */

test('the editor loads on Revisions and never on 2014', () => {
    for (const file of ['css/ink-editor.css', 'js/ink-store.js', 'js/ink-edit.js']) {
        assert.ok(pageReferences('index.html').includes(file), `index.html does not load ${file}`);
    }
    assert.deepEqual(pageReferences('2014/index.html').filter((url) => url.includes('ink-')), []);
});
