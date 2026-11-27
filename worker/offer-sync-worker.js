const OFFER_PATH = '/api/offer';
const INQUIRIES_PATH = '/api/inquiries';
const INQUIRY_PREFIX = 'inquiry:';
const RATE_PREFIX = 'inquiry-rate:';
const MAX_LISTED_INQUIRIES = 200;
const INQUIRY_SUBJECTS = new Set(['dealership', 'bulk', 'general']);
const INQUIRY_STATUSES = new Set(['new', 'contacted', 'quoted', 'won', 'lost']);
const CONTENT_PATH = '/api/content';
const CONTENT_KEY = 'site_content';
const MAX_CONTENT_BYTES = 512 * 1024;
const IMAGES_PATH = '/api/images';
const IMAGE_PREFIX = 'image:';
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
// SVG is deliberately excluded: it can carry scripts.
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_ORIGINS = new Set([
  'https://pureluxuriouswater.com',
  'https://www.pureluxuriouswater.com'
]);

function corsHeaders(request) {
  const origin = request.headers.get('Origin');
  const allowedOrigin = ALLOWED_ORIGINS.has(origin) ? origin : 'https://pureluxuriouswater.com';
  return {
    'access-control-allow-origin': allowedOrigin,
    'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'access-control-allow-headers': 'Authorization, Content-Type, Accept',
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
    'vary': 'Origin',
    'x-content-type-options': 'nosniff'
  };
}

function json(request, payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: corsHeaders(request) });
}

function safeText(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

// Absolute http(s) URLs, root or hash links, or a relative asset path such as
// "images/offer.png". The whole value must match, so "javascript:..." fails.
function safeLink(value) {
  return /^(https?:\/\/[^\s"'<>]+|[\/#][^\s"'<>]*|[a-z0-9][a-z0-9._\/-]*)$/i.test(value || '');
}

function normalizeOffer(input) {
  if (!input || typeof input !== 'object') return null;
  const title = safeText(input.title, 160);
  const buttonLink = safeText(input.buttonLink, 2048) || '#products';
  const image = safeText(input.image, 2048);
  if (!title || !safeLink(buttonLink) || (image && !safeLink(image))) return null;

  return {
    id: safeText(String(input.id || 'active-offer'), 120),
    title,
    description: safeText(input.description, 1000),
    buttonText: safeText(input.buttonText, 80) || 'Explore Products',
    buttonLink,
    image,
    enabled: true,
    updatedAt: Number(input.updatedAt) || Date.now()
  };
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function isAuthorized(request, env) {
  const header = request.headers.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  return Boolean(env.OFFER_ADMIN_TOKEN && token && timingSafeEqual(token, env.OFFER_ADMIN_TOKEN));
}

async function readJson(request) {
  try { return await request.json(); }
  catch { return undefined; }
}

// ── OFFERS ────────────────────────────────────────────────────────
async function handleOffer(request, env) {
  if (request.method === 'GET') {
    const offer = await env.OFFERS.get('active_offer', 'json');
    return json(request, { offer: offer || null });
  }

  if (request.method !== 'PUT') return json(request, { error: 'method_not_allowed' }, 405);
  if (!isAuthorized(request, env)) return json(request, { error: 'unauthorized' }, 401);

  const body = await readJson(request);
  if (body === undefined) return json(request, { error: 'invalid_json' }, 400);

  if (body && body.offer === null) {
    await env.OFFERS.delete('active_offer');
    return json(request, { offer: null });
  }

  const offer = normalizeOffer(body && body.offer);
  if (!offer) return json(request, { error: 'invalid_offer' }, 400);
  await env.OFFERS.put('active_offer', JSON.stringify(offer));
  return json(request, { offer });
}

// ── INQUIRIES ─────────────────────────────────────────────────────
// Stored as "inquiry:<inverted timestamp>-<random>" so a KV list returns the
// newest inquiries first.
function newInquiryId(now) {
  const inverted = String(9999999999999 - now).padStart(13, '0');
  const random = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
  return `${inverted}-${random}`;
}

function validInquiryId(id) {
  return /^[0-9]{13}-[a-z0-9]{1,8}$/.test(id || '');
}

function normalizeInquiry(input) {
  if (!input || typeof input !== 'object') return { error: 'invalid_inquiry' };
  const name = safeText(input.name, 120);
  const phone = safeText(input.phone, 40);
  const email = safeText(input.email, 160);
  const subject = safeText(input.subject, 40);
  const message = safeText(input.message, 3000);

  if (!name) return { error: 'name_required' };
  if (phone.replace(/[^0-9]/g, '').length < 10) return { error: 'invalid_phone' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'invalid_email' };
  if (!INQUIRY_SUBJECTS.has(subject)) return { error: 'invalid_subject' };

  return { inquiry: { name, phone, email, subject, message } };
}

// ── NEW-INQUIRY ALERTS ────────────────────────────────────────────
// Both channels are optional and turn on when their secrets are set.
// A failed alert never loses the inquiry: it is already saved in KV.
const SUBJECT_LABELS = { dealership: 'Dealership Inquiry', bulk: 'Bulk Order', general: 'General Query' };

function alertText(record) {
  const waDigits = record.phone.replace(/[^0-9]/g, '');
  const waNumber = waDigits.length === 10 ? '91' + waDigits : waDigits;
  return [
    `New website inquiry: ${SUBJECT_LABELS[record.subject] || record.subject}`,
    '',
    `Name: ${record.name}`,
    `Phone: ${record.phone}`,
    `Email: ${record.email}`,
    '',
    record.message || '(No message)',
    '',
    `Reply on WhatsApp: https://wa.me/${waNumber}`,
    `Received: ${new Date(record.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`
  ].join('\n');
}

async function sendTelegramAlert(env, record) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return 'skipped';
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: env.TELEGRAM_CHAT_ID,
      text: alertText(record).slice(0, 4000),
      disable_web_page_preview: true
    })
  });
  if (!response.ok) throw new Error(`Telegram returned ${response.status}`);
  return 'sent';
}

