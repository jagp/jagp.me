// The draft editor's edit store (js/ink-store.js): only the visitor's overrides of Jared's red-pen
// edits, kept in localStorage. Spec: docs/superpowers/specs/2026-11-22-revisions-editor-design.md
// ("Three layers", "Persistence", "Safety").
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const store = require('../js/ink-store.js');   // under Node it exports its pure pieces instead of touching the page

// A stand-in for window.localStorage, backed by a Map.
const memoryStorage = () => {
    const items = new Map();
    return {
        getItem: (key) => (items.has(key) ? items.get(key) : null),
        setItem: (key, value) => items.set(key, String(value)),
        removeItem: (key) => items.delete(key),
    };
};

test('parseState gives an empty state for null, junk, old versions and wrong shapes', () => {
    for (const raw of [null, '', 'not json', '[]', 'null', '{"v":0,"text":{}}', '{"v":1,"text":"x"}', '{"v":1,"list":{"work":"dgfw"}}']) {
        assert.deepEqual(store.parseState(raw), store.emptyState(), `raw: ${raw}`);
    }
});

test('state survives a save and load', () => {
    let state = store.withText(store.emptyState(), 'role-1', 'Tinkerer', 'word');
    state = store.withChoice(state, 'bio', 'recruiter');
    state = store.withList(state, 'work', ['dgfw', 'pfa', 'dgfw']);
    assert.deepEqual(store.parseState(JSON.stringify(state)),
        { v: 1, text: { 'role-1': 'Tinkerer' }, choice: { bio: 'recruiter' }, list: { work: ['dgfw', 'pfa'] }, repos: {}, social: [] });
});

test('the with* helpers never change the state they are given', () => {
    const before = store.emptyState();
    store.withText(before, 'role-1', 'X', 'word');
    store.withChoice(before, 'bio', 'recruiter');
    store.withList(before, 'work', ['dgfw']);
    assert.deepEqual(before, store.emptyState());
});

test('normalizeText makes pasted paragraphs one line in a role word, and clamps', () => {
    assert.equal(store.normalizeText('  web\n\n  wizard  ', 'word'), 'web wizard');
    assert.equal(store.normalizeText('x'.repeat(500), 'word').length, 40);
    assert.equal(store.normalizeText('x'.repeat(500), 'line').length, 120);
    assert.equal(store.normalizeText('x'.repeat(5000), 'bio').length, 1200);
});

test('normalizeText keeps paragraph breaks in the bio', () => {
    assert.equal(store.normalizeText('One.\n\n\n\nTwo   words.', 'bio'), 'One.\n\nTwo words.');
});

test("a field cleared to nothing falls back to Jared's edit (no override kept)", () => {
    const state = store.withText(store.withText(store.emptyState(), 'role-1', 'X', 'word'), 'role-1', '  \n ', 'word');
    assert.deepEqual(state.text, {});
});

test('a session keeps working when storage throws', () => {
    const blocked = () => { throw new Error('blocked'); };
    const session = store.createSession({ getItem: blocked, setItem: blocked, removeItem: blocked });
    session.update((state) => store.withChoice(state, 'headshot', 'funny'));
    assert.equal(session.get().choice.headshot, 'funny');
    assert.doesNotThrow(() => session.clear());
    assert.deepEqual(session.get(), store.emptyState());
});

test('a session works with no storage at all', () => {
    const session = store.createSession(null);
    session.update((state) => store.withChoice(state, 'headshot', 'funny'));
    assert.equal(session.get().choice.headshot, 'funny');
});

test('a session writes to and clears its storage key', () => {
    const storage = memoryStorage();
    const session = store.createSession(storage);
    session.update((state) => store.withText(state, 'role-2', 'Writer', 'word'));
    assert.equal(store.parseState(storage.getItem(store.STORAGE_KEY)).text['role-2'], 'Writer');
    assert.equal(store.createSession(storage).get().text['role-2'], 'Writer');   // a new visit reads it back
    session.clear();
    assert.equal(storage.getItem(store.STORAGE_KEY), null);
});

/* --- Picked GitHub repos (batch 3, section 6): kept so a pick survives a GitHub outage ---------- */

test('a picked repo is kept in the state, and survives a save and load', () => {
    const repo = { name: 'jbot-ai', description: 'd', language: '', topics: [], stars: 0, created: '2025-01-01', pushed: '2025-11-25', url: 'https://github.com/jagp/jbot-ai' };
    const state = store.withRepo(store.emptyState(), repo);
    assert.deepEqual(store.parseState(JSON.stringify(state)).repos, { 'jbot-ai': repo });
});

test('junk repo entries are dropped without losing the rest of the state', () => {
    const raw = JSON.stringify({ v: 1, text: { 'role-1': 'hi' }, repos: { good: { name: 'good' }, bad: 'x', worse: { name: 3 } } });
    const state = store.parseState(raw);
    assert.equal(state.text['role-1'], 'hi');
    assert.deepEqual(Object.keys(state.repos), ['good']);
});

/* --- Visitor-added social links (batch 3, section 13) ------------------------------------------ */

test('validSocialUrl accepts only http(s) links, trimmed', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'ftp://x', '', '   ', 'not a url', 'JAVASCRIPT:alert(1)']) {
        assert.equal(store.validSocialUrl(bad), null, bad);
    }
    assert.equal(store.validSocialUrl(' https://bsky.app/profile/x '), 'https://bsky.app/profile/x');
    assert.equal(store.validSocialUrl('http://example.com'), 'http://example.com');
});

test('social links survive a save and load; bad ones are dropped on load', () => {
    const good = { icon: 'bluesky', url: 'https://bsky.app/profile/x', disabled: false, reason: '' };
    const closed = { icon: 'myspace', url: '', disabled: true, reason: 'Tom moved on' };
    const state = store.withSocial(store.emptyState(), [good, closed]);
    assert.deepEqual(store.parseState(JSON.stringify(state)).social, [good, closed]);
    const raw = JSON.stringify({ v: 1, text: { 'role-1': 'hi' }, social: [good, { icon: 'x', url: 'javascript:alert(1)', disabled: false, reason: '' }, 'junk'] });
    const loaded = store.parseState(raw);
    assert.deepEqual(loaded.social, [good]);
    assert.equal(loaded.text['role-1'], 'hi');
});
