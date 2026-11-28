// Page-level checks on both pages (index.html and 2014/index.html) and the files they load.
// Each test pins a bug this site actually shipped with (see the comment on each).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read, exists, listFiles, PAGES, pageReferences, resolveFrom } = require('./helpers');

const isExternal = (url) => /^(?:[a-z]+:|\/\/|#)/i.test(url) || url === '';   // http:, mailto:, //cdn, #anchor

for (const page of PAGES) {
    const references = pageReferences(page);                // helpers.js: every src/href outside comments

    // Bug shipped in 2014: the REM polyfill was linked at a path that didn't exist (404 on every visit).
    test(`${page}: every local file it references exists`, () => {
        // An extensionless page link ("2014to2026") is served from its .html file, as Cloudflare's
        // auto-trailing-slash HTML handling and tools/serve.py both do (single-source design, "Addresses").
        const missing = references.filter((url) => !isExternal(url))
            .map((url) => resolveFrom(page, decodeURI(url.split(/[?#]/)[0])))   // relative to the page's own folder
            .filter((file) => !exists(file) && !exists(file + '.html'));
        assert.deepEqual(missing, [], `missing files: ${missing.join(', ')}`);
    });

    // Bug shipped in 2014: the Typekit script was "http//use.typekit.net/..." (no colon), which the
    // browser treats as a relative path, so the fonts never loaded.
    test(`${page}: no URL is missing the colon after http/https`, () => {
        const malformed = references.filter((url) => /^https?\/\//i.test(url));
        assert.deepEqual(malformed, []);
    });
}

/* The archive's frozen copies (2014/css, 2014/min) get the same file checks as the originals,
   once the archive exists. */
const archiveCss = exists('2014/css') ? listFiles('2014/css', '.css') : [];
const archiveJs = exists('2014/min') ? listFiles('2014/min', '.js') : [];

// The pages declare no character set, so browsers may read files as Windows-1252: a literal
// curly quote or middle dot then shows up as mojibake (happened during this release).
// Text that needs those characters must use HTML entities or \u escapes instead.
const ownFiles = [...listFiles('css', '.css'), ...listFiles('js', '.js'), 'portfolio.js', 'min/portfolio-min.js', ...archiveCss, ...archiveJs];
for (const file of ownFiles) {
    test(`${file} is pure ASCII (the pages have no charset)`, () => {
        // CSS comments are never rendered (fontello.css keeps its icon glyphs in comments), so skip them.
        const text = file.endsWith('.css') ? read(file).replace(/\/\*[\s\S]*?\*\//g, '') : read(file);
        const offenders = [...text.matchAll(/[^\x00-\x7F]/g)].slice(0, 5)
            .map((match) => JSON.stringify(text.slice(Math.max(0, match.index - 15), match.index + 5)));
        assert.deepEqual(offenders, []);
    });
}

// The pages load these scripts directly (no build step catches a typo), so they must at least parse.
for (const file of [...listFiles('js', '.js'), 'portfolio.js', 'min/portfolio-min.js', ...archiveJs]) {
    test(`${file} parses as JavaScript`, () => {
        assert.doesNotThrow(() => new vm.Script(read(file), { filename: file }));
    });
}
