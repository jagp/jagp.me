// js/ink-final.js: the finished state of every revision, drawn once for both the page build (the
// 2026 page) and each editor part's publish() (the revisions page). Spec:
// docs/superpowers/specs/2026-11-28-single-source-design.md (Goals 4, the renderer's contract).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const InkFinal = require('../js/ink-final.js');

test('escapeText escapes the four HTML-significant characters and writes non-ASCII as entities', () => {
    assert.equal(InkFinal.escapeText('a & b <c> "d" ’'), 'a &amp; b &lt;c&gt; &quot;d&quot; &#8217;');
});

// Hostile input (verifier plan review, important 4): visitor text is text, always.
test('escapeText leaves no live markup in hostile text', () => {
    assert.doesNotMatch(InkFinal.escapeText('<img src=x onerror=alert(1)>'), /</);
    assert.equal(InkFinal.escapeText('&lt;'), '&amp;lt;');                  // text that looks encoded stays text
    assert.equal(InkFinal.escapeText('😀'), '&#128512;');          // an emoji (two UTF-16 halves): one entity
});

test('finalEdit is the revised text, marked as changed only when Publish asks', () => {
    assert.equal(InkFinal.finalEdit('an AI consultant'), 'an AI consultant');
    assert.equal(InkFinal.finalEdit('x & y', { changed: true }), '<span class="ink-changed">x &amp; y</span>');
});

test('finalParagraphs is one <p> per paragraph', () => {
    assert.equal(InkFinal.finalParagraphs(['a', 'b']), '<p>a</p><p>b</p>');
    assert.equal(InkFinal.finalParagraphs(['a'], { changed: true }), '<p class="ink-changed">a</p>');
});

test('finalPhoto is the picked photo, alt "Jared Parmenter" (as Publish sets it)', () => {
    assert.equal(InkFinal.finalPhoto({ src: 'img/headshot-2026.jpg' }),
        '<img class="ink-original" src="img/headshot-2026.jpg" alt="Jared Parmenter">');
});

// The disabled icon: exactly what js/ink-social.js disabledIcon() builds today (its outerHTML).
test('finalSocialItem draws a struck or added account as the disabled icon Publish leaves', () => {
    const glyph = '<span class="icon-twitter-bird" aria-hidden="true"></span>';
    assert.equal(InkFinal.finalSocialItem({ state: 'struck', glyph, name: 'Twitter', reason: 'Closed 2017' }),
        '<span class="social-link is-disabled" tabindex="0" data-disabled-reason="Closed 2017" aria-disabled="true">' +
        glyph + '<span class="sr-only">Twitter (Closed 2017)</span></span>');
});

test('a kept account is its 2014 markup, unchanged', () => {
    const html = '<a href="https://github.com/jagp" class="social-link">x</a>';
    assert.equal(InkFinal.finalSocialItem({ state: 'kept', html }), html);
});

test('a hostile reason stays inside its attribute', () => {
    const out = InkFinal.finalSocialItem({ state: 'added', glyph: '', name: 'X', reason: '" onmouseover="alert(1)<b>' });
    assert.match(out, /data-disabled-reason="&quot; onmouseover=&quot;alert\(1\)&lt;b&gt;"/);
    assert.doesNotMatch(out, /<b>/);
});

test('finalInsert is the inserted section, titled, with no caret or fold', () => {
    assert.equal(InkFinal.finalInsert({ summary: 'Since 2014', body: '<p>Hi</p>' }),
        '<section class="banner revision-inserted"><h1>Since 2014</h1><p>Hi</p></section>');
});

// Each part's publish() draws its finished state with this renderer (spec Goals 4), so Publish and
// the 2026 page can't drift. Source-level: the real parity check is in the browser (plan Task 6).
const { read } = require('./helpers');
const publishOf = (file) => {
    const source = read(file);
    const start = source.indexOf('publish(animate) {');
    return source.slice(start, source.indexOf('\n        }\n', start));
};
for (const [file, call] of [['js/ink-edit.js', 'finalEdit'], ['js/ink-choice.js', 'finalParagraphs'],
    ['js/ink-photo.js', 'finalPhoto'], ['js/ink-social.js', 'finalSocialItem']]) {
    test(`${file} publishes through InkFinal.${call}`, () => {
        assert.ok(publishOf(file).includes(`InkFinal.${call}(`), `${file} publish() doesn't call InkFinal.${call}`);
    });
}

test('js/ink-social.js no longer builds its own disabled icon', () => {
    assert.doesNotMatch(read('js/ink-social.js'), /function disabledIcon/);
});

// An edit can carry a link (the last section's "reach out and say hello"): the words are the link's.
test('finalEdit with a link wraps the text in it, escaped, on both pages', () => {
    const link = { href: 'mailto:a@b.c', className: 'contact-open' };
    assert.equal(InkFinal.finalEdit('say <hi>', { link }), '<a class="contact-open" href="mailto:a@b.c">say &lt;hi&gt;</a>');
    assert.equal(InkFinal.finalEdit('hi', { link, changed: true }), '<a class="contact-open" href="mailto:a@b.c"><span class="ink-changed">hi</span></a>');
});
