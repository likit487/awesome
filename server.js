/**
 * Whitefield Bike Rally 2026 — server entry point.
 * Usage: npm start   (PORT=3000 by default)
 */
const { app } = require('./server/app');
const store = require('./server/db');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const banner = store.ensureAdmin();

const server = app.listen(PORT, HOST, () => {
  const { total } = store.getStats();
  console.log('');
  console.log('  ╔══════════════════════════════════════════════════╗');
  console.log('     WHITEFIELD BIKE RALLY 2026 — Ride Together');
  console.log('  ╚══════════════════════════════════════════════════╝');
  console.log(`  Site        →  http://localhost:${PORT}`);
  console.log(`  Admin       →  http://localhost:${PORT}/admin`);
  console.log(`  Database    →  ${store.DB_FILE}`);
  console.log(`  Riders      →  ${total} registered`);
  if (banner) {
    console.log('');
    console.log('  ── Admin account created ──');
    console.log(banner);
    console.log(`  Saved to ${store.CREDENTIALS_FILE}`);
  }
  console.log('');
});

function shutdown(signal) {
  console.log(`\n${signal} received — shutting down.`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 4000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
