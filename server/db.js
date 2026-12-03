/**
 * SQLite persistence layer (Node's built-in `node:sqlite`, no native build step).
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const defaults = require('./defaults');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'rally.db');

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_FILE);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS registrations (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    reg_id            TEXT    NOT NULL UNIQUE,
    full_name         TEXT    NOT NULL,
    age               INTEGER NOT NULL,
    mobile            TEXT    NOT NULL,
    email             TEXT    NOT NULL,
    city              TEXT    NOT NULL,
    bike_brand        TEXT    NOT NULL,
    bike_model        TEXT    NOT NULL,
    licence_confirmed INTEGER NOT NULL DEFAULT 0,
    emergency_name    TEXT    NOT NULL,
    emergency_phone   TEXT    NOT NULL,
    tshirt_size       TEXT    NOT NULL,
    notes             TEXT    NOT NULL DEFAULT '',
    created_at        TEXT    NOT NULL,
    ip_hash           TEXT    NOT NULL DEFAULT ''
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_reg_mobile ON registrations (mobile);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_reg_email  ON registrations (lower(email));
  CREATE INDEX IF NOT EXISTS idx_reg_created ON registrations (created_at DESC);

  CREATE TABLE IF NOT EXISTS admins (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    salt          TEXT NOT NULL,
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS login_audit (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    username   TEXT NOT NULL,
    ok         INTEGER NOT NULL,
    ip_hash    TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

/* ------------------------------------------------------------------ */
/* Password hashing                                                    */
/* ------------------------------------------------------------------ */

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

function verifyPassword(password, salt, expectedHash) {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* ------------------------------------------------------------------ */
/* Admin bootstrap                                                     */
/* ------------------------------------------------------------------ */

const CREDENTIALS_FILE = path.join(DATA_DIR, 'admin-credentials.txt');

function ensureAdmin() {
  const username = process.env.ADMIN_USERNAME || 'admin';
  const existing = db.prepare('SELECT id FROM admins WHERE username = ?').get(username);
  if (existing) return null;

  const password = process.env.ADMIN_PASSWORD || generatePassword();
  setAdminPassword(username, password);

  const banner = [
    'Whitefield Bike Rally 2026 — admin account created',
    `  username: ${username}`,
    `  password: ${password}`,
    'Change it from the admin dashboard, or run: npm run admin:password',
    '',
  ].join('\n');
  fs.writeFileSync(CREDENTIALS_FILE, banner, 'utf8');
  return banner;
}

function generatePassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 14; i += 1) out += alphabet[crypto.randomInt(alphabet.length)];
  return `${out}!7`;
}

function setAdminPassword(username, password) {
  const { hash, salt } = hashPassword(password);
  db.prepare(
    `INSERT INTO admins (username, password_hash, salt, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(username) DO UPDATE SET password_hash = excluded.password_hash, salt = excluded.salt`
  ).run(username, hash, salt, new Date().toISOString());
}

function checkAdminCredentials(username, password) {
  const row = db.prepare('SELECT * FROM admins WHERE username = ?').get(username);
  if (!row) return false;
  return verifyPassword(password, row.salt, row.password_hash);
}

function logLogin(username, ok, ipHash) {
  db.prepare('INSERT INTO login_audit (username, ok, ip_hash, created_at) VALUES (?, ?, ?, ?)').run(
    username,
    ok ? 1 : 0,
    ipHash,
    new Date().toISOString()
  );
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

function deepMerge(base, patch) {
  if (Array.isArray(base) || Array.isArray(patch) || typeof base !== 'object' || base === null || patch === null) {
    return patch === undefined ? base : patch;
  }
  const out = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    out[key] = key in base ? deepMerge(base[key], value) : value;
  }
  return out;
}

function getSettings() {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('event');
  const stored = row ? JSON.parse(row.value) : {};
  return deepMerge(defaults, stored);
}

