// js/ink-repos.js: Jared's public GitHub repos as work items (spec batch 3, section 6).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');
const repos = require('../js/ink-repos.js');

const apiRepo = (name, extra) => Object.assign({
    name, description: `${name} does things`, language: 'JavaScript', topics: ['claude'], stargazers_count: 2,
    created_at: '2026-10-01T00:00:00Z', pushed_at: '2026-11-01T00:00:00Z', html_url: `https://github.com/jagp/${name}`,
    fork: false, archived: false, private: false,
}, extra);

test('cleanRepos keeps public originals and drops forks, archived, private and excluded repos', () => {
    const list = [
        apiRepo('good-one'), apiRepo('a-fork', { fork: true }), apiRepo('old', { archived: true }),
        apiRepo('secret', { private: true }), apiRepo('omnilog'), apiRepo('good-two'),
    ];
    assert.deepEqual(repos.cleanRepos(list, ['omnilog']).map((repo) => repo.name), ['good-one', 'good-two']);
});

test('cleanRepos keeps only the fields the page uses, with dates as YYYY-MM-DD', () => {
    assert.deepEqual(repos.cleanRepos([apiRepo('good-one')], [])[0], {
        name: 'good-one', description: 'good-one does things', language: 'JavaScript', topics: ['claude'],
        stars: 2, created: '2026-10-01', pushed: '2026-11-01', url: 'https://github.com/jagp/good-one',
    });
});

test('cleanRepos survives whatever the API sends back', () => {
    assert.deepEqual(repos.cleanRepos(null, []), []);
    assert.deepEqual(repos.cleanRepos({ message: 'API rate limit exceeded' }, []), []);
    assert.deepEqual(repos.cleanRepos([{}, 42, null, { name: 7 }], []), []);
});

test('cleanRepos keeps hostile text as plain strings (the renderer escapes, never parses)', () => {
    const [repo] = repos.cleanRepos([apiRepo('x', { description: '<img src=x onerror=alert(1)>', language: null, topics: 'no' })], []);
    assert.equal(repo.description, '<img src=x onerror=alert(1)>');
    assert.equal(repo.language, '');
    assert.deepEqual(repo.topics, []);
});

test('cleanRepos only accepts links to github.com', () => {
    assert.equal(repos.cleanRepos([apiRepo('x', { html_url: 'javascript:alert(1)' })], [])[0].url, 'https://github.com/jagp/x');
});

test('mergeRepos keeps the snapshot and appends only new live repos', () => {
    const a = { name: 'a' }, b = { name: 'b' }, c = { name: 'c' };
    assert.deepEqual(repos.mergeRepos([a, b], [c, a]).map((repo) => repo.name), ['a', 'b', 'c']);
    assert.deepEqual(repos.mergeRepos([a, b], []).map((repo) => repo.name), ['a', 'b']);   // never removes
});

test('gridRepoNames finds every repo the grid already shows, plus the aliased ones', () => {
    const names = repos.gridRepoNames(read('2014to2026.html'));
    for (const name of ['omnilog', 'cc-gitflow-regulator', 'claude-tui-dashboard', 'pfa-img.com', 'jagp.me', 'physicaltherapist-vite-site']) {
        assert.ok(names.includes(name), `${name} missing`);
    }
});

test('readmeExcerpt keeps the opening lines and drops badges, HTML and blank lines', () => {
    const markdown = '<p align="center"><img src="logo.png"></p>\n\n# Tool\n=====\n\n[![CI](https://x/badge.svg)](https://x)\n\nDoes a thing.\n\n---\n```\n## Install\n';
    assert.deepEqual(repos.readmeExcerpt(markdown), ['Tool', 'Does a thing.', 'Install']);
    assert.equal(repos.readmeExcerpt('line\n'.repeat(30)).length, 12);
});

test('repoId makes a safe element id from any repo name', () => {
    assert.equal(repos.repoId('Executive-Taskmaster-Claude-Harness'), 'gh-executive-taskmaster-claude-harness');
    assert.equal(repos.repoId('pfa-img.com'), 'gh-pfa-img-com');
});

test('the snapshot holds the repos the grid does not already show', () => {
    global.window = {};
    require('../js/github-snapshot.js');
    const names = global.window.GitHubSnapshot.repos.map((repo) => repo.name);
    delete global.window;
    const grid = repos.gridRepoNames(read('2014to2026.html'));
    assert.ok(names.length > 0);
    for (const name of names) assert.ok(!grid.includes(name), `${name} is already a hand-made tile`);
});
