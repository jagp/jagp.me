// Typography checks.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read, listFiles } = require('./helpers');

// Bug shipped in 2014: the stylesheets asked for "Brandon Grotesque", but Typekit registers the font
// as `brandon-grotesque`, so anyone without a local copy got Helvetica. Every stack that names
// Brandon must lead with the Typekit name (directly, or via the $brand-font SCSS variable).
const stylesheets = [...listFiles('css', '.css'), ...listFiles('.', '.scss').map((file) => file.slice(2))];
for (const file of stylesheets) {
    test(`${file}: Brandon stacks lead with the Typekit name`, () => {
        const declarations = [...read(file).matchAll(/(?:font-family|\$brand-font)\s*:\s*([^;]+);/g)].map((match) => match[1].trim());
        const wrong = declarations.filter((stack) => /brandon/i.test(stack) && !/^brandon-grotesque\s*,/.test(stack));
        assert.deepEqual(wrong, []);
    });
}

// The headings were enlarged 20% from the 2014 sizes; pin the compiled result so an accidental
// CodeKit rebuild from stale SCSS (or a hand edit) can't silently undo it.
test('compiled heading sizes are the 2014 sizes x 1.2', () => {
    const css = read('css/portfolio.css');
    const expected = { 'h1, .h1': 43.2, 'h2, .h2': 36, 'h3, .h3': 28.8, 'h4, .h4': 21.6, 'h5, .h5': 16.8, 'h6, .h6': 14.4, 'section small': 21.6 };
    for (const [selector, size] of Object.entries(expected)) {
        const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{\\s*font-size:\\s*([\\d.]+)px`));
        assert.ok(match, `no font-size rule for "${selector}"`);
        assert.equal(Number(match[1]), size, selector);
    }
});
