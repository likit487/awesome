/**
 * Server-side validation for the registration form.
 * The client validates too, but this is the source of truth.
 */

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

function clean(value, max = 120) {
  if (typeof value !== 'string') return '';
  return value.replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function digits(value) {
  return String(value || '').replace(/\D/g, '');
}

function normalizePhone(value) {
  let d = digits(value);
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d;
}

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
const NAME_RE = /^[A-Za-z][A-Za-z .'-]*$/;

function validateRegistration(body, { tshirtSizes = [], minAge = 18 } = {}) {
  const errors = {};
  const d = {};

  // Honeypot: real riders never see this field.
  if (clean(body.website, 40)) {
    errors.form = 'Your submission was flagged as spam. Please reload and try again.';
    return { ok: false, errors, data: null };
  }

  d.fullName = clean(body.fullName, 60);
  if (d.fullName.length < 2) errors.fullName = 'Please enter your full name.';
  else if (d.fullName.length > 60) errors.fullName = 'Name must be under 60 characters.';
  else if (!NAME_RE.test(d.fullName)) errors.fullName = 'Use letters, spaces, apostrophes or hyphens only.';

  const age = Number.parseInt(body.age, 10);
  if (!Number.isFinite(age)) errors.age = 'Please enter your age.';
  else if (age < minAge) errors.age = `Riders must be ${minAge} or older to join.`;
  else if (age > 90) errors.age = 'Please enter a valid age.';
  else d.age = age;

  d.mobile = normalizePhone(body.mobile);
  if (!d.mobile) errors.mobile = 'Please enter your mobile number.';
  else if (!/^[6-9]\d{9}$/.test(d.mobile)) errors.mobile = 'Enter a valid 10-digit Indian mobile number.';

  d.email = clean(body.email, 120).toLowerCase();
  if (!d.email) errors.email = 'Please enter your email address.';
  else if (!EMAIL_RE.test(d.email)) errors.email = 'Enter a valid email address.';

  d.city = clean(body.city, 40);
  if (d.city.length < 2) errors.city = 'Please enter your city.';

  d.bikeBrand = clean(body.bikeBrand, 40);
  if (!d.bikeBrand) errors.bikeBrand = 'Please enter your bike brand.';

  d.bikeModel = clean(body.bikeModel, 40);
  if (!d.bikeModel) errors.bikeModel = 'Please enter your bike model.';

  d.licenceConfirmed = body.licenceConfirmed === true || body.licenceConfirmed === 'true' || body.licenceConfirmed === 'on';
  if (!d.licenceConfirmed) errors.licenceConfirmed = 'You must confirm a valid riding licence to register.';

  d.emergencyName = clean(body.emergencyName, 60);
  if (d.emergencyName.length < 2) errors.emergencyName = 'Please enter an emergency contact name.';
  else if (!NAME_RE.test(d.emergencyName)) errors.emergencyName = 'Use letters, spaces, apostrophes or hyphens only.';

  d.emergencyPhone = normalizePhone(body.emergencyPhone);
  if (!d.emergencyPhone) errors.emergencyPhone = 'Please enter an emergency contact number.';
  else if (!/^[6-9]\d{9}$/.test(d.emergencyPhone)) errors.emergencyPhone = 'Enter a valid 10-digit mobile number.';
  else if (d.emergencyPhone === d.mobile) errors.emergencyPhone = 'Emergency contact must be different from your own number.';

  const size = clean(body.tshirtSize, 4).toUpperCase();
  if (!tshirtSizes.includes(size)) errors.tshirtSize = 'Please pick a T-shirt size.';
  else d.tshirtSize = size;

  d.notes = clean(body.notes, 300);

  return { ok: Object.keys(errors).length === 0, errors, data: d };
}

module.exports = { validateRegistration, clean, normalizePhone };
