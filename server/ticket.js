/**
 * Server-rendered confirmation pass, also the QR target.
 * Self-contained (inline styles) so the QR always opens something useful.
 */

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function renderTicketPage({ event, registration, qrDataUrl }) {
  const title = registration ? `${registration.reg_id} · ${event.shortName}` : `Pass not found · ${event.shortName}`;

  const body = registration
    ? `
    <main class="pass">
      <header class="pass-head">
        <div class="brand">
          <span class="brand-mark">WB</span>
          <div>
            <p class="brand-name">${escapeHtml(event.eventName)}</p>
            <p class="brand-sub">Rider confirmation pass</p>
          </div>
        </div>
        <span class="stamp">Confirmed</span>
      </header>

      <section class="pass-body">
        <div class="pass-main">
          <p class="eyebrow">Registration ID</p>
          <h1 class="rid">${escapeHtml(registration.reg_id)}</h1>
          <p class="rider">${escapeHtml(registration.full_name)}</p>
          <p class="tagline">${escapeHtml(event.tagline)}</p>

          <dl class="grid">
            <div><dt>Bike</dt><dd>${escapeHtml(`${registration.bike_brand} ${registration.bike_model}`.trim())}</dd></div>
            <div><dt>T-shirt</dt><dd>${escapeHtml(registration.tshirt_size)}</dd></div>
            <div><dt>City</dt><dd>${escapeHtml(registration.city)}</dd></div>
            <div><dt>Age</dt><dd>${escapeHtml(registration.age)}</dd></div>
            <div><dt>Date</dt><dd>${escapeHtml(event.dateLabel)}</dd></div>
            <div><dt>Reporting</dt><dd>${escapeHtml(event.startTime)}</dd></div>
            <div class="wide"><dt>Venue</dt><dd>${escapeHtml(event.venue)}</dd></div>
            <div class="wide"><dt>Meeting point</dt><dd>${escapeHtml(event.meetingPoint)}</dd></div>
            <div class="wide"><dt>Registered on</dt><dd>${escapeHtml(fmtDate(registration.created_at))} IST</dd></div>
          </dl>
        </div>

        <aside class="pass-qr">
          <img src="${qrDataUrl}" alt="QR code for registration ${escapeHtml(registration.reg_id)}" width="220" height="220" />
          <p>Scan at the check-in desk</p>
        </aside>
      </section>

      <footer class="pass-foot">
        <p>Carry a printed or digital copy. Bring your original riding licence and helmet — mandatory gear checks apply at check-in.</p>
        <div class="actions no-print">
          <button type="button" id="printPass">Print / save as PDF</button>
          <a href="/#register">Back to event site</a>
        </div>
      </footer>
    </main>`
    : `
    <main class="pass">
      <header class="pass-head">
        <div class="brand">
          <span class="brand-mark">WB</span>
          <div>
            <p class="brand-name">${escapeHtml(event.eventName)}</p>
            <p class="brand-sub">Rider confirmation pass</p>
          </div>
        </div>
      </header>
      <section class="pass-body">
        <div class="pass-main">
          <p class="eyebrow">Not found</p>
          <h1 class="rid">No pass here</h1>
          <p class="rider">We couldn't find that registration ID.</p>
          <p class="tagline">Double-check the link or contact the organisers with your registration ID.</p>
          <div class="actions no-print" style="margin-top:26px">
            <a href="/#register">Register a rider</a>
          </div>
        </div>
      </section>
    </main>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex" />
  <title>${escapeHtml(title)}</title>
  <link rel="icon" href="/images/favicon.svg" type="image/svg+xml" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --ink: #08080a;
      --panel: #121216;
      --line: rgba(255, 255, 255, 0.09);
      --red: #e11d2e;
      --muted: #9a9aa4;
      --white: #f6f6f8;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 28px 16px;
      background:
        radial-gradient(900px 500px at 12% -8%, rgba(225, 29, 46, 0.32), transparent 62%),
        radial-gradient(760px 460px at 100% 108%, rgba(225, 29, 46, 0.16), transparent 60%),
        #08080a;
      color: var(--white);
      font-family: Inter, system-ui, -apple-system, 'Segoe UI', sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .pass {
      width: min(860px, 100%);
      background: linear-gradient(158deg, #17171c, #0c0c0f 62%);
      border: 1px solid var(--line);
      border-radius: 22px;
      overflow: hidden;
      box-shadow: 0 40px 90px rgba(0, 0, 0, 0.6);
    }
    .pass-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 20px 24px;
      background: linear-gradient(90deg, rgba(225, 29, 46, 0.2), transparent 65%);
      border-bottom: 1px dashed rgba(255, 255, 255, 0.16);
    }
    .brand { display: flex; align-items: center; gap: 14px; }
    .brand-mark {
      width: 44px; height: 44px; display: grid; place-items: center;
      border-radius: 12px; background: var(--red); color: #fff;
      font-family: 'Bebas Neue', Impact, sans-serif; font-size: 22px; letter-spacing: 0.5px;
      box-shadow: 0 8px 22px rgba(225, 29, 46, 0.45);
    }
    .brand-name { margin: 0; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; font-size: 13px; }
    .brand-sub { margin: 3px 0 0; font-size: 11px; color: var(--muted); letter-spacing: 0.14em; text-transform: uppercase; }
    .stamp {
      font-size: 10px; letter-spacing: 0.22em; text-transform: uppercase;
      padding: 7px 12px; border-radius: 999px;
      border: 1px solid rgba(46, 213, 115, 0.5); color: #5df2a0; background: rgba(46, 213, 115, 0.1);
      white-space: nowrap;
    }
    .pass-body { display: grid; grid-template-columns: 1fr 250px; gap: 28px; padding: 28px 24px; }
    .eyebrow { margin: 0 0 6px; font-size: 10px; letter-spacing: 0.24em; text-transform: uppercase; color: var(--muted); }
    .rid {
      margin: 0; font-family: 'Bebas Neue', Impact, sans-serif; font-weight: 400;
      font-size: clamp(34px, 6vw, 52px); letter-spacing: 0.04em; line-height: 1;
      color: #fff;
    }
    .rider { margin: 12px 0 4px; font-size: 19px; font-weight: 600; }
    .tagline { margin: 0; color: var(--red); font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 18px; margin: 24px 0 0; }
    .grid div { border-top: 1px solid var(--line); padding-top: 9px; }
    .grid .wide { grid-column: 1 / -1; }
    dt { font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--muted); }
    dd { margin: 4px 0 0; font-size: 14px; font-weight: 500; }
    .pass-qr {
      display: flex; flex-direction: column; align-items: center; gap: 10px;
      padding: 18px; border-radius: 16px; background: #fff; color: #0b0b0d;
      align-self: start;
    }
    .pass-qr img { display: block; width: 100%; max-width: 190px; height: auto; }
    .pass-qr p { margin: 0; font-size: 10px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; text-align: center; }
    .pass-foot { padding: 18px 24px 22px; border-top: 1px dashed rgba(255, 255, 255, 0.16); }
    .pass-foot p { margin: 0; font-size: 12px; color: var(--muted); line-height: 1.6; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
    .actions button, .actions a {
      font: inherit; font-size: 12px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase;
      padding: 11px 18px; border-radius: 10px; cursor: pointer; text-decoration: none;
      border: 1px solid rgba(255, 255, 255, 0.16); color: #fff; background: transparent;
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
    }
    .actions button { background: var(--red); border-color: var(--red); }
    .actions button:hover, .actions a:hover { transform: translateY(-1px); background: rgba(255, 255, 255, 0.08); }
    .actions button:hover { background: #ff2b3d; border-color: #ff2b3d; }
    @media (max-width: 720px) {
      .pass-body { grid-template-columns: 1fr; }
      .pass-qr { order: -1; flex-direction: row; justify-content: center; }
      .pass-qr img { max-width: 132px; }
      .pass-qr p { text-align: left; }
      .grid { grid-template-columns: 1fr 1fr; }
    }
    @media print {
      body { background: #fff; color: #000; padding: 0; display: block; }
      .no-print { display: none !important; }
      .pass { box-shadow: none; border-color: #ccc; background: #fff; color: #000; }
      .pass * { color: #000 !important; }
      .brand-mark { background: #e11d2e !important; color: #fff !important; }
      .stamp { border-color: #0a0 !important; }
    }
  </style>
</head>
<body>
${body}
<script src="/js/ticket.js" defer></script>
</body>
</html>`;
}

module.exports = { renderTicketPage, escapeHtml };
