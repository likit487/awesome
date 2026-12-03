/**
 * Optional demo data so the dashboard is not empty while testing.
 *   npm run seed           add 8 sample riders (skipped if riders already exist)
 *   npm run seed -- --clear  remove the sample riders only
 */
const store = require('../server/db');

const SAMPLE_MARK = 'seed@demo.local';

const riders = [
  { fullName: 'Aarav Menon', age: 29, mobile: '9845012301', email: 'aarav.menon@demo.local', city: 'Whitefield', bikeBrand: 'Royal Enfield', bikeModel: 'Himalayan 450', tshirt: 'L', emergency: 'Divya Menon', ephone: '9845012401', notes: 'Riding in from ITPL.' },
  { fullName: 'Kavya Rao', age: 26, mobile: '9845012302', email: 'kavya.rao@demo.local', city: 'Marathahalli', bikeBrand: 'KTM', bikeModel: 'Duke 390', tshirt: 'S', emergency: 'Suresh Rao', ephone: '9845012402', notes: '' },
  { fullName: 'Rohit Verma', age: 34, mobile: '9845012303', email: 'rohit.verma@demo.local', city: 'Indiranagar', bikeBrand: 'Triumph', bikeModel: 'Speed 400', tshirt: 'XL', emergency: 'Neha Verma', ephone: '9845012403', notes: 'Sweep marshal volunteer.' },
  { fullName: 'Imran Sheikh', age: 31, mobile: '9845012304', email: 'imran.sheikh@demo.local', city: 'HSR Layout', bikeBrand: 'Yamaha', bikeModel: 'MT-15', tshirt: 'M', emergency: 'Ayesha Sheikh', ephone: '9845012404', notes: '' },
  { fullName: 'Sneha Iyer', age: 24, mobile: '9845012305', email: 'sneha.iyer@demo.local', city: 'Brookefield', bikeBrand: 'TVS', bikeModel: 'Apache RTR 200', tshirt: 'M', emergency: 'Raghav Iyer', ephone: '9845012405', notes: 'First group ride.' },
  { fullName: 'Vikram Nair', age: 38, mobile: '9845012306', email: 'vikram.nair@demo.local', city: 'Kadugodi', bikeBrand: 'BMW', bikeModel: 'G 310 R', tshirt: 'XL', emergency: 'Lakshmi Nair', ephone: '9845012406', notes: '' },
  { fullName: 'Priya Deshpande', age: 28, mobile: '9845012307', email: 'priya.d@demo.local', city: 'Hoodi', bikeBrand: 'Honda', bikeModel: 'CB350 RS', tshirt: 'S', emergency: 'Anil Deshpande', ephone: '9845012407', notes: 'Carrying a pillion.' },
  { fullName: 'Arjun Kulkarni', age: 22, mobile: '9845012308', email: 'arjun.k@demo.local', city: 'Whitefield', bikeBrand: 'Bajaj', bikeModel: 'Pulsar NS200', tshirt: 'L', emergency: 'Meera Kulkarni', ephone: '9845012408', notes: '' },
];

if (process.argv.includes('--clear')) {
  const info = store.db.prepare('DELETE FROM registrations WHERE email LIKE ?').run(`%${SAMPLE_MARK.split('@')[1]}`);
  console.log(`Removed ${info.changes} demo rider(s).`);
  process.exit(0);
}

const existing = store.db.prepare('SELECT COUNT(*) AS c FROM registrations').get().c;
if (existing > 0) {
  console.log(`Database already has ${existing} rider(s) — seed skipped. Use --clear to remove demo rows.`);
  process.exit(0);
}

let added = 0;
for (const rider of riders) {
  try {
    store.createRegistration(
      {
        fullName: rider.fullName,
        age: rider.age,
        mobile: rider.mobile,
        email: rider.email,
        city: rider.city,
        bikeBrand: rider.bikeBrand,
        bikeModel: rider.bikeModel,
        licenceConfirmed: true,
        emergencyName: rider.emergency,
        emergencyPhone: rider.ephone,
        tshirtSize: rider.tshirt,
        notes: rider.notes,
      },
      { ipHash: 'seed' }
    );
    added += 1;
  } catch (error) {
    console.warn(`skip ${rider.fullName}: ${error.message}`);
  }
}

console.log(`Seeded ${added} demo rider(s). Run "npm run seed -- --clear" to remove them.`);
