// The work-to-add list's ordering rule (js/ink-grid.js). Spec:
// docs/superpowers/specs/2026-11-22-revisions-editor-design.md ("The work grid").
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const grid = require('../js/ink-grid.js');   // under Node it exports its pure pieces instead of touching the page

test('orderTiles keeps markup order (newest first), whatever order the list was built in', () => {
    assert.deepEqual(grid.orderTiles(['pfa', 'dgfw'], ['dgfw', 'unscroll', 'pfa']), ['dgfw', 'pfa']);
});

test('orderTiles drops ids that are not in the grid (stale saved lists)', () => {
    assert.deepEqual(grid.orderTiles(['pfa', 'gone', 'dgfw'], ['dgfw', 'unscroll', 'pfa']), ['dgfw', 'pfa']);
});

test('orderTiles with an empty list reveals nothing', () => {
    assert.deepEqual(grid.orderTiles([], ['dgfw', 'pfa']), []);
});
