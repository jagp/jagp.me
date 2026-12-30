// Where each page lives, and what stops a stale or private file being published.
// Spec: docs/superpowers/specs/2026-11-28-single-source-design.md ("Addresses", "Publishing safety").
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');

// wrangler.jsonc allows comments; strip them before parsing (no string in it contains //).
const wrangler = JSON.parse(read('wrangler.jsonc').replace(/^\s*\/\/.*$/gm, ''));

test('Cloudflare serves /2014to2026 from 2014to2026.html, pinned, not left to the default', () => {
    assert.equal(wrangler.assets.html_handling, 'auto-trailing-slash');
});

test('every deploy runs the tests first (a stale page or failing test stops it)', () => {
    assert.equal(wrangler.build.command, 'npm test');
});

test('the template and the data are not published as site files', () => {
    const ignored = read('.assetsignore').split(/\r?\n/).map((line) => line.trim());
    for (const folder of ['src', 'content', 'tools', 'test']) assert.ok(ignored.includes(folder), folder);
});

// Jared's first address for the revisions page; it forwards, keeping any #section.
test('the home page forwards /?2014to2026 to /2014to2026, keeping the hash', () => {
    const head = read('index.html').split('</head>')[0];
    assert.match(head, /<script>if \(\/\[\?&\]2014to2026\(=\|&\|\$\)\/\.test\(location\.search\)\) location\.replace\('2014to2026' \+ location\.hash\);<\/script>/);
    assert.doesNotMatch(read('2014to2026.html'), /location\.replace\('2014to2026'/);
});

test('the local dev server serves an extensionless page from its .html file, like Cloudflare', () => {
    assert.match(read('tools/serve.py'), /\.html/);
    assert.match(read('tools/serve.py'), /def translate_path/);
});
