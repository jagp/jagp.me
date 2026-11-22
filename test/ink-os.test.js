// js/ink-os.js: which OS's window chrome the editor windows wear (spec batch 3, section 3).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { detectOS } = require('../js/ink-os.js');

test('Client Hints say Windows', () => {
    assert.equal(detectOS({ userAgentData: { platform: 'Windows' } }), 'windows');
});

test('Client Hints say macOS', () => {
    assert.equal(detectOS({ userAgentData: { platform: 'macOS' } }), 'mac');
});

test('a Mac platform string with no touch screen is a Mac', () => {
    assert.equal(detectOS({ platform: 'MacIntel', maxTouchPoints: 0 }), 'mac');
});

test('an iPad (reports as a Mac, but has a touch screen) is other', () => {
    assert.equal(detectOS({ platform: 'MacIntel', maxTouchPoints: 5 }), 'other');
});

test('a Windows user-agent string is Windows', () => {
    assert.equal(detectOS({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }), 'windows');
});

test('Linux, phones and unknowns are other', () => {
    assert.equal(detectOS({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64)' }), 'other');
    assert.equal(detectOS({ userAgentData: { platform: 'Android' } }), 'other');
    assert.equal(detectOS({}), 'other');
});
