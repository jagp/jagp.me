// The 2014 archive (2014/index.html): the original page, frozen.
// Rules from docs/superpowers/specs/2026-11-21-revisions-mode-design.md, "Pages and URLs".
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { read, exists, listFiles, pageReferences } = require('./helpers');

const ARCHIVE = '2014/index.html';
const html = read(ARCHIVE);

// A <base href="/"> would fix every relative asset path in one line, but it also turns the in-page
// links (#about, #work, the #mml-info popups) into links to the Revisions page at /.
test('archive has no <base> tag', () => {
    assert.doesNotMatch(html, /<base\b/i);
});

// Red ink belongs to Revisions; the archive is the page as it was before any of it.
test('archive has no red ink and keeps the original "Presently" heading', () => {
    assert.doesNotMatch(html, /red-ink\.css|class="red-ink"|ink-strike|ink-insert/);
    assert.ok(html.includes("<h1>Presently<small>I'm polishing my web design and development skills.</small></h1>"));
});

test('archive loads no Revisions file', () => {
    assert.deepEqual(pageReferences(ARCHIVE).filter((url) => /revisions\.css/.test(url)), []);
});

// The frozen stylesheets moved one folder deeper (css/ -> 2014/css/), so a url('../font/...') that
// worked before would now point at 2014/font/, which doesn't exist.
for (const file of listFiles('2014/css', '.css')) {
    test(`${file}: every url() target exists`, () => {
        const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '');                     // comments aren't loaded
        const missing = [...css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)]
            .map((match) => match[1].split(/[?#]/)[0])                                  // drop ?cache-buster and #fragment
            .filter((url) => !/^(?:[a-z]+:|\/\/)/i.test(url))                           // skip data:, http:, //cdn
            .map((url) => path.posix.join(path.posix.dirname(file), url))               // relative to the stylesheet
            .filter((target) => !exists(target));
        assert.deepEqual(missing, []);
    });
}
