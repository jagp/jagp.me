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
