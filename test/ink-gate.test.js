// js/ink-gate.js: the "unsaved changes" dialog that greets a visitor (spec batch 3, section 8).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { GATE_COPY, gateSeen, markGateSeen } = require('../js/ink-gate.js');

/* A minimal in-memory Storage, and one whose every method throws (blocked site data). */
const memoryStorage = () => {
    const values = {};
    return { getItem: (key) => (key in values ? values[key] : null), setItem: (key, value) => { values[key] = String(value); } };
};
const brokenStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };

test('the gate uses Word\'s unsaved-changes prompt, word for word (Jared\'s pick)', () => {
    assert.equal(GATE_COPY.title, 'jagp.me');
    assert.deepEqual(GATE_COPY.lines, [
        'Do you want to save changes to jagp-me-FINAL-final-v3(4).html.bak?',
        "Your changes will be lost if you don't save them.",
    ]);
    assert.deepEqual(GATE_COPY.buttons, ['Save', "Don't Save", 'Cancel']);
});

test('the gate shows until it has been seen this session', () => {
    const storage = memoryStorage();
    assert.equal(gateSeen(storage), false);
    markGateSeen(storage);
    assert.equal(gateSeen(storage), true);
});

test('blocked storage: the gate shows every time and nothing throws', () => {
    assert.equal(gateSeen(brokenStorage), false);
    assert.doesNotThrow(() => markGateSeen(brokenStorage));
    assert.equal(gateSeen(null), false);
});
