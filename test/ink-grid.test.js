// The work-to-add list's ordering rule (js/ink-grid.js). Spec:
// docs/superpowers/specs/2026-11-22-revisions-editor-design.md ("The work grid").
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const grid = require('../js/ink-grid.js');   // under Node it exports its pure pieces instead of touching the page

const tiles = [{ id: 'dgfw', date: '2023-12' }, { id: 'unscroll', date: '2026-05' }, { id: 'pfa', date: '2019-04' }];

test('orderTiles shows listed tiles newest first, whatever order the list was built in', () => {
    assert.deepEqual(grid.orderTiles(['pfa', 'dgfw', 'unscroll'], tiles), ['unscroll', 'dgfw', 'pfa']);
});

test('orderTiles keeps page order for tiles from the same month', () => {
    assert.deepEqual(grid.orderTiles(['a', 'b', 'c'], [{ id: 'a', date: '2025-01' }, { id: 'b', date: '2026-03' }, { id: 'c', date: '2026-03' }]), ['b', 'c', 'a']);
});

test('orderTiles drops ids that are not in the grid (stale saved lists)', () => {
    assert.deepEqual(grid.orderTiles(['pfa', 'gone', 'dgfw'], tiles), ['dgfw', 'pfa']);
});

test('orderTiles with an empty list reveals nothing', () => {
    assert.deepEqual(grid.orderTiles([], tiles), []);
});
