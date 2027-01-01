/* The site's Worker: the static site, plus one route, POST /api/contact (the contact form).
 *
 * Everything else is the site's files, served by the assets binding exactly as before
 * (wrangler.jsonc runs this script first only for /api/*).
 *
 * Setup, once, by Jared (none of these are in the repo):
 *   npx wrangler secret put RESEND_API_KEY   a Resend API key with sending access
 *   npx wrangler secret put CONTACT_TO       where messages go (your inbox)
 *   npx wrangler secret put CONTACT_FROM     a sender on a domain verified in Resend, e.g. "jagp.me <contact@jagp.me>"
 * Until all three exist the page keeps its plain email link: js/contact-form.js asks first (GET), and
 * only opens the form where the answer is ready. A POST meanwhile answers 503.
 *
 * GET /api/contact: 200 { ready: true | false }, whether a message could be sent.
 * POST /api/contact, JSON in (worker/contact.js validate), JSON out:
 *   200 { ok: true }              sent (or a honeypot hit, quietly dropped)
 *   400 { ok: false, error }      something to fix in the form; error is shown to the visitor
 *   405 / 415 / 503 / 502         wrong method or body, not set up, or Resend failed */
import { validate, buildEmail, send, configured } from './contact.js';

const json = (status, body) => new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

async function contact(request, env) {
    if (request.method === 'GET') return json(200, { ready: configured(env) });
    if (request.method !== 'POST') return json(405, { ok: false, error: 'Use the form to send a message.' });
    if (!(request.headers.get('Content-Type') || '').includes('application/json')) return json(415, { ok: false, error: 'The form sent something unexpected.' });
    if (!configured(env)) return json(503, { ok: false, error: 'The form isn\u2019t set up yet.' });
    let input;
    try { input = await request.json(); } catch (error) { return json(400, { ok: false, error: 'The form sent something unexpected.' }); }
    const checked = validate(input);
    if (!checked.ok) return json(400, checked);
    if (checked.spam) return json(200, { ok: true });              // a bot filled the honeypot: say yes, send nothing
    const result = await send(buildEmail(checked.value, env), checked.value.id, env);
    return result.ok ? json(200, { ok: true }) : json(502, { ok: false, error: result.error });
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        if (url.pathname === '/api/contact') return contact(request, env);
        return env.ASSETS.fetch(request);
    },
};
