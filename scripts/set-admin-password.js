/**
 * Set or reset the admin password.
 *   npm run admin:password -- newStrongPassword
 *   npm run admin:password                (generates one and prints it)
 */
const fs = require('node:fs');
const store = require('../server/db');

const username = process.env.ADMIN_USERNAME || 'admin';
const provided = process.argv[2];
const password = provided && provided.length >= 8 ? provided : store.generatePassword();
const generated = !(provided && provided.length >= 8);

if (provided && provided.length < 8) {
  console.log('Password must be at least 8 characters — generating a strong one instead.\n');
}

store.setAdminPassword(username, password);
const note = `Whitefield Bike Rally 2026 — admin credentials\n  username: ${username}\n  password: ${password}\n`;
fs.writeFileSync(store.CREDENTIALS_FILE, note, 'utf8');

console.log(`Admin password ${generated ? 'generated' : 'updated'}.`);
console.log(`  username: ${username}`);
console.log(`  password: ${password}`);
console.log(`Saved to ${store.CREDENTIALS_FILE}`);
