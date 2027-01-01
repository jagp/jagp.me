// The draft editor's markup in 2014to2026.html (the revisions page, built by tools/build-pages.js): the parts the custom elements (js/ink-*.js) bring to life.
// Spec: docs/superpowers/specs/2026-11-22-revisions-editor-design.md ("The editable parts").
// The components wrap real markup, so these checks also pin what visitors without JS see.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read, pageReferences, NEW_PROJECTS } = require('./helpers');

// The page without its HTML comments (commented-out markup never renders).
const html = read('2014to2026.html').replace(/<!--[\s\S]*?-->/g, '');

/* --- <ink-edit>: one struck 2014 phrase + Jared's red-pen replacement ------------------------ */

// <ink-edit id="role-1" kind="word"> <del class="ink-strike">2014</del> <ins class="ink-insert">Jared</ins> </ink-edit>
const edits = [...html.matchAll(/<ink-edit id="([^"]+)" kind="(word|line)"( readonly)?[^>]*>\s*<del class="ink-strike">(?:(?!<\/del>)[\s\S])+<\/del>\s*<ins class="ink-insert">[^<]*<\/ins>\s*<\/ink-edit>/g)];

test('the intro, subtitle, Presently and In the future edits are ink-edit parts with one del and one ins', () => {
    assert.deepEqual(edits.map((match) => match[1]),
        ['role-1', 'role-2', 'role-3', 'line-2', 'line-3-verb', 'line-3-end', 'past-verb', 'past-noun',
            'presently-sub', 'future-head', 'future-sub', 'future-hello']);
});

// Jared, 2026-11-28: the first two revisions swap (full-stack developer first, AI consultant
// second); 2026-12-21: only "front-end" is struck, "a ... developer" stays.
test('the intro roles read front-end -> full-stack developer, then writer -> AI consultant', () => {
    assert.match(html, /<strong>a <ink-edit id="role-1" kind="word"><del class="ink-strike">front-end<\/del><ins class="ink-insert">full-stack<\/ins><\/ink-edit> developer<\/strong>/);
    assert.match(html, /<ink-edit id="role-2" kind="word"><del class="ink-strike">writer<\/del><ins class="ink-insert">an AI consultant<\/ins><\/ink-edit>/);
});

/* --- Red-pen marks on "Presently" and "In the future" (batch 3 section 14, batch 4) ---------- */

test('the Presently subtitle and In the future edits have the right kinds', () => {
    const kinds = Object.fromEntries(edits.map((match) => [match[1], match[2]]));
    assert.deepEqual([kinds['presently-sub'], kinds['future-head'], kinds['future-sub'], kinds['future-hello']], ['line', 'line', 'line', 'line']);
});

// Batch 4: the whole Presently body is struck and replaced by saved drafts, like the bio.
const now = (html.match(/<ink-choice id="now">[\s\S]*?<\/ink-choice>/) || [''])[0];

