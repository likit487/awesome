/**
 * Express application: public site, registration API, ticket pages, admin dashboard.
 */
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const express = require('express');
const QRCode = require('qrcode');

const store = require('./db');
const { validateRegistration } = require('./validate');
const { renderTicketPage } = require('./ticket');
const { toCsv } = require('./csv');

const app = express();
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const isProd = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');
app.set('trust proxy', true);

/* ------------------------------------------------------------------ */
/* Security headers                                                    */
/* ------------------------------------------------------------------ */

const CSP = [
  "default-src 'self'",
  "img-src 'self' data: blob: https:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "script-src 'self'",
  "connect-src 'self'",
  "frame-src https://maps.google.com https://www.google.com",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
].join('; ');

app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (isProd) res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  next();
});

app.use(express.json({ limit: '24kb' }));
app.use(express.urlencoded({ extended: false, limit: '24kb' }));

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function ipHash(req) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  return crypto.createHash('sha256').update(`${ip}|${process.env.IP_SALT || 'wbr26'}`).digest('hex').slice(0, 24);
}

// Simple in-memory sliding-window limiter.
const buckets = new Map();
function rateLimit({ windowMs, max, key = 'default' }) {
  return (req, res, next) => {
    const id = `${key}:${ipHash(req)}`;
    const now = Date.now();
    const hits = (buckets.get(id) || []).filter((t) => now - t < windowMs);
    if (hits.length >= max) {
      const retry = Math.ceil((windowMs - (now - hits[0])) / 1000);
      res.setHeader('Retry-After', String(retry));
      return res.status(429).json({ ok: false, message: `Too many attempts. Please try again in ${retry}s.` });
    }
    hits.push(now);
    buckets.set(id, hits);
    next();
  };
}
setInterval(() => {
  const now = Date.now();
  for (const [key, hits] of buckets) {
    const live = hits.filter((t) => now - t < 60 * 60 * 1000);
    if (live.length) buckets.set(key, live);
    else buckets.delete(key);
  }
}, 10 * 60 * 1000).unref();

/* ------------------------------------------------------------------ */
/* Admin sessions                                                      */
/* ------------------------------------------------------------------ */

const SESSION_COOKIE = 'wbr_admin';
const SESSION_TTL = 8 * 60 * 60 * 1000;
const sessions = new Map();

function createSession(username) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { username, expires: Date.now() + SESSION_TTL });
  return token;
}

function readSession(req) {
  const cookies = Object.fromEntries(
    (req.headers.cookie || '')
      .split(';')
      .map((part) => part.trim().split('='))
      .filter((pair) => pair.length === 2)
  );
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (session.expires < Date.now()) {
    sessions.delete(token);
    return null;
  }
  return { token, ...session };
}

function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: isProd,
    maxAge: SESSION_TTL,
    path: '/',
  });
}

function requireAdmin(req, res, next) {
  const session = readSession(req);
  if (!session) return res.status(401).json({ ok: false, message: 'Please sign in again.' });
  req.admin = session;
  // Lightweight CSRF defence: custom header + same-origin check on writes.
  if (!['GET', 'HEAD'].includes(req.method)) {
    const origin = req.headers.origin;
    const host = req.headers.host;
    const sameOrigin = !origin || origin.includes(host);
    if (!sameOrigin || req.headers['x-wbr-csrf'] !== '1') {
      return res.status(403).json({ ok: false, message: 'Blocked: invalid request origin.' });
    }
  }
  next();
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

function publicSettings() {
  const s = store.getSettings();
  return {
    eventName: s.eventName,
    shortName: s.shortName,
    tagline: s.tagline,
    intro: s.intro,
    dateLabel: s.dateLabel,
    startTime: s.startTime,
    endTime: s.endTime,
    venue: s.venue,
    venueDetail: s.venueDetail,
    meetingPoint: s.meetingPoint,
    routeTitle: s.routeTitle,
    routeSummary: s.routeSummary,
    routeDistance: s.routeDistance,
    mapsQuery: s.mapsQuery,
    mapsLink: s.mapsLink,
    organizerName: s.organizerName,
    organizerRole: s.organizerRole,
    phone: s.phone,
    email: s.email,
    whatsappNumber: s.whatsappNumber,
    whatsappMessage: s.whatsappMessage,
    socials: s.socials,
    registrationOpen: s.registrationOpen,
    registrationNote: s.registrationNote,
    minAge: s.minAge,
    entryFeeLabel: s.entryFeeLabel,
    tshirtSizes: s.tshirtSizes,
    schedule: s.schedule,
    highlights: s.highlights,
    stats: s.stats,
  };
}

app.get('/api/event', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, event: publicSettings(), registrations: store.getStats().total });
});

