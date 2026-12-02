// Syncs offline event logs with Google Apps Script and updates header status icon
import { state, saveState, parseJsonSafe } from './storage.js';
import { icons, makeHeaderIcon } from './ui.js';
function getStatusMap() {
  return {
    'This device only': [icons.device, 'Saved on this device only'],
    'Offline, saved here': [icons.offline, 'Offline, saved on this device'],
    'Syncing…': [icons.sync, 'Syncing'],
    Synced: [icons.cloudOk, 'Synced']
  };
}

export function setSyncStatus(label) {
  const statusMap = getStatusMap();
  const [svgPath, titleText] = statusMap[label] || [icons.cloudOk, label];
  const el = document.querySelector('#sync-status');
  if (!el) return;
  el.innerHTML = makeHeaderIcon(svgPath);
  const svg = el.firstElementChild;
  if (svg) svg.classList.toggle('spin', label === 'Syncing…');
  el.title = titleText;
  el.setAttribute('aria-label', titleText);
}

export async function syncData(shouldRerenderFn) {
  if (!state.url) {
    setSyncStatus('This device only');
    return;
  }
  if (!navigator.onLine) {
    setSyncStatus('Offline, saved here');
    return;
  }

  setSyncStatus('Syncing…');
  try {
    const pendingEvents = state.ev.filter((e) => state.pend.includes(e.id));
    if (pendingEvents.length) {
      await fetch(state.url, {
        method: 'POST',
        body: JSON.stringify(pendingEvents)
      });
    }

    const sep = state.url.includes('?') ? '&' : '?';
    const res = await fetch(`${state.url}${sep}after=${state.rows || 0}`);
    const payload = await res.json();
    const remoteEvents = Array.isArray(payload) ? payload : payload.ev || [];
    const existingIds = new Set(state.ev.map((e) => e.id));

    if (!Array.isArray(payload) && typeof payload.n === 'number') {
      state.rows = payload.n < (state.rows || 0) ? 0 : payload.n;
    }

    remoteEvents.forEach((ev) => {
      if (!existingIds.has(ev.id)) {
        state.ev.push(ev);
      }
    });

    state.pend = state.pend.filter((id) => !pendingEvents.some((p) => p.id === id));
    saveState();
    setSyncStatus('Synced');

    const active = document.activeElement;
    const typingInField = active && active.matches('input, select, textarea');
    if (!typingInField && typeof shouldRerenderFn === 'function') {
      shouldRerenderFn();
    }
  } catch {
    setSyncStatus('Offline, saved here');
  }
}

export function saveSetupConfig(renderFn, syncFn, toastFn) {
  const nameInput = document.querySelector('#setup-name');
  const urlInput = document.querySelector('#setup-url');
  state.user = nameInput ? nameInput.value.trim() : '';
  state.url = urlInput ? urlInput.value.trim() : '';
  if (!state.user) {
    toastFn('Enter your name');
    return;
  }
  saveState();
  renderFn();
  syncFn();
}

export function saveCustomLists(renderFn, syncFn, toastFn) {
  const current = parseJsonSafe(JSON.stringify(DEFAULT_LISTS_PLACEHOLDER()));
  void current;
}

function DEFAULT_LISTS_PLACEHOLDER() {
  return {};
}