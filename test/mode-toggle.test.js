// The 2014/2026 mode switch (js/mode-toggle.js, css/mode-toggle.css) and the red-ink layer (css/red-ink.css).
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');
const toggle = require('../js/mode-toggle.js');   // under Node it exports its pure pieces instead of touching the page

/* --- Following a stop link ----------------------------------------------------------------- */

// Ctrl/Cmd-click (new tab), Shift-click (new window), Alt-click (download) and non-left buttons
// belong to the browser; only a plain left click runs the slide-then-navigate.
test('isPlainClick accepts only an unmodified left click', () => {
    const click = (extra) => Object.assign({ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }, extra);
    assert.equal(toggle.isPlainClick(click({})), true);
    for (const modifier of ['metaKey', 'ctrlKey', 'shiftKey', 'altKey']) {
        assert.equal(toggle.isPlainClick(click({ [modifier]: true })), false, modifier);
    }
    assert.equal(toggle.isPlainClick(click({ button: 1 })), false, 'middle button');
});

// Arriving through the toggle, the new page starts with its header shown, so the header holds
// still across the page change instead of sliding away (the new page loads at the top, where
// portfolio.js keeps the header hidden).
// The functions take the window (not window.sessionStorage), because with site data blocked
// merely reading window.sessionStorage throws a SecurityError.
const fakeWindow = () => {
    const items = {};
    return { sessionStorage: { getItem: (key) => (key in items ? items[key] : null), setItem: (key, value) => { items[key] = String(value); }, removeItem: (key) => { delete items[key]; } } };
};

test('an arrival mark is read once, then gone', () => {
    const win = fakeWindow();
    assert.equal(toggle.takeArrival(win), false, 'nothing marked yet');
    toggle.markArrival(win);
    assert.equal(toggle.takeArrival(win), true, 'marked by the page we came from');
    assert.equal(toggle.takeArrival(win), false, 'a reload later is an ordinary visit');
});

test('arrival marks survive storage that throws (private mode, blocked site data)', () => {
    const denied = () => { throw new Error('denied'); };
    const brokenStorage = { sessionStorage: { getItem: denied, setItem: denied, removeItem: denied } };
    const blockedProperty = Object.defineProperty({}, 'sessionStorage', { get: denied });   // the real SecurityError case
    for (const win of [brokenStorage, blockedProperty, {}]) {
        assert.doesNotThrow(() => toggle.markArrival(win));
        assert.equal(toggle.takeArrival(win), false);
    }
});

// After arriving, the header stays shown through the first scrolls (portfolio.js would hide it
// near the top, then show it again 500ms later: a blink). The hold ends the way portfolio.js's
// own timer-reveal ends: once the visitor has scrolled and comes back to the very top.
test('the arrival hold lasts until the visitor scrolls back to the top', () => {
    let hold = { scrolled: false, holding: true };
    const visit = (scrollY) => { hold = toggle.nextArrivalHold(hold, scrollY); return hold.holding; };
    assert.equal(visit(0), true, 'still at the top where it landed');
    assert.equal(visit(20), true, 'first small scroll: no blink');
    assert.equal(visit(300), true, 'further down');
    assert.equal(visit(0), false, 'back at the very top: ordinary header rules again');
    assert.equal(visit(500), false, 'and the hold never comes back');
});

/* --- JS and CSS timings that must match ----------------------------------------------------
   The script waits for CSS animations to finish before its next step; each pair is marked
   "keep equal" in the code. A mismatch makes steps overlap or leaves a visible gap. */

const css = read('css/mode-toggle.css');
const cssMs = (name) => {
    const match = css.match(new RegExp(`--${name}:\\s*(\\d+)ms`));
    assert.ok(match, `--${name} not found in css/mode-toggle.css`);
    return Number(match[1]);
};

test('the JS waits exactly as long as the CSS peg takes to spring over', () => {
    assert.equal(toggle.timing.LEAVE_MS, cssMs('leave-time'), 'LEAVE_MS vs --leave-time');
});

/* --- Three real stops (single-source design, "Addresses"; three-modes design, "The slider") -
   Every stop is a link to its page, from every page; the page you're on is aria-current. */
const STOPS = {
    'index.html': { '2014': '2014/', revisions: '2014to2026', '2026': './' },
    '2014to2026.html': { '2014': '2014/', revisions: '2014to2026', '2026': './' },
    '2014/index.html': { '2014': './', revisions: '../2014to2026', '2026': '../' },
};
for (const [page, hrefs] of Object.entries(STOPS)) {
    test(`${page}: each stop is a link to its page`, () => {
        const html = read(page);
        for (const [stop, href] of Object.entries(hrefs)) {
            assert.ok(html.includes(`data-stop="${stop}" href="${href}"`) &&
                new RegExp(`<a class="mode-toggle-stop[^"]*" data-stop="${stop}" href=`).test(html), `${stop} -> ${href}`);
        }
        assert.doesNotMatch(html, /mode-toggle-panel|<button[^>]*mode-toggle-stop/);
    });
}

