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

module.exports = { ROOT, read, exists, listFiles };
