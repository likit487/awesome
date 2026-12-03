/**
 * CSV export for the participant list.
 */

const HEADERS = [
  'Registration ID',
  'Full Name',
  'Age',
  'Mobile',
  'Email',
  'City',
  'Bike Brand',
  'Bike Model',
  'Bike',
  'Licence Confirmed',
  'Emergency Contact',
  'Emergency Number',
  'T-shirt Size',
  'Notes',
  'Registered At (IST)',
];

function safe(value) {
  const str = String(value ?? '');
  // Neutralise spreadsheet formula injection.
  const guarded = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${guarded.replace(/"/g, '""')}"`;
}

function istTimestamp(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false });
}

function toCsv(rows) {
  const lines = [HEADERS.map(safe).join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.reg_id,
        row.full_name,
        row.age,
        row.mobile,
        row.email,
        row.city,
        row.bike_brand,
        row.bike_model,
        `${row.bike_brand} ${row.bike_model}`.trim(),
        row.licence_confirmed ? 'Yes' : 'No',
        row.emergency_name,
        row.emergency_phone,
        row.tshirt_size,
        row.notes,
        istTimestamp(row.created_at),
      ]
        .map(safe)
        .join(',')
    );
  }
  return lines.join('\r\n');
}

module.exports = { toCsv, HEADERS };