app.get('/api/stats', (req, res) => {
  const { total } = store.getStats();
  res.json({ ok: true, total });
});

app.post('/api/register', rateLimit({ windowMs: 60 * 60 * 1000, max: 12, key: 'register' }), (req, res) => {
  const settings = store.getSettings();
  if (!settings.registrationOpen) {
    return res.status(403).json({ ok: false, message: 'Registrations are currently closed. Please check back soon.' });
  }

  const { ok, errors, data } = validateRegistration(req.body || {}, {
    tshirtSizes: settings.tshirtSizes,
    minAge: Number(settings.minAge) || 18,
  });
  if (!ok) return res.status(422).json({ ok: false, errors, message: 'Please fix the highlighted fields.' });

  try {
    const registration = store.createRegistration(data, { ipHash: ipHash(req) });
    return res.status(201).json({
      ok: true,
      registration: {
        regId: registration.reg_id,
        fullName: registration.full_name,
        age: registration.age,
        mobile: registration.mobile,
        email: registration.email,
        city: registration.city,
        bike: `${registration.bike_brand} ${registration.bike_model}`.trim(),
        tshirtSize: registration.tshirt_size,
        emergencyName: registration.emergency_name,
        emergencyPhone: registration.emergency_phone,
        createdAt: registration.created_at,
        ticketUrl: `/ticket/${registration.reg_id}`,
      },
    });
  } catch (error) {
    if (error.code === 'DUPLICATE') {
      const field = error.field === 'mobile number' ? 'mobile' : 'email';
      return res.status(409).json({ ok: false, errors: { [field]: error.message }, message: error.message });
    }
    console.error('[register]', error);
    return res.status(500).json({ ok: false, message: 'Something went wrong. Please try again.' });
  }
});

app.get('/api/registrations/:regId', (req, res) => {
  const registration = store.getRegistration(String(req.params.regId).toUpperCase());
  if (!registration) return res.status(404).json({ ok: false, message: 'Registration not found.' });
  res.json({
    ok: true,
    registration: {
      regId: registration.reg_id,
      fullName: registration.full_name,
      bike: `${registration.bike_brand} ${registration.bike_model}`.trim(),
      tshirtSize: registration.tshirt_size,
      city: registration.city,
      createdAt: registration.created_at,
      ticketUrl: `/ticket/${registration.reg_id}`,
    },
  });
});

app.get('/api/qr/:regId', async (req, res) => {
  const registration = store.getRegistration(String(req.params.regId).toUpperCase());
  if (!registration) return res.status(404).json({ ok: false, message: 'Registration not found.' });
  const url = `${req.protocol}://${req.get('host')}/ticket/${registration.reg_id}`;
  try {
    const buffer = await QRCode.toBuffer(url, {
      type: 'png',
      width: 512,
      margin: 1,
      color: { dark: '#0b0b0d', light: '#ffffff' },
    });
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(buffer);
  } catch (error) {
    console.error('[qr]', error);
    res.status(500).json({ ok: false, message: 'Could not build QR code.' });
  }
});

app.get('/ticket/:regId', async (req, res) => {
  const registration = store.getRegistration(String(req.params.regId).toUpperCase());
  if (!registration) {
    return res.status(404).send(
      renderTicketPage({
        event: store.getSettings(),
        registration: null,
        qrDataUrl: '',
        pageUrl: `${req.protocol}://${req.get('host')}${req.originalUrl}`,
      })
    );
  }
  const pageUrl = `${req.protocol}://${req.get('host')}/ticket/${registration.reg_id}`;
  const qrDataUrl = await QRCode.toDataURL(pageUrl, {
    margin: 1,
    width: 420,
    color: { dark: '#0b0b0d', light: '#ffffff' },
  });
  res.send(renderTicketPage({ event: store.getSettings(), registration, qrDataUrl, pageUrl }));
});

/* ------------------------------------------------------------------ */
/* Admin API                                                           */
/* ------------------------------------------------------------------ */

