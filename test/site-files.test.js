// Page-level checks on index.html and the files it loads.
// Each test pins a bug this site actually shipped with (see the comment on each).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read, exists, listFiles } = require('./helpers');

const html = read('index.html');

/* Every src="..." / href="..." in the page, minus comments (commented-out markup isn't loaded). */
const htmlWithoutComments = html.replace(/<!--[\s\S]*?-->/g, '');
const references = [...htmlWithoutComments.matchAll(/\b(?:src|href)="([^"]*)"/g)].map((match) => match[1]);
const isExternal = (url) => /^(?:[a-z]+:|\/\/|#)/i.test(url) || url === '';   // http:, mailto:, //cdn, #anchor

// Bug shipped in 2014: the REM polyfill was linked at a path that didn't exist (404 on every visit).
test('every local file index.html references exists', () => {
    const missing = references.filter((url) => !isExternal(url))
        .map((url) => decodeURI(url.split(/[?#]/)[0]))
        .filter((file) => !exists(file));
    assert.deepEqual(missing, [], `missing files: ${missing.join(', ')}`);
});

// Bug shipped in 2014: the Typekit script was "http//use.typekit.net/..." (no colon), which the
// browser treats as a relative path, so the fonts never loaded.
test('no URL is missing the colon after http/https', () => {
    const malformed = references.filter((url) => /^https?\/\//i.test(url));
    assert.deepEqual(malformed, []);
});

// index.html declares no character set, so browsers may read files as Windows-1252: a literal
// curly quote or middle dot then shows up as mojibake (happened during this release).
// Text that needs those characters must use HTML entities or \u escapes instead.
const ownFiles = [...listFiles('css', '.css'), ...listFiles('js', '.js'), 'portfolio.js', 'min/portfolio-min.js'];
for (const file of ownFiles) {
    test(`${file} is pure ASCII (index.html has no charset)`, () => {
        // CSS comments are never rendered (fontello.css keeps its icon glyphs in comments), so skip them.
        const text = file.endsWith('.css') ? read(file).replace(/\/\*[\s\S]*?\*\//g, '') : read(file);
        const offenders = [...text.matchAll(/[^\x00-\x7F]/g)].slice(0, 5)
            .map((match) => JSON.stringify(text.slice(Math.max(0, match.index - 15), match.index + 5)));
        assert.deepEqual(offenders, []);
    });
}

// The page loads these scripts directly (no build step catches a typo), so they must at least parse.
for (const file of [...listFiles('js', '.js'), 'portfolio.js', 'min/portfolio-min.js']) {
    test(`${file} parses as JavaScript`, () => {
        assert.doesNotThrow(() => new vm.Script(read(file), { filename: file }));
    });
}
