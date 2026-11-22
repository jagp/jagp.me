// The 2014 archive (2014/index.html): the original page, frozen.
// Rules from docs/superpowers/specs/2026-11-21-revisions-mode-design.md, "Pages and URLs".
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const crypto = require('node:crypto');
const { ROOT, read, exists, listFiles, pageReferences } = require('./helpers');

const ARCHIVE = '2014/index.html';
const html = read(ARCHIVE);

// A <base href="/"> would fix every relative asset path in one line, but it also turns the in-page
// links (#about, #work, the #mml-info popups) into links to the Revisions page at /.
test('archive has no <base> tag', () => {
    assert.doesNotMatch(html, /<base\b/i);
});

// Red ink belongs to Revisions; the archive is the page as it was before any of it.
test('archive has no red ink and keeps the original "Presently" heading', () => {
    assert.doesNotMatch(html, /red-ink\.css|class="red-ink"|ink-strike|ink-insert/);
    assert.ok(html.includes("<h1>Presently<small>I'm polishing my web design and development skills.</small></h1>"));
});

test('archive loads no Revisions file', () => {
    assert.deepEqual(pageReferences(ARCHIVE).filter((url) => /revisions\.css/.test(url)), []);
});

// The frozen stylesheets moved one folder deeper (css/ -> 2014/css/), so a url('../font/...') that
// worked before would now point at 2014/font/, which doesn't exist.
for (const file of listFiles('2014/css', '.css')) {
    test(`${file}: every url() target exists`, () => {
        const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '');                     // comments aren't loaded
        const missing = [...css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)]
            .map((match) => match[1].split(/[?#]/)[0])                                  // drop ?cache-buster and #fragment
            .filter((url) => !/^(?:[a-z]+:|\/\/)/i.test(url))                           // skip data:, http:, //cdn
            .map((url) => path.posix.join(path.posix.dirname(file), url))               // relative to the stylesheet
            .filter((target) => !exists(target));
        assert.deepEqual(missing, []);
    });
}

/* --- The freeze ---------------------------------------------------------------------------
   One fingerprint for everything under 2014/. Any edit to the archive changes it and fails
   the test below, so a change to the 2014 page has to be deliberate: update ARCHIVE_HASH in
   the same commit and say why.

   archiveHash(root):
     1. list every file under root/2014, recursively, sorted (same order on every machine)
     2. read each one as text and turn Windows line endings (\r\n) into \n: git on Windows
        checks files out with \r\n, Cloudflare's Linux build sees \n, and both must agree
     3. feed each file's path and normalized contents into one SHA-256 */
const ARCHIVE_HASH = '9a4fd07aa1e322649778fbaf5c3c3557ecb0f6dc79780906f0fa208277fcfc04';

function archiveHash(root) {
    const base = path.join(root, '2014');
    const files = [];
    (function walk(folder) {                                         // step 1
        for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
            const full = path.join(folder, entry.name);
            if (entry.isDirectory()) { walk(full); } else { files.push(full); }
        }
    }(base));
    const hash = crypto.createHash('sha256');
    for (const file of files.map((full) => path.relative(base, full).split(path.sep).join('/')).sort()) {
        const text = fs.readFileSync(path.join(base, file), 'utf8').replace(/\r\n/g, '\n');   // step 2
        hash.update(file + '\0' + text + '\0');                                                // step 3
    }
    return hash.digest('hex');
}

test('archive is frozen', () => {
    assert.equal(archiveHash(ROOT), ARCHIVE_HASH, 'the 2014 archive changed; if on purpose, update ARCHIVE_HASH');
});

test('archiveHash ignores CRLF vs LF line endings', () => {
    const makeCopy = (lineEnding) => {                               // a tiny fake site with one archive file
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'archive-'));
        fs.mkdirSync(path.join(root, '2014', 'css'), { recursive: true });
        fs.writeFileSync(path.join(root, '2014', 'index.html'), ['<p>one</p>', '<p>two</p>', ''].join(lineEnding));
        fs.writeFileSync(path.join(root, '2014', 'css', 'a.css'), ['a {}', 'b {}', ''].join(lineEnding));
        return root;
    };
    assert.equal(archiveHash(makeCopy('\n')), archiveHash(makeCopy('\r\n')));
});
