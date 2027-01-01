// js/mode-chooser.js: the arrival chooser of the three modes, which replaces the "save changes?"
// prompt. Specs: docs/superpowers/specs/2026-11-28-three-modes-design.md ("The chooser") and
// 2026-11-28-single-source-design.md ("Addresses").
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read, pageReferences, exists } = require('./helpers');
const { CHOOSER_COPY, chooserSeen, markChooserSeen, modeHref } = require('../js/mode-chooser.js');

test('the chooser asks how to see the site, with the three modes in order (Jared\'s copy)', () => {
    assert.equal(CHOOSER_COPY.heading, 'How would you like to see jagp.me?');
    assert.deepEqual(CHOOSER_COPY.options.map((option) => [option.mode, option.name, option.line, option.emphasis]), [
        ['2014', 'Wayback Machine', 'Exactly as I left it in 2014...', 'the least informative.'],
        ['revisions', 'Collaborative Revision', 'An offbeat exercise capturing the anxiety-provoking need to "rebrand" yourself on the web, constantly.', 'The most fun.'],
        ['2026', 'Refreshed for 2027', 'The one you\'re probably looking for. Just the facts, no confusing creativity.', 'NO\u00A0FUN.'],
    ]);
});

test('each option shows the slider\'s own label for its page', () => {
    assert.deepEqual(CHOOSER_COPY.options.map((option) => option.stop), ['2014', '\u270E', '2027']);
});

// Jared, 2026-12-30: the open mode's card carries no "you are here" label.
test('no option is labelled "you are here"', () => {
    assert.doesNotMatch(read('css/mode-chooser.css') + read('js/mode-chooser.js'), /you are here/i);
});

// Jared, 2026-11-28: keep the name "Collaborative", but never suggest edits are sent anywhere.
test('no wording suggests a visitor\'s edits are sent anywhere', () => {
    const words = [CHOOSER_COPY.heading, ...CHOOSER_COPY.options.flatMap((option) => [option.name, option.line, option.emphasis])].join(' ');
    assert.doesNotMatch(words, /send|share|submit|saved for|Jared will|reach me/i);
});

test('each mode goes to its page (from the site root, where the chooser runs)', () => {
    assert.deepEqual(['2014', 'revisions', '2026'].map(modeHref), ['2014/', '2014to2026', './']);
});

// The same key the slider sets (js/mode-toggle.js MODES_CHOSEN_KEY).
test('the chooser shows until a mode is chosen this visit', () => {
    const store = {};
    const storage = { getItem: (key) => (key in store ? store[key] : null), setItem: (key, value) => { store[key] = value; } };
    assert.equal(chooserSeen(storage), false);
    markChooserSeen(storage);
    assert.deepEqual(store, { 'jagp-modes-chosen': '1' });
    assert.equal(chooserSeen(storage), true);
});

test('blocked storage: the chooser shows every time and nothing throws', () => {
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    assert.equal(chooserSeen(blocked), false);
    assert.doesNotThrow(() => markChooserSeen(blocked));
    assert.equal(chooserSeen(null), false);
});

test('both built pages load the chooser; the archive and the old prompt do not', () => {
    for (const page of ['index.html', '2014to2026.html']) {
        assert.ok(pageReferences(page).includes('js/mode-chooser.js'), `${page}: js/mode-chooser.js`);
        assert.ok(pageReferences(page).includes('css/mode-chooser.css'), `${page}: css/mode-chooser.css`);
        assert.doesNotMatch(read(page), /ink-gate/, page);
    }
    assert.doesNotMatch(read('2014/index.html'), /mode-chooser/);
    assert.equal(exists('js/ink-gate.js'), false);
});

/* The panel itself, run against a small stand-in for the page: each made element remembers its
 * text, children and listeners, which is all the script uses. Returns the dialog and where the page
 * was sent, so a test can click and look. */
function openPanel({ current = '2026', store = {} } = {}) {
    const element = (tag) => ({
        tag, children: [], listeners: {}, open: false, textContent: '',
        setAttribute() {},
        append(...children) { this.children.push(...children); },
        appendChild(child) { this.children.push(child); },
        addEventListener(type, listener) { this.listeners[type] = listener; },
        showModal() { this.open = true; },
        close() { this.open = false; this.listeners.close(); },     // a real dialog announces its closing
        focus() { this.focused = true; },
    });
    const page = { dialog: null, store, location: { href: '' } };
    const storage = { getItem: (key) => (key in store ? store[key] : null), setItem: (key, value) => { store[key] = value; } };
    vm.runInNewContext(read('js/mode-chooser.js'), {
        window: { sessionStorage: storage, location: page.location },
        document: {
            createElement: element,
            querySelector: () => ({ dataset: { stop: current } }),
            body: { appendChild(dialog) { page.dialog = dialog; } },
        },
    });
    const all = (node) => (typeof node === 'string' ? [] : [node, ...node.children.flatMap(all)]);
    page.options = page.dialog ? all(page.dialog).filter((node) => node.className === 'mode-chooser-option') : [];
    page.closings = page.dialog ? all(page.dialog).filter((node) => node.tag === 'em').map((node) => node.textContent) : [];
    return page;
}

test('the panel opens on arrival with three options, each with its closing words', () => {
    const page = openPanel();
    assert.equal(page.dialog.open, true);
    assert.equal(page.options.length, 3);
    assert.deepEqual(page.closings, CHOOSER_COPY.options.map((option) => option.emphasis));
    assert.equal(page.options[1].focused, true);                   // Collaborative Revision
});

test('closing the panel is remembered, so it does not open again this visit', () => {
    const page = openPanel();
    page.dialog.close();
    assert.equal(openPanel({ store: page.store }).dialog, null);
});

test('picking the open mode just closes the panel; picking another goes there', () => {
    const stay = openPanel({ current: 'revisions' });
    stay.options[1].listeners.click();
    assert.deepEqual([stay.dialog.open, stay.location.href], [false, '']);
    const go = openPanel({ current: '2026' });
    go.options[1].listeners.click();
    assert.equal(go.location.href, '2014to2026');
    assert.deepEqual(go.store, { 'jagp-modes-chosen': '1' });
});
