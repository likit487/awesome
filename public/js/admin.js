/* ============================================================
   Admin dashboard behaviour — Whitefield Bike Rally 2026
   ============================================================ */
(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const view = {
    page: 1,
    pageSize: 15,
    search: '',
    size: '',
    sort: 'newest',
    totalPages: 1,
    deleteTarget: null,
  };

  /* ------------------------------ helpers ------------------------------ */
  function toast(message, type = 'info') {
    const el = $('#toast');
    el.textContent = message;
    el.classList.toggle('is-error', type === 'error');
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('is-visible'));
    clearTimeout(toast._t);
    toast._t = setTimeout(() => {
      el.classList.remove('is-visible');
      setTimeout(() => { el.hidden = true; }, 280);
    }, 3800);
  }

  async function api(path, options = {}) {
    const headers = { Accept: 'application/json', ...(options.headers || {}) };
    if (options.body) headers['Content-Type'] = 'application/json';
    if (options.method && options.method !== 'GET') headers['X-WBR-CSRF'] = '1';
    const res = await fetch(path, { ...options, headers, credentials: 'same-origin' });
    if (res.status === 401) {
      showLogin();
      throw new Error('Session expired. Please sign in again.');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = new Error(data.message || 'Request failed.');
      error.data = data;
      throw error;
    }
    return data;
  }

  function initials(name) {
    return String(name || '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');
  }

  function fmtDate(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true,
    });
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function svgIcon(id) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `#${id}`);
    svg.appendChild(use);
    return svg;
  }

  /* ------------------------------ auth ------------------------------ */
  function showLogin() {
    $('#loginView').hidden = false;
    $('#adminShell').hidden = true;
    setTimeout(() => $('#username') && $('#username').focus(), 60);
  }

  function showDashboard() {
    $('#loginView').hidden = true;
    $('#adminShell').hidden = false;
  }

  async function initAuth() {
    try {
      const data = await api('/api/admin/me');
      if (data.ok) {
        showDashboard();
        loadRegistrations();
        loadSettings();
      } else {
        showLogin();
      }
    } catch (error) {
      showLogin();
    }
  }

  function initLogin() {
    const form = $('#loginForm');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('#loginBtn');
      const label = btn.querySelector('.btn-label');
      const error = $('#loginError');
      error.textContent = '';
      btn.classList.add('is-loading');
      btn.disabled = true;
      label.textContent = 'Signing in…';
      try {
        await api('/api/admin/login', {
          method: 'POST',
          body: JSON.stringify({
            username: $('#username').value.trim(),
            password: $('#password').value,
          }),
        });
        form.reset();
        showDashboard();
        loadRegistrations();
        loadSettings();
        toast('Signed in. Welcome back.');
      } catch (err) {
        error.textContent = err.message;
      } finally {
        btn.classList.remove('is-loading');
        btn.disabled = false;
        label.textContent = 'Sign in';
      }
    });
  }

  async function initLogout() {
    $('#logoutBtn').addEventListener('click', async () => {
      try { await api('/api/admin/logout', { method: 'POST' }); } catch (error) { /* ignore */ }
      showLogin();
      toast('Signed out.');
    });
  }

  /* ------------------------------ tabs ------------------------------ */
  function initTabs() {
    $$('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        $$('.tab').forEach((t) => t.classList.toggle('is-active', t === tab));
        const target = tab.dataset.tab;
        $('#view-registrations').hidden = target !== 'registrations';
        $('#view-settings').hidden = target !== 'settings';
        if (target === 'settings') loadSettings();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  /* ------------------------------ registrations ------------------------------ */
  function renderStats(stats) {
    $('#statTotal').textContent = stats.total;
    $('#statTotalSub').textContent = stats.total === 1 ? 'rider registered' : 'riders registered';
    $('#statWeek').textContent = stats.last7;
    const city = stats.cities && stats.cities[0];
    $('#statCity').textContent = city ? city.city : '—';
    $('#statCitySub').textContent = city ? `${city.count} rider${city.count === 1 ? '' : 's'}` : 'no data yet';
    const sizes = (stats.sizes || []).slice(0, 3).map((s) => `${s.size} ${s.count}`).join(' · ');
    $('#statSizes').textContent = sizes || '—';
  }

  function buildRow(row) {
    const tr = document.createElement('tr');

    // Rider
    const tdRider = el('td', 'cell-rider');
    const wrap = el('div', 'rider-cell');
    wrap.appendChild(el('span', 'avatar', initials(row.fullName)));
    const info = el('div');
    info.appendChild(el('div', 'rider-name', row.fullName));
    info.appendChild(el('div', 'rider-sub', `${row.age} yrs · ${row.city}`));
    wrap.appendChild(info);
    tdRider.appendChild(wrap);

    // Reg id
    const tdId = el('td');
    tdId.dataset.label = 'Registration ID';
    const idWrap = el('div');
    idWrap.appendChild(el('span', 'mono', row.regId));
    if (!row.licenceConfirmed) {
      const flag = el('span', 'chip', 'licence?');
      flag.style.marginLeft = '8px';
      flag.style.borderColor = 'rgba(225,29,46,.5)';
      idWrap.appendChild(flag);
    }
    tdId.appendChild(idWrap);

    // Bike
    const tdBike = el('td', 'cell-bike');
    tdBike.dataset.label = 'Bike';
    tdBike.textContent = row.bike;

    // Size
    const tdSize = el('td');
    tdSize.dataset.label = 'T-shirt';
    tdSize.appendChild(el('span', 'chip', row.tshirtSize));

    // Contact
    const tdContact = el('td', 'cell-contact');
    tdContact.dataset.label = 'Contact';
    const c1 = el('div', '', row.mobile);
    const c2 = el('div', 'cell-sub', row.email);
    tdContact.append(c1, c2);

    // Emergency
    const tdEm = el('td', 'cell-emergency');
    tdEm.dataset.label = 'Emergency';
    tdEm.appendChild(el('div', '', row.emergencyName));
    tdEm.appendChild(el('div', 'cell-sub', row.emergencyPhone));

    // Date
    const tdDate = el('td');
    tdDate.dataset.label = 'Registered';
    tdDate.appendChild(el('div', 'cell-sub', fmtDate(row.createdAt)));

    // Actions
    const tdActions = el('td', 'td-actions cell-actions');
    const passLink = el('a', 'icon-btn');
    passLink.href = `/ticket/${row.regId}`;
    passLink.target = '_blank';
    passLink.rel = 'noopener';
    passLink.title = 'Open rider pass';
    passLink.setAttribute('aria-label', `Open pass for ${row.fullName}`);
    const ticketSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ticketSvg.setAttribute('viewBox', '0 0 24 24');
    const ticketPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    ticketPath.setAttribute('d', 'M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V7Z');
    ticketPath.setAttribute('fill', 'none');
    ticketPath.setAttribute('stroke', 'currentColor');
    ticketPath.setAttribute('stroke-width', '1.6');
    ticketSvg.appendChild(ticketPath);
    passLink.appendChild(ticketSvg);

    const delBtn = el('button', 'icon-btn danger');
    delBtn.type = 'button';
    delBtn.title = 'Delete registration';
    delBtn.setAttribute('aria-label', `Delete registration for ${row.fullName}`);
    delBtn.appendChild(svgIcon('i-trash'));
    delBtn.addEventListener('click', () => openDelete(row));

    tdActions.append(passLink, delBtn);

    tr.append(tdRider, tdId, tdBike, tdSize, tdContact, tdEm, tdDate, tdActions);
    return tr;
  }

  async function loadRegistrations() {
    const params = new URLSearchParams({
      page: String(view.page),
      pageSize: String(view.pageSize),
      sort: view.sort,
    });
    if (view.search) params.set('search', view.search);
    if (view.size) params.set('size', view.size);

    const body = $('#regBody');
    body.style.opacity = '0.45';
    try {
      const data = await api(`/api/admin/registrations?${params.toString()}`);
      view.page = data.page;
      view.totalPages = data.totalPages;

      body.innerHTML = '';
      data.rows.forEach((row) => body.appendChild(buildRow(row)));
      $('#tableEmpty').hidden = data.rows.length > 0;

      renderStats(data.stats);

      const from = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
      const to = Math.min(data.page * data.pageSize, data.total);
      $('#pageInfo').textContent = `Showing ${from}–${to} of ${data.total} registration${data.total === 1 ? '' : 's'}`;
      $('#prevPage').disabled = data.page <= 1;
      $('#nextPage').disabled = data.page >= data.totalPages;

      const exportUrl = `/api/admin/export.csv?sort=${encodeURIComponent(view.sort)}`;
      $('#exportBtn').href = exportUrl;
    } catch (error) {
      toast(error.message || 'Could not load registrations.', 'error');
    } finally {
      body.style.opacity = '';
    }
  }

  function initFilters() {
    let timer = null;
    $('#searchInput').addEventListener('input', (e) => {
      clearTimeout(timer);
      const value = e.target.value.trim();
      timer = setTimeout(() => {
        view.search = value;
        view.page = 1;
        loadRegistrations();
      }, 320);
    });
    $('#sizeFilter').addEventListener('change', (e) => {
      view.size = e.target.value;
      view.page = 1;
      loadRegistrations();
    });
    $('#sortSelect').addEventListener('change', (e) => {
      view.sort = e.target.value;
      view.page = 1;
      loadRegistrations();
    });
    $('#prevPage').addEventListener('click', () => {
      if (view.page > 1) { view.page -= 1; loadRegistrations(); }
    });
    $('#nextPage').addEventListener('click', () => {
      if (view.page < view.totalPages) { view.page += 1; loadRegistrations(); }
    });
    $('#refreshBtn').addEventListener('click', () => {
      loadRegistrations();
      toast('Registrations refreshed.');
    });
  }

  /* ------------------------------ delete ------------------------------ */
  function openDelete(row) {
    view.deleteTarget = row;
    $('#delName').textContent = `${row.fullName} · ${row.regId}`;
    $('#deleteModal').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeDelete() {
    $('#deleteModal').hidden = true;
    document.body.style.overflow = '';
    view.deleteTarget = null;
  }

  function initDelete() {
    $$('[data-close-del]').forEach((btn) => btn.addEventListener('click', closeDelete));
    $('#confirmDelete').addEventListener('click', async () => {
      if (!view.deleteTarget) return;
      const target = view.deleteTarget;
      try {
        await api(`/api/admin/registrations/${target.id}`, { method: 'DELETE' });
        closeDelete();
        loadRegistrations();
        toast(`Removed ${target.fullName}.`);
      } catch (error) {
        toast(error.message || 'Delete failed.', 'error');
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('#deleteModal').hidden) closeDelete();
    });
  }

  /* ------------------------------ settings ------------------------------ */
  const SETTING_FIELDS = [
    'eventName', 'shortName', 'tagline', 'intro', 'dateLabel', 'startTime', 'venue', 'venueDetail',
    'meetingPoint', 'entryFeeLabel', 'routeTitle', 'routeDistance', 'routeSummary', 'mapsQuery',
    'mapsLink', 'organizerName', 'organizerRole', 'phone', 'email', 'whatsappNumber',
    'whatsappMessage', 'minAge', 'registrationNote',
  ];

  let currentSettings = null;

  function addScheduleRow(item = { time: '', title: '', detail: '' }) {
    const row = el('div', 'sched-row');
    const time = el('input');
    time.placeholder = 'Time (TBA)';
    time.value = item.time || '';
    const title = el('input');
    title.placeholder = 'Activity title';
    title.value = item.title || '';
    const detail = el('input');
    detail.placeholder = 'Short description';
    detail.value = item.detail || '';
    const remove = el('button', 'icon-btn danger');
    remove.type = 'button';
    remove.title = 'Remove row';
    remove.setAttribute('aria-label', 'Remove schedule row');
    remove.appendChild(svgIcon('i-close'));
    remove.addEventListener('click', () => row.remove());
    row.append(time, title, detail, remove);
    row.dataset.role = 'sched';
    $('#scheduleEditor').appendChild(row);
  }

  function renderSchedule(list) {
    const host = $('#scheduleEditor');
    host.innerHTML = '';
    (Array.isArray(list) ? list : []).forEach((item) => addScheduleRow(item));
  }

  async function loadSettings() {
    try {
      const data = await api('/api/admin/settings');
      currentSettings = data.settings;
      SETTING_FIELDS.forEach((key) => {
        const input = document.getElementById(`s-${key}`);
        if (input) input.value = data.settings[key] ?? '';
      });
      $('#s-socialIg').value = (data.settings.socials && data.settings.socials.instagram) || '';
      $('#s-socialFb').value = (data.settings.socials && data.settings.socials.facebook) || '';
      $('#s-socialYt').value = (data.settings.socials && data.settings.socials.youtube) || '';
      $('#s-registrationOpen').checked = Boolean(data.settings.registrationOpen);
      renderSchedule(data.settings.schedule);
    } catch (error) {
      toast(error.message || 'Could not load settings.', 'error');
    }
  }

  function initSettings() {
    $('#addScheduleRow').addEventListener('click', () => addScheduleRow());

    $('#settingsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = $('#settingsStatus');
      status.textContent = '';
      status.classList.remove('is-error');

      const payload = {};
      SETTING_FIELDS.forEach((key) => {
        const input = document.getElementById(`s-${key}`);
        if (input) payload[key] = key === 'minAge' ? Number(input.value) : input.value.trim();
      });
      payload.socials = {
        instagram: $('#s-socialIg').value.trim(),
        facebook: $('#s-socialFb').value.trim(),
        youtube: $('#s-socialYt').value.trim(),
      };
      payload.registrationOpen = $('#s-registrationOpen').checked;
      payload.schedule = $$('.sched-row').map((row) => {
        const [time, title, detail] = $$('input', row);
        return { time: time.value.trim(), title: title.value.trim(), detail: detail.value.trim() };
      }).filter((item) => item.title);

      const btn = $('#saveSettings');
      btn.disabled = true;
      btn.textContent = 'Saving…';
      try {
        const data = await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify(payload) });
        currentSettings = data.settings;
        status.textContent = 'Saved — the public site is updated.';
        toast('Event settings saved.');
      } catch (error) {
        status.textContent = error.message || 'Save failed.';
        status.classList.add('is-error');
        toast(error.message || 'Save failed.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Save changes';
      }
    });
  }

  /* ------------------------------ boot ------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    initAuth();
    initLogin();
    initLogout();
    initTabs();
    initFilters();
    initDelete();
    initSettings();
  });
})();
