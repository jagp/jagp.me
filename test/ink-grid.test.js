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

/* --- Where the work-to-add list sits (batch 3, section 5) -------------------------------------- */

// The spec's worked table: Bootstrap 3 containers at common widths.
const placements = [
    [1920, 1170, 'margin', 3],
    [1440, 1170, 'squeeze', 3],
    [1280, 1170, 'squeeze', 3],
    [1024, 970, 'squeeze', 2],
    [800, 750, 'squeeze', 1],
    [375, 375, 'below', 1],
];
for (const [viewport, container, mode, columns] of placements) {
    test(`at ${viewport}px the list goes ${mode === 'below' ? 'below the grid' : 'alongside'} (${mode}), grid in ${columns} column(s)`, () => {
        const placement = grid.listPlacement({ viewport, container });
        assert.equal(placement.mode, mode);
        assert.equal(placement.columns, columns);
        assert.ok(placement.listWidth >= 200 && placement.listWidth <= 300);
    });
}

test('alongside, the grid stops short of the list', () => {
    const placement = grid.listPlacement({ viewport: 1280, container: 1170 });
    assert.ok(1170 - 15 - placement.gridPad <= placement.listLeft - 20);
});