// Jared, 2027-01-01: the newest edition reads 2027. "2026" stays only as its name in the code (data-stop).
for (const page of Object.keys(STOPS)) {
    test(`${page}: the slider's last stop reads 2027`, () => {
        assert.match(read(page), /<a class="mode-toggle-stop" data-stop="2026"[^>]*>2027<\/a>/);
    });
}

test('the "not built yet" routine is gone', () => {
    const js = read('js/mode-toggle.js');
    assert.doesNotMatch(js, /\/api\/site|daysSince|toastHtml|is-struggling/);
    assert.doesNotMatch(css, /is-struggling|is-alert|mode-toggle-panel/);
});

test('the peg rests at the far end of the track on the 2026 page', () => {
    assert.match(css, /\.mode-toggle\[data-stop="2026"\] \{ --peg-rest: var\(--peg-travel\); \}/);
});

// A visitor who moved with the slider has chosen a mode: the arrival chooser stays away.
test('moving with the slider marks the mode as chosen for this visit', () => {
    assert.equal(toggle.MODES_CHOSEN_KEY, 'jagp-modes-chosen');
    const store = {}, win = { sessionStorage: { setItem: (key, value) => { store[key] = value; } } };
    toggle.markChosen(win);
    assert.deepEqual(store, { 'jagp-modes-chosen': '1' });
    assert.doesNotThrow(() => toggle.markChosen({ get sessionStorage() { throw new Error('blocked'); } }));
});

/* --- CSS rules that already broke once --------------------------------------------------- */

// _header.scss has `.navbar button { margin-right: 10vw !important }`. The override only wins with
// equal or higher specificity; renaming the switch's class once dropped it and pushed the switch
// 64px off-center. Every stop is a link now, but the override stays: it costs nothing and guards
// a future button stop.
test('the stops cancel the 2014 navbar button margin with a 2-class selector', () => {
    assert.match(css, /\.mode-toggle \.mode-toggle-stop\s*\{\s*margin-right:\s*0 !important;/);
});

// Both pages load css/mode-toggle.css; declaring the cross-page View Transition here is what
// keeps the header in place while the page changes underneath it.
test('css declares a cross-page view transition', () => {
    assert.match(css, /@view-transition\s*\{\s*navigation:\s*auto;/);
});

// The hold class out-ranks portfolio.css's `header { transform: translateY(-60px) }` and keeps
// the phone toggle visible while held.
test('css holds the header shown while header.edition-arrived is set', () => {
    assert.match(css, /header\.edition-arrived\s*\{\s*transform:\s*translateY\(0(?:px)?\);/);
    assert.match(css, /header:not\(\.shower\):not\(\.edition-arrived\) \.mode-toggle\s*\{\s*visibility:\s*hidden;/);
});

// The arrival check in js/mode-toggle.js has to run before the first paint, or the View
// Transition's "after" picture shows the header hidden and it slides away.
for (const page of ['index.html', '2014to2026.html', '2014/index.html']) {
    test(`${page} loads the toggle script render-blocking`, () => {
        assert.match(read(page), /<script src="(?:\.\.\/)?js\/mode-toggle\.js" defer blocking="render"><\/script>/);
    });
}

// Each page's markup names its own stop; the CSS rests the peg there and the JS reads it.
for (const [page, stop] of [['index.html', '2026'], ['2014to2026.html', 'revisions'], ['2014/index.html', '2014']]) {
    test(`${page} rests the toggle on its own stop (${stop})`, () => {
        const html = read(page);
        assert.match(html, new RegExp(`class="mode-toggle" data-stop="${stop}"`));
        assert.match(html, new RegExp(`data-stop="${stop}"[^>]*aria-current="page"`));
    });
}

// The red ink must never move the 2014 layout. Two ways it broke during development:
// a zero-width inline-block still grew the line (font metrics), and display:block moved the
// insertion to the next line. The working combination is absolute + inline.
test('red-ink insertions are absolute AND inline, so they take up no space and stay in place', () => {
    const ink = read('css/red-ink.css');
    const rule = ink.match(/\.red-ink ins\.ink-insert\s*\{([^}]*)\}/);
    assert.ok(rule, '.red-ink ins.ink-insert rule not found');
    assert.match(rule[1], /display:\s*inline;/);
    assert.match(rule[1], /position:\s*absolute;/);
});

test('without body.red-ink the markup reads as the plain 2014 page', () => {
    const ink = read('css/red-ink.css');
    assert.match(ink, /(?:^|\n)del\.ink-strike\s*\{\s*text-decoration:\s*none;/);
    assert.match(ink, /(?:^|\n)ins\.ink-insert\s*\{\s*display:\s*none;/);
});
