// The 2026 home page (index.html) stands on its own, and both pages load what they need in order.
// Spec: docs/superpowers/specs/2026-11-28-single-source-design.md ("The 2026 page's behaviour",
// "No-JS", "SEO").
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read, pageReferences } = require('./helpers');

const home = pageReferences('index.html');
const draft = pageReferences('2014to2026.html');

// Review Focus 5: the 2026 page reads no visitor edits because it loads no editor part at all.
const EDITOR = ['js/ink-os.js', 'js/ink-store.js', 'js/ink-gate.js', 'js/ink-squiggle.js', 'js/ink-edit.js', 'js/ink-choice.js',
    'js/ink-photo.js', 'js/ink-repos.js', 'js/ink-grid.js', 'js/ink-social.js', 'js/ink-pen.js', 'js/ink-reveal.js',
    'js/ink-publish.js', 'js/ink-final.js', 'js/github-snapshot.js',
    'css/red-ink.css', 'css/ink-editor.css', 'css/revisions.css', 'css/ink-window.css', 'css/ink-reveal.css'];

test('the 2026 page loads no editor script or stylesheet, and no pen font', () => {
    for (const file of EDITOR) assert.ok(!home.includes(file), `index.html loads ${file}`);
    assert.doesNotMatch(read('index.html'), /Shadows\+Into\+Light/);
});

test('both pages load the finished stylesheet', () => {
    assert.ok(home.includes('css/finished.css'));
    assert.ok(draft.includes('css/finished.css'));
});

test('the revisions page loads js/ink-final.js before every editor part that publishes', () => {
    const scripts = draft.filter((url) => /^js\/ink-/.test(url));
    const first = scripts.indexOf('js/ink-final.js');
    assert.ok(first !== -1, 'js/ink-final.js not loaded');
    for (const part of ['js/ink-edit.js', 'js/ink-choice.js', 'js/ink-photo.js', 'js/ink-social.js']) {
        assert.ok(scripts.indexOf(part) > first, `${part} loads before js/ink-final.js`);
    }
});

// No-JS (v2 important 1): the flag that turns the :target fallback off is set only once Bootstrap's
// modal plugin really exists, so it must load after the whole jQuery chain.
for (const page of ['index.html', '2014to2026.html']) {
    test(`${page}: js/modals-ready.js loads deferred, after the jQuery chain, which is deferred too`, () => {
        const html = read(page);
        const at = (file) => html.indexOf(`src="${file}"`);
        assert.ok(at('js/modals-ready.js') > at('min/portfolio-min.js'), 'modals-ready.js must come after portfolio-min.js');
        for (const file of ['https://code.jquery.com/jquery.js', 'bower_components/bootstrap/js/modal.js', 'min/portfolio-min.js', 'js/modals-ready.js']) {
            assert.match(html, new RegExp(`<script src="${file.replace(/[.?/]/g, '\\$&')}" defer>`), `${file} not deferred`);
        }
    });
}

test('js/modals-ready.js sets html.modals-ready only when Bootstrap modals exist', () => {
    const script = read('js/modals-ready.js');
    assert.match(script, /window\.jQuery && window\.jQuery\.fn && window\.jQuery\.fn\.modal/);
    assert.match(script, /classList\.add\('modals-ready'\)/);
});

test('the :target fallback opens a pop-up without Bootstrap, undoing its fade and slide', () => {
    const css = read('css/finished.css');
    assert.match(css, /html:not\(\.modals-ready\) \.modal:target \{[^}]*display: block;/);
    assert.match(css, /html:not\(\.modals-ready\) \.modal\.fade:target \{[^}]*opacity: 1;/);
    assert.match(css, /html:not\(\.modals-ready\) \.modal\.fade:target \.modal-dialog \{[^}]*transform: none;/);
});

test('each page has a description and the absolute canonical address', () => {
    for (const page of ['index.html', '2014to2026.html']) {
        const html = read(page);
        assert.match(html, /<link rel="canonical" href="https:\/\/jagp\.me\/">/, page);
        assert.match(html, /<meta name="description" content="[^"]{40,}">/, page);
    }
});

test('the 2026 page keeps a floating "Meet me!" link to the contact section; the revisions page has its Publish bar', () => {
    assert.match(read('index.html'), /<a class="site-cta" href="#contact">Meet me!<\/a>/);
    assert.doesNotMatch(read('2014to2026.html'), /site-cta/);
});

// Without Bootstrap a pop-up's Close button does nothing, so each pop-up also carries a plain link
// back to the grid, shown only in the fallback (following it clears the hash, which closes it).
test('every project pop-up can be closed without JavaScript', () => {
    const html = read('index.html');
    const popups = (html.match(/class="modal fade"/g) || []).length;
    assert.ok(popups >= 20, `${popups} pop-ups`);
    assert.equal((html.match(/<a class="btn btn-default modal-fallback-close" href="#work">Close<\/a>/g) || []).length, popups);
    const css = read('css/finished.css');
    assert.match(css, /\.modal-fallback-close \{ display: none; \}/);
    assert.match(css, /html:not\(\.modals-ready\) \.modal-fallback-close \{ display: inline-block; \}/);
    assert.match(css, /html:not\(\.modals-ready\) \.modal \[data-dismiss="modal"\] \{ display: none; \}/);
});

/* --- The final review's minors (2026-11-28) ------------------------------------------------- */

// Minor 3: a pop-up already opened by :target (a click while jQuery was still loading) must not
// vanish when Bootstrap arrives (see the follow-up below for how).
test('js/modals-ready.js looks for a pop-up open by its address', () => {
    assert.match(read('js/modals-ready.js'), /location\.hash/);
    assert.match(read('js/modals-ready.js'), /\.modal/);
});

// Minor 4: the repo-tile styles are for tiles only the revisions page can have.
test('the 2026 page does not load the repo-tile stylesheet', () => {
    assert.ok(!home.includes('css/ink-repos.css'));
    assert.ok(draft.includes('css/ink-repos.css'));
});

// Minor 5: the call to action's words live in one place (tools/build-pages.js CTA).
test('the call to action is written once, in the build, not twice in the template', () => {
    assert.doesNotMatch(read('src/page.html'), /Meet me!/);
    assert.match(read('index.html'), /<a class="site-cta" href="#contact">Meet me!<\/a>/);
    assert.match(read('2014to2026.html'), /<ink-publish data-cta-label="Meet me!" data-cta-href="#contact">/);
});

// Minor 7: a deploy from this machine must not upload the untracked design-tool folder.
test('.assetsignore keeps the design-tool folder off the site', () => {
    assert.ok(read('.assetsignore').split(/\r?\n/).map((line) => line.trim()).includes('.impeccable'));
});

// Follow-up to minor 3 (verifier, c6229be): loaded onto a pop-up's address with Bootstrap working,
// Bootstrap opens that pop-up itself, so it has Bootstrap's Close and the fallback turns off at once.
test('js/modals-ready.js hands a pop-up opened by its address to Bootstrap', () => {
    assert.match(read('js/modals-ready.js'), /\.modal\('show'\)/);
});

// A hash that isn't a valid CSS selector (/#2014) must not throw before the flag is set (verifier, 63d98bc).
test('js/modals-ready.js finds the pop-up by id, never by building a selector from the hash', () => {
    const script = read('js/modals-ready.js');
    assert.match(script, /getElementById\(/);
    assert.doesNotMatch(script, /querySelector\(hash/);
});
