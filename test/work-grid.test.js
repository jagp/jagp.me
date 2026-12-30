// The Revisions work grid (2014to2026.html #work): batch 2a of
// docs/superpowers/specs/2026-11-21-revisions-mode-design.md ("Work content (2a)").
//   - New projects sit at the top, newest first, ahead of the 2014 nine (which stay, in order).
//   - Each tile opens a Bootstrap modal built exactly like the 2014 ones.
// Whether each referenced image file exists is already covered by test/site-files.test.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read, NEW_PROJECTS } = require('./helpers');

// The page without its HTML comments (commented-out markup never renders).
const html = read('2014to2026.html').replace(/<!--[\s\S]*?-->/g, '');

/* Modal ids, top of the grid to the bottom.
 *   NEW_PROJECTS: chosen by Jared 2026-11-21, ordered newest first (DGFW by its 2023 end date)
 *   PROJECTS_2014: the original nine, untouched */
// NEW_PROJECTS lives in helpers.js (shared with test/ink-markup.test.js).
const PROJECTS_2014 = [
    'mml-info', 'hfd-info', 'ufva-website-info', 'ufva-mobile-info', 'busanwest-2013-info',
    'students-rss-info', 'writing-dodge-blog-info', 'illwatchanything-info', 'expertise2000-info',
];

// The grid section only: from <section class="work-grid" to its closing </section>.
const grid = html.match(/<section class="work-grid"[\s\S]*?<\/section>/)[0];
// Each tile's link target, in page order: <a href="#xyz-info" data-toggle="modal"> -> 'xyz-info'.
const tileTargets = [...grid.matchAll(/href="#([^"]+)" data-toggle="modal"/g)].map((match) => match[1]);

test('grid shows the new projects first, then the 2014 nine', () => {
    assert.deepEqual(tileTargets, [...NEW_PROJECTS, ...PROJECTS_2014]);
});

test('every tile opens a modal that exists', () => {
    for (const id of tileTargets) {
        assert.match(html, new RegExp(`<div class="modal fade" id="${id}"`), `no modal for #${id}`);
    }
});

test('every new modal has a title, a carousel, and arrows that drive that carousel', () => {
    for (const id of NEW_PROJECTS) {
        // This modal's markup: from its opening tag up to the next modal (or the end of the page).
        const start = html.indexOf(`id="${id}"`);
        const next = html.indexOf('<div class="modal fade"', start);
        const modal = html.slice(start, next === -1 ? undefined : next);

        assert.match(modal, /<h2 class="modal-title"[^>]*>[^<]+<\/h2>/, `#${id} has no title`); // [^>]* allows the id the title carries
        const carousel = modal.match(/class="carousel slide media-carousel" id="([^"]+)"/);
        assert.ok(carousel, `#${id} has no carousel`);
        assert.match(modal, new RegExp(`data-slide="prev" href="#${carousel[1]}"`), `#${id} prev arrow`);
        assert.match(modal, new RegExp(`data-slide="next" href="#${carousel[1]}"`), `#${id} next arrow`);
    }
});

// Jared, 2026-12-21: holes in the grid on the revisions and 2026 pages. The thumbnails' shapes differ
// by a fraction of a pixel, and Bootstrap's floated columns catch on the taller one, so the next row
// starts beside it. A wrapping flex row can't catch. (css/finished.css loads on both pages.)
test('the grid wraps as a flex row, so a slightly taller tile never leaves holes', () => {
    const css = read('css/finished.css');
    assert.match(css, /\.work-grid \.container > \.row \{ display: flex; flex-wrap: wrap; \}/);
    assert.match(css, /\.work-grid \.container > \.row::before,\s*\.work-grid \.container > \.row::after \{ content: none; \}/);
});
