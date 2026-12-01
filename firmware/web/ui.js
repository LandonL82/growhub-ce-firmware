/* Local, dependency-free UI. Device commands retain the existing settings API. */
(() => {
  'use strict';
  const root = document.documentElement;
  const readPreference = key => { try { return localStorage.getItem(key); } catch (_) { return null; } };
  const savePreference = (key, value) => { try { localStorage.setItem(key, value); } catch (_) {} };
  let appearance = readPreference('growhub-appearance') || 'auto';
  const applyTheme = () => {
    const hour = new Date().getHours();
    root.dataset.theme = appearance === 'auto' ? (hour >= 7 && hour < 19 ? 'light' : 'dark') : appearance;
  };
  applyTheme();
  setInterval(applyTheme, 60000);
  root.classList.add('js');
  const themeSelect = document.getElementById('appearance');
  if (themeSelect) {
    themeSelect.value = appearance;
    themeSelect.addEventListener('change', () => { appearance = themeSelect.value; savePreference('growhub-appearance', appearance); applyTheme(); });
  }
  const heading = document.querySelector('.device-title h1');
  if (heading) document.title = heading.textContent + ' | Growhub';
  const tabs = [...document.querySelectorAll('[data-web-page]')];
  const panels = [...document.querySelectorAll('[data-web-panel]')];
  function showPage(page) {
    if (!panels.some(panel => panel.dataset.webPanel === page)) page = 'controls';
    tabs.forEach(tab => { tab.setAttribute('role', 'tab'); tab.setAttribute('aria-selected', String(tab.dataset.webPage === page)); });
    panels.forEach(panel => { panel.setAttribute('role', 'tabpanel'); panel.hidden = panel.dataset.webPanel !== page; });
    return page;
  }
  function followHash() {
    const hash = location.hash.slice(1);
    if (['controls', 'schedules', 'settings'].includes(hash)) { showPage(hash); return; }
    const target = hash && document.getElementById(hash);
    if (target && target.closest('[data-web-panel]')) {
      showPage(target.closest('[data-web-panel]').dataset.webPanel);
      if (target.tagName === 'DETAILS') target.open = true;
      target.scrollIntoView({block: 'start'});
    } else showPage('controls');
  }
  if (panels.length) {
    document.querySelector('.tabs').setAttribute('role', 'tablist');
    tabs.forEach(tab => tab.addEventListener('click', event => {
      event.preventDefault();
      const page = showPage(tab.dataset.webPage);
      history.replaceState(null, '', '#' + page);
    }));
    window.addEventListener('hashchange', followHash);
    followHash();
    document.querySelectorAll("form[action='/save']").forEach(form => {
      // Remember the page after normal form redirects. No saved form data or credentials.
      form.addEventListener('submit', () => { try { sessionStorage.setItem('growhub-return-page', location.hash); } catch (_) {} });
    });
    try {
      const previous = sessionStorage.getItem('growhub-return-page');
      sessionStorage.removeItem('growhub-return-page');
      if (!location.hash && previous) { history.replaceState(null, '', previous); followHash(); }
    } catch (_) {}
  }
  const info = document.getElementById('device-info');
  const infoButton = document.getElementById('device-info-button');
  if (info && infoButton) infoButton.addEventListener('click', () => { info.hidden = !info.hidden; infoButton.setAttribute('aria-expanded', String(!info.hidden)); });
  const dialog = document.getElementById('rename-dialog');
  if (dialog) {
    const field = dialog.querySelector('input[type=text]');
    document.querySelectorAll('[data-rename-field]').forEach(button => button.addEventListener('click', () => {
      field.name = button.dataset.renameField;
      field.value = button.dataset.renameValue || '';
      dialog.querySelector('h2').textContent = field.name === 'dev_name' ? 'Growhub name' : 'Outlet name';
      dialog.showModal(); field.focus();
    }));
    dialog.querySelector('[data-cancel]').addEventListener('click', () => dialog.close());
  }
  const notice = document.getElementById('request-status');
  const message = (text, error = false) => { if (notice) { notice.textContent = text; notice.classList.toggle('error', error); notice.setAttribute('role', error ? 'alert' : 'status'); } };
  const text = (id, value) => { const element = document.getElementById(id); if (element) element.textContent = value; };
  const identity = document.querySelector('[data-device-id]')?.dataset.deviceId;
  let busy = false, revision = 0, lastStatus;
  function renderStatus(data) {
    lastStatus = data;
    if (heading && typeof data.name === 'string' && data.name) {
      const previousName = heading.textContent;
      heading.textContent = data.name;
      document.title = data.name + ' | Growhub';
      const rename = document.querySelector('[data-rename-field=dev_name]');
      if (rename) rename.dataset.renameValue = data.name;
      // Follow external renames without replacing an in-progress settings edit.
      const nameInput = document.querySelector('#device-time input[name=dev_name]');
      if (nameInput && document.activeElement !== nameInput && nameInput.value === previousName) nameInput.value = data.name;
    }
    const valid = data.temp_valid === true;
    text('reading-temp', valid ? Number(data.temp).toFixed(1) + '°' + data.unit : 'Unavailable');
    text('reading-rh', valid ? Math.round(data.rh) + '%' : 'Unavailable');
    ['reading-temp', 'reading-rh'].forEach(id => document.getElementById(id)?.classList.toggle('unavailable', !valid));
    text('reading-light', data.light == null ? 'Unavailable' : data.light);
    text('st-time', data.time || 'Not set');
    text('device-rssi', data.wifi ? data.rssi + ' dBm' : 'Not connected');
    text('device-uptime', Math.floor(data.uptime_s / 3600) + 'h ' + Math.floor(data.uptime_s % 3600 / 60) + 'm');
    text('device-ap', data.ap_active ? 'Available' : 'Off');
    const wifi = document.getElementById('wifi-state');
    if (wifi) { wifi.classList.toggle('offline', !data.wifi); wifi.setAttribute('aria-label', data.wifi ? 'Wi-Fi connected' : 'Wi-Fi disconnected'); }
    const warnings = document.getElementById('controller-warnings');
    if (warnings) {
      warnings.replaceChildren();
      [data.time_warning, data.sensor_warning, data.recovery_mode ? 'Setup network active for Wi-Fi recovery.' : ''].filter(Boolean).forEach(warning => {
        const p = document.createElement('p'); p.className = 'warning'; p.textContent = warning; warnings.append(p);
      });
    }
    if (Array.isArray(data.outlet_status)) data.outlet_status.forEach(outlet => {
      const row = document.getElementById('outlet-' + outlet.id);
      if (!row) return;
      const on = !!data.relays?.['o' + outlet.id];
      const manual = outlet.mode === 'manual';
      const power = row.querySelector('.power');
      power.setAttribute('aria-checked', String(on)); power.value = on ? 'off' : 'on'; power.disabled = busy || !manual;
      row.querySelector('.outlet-plug').classList.toggle('is-on', on);
      text('state-o' + outlet.id, on ? 'On' : 'Off');
      text('sum-o' + outlet.id, outlet.summary || (manual ? 'Manual control' : 'Follows saved schedule'));
      row.querySelectorAll('[name=outlet_mode]').forEach(button => { button.setAttribute('aria-pressed', String(button.value === outlet.mode)); button.disabled = busy; });
    });
    if (data.relays) { const count = Object.values(data.relays).filter(Boolean).length; text('outlet-count', count + ' on · ' + (4 - count) + ' off'); }
  }
  async function refresh() {
    const current = revision;
    const response = await fetch('/status', {cache: 'no-store'});
    if (!response.ok) throw Error('Unable to read controller status');
    const status = await response.json();
    if (status.mac !== identity) throw Error('Controller identity changed. Reload this page.');
    if (current === revision) {
      document.getElementById('wifi-state')?.classList.remove('error');
      renderStatus(status);
    }
  }
  document.querySelectorAll('.outlet-command').forEach(form => form.addEventListener('submit', async event => {
    if (!identity || !event.submitter) return; // Normal form submission remains a fallback.
    event.preventDefault(); if (busy) return;
    const params = new URLSearchParams(new FormData(form));
    params.set(event.submitter.name, event.submitter.value);
    busy = true; revision++;
    document.querySelectorAll('.outlet-command button').forEach(button => button.disabled = true);
    message('Saving…');
    try {
      const response = await fetch('/api/v1/settings', {method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded', 'X-Growhub-ID': identity}, body: params.toString()});
      if (!response.ok) throw Error('Controller did not accept the change');
      const ack = await response.json();
      if (!ack.accepted) throw Error('Controller did not confirm the change');
      await refresh(); message('Saved');
    } catch (error) {
      document.getElementById('wifi-state')?.classList.add('error');
      message(error.message + '. Refresh to confirm the outlet state.', true);
    }
    finally {
      busy = false;
      document.querySelectorAll('.outlet-command button').forEach(button => button.disabled = false);
      if (lastStatus) renderStatus(lastStatus);
      else document.querySelectorAll('.outlet-command').forEach(row => {
        row.querySelector('.power').disabled = row.querySelector('[name=outlet_mode][value=manual]').getAttribute('aria-pressed') !== 'true';
      });
    }
  }));
  if (identity && panels.length) setInterval(() => {
    if (busy || document.hidden) return;
    refresh().catch(() => { document.getElementById('wifi-state')?.classList.add('error'); message('Cannot refresh the controller. Check the connection.', true); });
  }, 10000);
})();
