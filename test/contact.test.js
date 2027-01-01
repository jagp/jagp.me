// The contact form's server side (worker/contact.js): what it accepts, what it sends, and that a
// retry can't send twice. Jared, 2026-12-21: "add an actual form attached to the 'contact me
// directly' link"; delivery through Resend.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');

const load = () => import('../worker/contact.js');
const good = { name: 'Ada', email: 'ada@example.com', message: 'Hello', website: '', id: 'abcd1234-ef' };
const env = { RESEND_API_KEY: 'key', CONTACT_TO: 'owner@example.com', CONTACT_FROM: 'site <contact@example.com>' };

test('validate accepts a filled-in form, trimmed', async () => {
    const { validate } = await load();
    const result = validate({ ...good, name: '  Ada  ' });
    assert.equal(result.ok, true);
    assert.equal(result.value.name, 'Ada');
    assert.equal(result.spam, false);
});

test('validate names the field to fix', async () => {
    const { validate } = await load();
    assert.match(validate({ ...good, name: '' }).error, /name/);
    assert.match(validate({ ...good, email: 'not an address' }).error, /email/i);
    assert.match(validate({ ...good, message: ' ' }).error, /message/);
    assert.equal(validate(null).ok, false);
    assert.equal(validate({ ...good, message: 'x'.repeat(5001) }).ok, false);
});

test('a filled-in honeypot is spam (dropped quietly)', async () => {
    const { validate } = await load();
    assert.equal(validate({ ...good, website: 'http://spam.example' }).spam, true);
});

test('the email is plain text, to Jared, replying to the visitor, one-line subject', async () => {
    const { buildEmail } = await load();
    const email = buildEmail({ ...good, name: 'Ada\r\nBcc: x@y.z' }, env);
    assert.deepEqual(email.to, ['owner@example.com']);
    assert.equal(email.reply_to, 'ada@example.com');
    assert.doesNotMatch(email.subject, /[\r\n]/);
    assert.equal(email.html, undefined);
    assert.match(email.text, /Hello/);
});

test('send posts to Resend with the submission id as its idempotency key', async () => {
    const { send } = await load();
    let seen;
    const fake = async (url, options) => { seen = { url, options }; return { ok: true }; };
    assert.deepEqual(await send({ subject: 's' }, 'abcd1234-ef', env, fake), { ok: true });
    assert.equal(seen.url, 'https://api.resend.com/emails');
    assert.equal(seen.options.headers['Idempotency-Key'], 'contact-form/abcd1234-ef');
    assert.equal(seen.options.headers.Authorization, 'Bearer key');
});

test('the Worker is not set up until all three secrets exist', async () => {
    const { configured } = await load();
    assert.equal(configured(env), true);
    assert.equal(configured({ ...env, CONTACT_FROM: '' }), false);
});

test('the link stays an email link without JS, and both pages load the form', () => {
    for (const page of ['index.html', '2014to2026.html']) {
        const html = read(page);
        const words = page === 'index.html' ? 'reach out and say hello' : 'contact me directly';   // finished / the struck 2014 link
        assert.match(html, new RegExp(`<a class="contact-open" href="mailto:[^"]+">${words}</a>`), page);
        assert.match(html, /<script src="js\/contact-form\.js" defer><\/script>/, page);
    }
});

test('the Worker source is never served as a site file', () => {
    assert.match(read('.assetsignore'), /^worker\r?$/m);
});

// The page and the Worker have to agree on the address, and a failure that isn't the visitor's
// to fix has to leave them a way to write anyway.
test('the form posts to the address the Worker answers, and offers the email link when it fails', () => {
    const form = read('js/contact-form.js');
    const address = form.match(/ADDRESS = '([^']+)'/)[1];
    assert.ok(read('worker/index.js').includes(`url.pathname === '${address}'`), address);
    assert.match(form, /couldn\\u2019t be sent just now\.', mailto\)/);
    assert.match(form, /are you offline\?\)\.', mailto\)/);
});

/* Release 1.4.0's review: production had none of the form's secrets, so a working email link had
 * become a form that always failed. Runs the page's script with a stand-in server and clicks the
 * link: true if the click was left alone, so the browser follows the email link. */
async function linkStaysEmail(answer) {
    let click, taken = false;
    vm.runInNewContext(read('js/contact-form.js'), {
        window: {}, Promise,
        fetch: answer,
        document: { addEventListener: (type, listener) => { click = listener; }, createElement: () => { throw new Error('stop here: the form is being built'); } },
    });
    await new Promise((resolve) => setImmediate(resolve));         // let the answer arrive
    try { click?.({ target: { closest: () => ({ href: 'mailto:x' }) }, preventDefault() { taken = true; } }); } catch (error) { /* the form, being built */ }
    return !taken;
}
test('the email link becomes the form only once the server says it can send', async () => {
    const says = (body) => async () => ({ ok: true, json: async () => body });
    assert.equal(await linkStaysEmail(says({ ready: true })), false);
    assert.equal(await linkStaysEmail(says({ ready: false })), true);
    assert.equal(await linkStaysEmail(async () => ({ ok: false, json: async () => { throw new Error('a 404 page'); } })), true);
    assert.equal(await linkStaysEmail(async () => { throw new Error('offline'); }), true);
});
