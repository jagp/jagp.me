// The two built pages are up to date with their sources, and the home page is finished.
// Spec: docs/superpowers/specs/2026-11-28-single-source-design.md (Goals 5, "Drafted copy").
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read, NEW_PROJECTS } = require('./helpers');
const build = require('../tools/build-pages.js');
const data = require('../content/revisions.js');

const pages = build.compile(read('src/page.html'), data);
const lf = (text) => text.replace(/\r\n/g, '\n');                    // git may check files out with CRLF

// A data or template edit without `npm run build` would ship half-applied: this is the gate.
for (const [page, { file }] of Object.entries(build.PAGES)) {
    test(`${file} is up to date with src/page.html and content/revisions.js (run npm run build)`, () => {
        assert.ok(lf(read(file)) === lf(pages[page]), `${file} is stale: run npm run build`);
    });
}

test('the 2026 home page carries no placeholder and no editor markup', () => {
    const home = read('index.html');
    assert.doesNotMatch(home, /\(\.\.\.\)|PLACEHOLDER|Coming in the next revision|still in the works/);
    assert.doesNotMatch(home, /ink-strike|<ink-|<del |<ins /);
});

// The new tiles in the data run in Jared's chosen order (NEW_PROJECTS, test/helpers.js, chosen
// 2026-11-21): kept as an independent record of that order, so the data can't drift from it.
test('the data\'s 15 tiles are the new projects, in Jared\'s order', () => {
    assert.deepEqual(data.tiles.map((tile) => tile.modal), NEW_PROJECTS);
});

// The pages declare no charset, so everything that ends up in them stays pure ASCII (plan minor).
for (const file of ['index.html', '2014to2026.html', 'content/revisions.js', 'tools/build-pages.js', 'js/ink-final.js', 'src/page.html']) {
    test(`${file} is pure ASCII outside the 2014 project pop-ups`, () => {
        const outsidePopups = read(file).replace(/<h4>Lighthouse 30s → 90s<\/h4>|alt="Lighthouse[^"]*"/g, '');
        assert.doesNotMatch(outsidePopups, /[^\x00-\x7e]/);
    });
}
