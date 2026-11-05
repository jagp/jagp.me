// Google Analytics 4 (gtag.js) checks: the tag is wired into <head> correctly, and Google
// actually serves a tag for this measurement ID.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');

const MEASUREMENT_ID = 'G-L3YDQWWWTS';
const LOADER_URL = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;

const html = read('index.html');
const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'));
const headWithoutComments = head.replace(/<!--[\s\S]*?-->/g, '');

test('gtag.js loader is in <head>, async, with the measurement ID', () => {
    const loader = headWithoutComments.match(/<script\b[^>]*\bsrc="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=([^"]+)"[^>]*>/);
    assert.ok(loader, 'no gtag.js <script src> found in <head>');
    assert.equal(loader[1], MEASUREMENT_ID);
    assert.match(loader[0], /\basync\b/, 'gtag.js loader should be async so it never blocks rendering');
});

// Bug shipped until 2026: the page still ran the old Universal Analytics tag (analytics.js,
// UA-23040358-1). Google shut UA down in July 2023, so the site recorded nothing for years.
test('no legacy Universal Analytics tag (analytics.js / UA- IDs)', () => {
    assert.doesNotMatch(headWithoutComments, /analytics\.js|['"]UA-\d+-\d+['"]/);
});

// Run the inline snippet in a sandbox and check what it queues for gtag.js to send.
// A typo in the ID or a missing config call would silently record nothing in GA.
test('inline gtag snippet queues js + config for the measurement ID', () => {
    const inline = [...headWithoutComments.matchAll(/<script>([\s\S]*?)<\/script>/g)]
        .map((match) => match[1])
        .find((code) => code.includes('gtag('));
    assert.ok(inline, 'no inline gtag() snippet found in <head>');

    const sandbox = { Date };
    sandbox.window = sandbox;
    vm.runInNewContext(inline, sandbox);

    const calls = sandbox.dataLayer.map((args) => Array.from(args));
    assert.equal(calls.length, 2);
    assert.equal(calls[0][0], 'js');
    assert.ok(calls[0][1] instanceof Date);
    assert.deepEqual(calls[1], ['config', MEASUREMENT_ID]);
});

// Live check: Google serves a configured tag for this ID (an unknown ID returns an error or an
// empty container). Skipped, not failed, when there is no network.
test('Google serves the gtag.js container for the measurement ID', async (t) => {
    let response;
    try {
        response = await fetch(LOADER_URL, { signal: AbortSignal.timeout(10000) });
    } catch (error) {
        t.skip(`no network (${error.cause?.code || error.name})`);
        return;
    }
    assert.equal(response.status, 200);
    const body = await response.text();
    assert.ok(body.includes(MEASUREMENT_ID), `container served for ${MEASUREMENT_ID} does not mention the ID`);
});
