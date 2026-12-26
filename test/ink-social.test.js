// The social row (batch 3, section 13): Jared's closed accounts, and the red + that adds links.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');
const social = require('../js/ink-social.js');

const REASONS = {
    facebook: 'Closed 2014, Facebook is bad for you',
    twitter: 'Closed 2017 when I broke free from the politics rage machine',
    klout: 'revenue &lt;- social rank was the worst',
    tumblr: "RIP Tumblr 8'(",
};
const html = read('2014to2026.html').replace(/<!--[\s\S]*?-->/g, '');
const row = (html.match(/<ink-social id="social">[\s\S]*?<\/ink-social>/) || [''])[0];
const archive = read('2014/index.html').replace(/<!--[\s\S]*?-->/g, '');
const archiveRow = (archive.match(/<section class="socialmedia banner" id="contact">[\s\S]*?<\/section>/) || [''])[0];

test('the icon library offers about a dozen networks plus a generic link, each with a label', () => {
    assert.ok(social.SOCIAL_LIBRARY.length >= 12);
    assert.ok(social.SOCIAL_LIBRARY.some((icon) => icon.id === 'link'));
    for (const icon of social.SOCIAL_LIBRARY) assert.ok(icon.id && icon.label);
});

test('Instagram, Substack and Discord are not offered (Jared, 2026-12-21)', () => {
    const ids = social.SOCIAL_LIBRARY.map((icon) => icon.id);
    for (const gone of ['instagram', 'substack', 'discord']) assert.ok(!ids.includes(gone), gone);
});

test('iconSvg falls back to the generic link for an unknown icon', () => {
    assert.equal(social.iconSvg('no-such-network'), social.iconSvg('link'));
});

test('the Revisions social row is an ink-social part', () => {
    assert.ok(row, 'no <ink-social id="social">');
});

for (const [network, reason] of Object.entries(REASONS)) {
    test(`${network} is shown disabled, with Jared's reason, and links nowhere`, () => {
        const tag = (row.match(new RegExp(`<(del|ins|span)[^>]*data-network="${network}"[^>]*>`)) || [''])[0];
        assert.ok(tag, `no ${network} icon`);
        assert.ok(tag.includes(`data-disabled-reason="${reason}"`), tag);
        assert.doesNotMatch(tag, /href=/);
    });
}

test('GitHub, LinkedIn and email still link out', () => {
    for (const href of ['https://github.com/jagp', 'https://www.linkedin.com/profile/view?id=73410531', 'mailto:jared.parmenter@gmail.com']) {
        assert.ok(row.includes(`href="${href}"`), href);
    }
});

test('the old "correction pending (Twitter bird, old LinkedIn URL)" note is resolved', () => {
    assert.doesNotMatch(read('2014to2026.html'), /correction pending \(Twitter bird/);
});

test('the 2014 archive gains the four closed accounts, disabled, and keeps Twitter live', () => {
    const reasons = { ...REASONS, instagram: 'yawn zzzz' };          // the frozen archive keeps its fourth
    for (const network of ['facebook', 'tumblr', 'klout', 'instagram']) {
        const tag = (archiveRow.match(new RegExp(`<span[^>]*data-network="${network}"[^>]*>`)) || [''])[0];
        assert.ok(tag.includes(`data-disabled-reason="${reasons[network]}"`), `${network}: ${tag}`);
        assert.ok(tag.includes('aria-disabled="true"'), `${network} is not marked aria-disabled`);
    }
    assert.match(archiveRow, /<a href="http:\/\/twitter\.com\/jared_parmenter"/);
});
