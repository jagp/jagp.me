/* The contact form's server side, as pure pieces (the Worker in worker/index.js wires them up;
 * test/contact.test.js checks them).
 *
 * What a submission goes through:
 *   1. parse: the browser posts JSON { name, email, message, website, id } (js/contact-form.js)
 *   2. validate: every field trimmed and length-capped; the email must look like an address;
 *      `website` is a honeypot (hidden from people, filled in by bots), so anything in it means
 *      the message is quietly dropped, reported to the sender as sent
 *   3. build: one plain-text email to Jared, Reply-To the visitor, so answering is just "Reply"
 *   4. send: POST to Resend's API with an Idempotency-Key from the form's own id, so a retry of
 *      the same submission (a double click, a flaky network) never sends twice */

export const LIMITS = { name: 120, email: 254, message: 5000 };

/* 2. Returns { ok: true, value: {name, email, message, id}, spam } or { ok: false, error }. */
export function validate(input) {
    if (!input || typeof input !== 'object') return { ok: false, error: 'The form arrived empty.' };
    const text = (value) => (typeof value === 'string' ? value.trim() : '');
    const name = text(input.name), email = text(input.email), message = text(input.message);
    const id = /^[A-Za-z0-9-]{8,64}$/.test(text(input.id)) ? text(input.id) : '';
    if (!name) return { ok: false, error: 'Please add your name.' };
    if (!email) return { ok: false, error: 'Please add your email, so I can reply.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'That email address doesn\u2019t look right.' };
    if (!message) return { ok: false, error: 'Please write a message.' };
    if (name.length > LIMITS.name || email.length > LIMITS.email || message.length > LIMITS.message) {
        return { ok: false, error: 'That message is too long to send here. Please email me directly.' };
    }
    return { ok: true, value: { name, email, message, id }, spam: text(input.website) !== '' };
}

/* 3. The email Resend sends. Plain text only: visitor text is never treated as HTML. Newlines in
   the name are flattened so it can't add lines to the subject. */
export function buildEmail(value, env) {
    const name = value.name.replace(/[\r\n]+/g, ' ');
    return {
        from: env.CONTACT_FROM,
        to: [env.CONTACT_TO],
        reply_to: value.email,
        subject: 'jagp.me: a message from ' + name,
        text: value.message + '\n\n-- \n' + name + ' <' + value.email + '>\nSent from the contact form on jagp.me',
    };
}

/* 4. Send it. Returns { ok: true } or { ok: false, status, error } (Resend's own message is logged,
   never shown to the visitor). */
export async function send(email, id, env, fetchImpl = fetch) {
    const headers = { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' };
    if (id) headers['Idempotency-Key'] = 'contact-form/' + id;
    const response = await fetchImpl('https://api.resend.com/emails', { method: 'POST', headers, body: JSON.stringify(email) });
    if (response.ok) return { ok: true };
    console.error('[contact] Resend said', response.status, await response.text());
    return { ok: false, status: response.status, error: 'The message couldn\u2019t be sent just now.' };
}

/* Whether the Worker has what it needs to send (wrangler secrets, see worker/index.js). */
export function configured(env) {
    return Boolean(env && env.RESEND_API_KEY && env.CONTACT_TO && env.CONTACT_FROM);
}
