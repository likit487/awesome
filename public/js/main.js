/* ============================================================
   Whitefield Bike Rally 2026 — public site behaviour
   ============================================================ */
(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const state = {
    event: null,
    total: 0,
    lastRegistration: null,
    gallery: [],
    galleryIndex: 0,
  };

  /* ------------------------------------------------------------------
     Utilities
     ------------------------------------------------------------------ */
  const PLACEHOLDER_RE = /(to be (announced|confirmed|added|published))|(^tbd$)|(^tba$)|(^—$)/i;

  function isPlaceholder(value) {
    if (!value) return true;
    return PLACEHOLDER_RE.test(String(value).trim());
  }

  function toast(message, type = 'info') {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('is-error', type === 'error');
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('is-visible'));
    clearTimeout(toast._t);
    toast._t = setTimeout(() => {
      el.classList.remove('is-visible');
      setTimeout(() => { el.hidden = true; }, 300);
    }, 4200);
  }

  function waLink(number, message) {
    const digits = String(number || '').replace(/\D/g, '');
    if (!digits) return null;
    return `https://wa.me/${digits}?text=${encodeURIComponent(message || '')}`;
  }

  /* ------------------------------------------------------------------
     Navigation
     ------------------------------------------------------------------ */
  function initNav() {
    const nav = $('#siteNav');
    const toggle = $('#navToggle');
    const links = $('#navLinks');

    const onScroll = () => {
      nav.classList.toggle('is-scrolled', window.scrollY > 24);
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
      const bar = $('.scroll-progress span');
      if (bar) bar.style.width = `${Math.min(100, pct)}%`;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      toggle.setAttribute('aria-label', open ? 'Open menu' : 'Close menu');
      links.classList.toggle('is-open', !open);
    });

    $$('a', links).forEach((a) =>
      a.addEventListener('click', () => {
        links.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Open menu');
      })
    );
  }

  /* ------------------------------------------------------------------
     Scroll reveal
     ------------------------------------------------------------------ */
  function initReveal() {
    const items = $$('.reveal');
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry, i) => {
          if (entry.isIntersecting) {
            const el = entry.target;
            const delay = Math.min(i * 70, 280);
            setTimeout(() => el.classList.add('is-visible'), delay);
            io.unobserve(el);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    items.forEach((el) => io.observe(el));
  }

  /* ------------------------------------------------------------------
     Event content hydration
     ------------------------------------------------------------------ */
  function applyField(el, value) {
    const key = el.dataset.field;
    if (value === undefined || value === null || value === '') {
      if (key === 'routeDistance') el.hidden = true;
      return;
    }
    el.textContent = value;
    el.classList.toggle('is-tba', isPlaceholder(value));
  }

  function hydrate(event, total) {
    state.event = event;
    state.total = total;

    $$('[data-field]').forEach((el) => applyField(el, event[el.dataset.field]));

    const countText = total ? String(total) : '—';
    ['#heroCount', '#sideCount'].forEach((sel) => {
      const el = $(sel);
      if (el) el.textContent = countText;
    });
    $$('[data-count-target]').forEach((el) => { el.textContent = countText; });

    // Schedule
    if (Array.isArray(event.schedule) && event.schedule.length) {
      const list = $('#timeline');
      if (list) {
        list.innerHTML = '';
        event.schedule.forEach((item) => {
          const li = document.createElement('li');
          const time = document.createElement('span');
          time.className = 'tl-time';
          time.textContent = item.time || 'TBA';
          const wrap = document.createElement('div');
          const h4 = document.createElement('h4');
          h4.textContent = item.title || '';
          const p = document.createElement('p');
          p.textContent = item.detail || '';
          wrap.append(h4, p);
          li.append(time, wrap);
          list.appendChild(li);
        });
      }
    }

    // Highlights
    if (Array.isArray(event.highlights) && event.highlights.length) {
      const grid = $('#highlightGrid');
      if (grid) {
        const iconFor = { formation: '#i-route', shield: '#i-shield', people: '#i-people', camera: '#i-camera' };
        grid.innerHTML = '';
        event.highlights.forEach((item) => {
          const card = document.createElement('article');
          card.className = 'highlight reveal is-visible';
          card.innerHTML = `<span class="hl-icon"><svg><use href="${iconFor[item.icon] || '#i-shield'}"/></svg></span>`;
          const h3 = document.createElement('h3');
          h3.textContent = item.title;
          const p = document.createElement('p');
          p.textContent = item.text;
          card.append(h3, p);
          grid.appendChild(card);
        });
      }
    }

    // T-shirt sizes
    if (Array.isArray(event.tshirtSizes) && event.tshirtSizes.length) {
      const host = $('#sizeOptions');
      if (host) {
        const current = host.querySelector('input:checked');
        host.innerHTML = '';
        event.tshirtSizes.forEach((size) => {
          const label = document.createElement('label');
          label.className = 'size-pill';
          const input = document.createElement('input');
          input.type = 'radio';
          input.name = 'tshirtSize';
          input.value = size;
          if (current && current.value === size) input.checked = true;
          const span = document.createElement('span');
          span.textContent = size;
          label.append(input, span);
          host.appendChild(label);
        });
      }
    }

    // Contact links
    const phoneIsTba = isPlaceholder(event.phone);
    const phoneEl = $('#contactPhone');
    if (phoneEl) {
      phoneEl.textContent = event.phone;
      phoneEl.classList.toggle('is-tba', phoneIsTba);
      phoneEl.href = phoneIsTba ? '#contact' : `tel:${String(event.phone).replace(/[^\d+]/g, '')}`;
    }
    const emailIsTba = isPlaceholder(event.email);
    const emailEl = $('#contactEmail');
    if (emailEl) {
      emailEl.textContent = event.email;
      emailEl.classList.toggle('is-tba', emailIsTba);
      emailEl.href = emailIsTba ? '#contact' : `mailto:${event.email}`;
    }

    // WhatsApp
    const waMessage = event.whatsappMessage || 'Hi! I have a question about Whitefield Bike Rally 2026.';
    const wa = waLink(event.whatsappNumber, waMessage);
    ['#contactWhatsapp', '#sideWhatsapp', '#waFloat'].forEach((sel) => {
      const el = $(sel);
      if (!el) return;
      if (wa) {
        el.href = wa;
        el.target = '_blank';
        el.rel = 'noopener';
        el.removeAttribute('aria-disabled');
        el.title = 'Chat with the organisers on WhatsApp';
      } else {
        el.href = '#contact';
        el.removeAttribute('target');
        el.setAttribute('aria-disabled', 'true');
        el.title = 'WhatsApp number to be confirmed — use the contact details above';
        if (sel !== '#waFloat') el.textContent = 'WhatsApp number to be confirmed';
      }
    });

    // Socials
    const socialMap = { socialIg: 'instagram', socialFb: 'facebook', socialYt: 'youtube' };
    Object.entries(socialMap).forEach(([id, key]) => {
      const el = document.getElementById(id);
      if (!el) return;
      const url = event.socials && event.socials[key];
      if (url) {
        el.href = url;
        el.target = '_blank';
        el.rel = 'noopener';
        el.classList.remove('is-empty');
        el.removeAttribute('aria-disabled');
      } else {
        el.removeAttribute('href');
        el.classList.add('is-empty');
        el.setAttribute('aria-disabled', 'true');
        el.setAttribute('title', 'Link to be confirmed');
      }
    });

    // Maps
    const query = event.mapsQuery || event.venue || 'Whitefield, Bangalore';
    const frame = $('#mapFrame');
    if (frame) {
      frame.src = `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=13&output=embed`;
    }
    const mapHref = event.mapsLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
    ['#mapLink', '#mapsLink'].forEach((sel) => {
      const el = $(sel);
      if (el) el.href = mapHref;
    });

    // Registration closed state
    if (!event.registrationOpen) {
      const form = $('#regForm');
      const btn = $('#submitBtn');
      if (form) form.classList.add('is-closed');
      if (btn) {
        btn.disabled = true;
        btn.querySelector('.btn-label').textContent = 'Registrations closed';
      }
      const err = $('#formError');
      if (err) err.textContent = 'Registrations are currently closed. Follow the organisers for the next ride.';
    }
  }

  async function loadEvent() {
    try {
      const res = await fetch('/api/event', { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('bad status');
      const data = await res.json();
      hydrate(data.event, data.registrations || 0);
    } catch (error) {
      // Static fallback content in the HTML stays visible.
      console.warn('Event content could not be loaded:', error);
    }
  }

  async function refreshCount() {
    try {
      const res = await fetch('/api/stats', { headers: { Accept: 'application/json' } });
      const data = await res.json();
      if (data.ok) {
        const text = data.total ? String(data.total) : '—';
        ['#heroCount', '#sideCount'].forEach((sel) => {
          const el = $(sel);
          if (el) el.textContent = text;
        });
        $$('[data-count-target]').forEach((el) => { el.textContent = text; });
      }
    } catch (error) {
      /* non-critical */
    }
  }

  /* ------------------------------------------------------------------
     Form validation
     ------------------------------------------------------------------ */
  const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
  const NAME_RE = /^[A-Za-z][A-Za-z .'-]*$/;

  function normPhone(value) {
    let d = String(value || '').replace(/\D/g, '');
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
    if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
    return d;
  }

  function collect() {
    const form = $('#regForm');
    const fd = new FormData(form);
    const size = form.querySelector('input[name="tshirtSize"]:checked');
    return {
      fullName: String(fd.get('fullName') || '').trim(),
      age: String(fd.get('age') || '').trim(),
      mobile: String(fd.get('mobile') || '').trim(),
      email: String(fd.get('email') || '').trim(),
      city: String(fd.get('city') || '').trim(),
      bikeBrand: String(fd.get('bikeBrand') || '').trim(),
      bikeModel: String(fd.get('bikeModel') || '').trim(),
      emergencyName: String(fd.get('emergencyName') || '').trim(),
      emergencyPhone: String(fd.get('emergencyPhone') || '').trim(),
      notes: String(fd.get('notes') || '').trim(),
      tshirtSize: size ? size.value : '',
      licenceConfirmed: $('#licenceConfirmed').checked,
      website: String(fd.get('website') || ''),
    };
  }

  function validate(values) {
    const errors = {};
    const minAge = (state.event && Number(state.event.minAge)) || 18;

    if (values.fullName.length < 2) errors.fullName = 'Please enter your full name.';
    else if (!NAME_RE.test(values.fullName)) errors.fullName = 'Use letters, spaces, apostrophes or hyphens only.';

    const age = Number.parseInt(values.age, 10);
    if (!Number.isFinite(age)) errors.age = 'Please enter your age.';
    else if (age < minAge) errors.age = `Riders must be ${minAge} or older.`;
    else if (age > 90) errors.age = 'Please enter a valid age.';

    const mob = normPhone(values.mobile);
    if (!mob) errors.mobile = 'Please enter your mobile number.';
    else if (!/^[6-9]\d{9}$/.test(mob)) errors.mobile = 'Enter a valid 10-digit Indian mobile number.';

    if (!values.email) errors.email = 'Please enter your email address.';
    else if (!EMAIL_RE.test(values.email)) errors.email = 'Enter a valid email address.';

    if (values.city.length < 2) errors.city = 'Please enter your city.';
    if (!values.bikeBrand) errors.bikeBrand = 'Please enter your bike brand.';
    if (!values.bikeModel) errors.bikeModel = 'Please enter your bike model.';
    if (values.emergencyName.length < 2) errors.emergencyName = 'Please enter an emergency contact name.';
    else if (!NAME_RE.test(values.emergencyName)) errors.emergencyName = 'Letters, spaces, apostrophes or hyphens only.';

    const em = normPhone(values.emergencyPhone);
    if (!em) errors.emergencyPhone = 'Please enter an emergency contact number.';
    else if (!/^[6-9]\d{9}$/.test(em)) errors.emergencyPhone = 'Enter a valid 10-digit mobile number.';
    else if (em === mob) errors.emergencyPhone = 'Use a different number from your own.';

    const sizes = (state.event && state.event.tshirtSizes) || ['S', 'M', 'L', 'XL', 'XXL'];
    if (!values.tshirtSize || !sizes.includes(values.tshirtSize)) errors.tshirtSize = 'Please pick a T-shirt size.';
    if (!values.licenceConfirmed) errors.licenceConfirmed = 'You must confirm a valid riding licence to register.';

    return errors;
  }

  function clearErrors() {
    $$('[data-err]').forEach((p) => { p.textContent = ''; });
    $$('.field').forEach((f) => f.classList.remove('has-error'));
    const banner = $('#formError');
    if (banner) { banner.textContent = ''; banner.classList.remove('is-ok'); }
  }

  function showErrors(errors) {
    let first = null;
    Object.entries(errors).forEach(([field, message]) => {
      const slot = document.querySelector(`[data-err="${field}"]`);
      if (slot) {
        slot.textContent = message;
        const fieldWrap = slot.closest('.field');
        if (fieldWrap) fieldWrap.classList.add('has-error');
        if (!first) first = fieldWrap || slot;
      }
    });
    if (errors.form) {
      const banner = $('#formError');
      if (banner) banner.textContent = errors.form;
    } else {
      const banner = $('#formError');
      if (banner) banner.textContent = 'Please fix the highlighted fields and submit again.';
    }
    if (first) {
      const y = first.getBoundingClientRect().top + window.scrollY - 120;
      window.scrollTo({ top: y, behavior: 'smooth' });
      const input = first.querySelector('input, textarea');
      if (input) input.focus({ preventScroll: true });
    }
  }

  function initForm() {
    const form = $('#regForm');
    if (!form) return;
    const btn = $('#submitBtn');
    const label = btn.querySelector('.btn-label');

    // Live-clear an error as soon as the field is edited.
    form.addEventListener('input', (e) => {
      const field = e.target.closest('.field');
      if (!field) return;
      field.classList.remove('has-error');
      const name = e.target.name;
      const slot = document.querySelector(`[data-err="${name}"]`);
      if (slot) slot.textContent = '';
      if (name === 'licenceConfirmed') {
        const slot2 = document.querySelector('[data-err="licenceConfirmed"]');
        if (slot2) slot2.textContent = '';
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearErrors();
      const values = collect();
      const errors = validate(values);
      if (Object.keys(errors).length) {
        showErrors(errors);
        toast('Some details need a second look.', 'error');
        return;
      }

      btn.classList.add('is-loading');
      btn.disabled = true;
      label.textContent = 'Submitting…';

      try {
        const res = await fetch('/api/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(values),
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          if (data.errors) showErrors(data.errors);
          else {
            const banner = $('#formError');
            if (banner) banner.textContent = data.message || 'Registration failed. Please try again.';
          }
          toast(data.message || 'Registration failed. Please try again.', 'error');
          return;
        }

        form.reset();
        openConfirmation(data.registration);
        refreshCount();
      } catch (error) {
        const banner = $('#formError');
        if (banner) banner.textContent = 'Network problem — please check your connection and try again.';
        toast('Network problem. Please try again.', 'error');
      } finally {
        btn.classList.remove('is-loading');
        btn.disabled = false;
        label.textContent = 'Submit registration';
      }
    });
  }

  /* ------------------------------------------------------------------
     Confirmation modal
     ------------------------------------------------------------------ */
  let lastFocused = null;

  function openConfirmation(reg) {
    state.lastRegistration = reg;
    $('#passId').textContent = reg.regId;
    $('#passName').textContent = reg.fullName;
    $('#passBike').textContent = reg.bike;
    $('#passSize').textContent = reg.tshirtSize;
    $('#passCity').textContent = reg.city;
    $('#passMobile').textContent = reg.mobile;
    $('#passEvent').textContent = state.event ? state.event.eventName : 'Whitefield Bike Rally 2026';

    const qr = $('#passQr');
    qr.src = `/api/qr/${encodeURIComponent(reg.regId)}`;
    qr.alt = `QR code for registration ${reg.regId}`;
    qr.hidden = false;

    const link = $('#passLink');
    link.href = reg.ticketUrl || `/ticket/${reg.regId}`;
    link.removeAttribute('target');

    const share = $('#shareWa');
    const absolute = `${window.location.origin}${reg.ticketUrl || `/ticket/${reg.regId}`}`;
    const message = `I'm registered for ${$('#passEvent').textContent}! Registration ID: ${reg.regId}. Pass: ${absolute}`;
    const number = state.event ? state.event.whatsappNumber : '';
    if (waLink(number, message)) {
      share.href = waLink(number, message);
      share.hidden = false;
    } else {
      const waHref = `https://wa.me/?text=${encodeURIComponent(message)}`;
      share.href = waHref;
      share.hidden = false;
      share.title = 'Share to any WhatsApp chat';
    }

    const modal = $('#confirmModal');
    lastFocused = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(() => $('.modal-close', modal).focus(), 40);
    toast('Registration confirmed — your rider pass is ready.');
  }

  function closeConfirmation() {
    const modal = $('#confirmModal');
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocused) lastFocused.focus();
  }

  function initModal() {
    const modal = $('#confirmModal');
    if (!modal) return;
    $$('[data-close-modal]', modal).forEach((el) => el.addEventListener('click', closeConfirmation));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.hidden) closeConfirmation();
      if (e.key === 'Tab' && !modal.hidden) {
        const focusables = $$('button, a[href], input, [tabindex]:not([tabindex="-1"])', modal)
          .filter((el) => !el.hidden);
        if (!focusables.length) return;
        const firstEl = focusables[0];
        const lastEl = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault(); lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault(); firstEl.focus();
        }
      }
    });
  }

  /* ------------------------------------------------------------------
     Gallery lightbox
     ------------------------------------------------------------------ */
  function initGallery() {
    const shots = $$('.shot');
    if (!shots.length) return;
    state.gallery = shots.map((fig) => ({
      src: fig.dataset.src || $('img', fig).src,
      caption: fig.dataset.caption || $('figcaption', fig).textContent,
      alt: $('img', fig).alt,
    }));

    const box = $('#lightbox');
    const img = $('#lbImg');
    const cap = $('#lbCaption');

    const render = () => {
      const item = state.gallery[state.galleryIndex];
      img.src = item.src;
      img.alt = item.alt || item.caption;
      cap.textContent = `${item.caption} · ${state.galleryIndex + 1}/${state.gallery.length}`;
    };

    const open = (index) => {
      state.galleryIndex = index;
      render();
      box.hidden = false;
      document.body.style.overflow = 'hidden';
    };
    const close = () => {
      box.hidden = true;
      document.body.style.overflow = '';
    };
    const step = (dir) => {
      state.galleryIndex = (state.galleryIndex + dir + state.gallery.length) % state.gallery.length;
      render();
    };

    shots.forEach((shot, i) => {
      shot.tabIndex = 0;
      shot.setAttribute('role', 'button');
      shot.setAttribute('aria-label', `View photo: ${$('figcaption', shot).textContent}`);
      shot.addEventListener('click', () => open(i));
      shot.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i); }
      });
    });

    $('#lbClose').addEventListener('click', close);
    $('#lbPrev').addEventListener('click', () => step(-1));
    $('#lbNext').addEventListener('click', () => step(1));
    box.addEventListener('click', (e) => { if (e.target === box) close(); });
    document.addEventListener('keydown', (e) => {
      if (box.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });
  }

  /* ------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    const year = $('#year');
    if (year) year.textContent = String(new Date().getFullYear());

    initNav();
    initReveal();
    initForm();
    initModal();
    initGallery();
    loadEvent();
  });
})();
