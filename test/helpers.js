// Shared helpers for the test files (run with `npm test`, which is `node --test test/*.test.js`).
// Everything here is plain Node: no dependencies, no browser.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');                       // the site's root folder
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
const exists = (relativePath) => fs.existsSync(path.join(ROOT, relativePath));
const listFiles = (folder, extension) =>                       // e.g. listFiles('css', '.css') -> ['css/a.css', ...]
    fs.readdirSync(path.join(ROOT, folder))
        .filter((name) => name.endsWith(extension))
        .map((name) => `${folder}/${name}`);

/* The site's three pages (docs/superpowers/specs/2026-11-28-single-source-design.md, "Addresses"):
 *   index.html       Refreshed for 2027, the home page at /           (built by tools/build-pages.js)
 *   2014to2026.html  Collaborative Revision, the draft, at /2014to2026 (built by tools/build-pages.js)
 *   2014/index.html  the 2014 original, frozen at /2014/ */
const PAGES = ['index.html', '2014to2026.html', '2014/index.html'];

/* Every src="..." / href="..." value a page loads or links to.
 *   1. strip HTML comments (commented-out markup is never loaded)
 *   2. collect the quoted value of each src= and href= attribute */
const pageReferences = (page) => {
    const htmlWithoutComments = read(page).replace(/<!--[\s\S]*?-->/g, '');
    return [...htmlWithoutComments.matchAll(/\b(?:src|href)="([^"]*)"/g)].map((match) => match[1]);
};

/* A page-relative URL as a path from the site root, the way the browser resolves it:
 *   resolveFrom('2014/index.html', '../img/a.png') -> 'img/a.png' */
const resolveFrom = (page, url) => path.posix.join(path.posix.dirname(page), url);

/* The batch 2a projects' modal ids, newest first (chosen by Jared 2026-11-21; DGFW by its 2023 end date).
   Used by test/work-grid.test.js (grid order) and test/ink-markup.test.js (the work-to-add list). */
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

module.exports = { ROOT, read, exists, listFiles, PAGES, pageReferences, resolveFrom, NEW_PROJECTS };
