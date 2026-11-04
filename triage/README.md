# Tech Triage — "What seems to be the problem?"

A standalone client-intake mini-site, served at **triage.jagp.me** as a
Cloudflare Worker with static assets.

- `public/index.html` — the entire page (self-contained; fonts from Google Fonts).
- `src/index.js` — the Worker. Serves the page and handles `POST /api/send`,
  which emails the submission to Jared via Cloudflare's `send_email` binding.
- `wrangler.jsonc` — Worker config (assets + email binding).

## Email flow

1. The page first POSTs `{from, subject, body, hp}` to `/api/send`.
   The Worker validates it (honeypot, email format, size caps) and sends an
   email **From** `triage@jagp.me` **To** `jared.parmenter@gmail.com` with
   **Reply-To** set to the client's address, so replying goes straight to them.
2. If the POST fails for any reason, the page falls back to the original
   behavior: open a `mailto:` link, detect whether a mail app opened
   (window-blur heuristic), and otherwise show the copy-paste fallback panel.

The `send_email` binding can only deliver to the verified destination address —
it cannot be abused to send mail elsewhere.

## One-time setup (dashboard)

1. **Email Routing** — Cloudflare dashboard → the `jagp.me` zone → *Email* →
   *Email Routing* → enable it, add `jared.parmenter@gmail.com` as a
   destination address, and click the verification link Cloudflare emails you.
2. **Deploy the Worker** — *Workers & Pages* → *Create* → *Workers* →
   *Import a repository* → select `jagp/jagp.me`:
   - Project root directory: `triage`
   - Deploy command: `npx wrangler deploy`
3. **Custom domain** — in the new Worker → *Settings* → *Domains & Routes* →
   *Add* → *Custom domain* → `triage.jagp.me`. Cloudflare creates the DNS
   record and certificate automatically.

After that, every push to the production branch redeploys the Worker.

## Editing content

All copy, questions, routing, and results are baked into `public/index.html`
(generated from the artifact). Regenerate it from the artifact/build pipeline
rather than hand-editing routing data. The full spec lives in the handoff
document (HANDOFF.md, kept out of this repo).
