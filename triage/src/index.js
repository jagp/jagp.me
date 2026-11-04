import { EmailMessage } from "cloudflare:email";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_REQUEST_BYTES = 20000;
const MAX_SUBJECT_CHARS = 200;
const MAX_BODY_CHARS = 10000;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/send") {
      if (request.method !== "POST") {
        return json({ error: "Method not allowed" }, 405);
      }
      return handleSend(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};

async function handleSend(request, env) {
  const origin = request.headers.get("Origin");
  if (origin && !originAllowed(origin)) {
    return json({ error: "Forbidden" }, 403);
  }

  let payload;
  try {
    const text = await request.text();
    if (text.length > MAX_REQUEST_BYTES) return json({ error: "Too large" }, 413);
    payload = JSON.parse(text);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const from = String(payload.from || "").trim();
  const subject = String(payload.subject || "").trim();
  const body = String(payload.body || "");
  const honeypot = String(payload.hp || "");

  // Bots that fill the hidden field get a fake success and no email.
  if (honeypot) return json({ ok: true });

  if (!EMAIL_RE.test(from)) return json({ error: "Invalid email" }, 400);
  if (!subject || subject.length > MAX_SUBJECT_CHARS) return json({ error: "Invalid subject" }, 400);
  if (!body || body.length > MAX_BODY_CHARS) return json({ error: "Invalid body" }, 400);

  const raw = buildMime({
    senderName: env.SENDER_NAME || "Tech Triage",
    sender: env.SENDER_ADDRESS,
    to: env.DEST_ADDRESS,
    replyTo: from,
    subject,
    body,
  });

  try {
    await env.TRIAGE_EMAIL.send(new EmailMessage(env.SENDER_ADDRESS, env.DEST_ADDRESS, raw));
  } catch (err) {
    return json({ error: "Send failed: " + (err && err.message ? err.message : "unknown") }, 502);
  }
  return json({ ok: true });
}

function originAllowed(origin) {
  try {
    const host = new URL(origin).hostname;
    return (
      host === "jagp.me" ||
      host.endsWith(".jagp.me") ||
      host.endsWith(".workers.dev") ||
      host === "localhost" ||
      host === "127.0.0.1"
    );
  } catch {
    return false;
  }
}

function buildMime({ senderName, sender, to, replyTo, subject, body }) {
  const headers = [
    `From: ${encodeWord(senderName)} <${sender}>`,
    `To: <${to}>`,
    `Reply-To: <${replyTo}>`,
    `Subject: ${encodeWord(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@${sender.split("@")[1]}>`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="utf-8"',
    "Content-Transfer-Encoding: base64",
  ];
  return headers.join("\r\n") + "\r\n\r\n" + wrap76(b64(body)) + "\r\n";
}

// RFC 2047 encoded-word per header, chunked to keep each word under the length limit.
function encodeWord(s) {
  if (/^[\x20-\x7e]*$/.test(s) && !/[=?"]/.test(s)) return s;
  const bytes = new TextEncoder().encode(s);
  const words = [];
  for (let i = 0; i < bytes.length; ) {
    // Advance in <=45-byte chunks without splitting a UTF-8 sequence.
    let end = Math.min(i + 45, bytes.length);
    while (end < bytes.length && (bytes[end] & 0xc0) === 0x80) end--;
    words.push("=?utf-8?B?" + bytesToB64(bytes.slice(i, end)) + "?=");
    i = end;
  }
  return words.join("\r\n ");
}

function b64(s) {
  return bytesToB64(new TextEncoder().encode(s));
}

function bytesToB64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

function wrap76(s) {
  return s.replace(/(.{76})/g, "$1\r\n");
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
