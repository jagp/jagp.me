// Google Analytics 4 (gtag.js) checks: the tag is wired into <head> correctly, and Google
// actually serves a tag for this measurement ID.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');

const MEASUREMENT_ID = 'G-L3YDQWWWTS';
const LOADER_URL = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;

// Every page carries the tag (single-source plan, Task 4: all three pages, not one).
for (const page of require('./helpers').PAGES) {
const html = read(page);
const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'));
const headWithoutComments = head.replace(/<!--[\s\S]*?-->/g, '');

test(`${page}: gtag.js loader is in <head>, async, with the measurement ID`, () => {
    const loader = headWithoutComments.match(/<script\b[^>]*\bsrc="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=([^"]+)"[^>]*>/);
    assert.ok(loader, 'no gtag.js <script src> found in <head>');
    assert.equal(loader[1], MEASUREMENT_ID);
    assert.match(loader[0], /\basync\b/, 'gtag.js loader should be async so it never blocks rendering');
    // A second copy of the tag would count every pageview twice.
    const loaderCount = (headWithoutComments.match(/googletagmanager\.com\/gtag\/js/g) || []).length;
    assert.equal(loaderCount, 1, 'gtag.js should be loaded exactly once');
});

// Bug shipped until 2026: the page still ran the old Universal Analytics tag (analytics.js,
// UA-23040358-1). Google shut UA down in July 2023, so the site recorded nothing for years.
test(`${page}: no legacy Universal Analytics tag (analytics.js / UA- IDs)`, () => {
    assert.doesNotMatch(headWithoutComments, /analytics\.js|['"]UA-\d+-\d+['"]/);
});

// Run the inline snippet in a sandbox and check what it queues for gtag.js to send.
// A typo in the ID or a missing config call would silently record nothing in GA.
test(`${page}: inline gtag snippet queues js + config for the measurement ID`, () => {
    const inline = [...headWithoutComments.matchAll(/<script>([\s\S]*?)<\/script>/g)]
        .map((match) => match[1])
        .find((code) => code.includes('gtag('));
    assert.ok(inline, 'no inline gtag() snippet found in <head>');

    const sandbox = { Date };
    sandbox.window = sandbox;
    vm.runInNewContext(inline, sandbox);

    // gtag.js only acts on real `arguments` objects. A gtag() that pushes a plain array
    // (e.g. push([...arguments])) looks identical once converted, but GA silently ignores it.
    for (const entry of sandbox.dataLayer) {
        assert.equal(Object.prototype.toString.call(entry), '[object Arguments]',
            'gtag() must push its `arguments` object, not an array');
    }
    const calls = sandbox.dataLayer.map((args) => Array.from(args));
    assert.equal(calls.length, 2);
    assert.equal(calls[0][0], 'js');
    assert.ok(calls[0][1] instanceof Date);
    assert.deepEqual(calls[1], ['config', MEASUREMENT_ID]);
});
}

// Live check: the ID belongs to a real GA4 property. Google answers 200 for ANY well-formed
// ID (a made-up one included) and echoes it back in the script, so the status code and a bare
// mention of the ID prove nothing. Only a container linked to a real property ships a
// "__dest_ga" tag whose "vtp_destinationId" is the ID, so the test looks for that.
// Skipped, not failed, when there is no network.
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
    assert.ok(body.includes(`"vtp_destinationId":"${MEASUREMENT_ID}"`),
        `Google's container for ${MEASUREMENT_ID} has no GA4 destination: the ID is not linked to a property`);
});
