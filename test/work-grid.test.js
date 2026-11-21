// The Revisions work grid (index.html #work): batch 2a of
// docs/superpowers/specs/2026-11-21-revisions-mode-design.md ("Work content (2a)").
//   - New projects sit at the top, newest first, ahead of the 2014 nine (which stay, in order).
//   - Each tile opens a Bootstrap modal built exactly like the 2014 ones.
// Whether each referenced image file exists is already covered by test/site-files.test.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');

// The page without its HTML comments (commented-out markup never renders).
const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '');

/* Modal ids, top of the grid to the bottom.
 *   NEW_PROJECTS: chosen by Jared 2026-11-21, ordered newest first (DGFW by its 2023 end date)
 *   PROJECTS_2014: the original nine, untouched */
const NEW_PROJECTS = [
    'jagp-revisions-info',
    'curriculum-suite-info',
    'interface-layer-info',
    'xray-mod-info',
    'omnilog-info',
    'truename-info',
    'auto-split-fix-info',
    'itunes-ratings-info',
    'tui-dashboard-info',
    'gitflow-regulator-info',
    'fear-of-abandonment-info',
    'pt-framework-info',
    'unscroll-info',
    'dgfw-info',
    'pfa-info',
];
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