async function sendEmailAlert(env, record) {
  if (!env.RESEND_API_KEY || !env.ALERT_EMAIL_TO || !env.ALERT_EMAIL_FROM) return 'skipped';
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.ALERT_EMAIL_FROM,
      to: env.ALERT_EMAIL_TO.split(',').map(address => address.trim()).filter(Boolean),
      reply_to: record.email,
      subject: `New inquiry from ${record.name} (${SUBJECT_LABELS[record.subject] || record.subject})`,
      text: alertText(record)
    })
  });
  if (!response.ok) throw new Error(`Resend returned ${response.status}`);
  return 'sent';
}

async function sendInquiryAlerts(env, record) {
  const results = await Promise.allSettled([sendTelegramAlert(env, record), sendEmailAlert(env, record)]);
  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      console.error(`${index === 0 ? 'Telegram' : 'Email'} alert failed:`, result.reason && result.reason.message);
    }
  });
  return results.map(result => result.status === 'fulfilled' ? result.value : 'failed');
}

async function createInquiry(request, env, ctx) {
  // Browsers always send Origin on a cross-origin POST. Rejecting other
  // origins stops other websites from submitting through visitors' browsers.
  const origin = request.headers.get('Origin');
  if (origin && !ALLOWED_ORIGINS.has(origin)) return json(request, { error: 'forbidden_origin' }, 403);

  const body = await readJson(request);
  if (body === undefined) return json(request, { error: 'invalid_json' }, 400);

  // Honeypot: real visitors never see or fill the "website" field.
  if (body && safeText(body.website, 200)) return json(request, { ok: true }, 201);

  const { inquiry, error } = normalizeInquiry(body);
  if (error) return json(request, { error }, 400);

  const ip = request.headers.get('CF-Connecting-IP') || '';
  if (ip) {
    const rateKey = RATE_PREFIX + ip;
    const recent = Number(await env.INQUIRIES.get(rateKey)) || 0;
    if (recent >= 5) return json(request, { error: 'too_many_requests' }, 429);
    await env.INQUIRIES.put(rateKey, String(recent + 1), { expirationTtl: 600 });
  }

  const now = Date.now();
  const id = newInquiryId(now);
  const record = { id, ...inquiry, createdAt: now, status: 'new' };
  await env.INQUIRIES.put(INQUIRY_PREFIX + id, JSON.stringify(record), {
    metadata: { status: 'new', createdAt: now }
  });
  const alerts = sendInquiryAlerts(env, record);
  if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(alerts);
  return json(request, { ok: true, id }, 201);
}

