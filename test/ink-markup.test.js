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

/* --- <ink-choice id="bio">: the "In the Past" bio ------------------------------------------- */

// The whole <ink-choice> block (templates included; comments already stripped).
const bio = (html.match(/<ink-choice id="bio">[\s\S]*?<\/ink-choice>/) || [''])[0];
const words = (text) => text.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;

test('bio is an ink-choice with the 2014 paragraphs struck as a block, and a margin note', () => {
    const struck = (bio.match(/<del class="ink-strike-block">([\s\S]*?)<\/del>/) || [])[1] || '';
    assert.match(struck, /From bringing academic events to life through design/);
    assert.match(struck, /My mission is to design creative solutions to complex problems/);
    assert.match(bio, /<ins class="ink-note">[^<]+<\/ins>/);
});

test('it offers 3 or 4 bio options, exactly one default, each with a label', () => {
    const options = [...bio.matchAll(/<template data-option="([^"]+)" data-label="([^"]+)"( data-default)?>/g)];
    assert.ok(options.length >= 3 && options.length <= 4, `${options.length} options`);
    assert.equal(options.filter((match) => match[3]).length, 1);
});

test('each bio option is short: no more words than the 2014 paragraphs it replaces', () => {
    const struckWords = words((bio.match(/<del class="ink-strike-block">([\s\S]*?)<\/del>/) || [])[1] || '');
    const options = [...bio.matchAll(/<template data-option="([^"]+)"[^>]*>([\s\S]*?)<\/template>/g)];
    assert.ok(options.length > 0);
    for (const [, name, body] of options) {
        assert.ok(words(body) <= struckWords, `${name}: ${words(body)} words, 2014 had ${struckWords}`);
    }
});

/* --- <ink-photo id="headshot">: the 2014 photo under a red X --------------------------------- */

const photo = (html.match(/<ink-photo id="headshot">[\s\S]*?<\/ink-photo>/) || [''])[0];
const photoOptions = [...photo.matchAll(/<button data-photo="([^"]+)" data-src="([^"]+)" data-filename="([^"]+)"( data-default)?><\/button>/g)];

test('the headshot is an ink-photo over the 2014 photo', () => {
    assert.match(photo, /<img class="ink-original" src="img\/headshot-square\.png" alt="[^"]+">/);
});

test('it offers at least 4 photos, exactly one default, each with a filename', () => {
    assert.ok(photoOptions.length >= 4, `${photoOptions.length} photos`);
    assert.equal(photoOptions.filter((match) => match[4]).length, 1);
});

test('every photo it offers exists (data-src is not covered by the page-reference test)', () => {
    const { exists } = require('./helpers');
    for (const [, name, src] of photoOptions) assert.ok(exists(src), `${name}: ${src} missing`);
});