function saveSettings(patch) {
  const next = deepMerge(getSettings(), patch);
  db.prepare(
    `INSERT INTO settings (key, value) VALUES ('event', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(JSON.stringify(next));
  return next;
}

/* ------------------------------------------------------------------ */
/* Registrations                                                       */
/* ------------------------------------------------------------------ */

const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRegId() {
  const bytes = crypto.randomBytes(6);
  let out = '';
  for (const byte of bytes) out += ID_ALPHABET[byte % ID_ALPHABET.length];
  return `WBR26-${out}`;
}

class DuplicateRegistrationError extends Error {
  constructor(field) {
    super(`This ${field} is already registered.`);
    this.field = field;
    this.code = 'DUPLICATE';
  }
}

function createRegistration(data, meta = {}) {
  const createdAt = new Date().toISOString();

  if (db.prepare('SELECT 1 FROM registrations WHERE mobile = ?').get(data.mobile)) {
    throw new DuplicateRegistrationError('mobile number');
  }
  if (db.prepare('SELECT 1 FROM registrations WHERE lower(email) = lower(?)').get(data.email)) {
    throw new DuplicateRegistrationError('email address');
  }

  const insert = db.prepare(`
    INSERT INTO registrations (
      reg_id, full_name, age, mobile, email, city, bike_brand, bike_model,
      licence_confirmed, emergency_name, emergency_phone, tshirt_size, notes, created_at, ip_hash
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const regId = generateRegId();
    try {
      insert.run(
        regId,
        data.fullName,
        data.age,
        data.mobile,
        data.email,
        data.city,
        data.bikeBrand,
        data.bikeModel,
        data.licenceConfirmed ? 1 : 0,
        data.emergencyName,
        data.emergencyPhone,
        data.tshirtSize,
        data.notes || '',
        createdAt,
        meta.ipHash || ''
      );
      return getRegistration(regId);
    } catch (error) {
      if (String(error.message).includes('reg_id')) continue;
      if (String(error.message).includes('mobile')) throw new DuplicateRegistrationError('mobile number');
      if (String(error.message).includes('email')) throw new DuplicateRegistrationError('email address');
      throw error;
    }
  }
  throw new Error('Could not allocate a registration ID, please retry.');
}

function getRegistration(regId) {
  return db.prepare('SELECT * FROM registrations WHERE reg_id = ?').get(regId) || null;
}

function listRegistrations({ search = '', size = '', sort = 'newest', page = 1, pageSize = 25 } = {}) {
  const where = [];
  const params = [];

  if (search) {
    where.push(`(
      full_name LIKE ? OR reg_id LIKE ? OR mobile LIKE ? OR email LIKE ? OR
      city LIKE ? OR bike_brand LIKE ? OR bike_model LIKE ?
    )`);
    const like = `%${search}%`;
    params.push(like, like, like, like, like, like, like);
  }
  if (size) {
    where.push('tshirt_size = ?');
    params.push(size);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const orderSql =
    { newest: 'created_at DESC', oldest: 'created_at ASC', name: 'full_name COLLATE NOCASE ASC' }[sort] ||
    'created_at DESC';

  const total = db.prepare(`SELECT COUNT(*) AS c FROM registrations ${whereSql}`).get(...params).c;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const rows = db
    .prepare(`SELECT * FROM registrations ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?`)
    .all(...params, pageSize, (safePage - 1) * pageSize);

  return { rows, total, page: safePage, pageSize, totalPages };
}

function allRegistrations({ sort = 'newest' } = {}) {
  const orderSql = { newest: 'created_at DESC', oldest: 'created_at ASC', name: 'full_name COLLATE NOCASE ASC' }[sort] || 'created_at DESC';
  return db.prepare(`SELECT * FROM registrations ORDER BY ${orderSql}`).all();
}

function deleteRegistration(id) {
  const info = db.prepare('DELETE FROM registrations WHERE id = ?').run(id);
  return info.changes > 0;
}

function getStats() {
  const total = db.prepare('SELECT COUNT(*) AS c FROM registrations').get().c;
  const sizes = db
    .prepare('SELECT tshirt_size AS size, COUNT(*) AS count FROM registrations GROUP BY tshirt_size ORDER BY count DESC')
    .all();
  const cities = db
    .prepare('SELECT city, COUNT(*) AS count FROM registrations GROUP BY lower(city) ORDER BY count DESC LIMIT 5')
    .all();
  const last7 = db
    .prepare(
      `SELECT COUNT(*) AS c FROM registrations
       WHERE created_at >= ?`
    )
    .get(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()).c;
  return { total, sizes, cities, last7 };
}

module.exports = {
  db,
  ensureAdmin,
  setAdminPassword,
  checkAdminCredentials,
  logLogin,
  getSettings,
  saveSettings,
  createRegistration,
  getRegistration,
  listRegistrations,
  allRegistrations,
  deleteRegistration,
  getStats,
  DuplicateRegistrationError,
  generatePassword,
  CREDENTIALS_FILE,
  DB_FILE,
};