async function listInquiries(request, env) {
  const listed = await env.INQUIRIES.list({ prefix: INQUIRY_PREFIX, limit: MAX_LISTED_INQUIRIES });
  const records = await Promise.all(
    listed.keys.map(key => env.INQUIRIES.get(key.name, 'json'))
  );
  return json(request, {
    inquiries: records.filter(Boolean),
    truncated: !listed.list_complete
  });
}

async function updateInquiry(request, env, id) {
  const key = INQUIRY_PREFIX + id;
  const record = await env.INQUIRIES.get(key, 'json');
  if (!record) return json(request, { error: 'not_found' }, 404);

  const body = await readJson(request);
  if (!body || typeof body !== 'object') return json(request, { error: 'invalid_json' }, 400);

  if (body.status !== undefined) {
    // "read" is the status used by the first version of the admin panel.
    const status = body.status === 'read' ? 'contacted' : body.status;
    if (!INQUIRY_STATUSES.has(status)) return json(request, { error: 'invalid_status' }, 400);
    record.status = status;
  }
  if (body.note !== undefined) {
    if (typeof body.note !== 'string') return json(request, { error: 'invalid_note' }, 400);
    record.note = body.note.trim().slice(0, 2000);
  }
  record.updatedAt = Date.now();

  await env.INQUIRIES.put(key, JSON.stringify(record), {
    metadata: { status: record.status, createdAt: record.createdAt }
  });
  return json(request, { inquiry: record });
}

async function handleInquiries(request, env, url, ctx) {
  if (!env.INQUIRIES) return json(request, { error: 'inquiry_storage_not_configured' }, 503);

  const rest = url.pathname.slice(INQUIRIES_PATH.length);
  if (rest === '' || rest === '/') {
    if (request.method === 'POST') return createInquiry(request, env, ctx);
    if (request.method !== 'GET') return json(request, { error: 'method_not_allowed' }, 405);
    if (!isAuthorized(request, env)) return json(request, { error: 'unauthorized' }, 401);
    return listInquiries(request, env);
  }

  const id = decodeURIComponent(rest.slice(1));
  if (!validInquiryId(id)) return json(request, { error: 'not_found' }, 404);
  if (!isAuthorized(request, env)) return json(request, { error: 'unauthorized' }, 401);
  if (request.method === 'PATCH') return updateInquiry(request, env, id);
  if (request.method === 'DELETE') {
    await env.INQUIRIES.delete(INQUIRY_PREFIX + id);
    return json(request, { ok: true });
  }
  return json(request, { error: 'method_not_allowed' }, 405);
}

