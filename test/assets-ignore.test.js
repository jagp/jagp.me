// Deploy checks on .assetsignore. wrangler.jsonc serves the repo root, so any path missing
// from .assetsignore is published as a public asset on jagp.me.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read, exists } = require('./helpers');

const entries = read('.assetsignore').split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));

// .git broke the build (its packfiles exceed the 25 MiB per-asset limit). The rest are
// local tooling, session notes and secrets-adjacent state that must never be public.
const MUST_STAY_PRIVATE = ['.git', '.wrangler', '.claude', '.remember', '.notes', 'node_modules', '.dev.vars', 'docs',
    'wrangler.jsonc', 'test'];

test('.assetsignore keeps repo internals out of the public site', () => {
    const missing = MUST_STAY_PRIVATE.filter((name) => !entries.includes(name));
    assert.deepEqual(missing, [], `.assetsignore no longer excludes: ${missing.join(', ')}`);
});

test('.assetsignore never excludes the files the page loads', () => {
    const served = ['index.html', '2014to2026.html', '2014', 'css', 'js', 'min', 'img', 'font', 'bower_components'];
    assert.deepEqual(served.filter((name) => !exists(name)), [], 'this list names something that is not in the repo');
    const blocked = served.filter((name) => entries.includes(name) || entries.includes(`${name}/`));
    assert.deepEqual(blocked, [], `.assetsignore would stop these from deploying: ${blocked.join(', ')}`);
});