app.post(
  '/api/admin/login',
  rateLimit({ windowMs: 15 * 60 * 1000, max: 10, key: 'login' }),
  (req, res) => {
    const username = String(req.body?.username || '').trim().slice(0, 60);
    const password = String(req.body?.password || '');
    const ok = username && password && store.checkAdminCredentials(username, password);
    store.logLogin(username || '(blank)', Boolean(ok), ipHash(req));
    if (!ok) return res.status(401).json({ ok: false, message: 'Invalid username or password.' });
    const token = createSession(username);
    setSessionCookie(res, token);
    res.json({ ok: true, user: { username } });
  }
);

app.post('/api/admin/logout', (req, res) => {
  const session = readSession(req);
  if (session) sessions.delete(session.token);
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.json({ ok: true });
});

app.get('/api/admin/me', (req, res) => {
  const session = readSession(req);
  if (!session) return res.json({ ok: false });
  res.json({ ok: true, user: { username: session.username } });
});

app.get('/api/admin/registrations', requireAdmin, (req, res) => {
  const page = Number.parseInt(req.query.page, 10) || 1;
  const pageSize = Math.min(100, Number.parseInt(req.query.pageSize, 10) || 25);
  const result = store.listRegistrations({
    search: String(req.query.search || '').trim().slice(0, 60),
    size: String(req.query.size || '').trim().toUpperCase().slice(0, 4),
    sort: String(req.query.sort || 'newest'),
    page,
    pageSize,
  });
  res.json({
    ok: true,
    ...result,
    rows: result.rows.map((row) => ({
      id: row.id,
      regId: row.reg_id,
      fullName: row.full_name,
      age: row.age,
      mobile: row.mobile,
      email: row.email,
      city: row.city,
      bike: `${row.bike_brand} ${row.bike_model}`.trim(),
      licenceConfirmed: Boolean(row.licence_confirmed),
      emergencyName: row.emergency_name,
      emergencyPhone: row.emergency_phone,
      tshirtSize: row.tshirt_size,
      notes: row.notes,
      createdAt: row.created_at,
    })),
    stats: store.getStats(),
  });
});

app.delete('/api/admin/registrations/:id', requireAdmin, (req, res) => {
  const removed = store.deleteRegistration(Number.parseInt(req.params.id, 10));
  if (!removed) return res.status(404).json({ ok: false, message: 'Registration not found.' });
  res.json({ ok: true });
});

app.get('/api/admin/export.csv', requireAdmin, (req, res) => {
  const rows = store.allRegistrations({ sort: String(req.query.sort || 'newest') });
  const csv = toCsv(rows);
  const stamp = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="wbr-2026-riders-${stamp}.csv"`);
  res.send(`\uFEFF${csv}`);
});

app.get('/api/admin/settings', requireAdmin, (req, res) => {
  res.json({ ok: true, settings: store.getSettings() });
});

app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const allowed = [
    'eventName', 'shortName', 'tagline', 'intro', 'dateLabel', 'startTime', 'endTime', 'venue',
    'venueDetail', 'meetingPoint', 'routeTitle', 'routeSummary', 'routeDistance', 'mapsQuery',
    'mapsLink', 'organizerName', 'organizerRole', 'phone', 'email', 'whatsappNumber',
    'whatsappMessage', 'socials', 'registrationOpen', 'registrationNote', 'minAge', 'entryFeeLabel',
    'schedule',
  ];
  const patch = {};
  for (const key of allowed) {
    if (key in (req.body || {})) patch[key] = req.body[key];
  }
  const next = store.saveSettings(patch);
  res.json({ ok: true, settings: next });
});

/* ------------------------------------------------------------------ */
/* Static hosting                                                      */
/* ------------------------------------------------------------------ */

app.use(
  express.static(PUBLIC_DIR, {
    extensions: ['html'],
    maxAge: isProd ? '7d' : 0,
    setHeaders(res, filePath) {
      if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
      if (filePath.includes(`${path.sep}images${path.sep}`)) {
        res.setHeader('Cache-Control', isProd ? 'public, max-age=2592000, immutable' : 'no-cache');
      }
    },
  })
);

app.get('/admin', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'admin.html')));

app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ ok: false, message: 'Not found' });
  res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html'));
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[error]', err);
  if (res.headersSent) return;
  res.status(err.status || 500).json({ ok: false, message: 'Unexpected server error.' });
});

module.exports = { app };