// ── WEBSITE CONTENT ───────────────────────────────────────────────
// Everything the admin panel edits (products, hero, gallery, contact…) is
// stored as one JSON document that every visitor's browser loads.
async function handleContent(request, env) {
  if (request.method === 'GET') {
    const stored = await env.CONTENT.get(CONTENT_KEY, 'json');
    return json(request, { content: stored ? stored.content : null, updatedAt: stored ? stored.updatedAt : null });
  }
  if (request.method !== 'PUT') return json(request, { error: 'method_not_allowed' }, 405);
  if (!isAuthorized(request, env)) return json(request, { error: 'unauthorized' }, 401);

  const text = await request.text();
  if (text.length > MAX_CONTENT_BYTES) return json(request, { error: 'content_too_large' }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return json(request, { error: 'invalid_json' }, 400); }
  const content = body && body.content;
  if (!content || typeof content !== 'object' || Array.isArray(content)) return json(request, { error: 'invalid_content' }, 400);

  // Images must be uploaded through /api/images, and script URLs are never allowed.
  const serialized = JSON.stringify(content);
  if (/"\s*(data|javascript|vbscript):/i.test(serialized)) return json(request, { error: 'inline_data_not_allowed' }, 400);

  const updatedAt = Date.now();
  await env.CONTENT.put(CONTENT_KEY, JSON.stringify({ content, updatedAt }));
  return json(request, { ok: true, updatedAt });
}

// ── IMAGES ────────────────────────────────────────────────────────
async function handleImages(request, env, url) {
  const rest = url.pathname.slice(IMAGES_PATH.length);

  if (rest === '' || rest === '/') {
    if (request.method !== 'POST') return json(request, { error: 'method_not_allowed' }, 405);
    if (!isAuthorized(request, env)) return json(request, { error: 'unauthorized' }, 401);
    const type = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
    if (!IMAGE_TYPES.has(type)) return json(request, { error: 'unsupported_image_type' }, 415);
    const bytes = await request.arrayBuffer();
    if (!bytes.byteLength) return json(request, { error: 'empty_image' }, 400);
    if (bytes.byteLength > MAX_IMAGE_BYTES) return json(request, { error: 'image_too_large' }, 413);
    const random = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    const id = `${Date.now().toString(36)}-${random}`;
    await env.CONTENT.put(IMAGE_PREFIX + id, bytes, { metadata: { contentType: type } });
    return json(request, { ok: true, id, url: `${url.origin}${IMAGES_PATH}/${id}` }, 201);
  }

  const id = decodeURIComponent(rest.slice(1));
  if (!/^[a-z0-9]{6,12}-[a-z0-9]{1,8}$/.test(id)) return json(request, { error: 'not_found' }, 404);
  if (request.method !== 'GET') return json(request, { error: 'method_not_allowed' }, 405);
  const { value, metadata } = await env.CONTENT.getWithMetadata(IMAGE_PREFIX + id, 'arrayBuffer');
  if (!value) return json(request, { error: 'not_found' }, 404);
  return new Response(value, {
    headers: {
      'content-type': (metadata && IMAGE_TYPES.has(metadata.contentType)) ? metadata.contentType : 'application/octet-stream',
      'cache-control': 'public, max-age=31536000, immutable',
      'access-control-allow-origin': '*',
      'x-content-type-options': 'nosniff'
    }
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request) });

    // Inquiries, content and images use their own KV namespaces when bound,
    // otherwise they share the offers namespace under their own key prefixes.
    env = { ...env, INQUIRIES: env.INQUIRIES || env.OFFERS, CONTENT: env.CONTENT || env.OFFERS };

    if (url.pathname === INQUIRIES_PATH || url.pathname.startsWith(INQUIRIES_PATH + '/')) {
      return handleInquiries(request, env, url, ctx);
    }
    if (url.pathname === CONTENT_PATH) {
      if (!env.CONTENT) return json(request, { error: 'content_storage_not_configured' }, 503);
      return handleContent(request, env);
    }
    if (url.pathname === IMAGES_PATH || url.pathname.startsWith(IMAGES_PATH + '/')) {
      if (!env.CONTENT) return json(request, { error: 'content_storage_not_configured' }, 503);
      return handleImages(request, env, url);
    }
    if (url.pathname !== OFFER_PATH) return json(request, { error: 'not_found' }, 404);
    if (!env.OFFERS) return json(request, { error: 'offer_storage_not_configured' }, 503);
    return handleOffer(request, env);
  }
};
