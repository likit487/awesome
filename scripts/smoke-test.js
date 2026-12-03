/**
 * End-to-end smoke test against a running server.
 *   node scripts/smoke-test.js [baseUrl]
 */
const BASE = process.argv[2] || 'http://localhost:3000';

let pass = 0;
let fail = 0;

function check(name, condition, extra = '') {
  if (condition) {
    pass += 1;
    console.log(`  ok   ${name}`);
  } else {
    fail += 1;
    console.log(`  FAIL ${name} ${extra}`);
  }
}

async function json(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, options);
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

(async () => {
  console.log(`\nSmoke test → ${BASE}\n`);

  // --- public content ---
  const { res: eventRes, body: event } = await json('/api/event');
  check('GET /api/event 200', eventRes.ok);
  check('event has placeholders', Boolean(event.event && event.event.dateLabel));
  check('event exposes t-shirt sizes', Array.isArray(event.event.tshirtSizes));

  const home = await fetch(`${BASE}/`);
  const homeHtml = await home.text();
  check('GET / loads', home.ok && homeHtml.includes('Whitefield Bike Rally 2026'));
  check('home references hero image', homeHtml.includes('/images/hero.jpg'));

  const adminPage = await fetch(`${BASE}/admin`);
  check('GET /admin loads', adminPage.ok && (await adminPage.text()).includes('Organiser sign in'));

  // --- validation ---
  const bad = await json('/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'A', age: 12, mobile: '12345', email: 'nope', city: '' }),
  });
  check('invalid registration rejected 422', bad.res.status === 422);
  check('validation returns field errors', Boolean(bad.body.errors && bad.body.errors.fullName && bad.body.errors.mobile));

  const honeypot = await json('/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'Spam Bot', website: 'http://spam.example' }),
  });
  check('honeypot blocked', honeypot.res.status === 422);

  // --- happy path ---
  const suffix = String(Date.now()).slice(-6);
  const rider = {
    fullName: 'Test Rider',
    age: '31',
    mobile: `9${suffix}111`,
    email: `test.${suffix}@example.com`,
    city: 'Whitefield',
    bikeBrand: 'Royal Enfield',
    bikeModel: 'Himalayan 450',
    emergencyName: 'Test Contact',
    emergencyPhone: `8${suffix}222`,
    tshirtSize: 'L',
    licenceConfirmed: true,
  };
  const created = await json('/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(rider),
  });
  check('registration accepted 201', created.res.status === 201, JSON.stringify(created.body));
  const regId = created.body.registration && created.body.registration.regId;
  check('registration id format', /^WBR26-[A-Z2-9]{6}$/.test(regId || ''), regId);

  const dupe = await json('/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(rider),
  });
  check('duplicate mobile blocked 409', dupe.res.status === 409);

  // --- ticket + qr ---
  const ticket = await fetch(`${BASE}/ticket/${regId}`);
  const ticketHtml = await ticket.text();
  check('ticket page renders', ticket.ok && ticketHtml.includes(regId));
  check('ticket page has QR image', ticketHtml.includes('data:image/png;base64'));

  const qr = await fetch(`${BASE}/api/qr/${regId}`);
  check('QR png served', qr.ok && qr.headers.get('content-type') === 'image/png');

  const missingTicket = await fetch(`${BASE}/ticket/WBR26-NOPE99`);
  check('unknown ticket shows friendly page', missingTicket.status === 404);

  // --- admin ---
  const noAuth = await json('/api/admin/registrations');
  check('admin API blocked without session', noAuth.res.status === 401);

  const fs = require('node:fs');
  const path = require('node:path');
  const credFile = path.join(__dirname, '..', 'data', 'admin-credentials.txt');
  const creds = fs.readFileSync(credFile, 'utf8');
  const password = (creds.match(/password:\s*(\S+)/) || [])[1];

  const badLogin = await json('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'wrong-password' }),
  });
  check('bad login rejected', badLogin.res.status === 401);

  const login = await fetch(`${BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password }),
  });
  const setCookie = login.headers.getSetCookie ? login.headers.getSetCookie() : [login.headers.get('set-cookie')];
  const cookie = (setCookie[0] || '').split(';')[0];
  check('admin login works', login.ok && cookie.startsWith('wbr_admin='));

  const list = await json('/api/admin/registrations?page=1&pageSize=5', { headers: { Cookie: cookie } });
  check('admin list returns rows', list.res.ok && Array.isArray(list.body.rows) && list.body.rows.length > 0);
  check('admin stats present', Boolean(list.body.stats && typeof list.body.stats.total === 'number'));

  const search = await json(`/api/admin/registrations?search=${encodeURIComponent(regId)}`, { headers: { Cookie: cookie } });
  check('search finds registration', search.body.rows && search.body.rows.length === 1);

  const csv = await fetch(`${BASE}/api/admin/export.csv`, { headers: { Cookie: cookie } });
  const csvText = await csv.text();
  check('CSV export works', csv.ok && csvText.includes('Registration ID') && csvText.includes(regId));
  check('CSV sets attachment header', String(csv.headers.get('content-disposition')).includes('attachment'));

  const csrfBlocked = await json('/api/admin/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ tagline: 'Hack' }),
  });
  check('write blocked without CSRF header', csrfBlocked.res.status === 403);

  const settingsPut = await json('/api/admin/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-WBR-CSRF': '1' },
    body: JSON.stringify({ venue: 'Whitefield, Bangalore' }),
  });
  check('settings update works', settingsPut.res.ok && settingsPut.body.settings.venue === 'Whitefield, Bangalore');

  const del = await json(`/api/admin/registrations/${created.body.registration ? list.body.rows.find((r) => r.regId === regId).id : 0}`, {
    method: 'DELETE',
    headers: { Cookie: cookie, 'X-WBR-CSRF': '1' },
  });
  check('delete registration works', del.res.ok);

  const afterDelete = await json(`/api/registrations/${regId}`);
  check('deleted registration gone', afterDelete.res.status === 404);

  // --- 404 & 404 page ---
  const nf = await fetch(`${BASE}/does-not-exist`);
  check('unknown page returns 404 html', nf.status === 404 && (await nf.text()).includes('Wrong turn'));

  console.log(`\n  ${pass} passed, ${fail} failed\n`);
  process.exit(fail ? 1 : 0);
})().catch((error) => {
  console.error('\nSmoke test crashed:', error);
  process.exit(1);
});
