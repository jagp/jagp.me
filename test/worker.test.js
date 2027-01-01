// The site's Worker (worker/index.js): which requests reach the contact form, what each kind gets
// back, and that nothing is sent unless it should be. worker/contact.js's own pieces are tested in
// contact.test.js; here the real Worker runs with a stand-in for Resend and for the site's files.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const SECRETS = { RESEND_API_KEY: 'key', CONTACT_TO: 'owner@example.com', CONTACT_FROM: 'site <contact@example.com>' };
const good = { name: 'Ada', email: 'ada@example.com', message: 'Hello', website: '', id: 'abcd1234-ef' };

/* Send one request through the Worker. Returns its answer, plus how many emails went to Resend.
 *   1. swap the global fetch for a stand-in that counts calls and answers as Resend would
 *   2. swap the site's files for a stand-in that says which address was asked for
 *   3. run the Worker, then put the real fetch back */
async function ask(path, { method = 'POST', type = 'application/json', body = JSON.stringify(good), env = SECRETS, resend = () => new Response('{}') } = {}) {
    const worker = (await import('../worker/index.js')).default;
    const realFetch = globalThis.fetch, realError = console.error;
    let sent = 0;
    globalThis.fetch = async () => { sent += 1; return resend(); };
    console.error = () => {};                                      // the Worker logs Resend's refusals; keep the test output clean
    try {
        const files = { fetch: async (request) => new Response('file ' + new URL(request.url).pathname) };
        const request = new Request('https://jagp.me' + path, { method, headers: type ? { 'Content-Type': type } : {}, body: method === 'GET' ? undefined : body });
        const response = await worker.fetch(request, { ...env, ASSETS: files });
        const text = await response.text();
        return { status: response.status, text, cache: response.headers.get('Cache-Control'), sent };
    } finally {
        globalThis.fetch = realFetch;
        console.error = realError;
    }
}

test('every address but /api/contact is the site\'s own files', async () => {
    for (const path of ['/', '/2014to2026', '/2014/', '/api/other']) {
        const answer = await ask(path, { method: 'GET', type: null });
        assert.equal(answer.text, 'file ' + path);
        assert.equal(answer.sent, 0);
    }
});

test('a good message is sent once and answered ok, never cached', async () => {
    const answer = await ask('/api/contact');
    assert.deepEqual([answer.status, JSON.parse(answer.text), answer.sent, answer.cache], [200, { ok: true }, 1, 'no-store']);
});

// Production starts out like this: the form must say so (js/contact-form.js then offers the email link).
test('with any secret missing the answer is 503 and nothing is sent', async () => {
    for (const name of Object.keys(SECRETS)) {
        const answer = await ask('/api/contact', { env: { ...SECRETS, [name]: undefined } });
        assert.deepEqual([answer.status, JSON.parse(answer.text).ok, answer.sent], [503, false, 0], name);
    }
});

test('the wrong method, type or body is refused and nothing is sent', async () => {
    const refused = [
        [405, { method: 'PUT' }],
        [415, { type: 'text/plain' }],
        [400, { body: '{not json' }],
        [400, { body: 'null' }],
        [400, { body: JSON.stringify({ ...good, email: 'nope' }) }],
    ];
    for (const [status, options] of refused) {
        const answer = await ask('/api/contact', options);
        assert.deepEqual([answer.status, JSON.parse(answer.text).ok, answer.sent], [status, false, 0], JSON.stringify(options));
    }
});

test('a bot that fills the honeypot is told ok, but nothing is sent', async () => {
    const answer = await ask('/api/contact', { body: JSON.stringify({ ...good, website: 'http://spam.example' }) });
    assert.deepEqual([answer.status, JSON.parse(answer.text), answer.sent], [200, { ok: true }, 0]);
});

test('when Resend refuses, the visitor gets a plain sentence, not Resend\'s own message', async () => {
    const answer = await ask('/api/contact', { resend: () => new Response('API key re_123 is invalid', { status: 401 }) });
    assert.equal(answer.status, 502);
    assert.doesNotMatch(answer.text, /re_123|invalid/);
});

// js/contact-form.js asks this first: the form only replaces the email link where it can send.
test('GET /api/contact says whether the form can send, and nothing about why', async () => {
    const asking = { method: 'GET', type: null };
    const ready = await ask('/api/contact', asking);
    assert.deepEqual([ready.status, JSON.parse(ready.text), ready.sent, ready.cache], [200, { ready: true }, 0, 'no-store']);
    const notYet = await ask('/api/contact', { ...asking, env: { ...SECRETS, CONTACT_TO: undefined } });
    assert.deepEqual([notYet.status, JSON.parse(notYet.text)], [200, { ready: false }]);
});
