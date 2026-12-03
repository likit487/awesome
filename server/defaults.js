/**
 * Default event content.
 *
 * Everything in here is an editable placeholder until the organiser confirms it.
 * Values can be changed at runtime from the admin dashboard (Admin -> Event Settings)
 * and are persisted in the `settings` table, which always wins over this file.
 */
module.exports = {
  eventName: 'Whitefield Bike Rally 2026',
  shortName: 'WBR 2026',
  tagline: 'Ride Together, Feel the Freedom!',
  intro:
    'A community ride built for the riders of East Bangalore — one flag-off, one route, one pack. Bring your machine, ride in formation and celebrate the biking brotherhood.',

  // ---- Schedule / venue (placeholders until confirmed) ----
  dateLabel: 'Event date to be announced',
  startTime: 'Reporting time to be announced',
  endTime: '',
  venue: 'Whitefield, Bangalore',
  venueDetail: 'Exact venue and assembly ground to be confirmed',
  meetingPoint: 'Meeting point to be announced',
  routeTitle: 'Route to be announced',
  routeSummary:
    'The full route map, pit stops and sweep-vehicle plan will be published once permissions are confirmed.',
  routeDistance: '',
  mapsQuery: 'Whitefield, Bangalore',
  mapsLink: '',

  // ---- Organiser / contact (placeholders until confirmed) ----
  organizerName: 'Organising team to be confirmed',
  organizerRole: 'Whitefield Bike Rally 2026',
  phone: 'Phone number to be announced',
  email: 'Email address to be announced',
  whatsappNumber: '', // digits only with country code, e.g. 9198xxxxxxxx
  whatsappMessage: 'Hi! I have a question about Whitefield Bike Rally 2026.',
  socials: {
    instagram: '',
    facebook: '',
    youtube: '',
  },

  // ---- Registration rules ----
  registrationOpen: true,
  registrationNote: 'Entries close once the confirmed rider cap is reached.',
  minAge: 18,
  entryFeeLabel: 'Entry fee to be announced',
  tshirtSizes: ['S', 'M', 'L', 'XL', 'XXL'],

  // ---- Schedule strip (times are placeholders) ----
  schedule: [
    { time: 'TBA', title: 'Rider check-in & document verification', detail: 'Licence check, wristbands, T-shirt and sticker handout.' },
    { time: 'TBA', title: 'Riders briefing & road-safety drill', detail: 'Formation riding rules, hand signals and sweep plan.' },
    { time: 'TBA', title: 'Flag-off', detail: 'Staggered group release with marshals at every turn.' },
    { time: 'TBA', title: 'Route ride & pit stop', detail: 'Controlled convoy pace with two regroup halts.' },
    { time: 'TBA', title: 'Finish line & community meet', detail: 'Photos, food trucks, music and the riders’ circle.' },
  ],

  // ---- Why ride with us ----
  highlights: [
    { icon: 'formation', title: 'Group formation riding', text: 'Ride in a marked pack with marshals in front, middle and tail so nobody gets left behind.' },
    { icon: 'shield', title: 'Road safety first', text: 'Briefing, mandatory gear checks and a sweep vehicle on the full route.' },
    { icon: 'people', title: 'Community spirit', text: 'Meet riders from Whitefield, Marathahalli, HSR, Indiranagar and beyond.' },
    { icon: 'camera', title: 'Captured by pros', text: 'Official ride photographers and a free gallery link for every participant.' },
  ],

  stats: [
    { value: '1', label: 'Flag-off' },
    { value: '2', label: 'Regroup halts' },
    { value: '100%', label: 'Sweep-vehicle covered' },
    { value: 'BH', label: 'Biker brotherhood' },
  ],
};