test('Presently is an ink-choice: the five 2014 paragraphs struck as a block, a margin note, three drafts', () => {
    assert.ok(now, 'no <ink-choice id="now">');
    const struck = (now.match(/<del class="ink-strike-block">([\s\S]*?)<\/del>/) || ['', ''])[1];
    assert.equal((struck.match(/<p>/g) || []).length, 5);
    assert.match(struck, /Mi Mexico Lindo Grill/);
    assert.match(now, /<ins class="ink-note">[^<]+<\/ins>/);
    const drafts = [...now.matchAll(/<template data-option="[^"]+"[^>]*>([\s\S]*?)<\/template>/g)];
    assert.equal(drafts.length, 3);
    assert.equal((now.match(/data-default/g) || []).length, 1);
    for (const [, body] of drafts) {
        const text = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        assert.ok(text.length > 0 && text.length <= 1200, `draft is ${text.length} characters`);
    }
});

test('the Presently heading is plain again; the old phrase edits and link-rot marks are gone', () => {
    assert.match(html, /<h1>Presently<small>/);
    for (const gone of ['id="presently"', 'id="job-hunt"', 'id="job-title"', 'ink-tick', 'link-rot']) {
        assert.ok(!html.includes(gone), gone);
    }
});

test('no draft names a client (clients are described, never named)', () => {
    assert.doesNotMatch(now, /CF Cold Storage|Costas|Sophia|Stephenson/i);
});

// Jared, 2026-12-22: "How can I help you?" / "Don't let tomorrow's..." (Claude finished the line) / "Please <a>reach out and say hello</a>."
test('the last section asks "How can I help you?" and invites a hello, both written over the 2014 lines', () => {
    assert.match(html, /<ink-edit id="future-head" kind="line"><del class="ink-strike">In the future<\/del><ins class="ink-insert">How can I help you\?<\/ins><\/ink-edit>/);
    assert.match(html, /<small><ink-edit id="future-sub" kind="line"><del class="ink-strike">I'd love to work with you\.<\/del><ins class="ink-insert">Don't let tomorrow's tools leave your team behind\.<\/ins>/);
    // the whole 2014 wording is struck, its own contact link with it, so the page still starts as 2014
    const hello = (html.match(/<p>Please (<ink-edit id="future-hello"[\s\S]*?<\/ink-edit>)\.<\/p>/) || ['', ''])[1];
    assert.match(hello, /<del class="ink-strike">feel free to reach out on social media, or <a class="contact-open" href="mailto:[^"]+">contact me directly<\/a><\/del>/);
    assert.match(hello, /<ins class="ink-insert">reach out and say hello<\/ins>/);
    assert.match(hello, /data-link-class="contact-open" data-link-href="mailto:[^"]+"/);
});

test('the Presently placeholder names the drafted wording', () => {
    const page = read('2014to2026.html');
    assert.match(page, /PLACEHOLDER: Presently drafts/);
});

test('only the In the Past subtitle edits are readonly', () => {
    assert.deepEqual(edits.filter((match) => match[3]).map((match) => match[1]), ['past-verb', 'past-noun']);
});

test('"puzzles, problem solving" carries the keep mark', () => {
    assert.match(html, /<span class="ink-stet">puzzles, problem solving<\/span>/);
});

/* --- Loading: Revisions only ----------------------------------------------------------------- */

test('the editor loads on Revisions and never on 2014', () => {
    for (const file of ['css/ink-editor.css', 'js/ink-store.js', 'js/ink-edit.js']) {
        assert.ok(pageReferences('2014to2026.html').includes(file), `2014to2026.html does not load ${file}`);
    }
    assert.deepEqual(pageReferences('2014/index.html').filter((url) => url.includes('ink-')), []);
});

/* --- <ink-choice id="bio">: the "In the Past" bio ------------------------------------------- */

// The whole <ink-choice> block (templates included; comments already stripped).
const bio = (html.match(/<ink-choice id="bio">[\s\S]*?<\/ink-choice>/) || [''])[0];
const words = (text) => text.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;

test('bio is an ink-choice with the 2014 paragraphs struck as a block, and a margin note', () => {
    const struck = (bio.match(/<del class="ink-strike-block">([\s\S]*?)<\/del>/) || [])[1] || '';
    assert.match(struck, /From bringing academic events to life through design/);
    assert.match(struck, /My mission is to design creative solutions to complex problems/);
    assert.match(bio, /<ins class="ink-note">[^<]+<\/ins>/);
});

test('it offers 3 or 4 bio options, exactly one default, each with a label', () => {
    const options = [...bio.matchAll(/<template data-option="([^"]+)" data-label="([^"]+)"(?: data-saved="[^"]*")?( data-default)?>/g)];
    assert.ok(options.length >= 3 && options.length <= 4, `${options.length} options`);
    assert.equal(options.filter((match) => match[3]).length, 1);
});

test('each bio option is short: no more words than the 2014 paragraphs it replaces', () => {
    const struckWords = words((bio.match(/<del class="ink-strike-block">([\s\S]*?)<\/del>/) || [])[1] || '');
    const options = [...bio.matchAll(/<template data-option="([^"]+)"[^>]*>([\s\S]*?)<\/template>/g)];
    assert.ok(options.length > 0);
    for (const [, name, body] of options) {
        assert.ok(words(body) <= struckWords, `${name}: ${words(body)} words, 2014 had ${struckWords}`);
    }
});

/* --- <ink-photo id="headshot">: the 2014 photo under a red X --------------------------------- */

const photo = (html.match(/<ink-photo id="headshot">[\s\S]*?<\/ink-photo>/) || [''])[0];
const photoOptions = [...photo.matchAll(/<button data-photo="([^"]+)" data-src="([^"]+)" data-filename="([^"]+)"( data-default)?><\/button>/g)];

test('the headshot is an ink-photo over the 2014 photo', () => {
    assert.match(photo, /<img class="ink-original" src="img\/headshot-square\.png" alt="[^"]+">/);
});

// Three real photos exist today (2026 headshot, the KoL adventurer, 2014); a fourth waits on Jared.
test('it offers at least 3 photos, exactly one default, each with a filename', () => {
    assert.ok(photoOptions.length >= 3, `${photoOptions.length} photos`);
    assert.equal(photoOptions.filter((match) => match[4]).length, 1);
});

// Jared, 2026-11-27: "new photo <--", its arrow written in pen strokes too; 2026-12-21: the words
// became "Needs current headshot". The arrow is real text ("<--", which the pen tracing has), not
// a CSS glyph, so the pen can draw it.
test('the photo carries a "<-- Needs current headshot" pen note (commentary, gone on Publish)', () => {
    assert.match(photo, /<span class="ink-note ink-photo-note" aria-hidden="true">&lt;-- Needs current headshot<\/span>/);
    assert.doesNotMatch(read('css/ink-editor.css'), /\.ink-photo-note::before/, 'no CSS arrow: the pen writes it');
});

// Jared, 2026-12-21: "we don't want the new photo to appear until after Publish is hit". A pick
// only changes the photo's label; the draft keeps the X'd-out 2014 photo and its note.
test('a picked photo waits for Publish: no print is taped on in the draft', () => {
    assert.doesNotMatch(read('css/ink-editor.css'), /ink-photo-print|ink-photo-taped/);
    assert.doesNotMatch(read('js/ink-photo.js'), /renderPrint|ink-photo-print/);
});

test('every photo it offers exists (data-src is not covered by the page-reference test)', () => {
    const { exists } = require('./helpers');
    for (const [, name, src] of photoOptions) assert.ok(exists(src), `${name}: ${src} missing`);
});

/* --- <ink-grid>: the work-to-add list over the work grid ------------------------------------ */

// Batch 2a tiles carry data-ink-tile (the modal id minus "-info"); ids in the list match.
const newIds = NEW_PROJECTS.map((modalId) => modalId.replace(/-info$/, ''));
const tiles = [...html.matchAll(/<figure class="[^"]*" data-ink-tile="([^"]+)" data-date="(\d{4}-\d\d)" data-shorthand="([^"]+)" hidden>/g)];
const listItems = [...((html.match(/<ol class="ink-list ink-note">([\s\S]*?)<\/ol>/) || [])[1] || '')
    .matchAll(/<li data-project="([^"]+)">[^<]+<\/li>/g)].map((match) => match[1]);

/* --- <ink-social>: the social row (batch 3; Jared's 2026-11-28 notes) ------------------------ */

const social = (html.match(/<ink-social id="social">[\s\S]*?<\/ink-social>/) || [''])[0];

test('the social row has no note under it: Twitter\'s reason lives only in its tooltip', () => {
    assert.doesNotMatch(social, /social-note/);
    assert.match(social, /<del class="social-link ink-strike ink-strike-box" data-network="twitter" data-disabled-reason="[^"]+">/);
});

// Jared, 2026-12-21: Facebook, Tumblr and Klout are icons in the row from the start, then
// everything but GitHub, LinkedIn and Email is X'd out when the cursor gets there.
test('every account but GitHub, LinkedIn and Email is an icon under an X', () => {
    const struck = [...social.matchAll(/<del class="social-link ink-strike ink-strike-box" data-network="([a-z]+)"/g)].map((match) => match[1]);
    assert.deepEqual(struck, ['twitter', 'facebook', 'tumblr', 'klout']);
    assert.equal((social.match(/<a [^>]*class="social-link"/g) || []).length, 3);
    assert.doesNotMatch(social, /<ins |instagram/);
});

test('the new icons are solid glyphs like the 2014 ones, not letters in outlined boxes', () => {
    for (const network of ['facebook', 'tumblr', 'klout']) {
        const icon = social.match(new RegExp(`data-network="${network}"[\\s\\S]*?</del>`))[0];
        assert.match(icon, new RegExp(`<span class="icon-${network}" aria-hidden="true"><svg class="social-svg"`), network);
        assert.match(icon, /<path fill="currentColor"/, network);
        assert.doesNotMatch(icon, /<rect|<text|stroke=/, network);
    }
});

test('the 15 new tiles are hidden in the draft, each with a shorthand', () => {
    assert.deepEqual(tiles.map((match) => match[1]), newIds);
});

// Batch 3: tiles are ordered by date, so GitHub repos can slot in among them (js/ink-grid.js orderTiles).
test("each new tile is dated, and the dates run newest first in Jared's order", () => {
    const dates = tiles.map((match) => match[2]);
    assert.deepEqual(dates, [...dates].sort().reverse());
});

// Batch 4: about half the 15 start on the list (client work plus the flagship tools); the rest
// wait in the + picker. Jared, 2026-12-21: this site, omnilog and truename taken off.
test('the default work-to-add list names 5 of the 15, newest first', () => {
    assert.deepEqual(listItems,
        ['curriculum-suite', 'interface-layer', 'gitflow-regulator', 'dgfw', 'pfa']);
    for (const id of listItems) assert.ok(newIds.includes(id), id);
});

test('the grid is an ink-grid with three add marks', () => {
    assert.match(html, /<ink-grid id="work-list">/);
    assert.equal((html.match(/<button type="button" class="ink-plus"/g) || []).length, 3);
});

test('the editor loads the grid script', () => {
    assert.ok(pageReferences('2014to2026.html').includes('js/ink-grid.js'));
});

/* --- <ink-publish>: the Publish bar, its call to action, and Reset (batch 3, section 1) -------- */

const bar = (html.match(/<ink-publish [^>]*>[\s\S]*?<\/ink-publish>/g) || []);

test('the page has one Publish bar: status, a Reset link, a Publish button and a live region', () => {
    assert.equal(bar.length, 1);
    assert.match(bar[0], /<span class="ink-publish-status">Unsaved draft<\/span>/);
    assert.match(bar[0], /<a href="#" class="ink-publish-reset" role="button">Reset<\/a>/);   // a link, not a second button
    assert.match(bar[0], /<button type="button" class="ink-publish-run">Publish<\/button>/);
    assert.match(bar[0], /<p class="sr-only" aria-live="polite"><\/p>/);
});

// Jared (2026-11-23): Publish should be "way more attention-grabbing. Definitely bigger".
test('the Publish button is big, and nudges for attention now and then', () => {
    const css = read('css/ink-editor.css');
    const big = (css.match(/ink-publish \.ink-publish-run \{([^}]*)\}/) || ['', ''])[1];
    const size = Number((big.match(/font-size:\s*([\d.]+)rem/) || [0, 0])[1]);
    assert.ok(size >= 1.3, `font-size ${size}rem`);
    assert.match(css, /@keyframes ink-publish-nudge/);
});

test('its call to action points at something that exists on the site', () => {
    const { exists } = require('./helpers');
    const href = (bar[0] || '').match(/data-cta-href="([^"]+)"/)[1];
    if (href.startsWith('#')) assert.match(html, new RegExp(`id="${href.slice(1)}"`), `no element ${href}`);
    else assert.ok(exists(href), `${href} missing`);
    assert.match(bar[0], /data-cta-label="[^"]+"/);
});

test('the editor loads the publish script last', () => {
    const scripts = pageReferences('2014to2026.html').filter((url) => /^js\/ink-/.test(url));
    assert.equal(scripts[scripts.length - 1], 'js/ink-publish.js');
    assert.equal(scripts[0], 'js/ink-os.js');          // the OS class is on <html> before any window opens
    assert.equal(scripts[1], 'js/ink-store.js');       // then the store, before every part
});

// "Compile" was renamed "Publish" everywhere (batch 3, section 1). Jared's own red-pen word
// "compiled" in the "In the Past" subtitle is content, not the feature, so only code is checked.
test('no editor script or stylesheet still says "compile"', () => {
    const { listFiles } = require('./helpers');
    const files = [...listFiles('js', '.js'), ...listFiles('css', '.css')].filter((file) => /\/ink-/.test(file));
    for (const file of files) assert.doesNotMatch(read(file), /compil/i, `${file} still says compile`);
    assert.doesNotMatch(html, /<ink-compile|ink-compile\.js/);
});

/* --- Editing in place (batch 3, section 9) ----------------------------------------------------- */

// Entering edit mode must not move anything: the editing rule may only add decoration
// (outline, background), never change how the insert is laid out.
test('editing does not change an insert\'s layout', () => {
    const css = read('css/ink-editor.css');
    const rules = [...css.matchAll(/ink-edit\.ink-editing ins\.ink-insert\s*\{([^}]*)\}/g)].map((match) => match[1]);
    assert.ok(rules.length > 0, 'no editing rule found');
    for (const body of rules) {
        assert.doesNotMatch(body, /\b(position|translate|rotate|white-space|display|transform)\s*:/);
    }
});

/* --- The bio's saved drafts (batch 3, section 12) ---------------------------------------------- */

test('every bio version carries a distinct saved time', () => {
    const saved = [...html.matchAll(/<template data-option="[^"]+"[^>]*\bdata-saved="([^"]*)"/g)].map((match) => match[1]);
    const options = [...html.matchAll(/<template data-option=/g)].length;
    assert.equal(saved.length, options, 'a version is missing data-saved');
    for (const value of saved) assert.match(value, /^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
    assert.equal(new Set(saved).size, saved.length, 'two versions share a saved time');
});

/* --- The work picker (batch 3, section 4) ------------------------------------------------------ */

// The per-"+" dropdown and its dead end are gone: every "+" opens one window of every work item.
// Jared, 2026-12-21: it offers the grid squares themselves, titled with the + slot, details folded.
test('the work picker replaced the old dropdown menu', () => {
    assert.doesNotMatch(read('css/ink-editor.css'), /\.ink-grid-menu/);
    assert.doesNotMatch(read('js/ink-grid.js'), /Everything is already on the list/);
    assert.match(read('js/ink-grid.js'), /'Choose a project for position ' \+ \(slot \+ 1\)/);
});

test('the work picker shows each project as its grid square, details behind "Details", names not bold', () => {
    const css = read('css/ink-editor.css'), js = read('js/ink-grid.js');
    assert.match(js, /toggle\.textContent = 'Details'/);
    assert.match(js, /toggle\.setAttribute\('aria-expanded'/);
    assert.match(css, /\.ink-work-art img \{[^}]*border: 4px solid #555/, 'framed like the grid');
    assert.doesNotMatch(css, /\.ink-work-title \{[^}]*font-weight: (6|7)00/);
});

// Phones lay the page out at their own width (batch 3, section 5), so the list can move below the
// grid there. The 2014 archive stays exactly as it was.
test('the Revisions page tells phones to use their own width; 2014 does not', () => {
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
    assert.doesNotMatch(read('2014/index.html'), /name="viewport"/);
});

// 1.4.0's review: these widened the page on phones, which slid Publish off the screen.
test('on phones the closing notes and the work list stay inside the page', () => {
    const css = read('css/ink-editor.css');
    assert.match(css, /@media \(max-width: 800px\) \{\s*\.red-ink \.future h1 ink-edit ins\.ink-insert \{\s*position: static;\s*inset: auto;/);
    assert.match(css, /max-width: min\(36rem, 100%\)/);
    assert.match(read('js/ink-reveal.js'), /Math\.min\(rect\.right \+ 2, edge\)/);
});
