// content/revisions.js: the one data source both pages are built from. Spec:
// docs/superpowers/specs/2026-11-28-single-source-design.md ("The data").
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');
const { revisions, tiles } = require('../content/revisions.js');

const KINDS = ['edit', 'stet', 'choice', 'photo', 'grid', 'tiles', 'social', 'insert'];

test('the data holds every revision on the page, by id', () => {
    assert.deepEqual(Object.keys(revisions).sort(), [
        'bio', 'future-head', 'future-hello', 'future-sub', 'headshot', 'line-2', 'line-3-end', 'line-3-verb',
        'now', 'past-noun', 'past-verb', 'presently-sub', 'role-1', 'role-2', 'role-3',
        'since-2014', 'social', 'stet-puzzles', 'work-list', 'work-tiles',
    ]);
});

test('every entry is a known kind', () => {
    for (const [id, entry] of Object.entries(revisions)) assert.ok(KINDS.includes(entry.kind), `${id}: ${entry.kind}`);
});

test('every choice and the photo have exactly one default', () => {
    for (const [id, entry] of Object.entries(revisions)) {
        if (entry.kind !== 'choice' && entry.kind !== 'photo') continue;
        assert.equal(entry.options.filter((option) => option.default).length, 1, id);
    }
});

test('the work list names only real tiles, and the 15 tiles run newest first', () => {
    const ids = tiles.map((tile) => tile.id);
    assert.equal(tiles.length, 15);
    for (const id of revisions['work-list'].list) assert.ok(ids.includes(id), id);
    const dates = tiles.map((tile) => tile.date);
    assert.deepEqual(dates, [...dates].sort().reverse());
});

test('the tiles point at the grid list', () => {
    assert.equal(revisions['work-tiles'].grid, 'work-list');
});

// Claude-drafted copy (spec "Drafted copy"): exactly these, flagged for Jared to rewrite.
test('the drafted entries are the last subtitle, line 3\'s ending and the Since 2014 section', () => {
    const drafted = Object.entries(revisions).filter(([, entry]) => entry.drafted === 'claude').map(([id]) => id);
    assert.deepEqual(drafted.sort(), ['future-sub', 'line-3-end', 'since-2014']);
});

test('no placeholder text is left in the data', () => {
    const text = read('content/revisions.js');
    assert.doesNotMatch(text, /\(\.\.\.\)|PLACEHOLDER|Coming in the next revision|still in the works/);
});

test('the data file is pure ASCII (the pages declare no charset)', () => {
    assert.doesNotMatch(read('content/revisions.js'), /[^\x00-\x7e]/);
});
