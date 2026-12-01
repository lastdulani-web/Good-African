// State persistence, event log helpers, and calculated inventory/client/cost/debt views

const STORAGE_KEY = 'good_african_state_v1';

export const DEFAULT_LISTS = {
  type: 'T-shirts,Hoodies,Dresses,Jeans,Shirts,Caps,Socks,Ladies tops,Track pants',
  size: 'XS,S,M,L,XL,XXL,One size',
  colour: 'Black,White',
  inv: '',
  bank: '',
  exp: 'Courier,Packaging,Transport,Other'
};

export const LIST_LABELS = {
  type: 'Item types',
  size: 'Item sizes',
  colour: 'Colours',
  inv: 'Invoice details (address and contact, print at the top)',
  bank: 'Banking details (print under the items on invoices)',
  exp: 'Cost categories'
};

export const RANGE_LABELS = {
  t: 'Today',
  '7': 'Last 7 days',
  m: 'This month',
  a: 'All time'
};

export function parseJsonSafe(raw) {
  try {
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

function loadInitialState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      ev: Array.isArray(parsed.ev) ? parsed.ev : [],
      pend: Array.isArray(parsed.pend) ? parsed.pend : [],
      user: parsed.user || '',
      url: parsed.url || '',
      th: parsed.th || '',
      rows: parsed.rows || 0
    };
  } catch {
    return { ev: [], pend: [], user: '', url: '', th: '', rows: 0 };
  }
}

export const state = loadInitialState();

export const uiState = {
  tab: state.user ? 'sell' : 'setup',
  range: '7',
  editingSetup: false,
  editingOrderId: null,
  addingSale: false,
  addingItem: false,
  editingSaleId: null,
  invoiceOrderId: null,
  editingItemKey: null,
  salesFilter: 'a',
  addingCost: false,
  cart: [],
  addingClient: false,
  editingClientId: null,
  editingCostId: null,
  accordions: {}
};

export function resetTransientUi() {
  uiState.editingOrderId = null;
  uiState.editingSaleId = null;
  uiState.invoiceOrderId = null;
  uiState.editingItemKey = null;
  uiState.editingCostId = null;
  uiState.editingClientId = null;
  uiState.addingSale = false;
  uiState.addingItem = false;
  uiState.addingCost = false;
  uiState.addingClient = false;
  uiState.cart = [];
}

export function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function todayISO() {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
}

export function costTimestamp(costEntry) {
  return new Date((costEntry.d || todayISO()) + 'T00:00:00').getTime();
}

export function formatItemLabel(meta) {
  return [meta.n, meta.t, meta.s, meta.c].filter(Boolean).join(' / ');
}

export function getLists() {
  const lists = {};
  for (const key in DEFAULT_LISTS) {
    lists[key] = DEFAULT_LISTS[key].split(',');
  }
  state.ev
    .filter((e) => e.kind === 'list')
    .sort((a, b) => a.ts - b.ts)
    .forEach((e) => {
      const arr = parseJsonSafe(e.meta);
      if (Array.isArray(arr)) lists[e.item] = arr;
    });
  return lists;
}

export function calculateInventory() {
  const items = {};
  const saleQtyById = {};

  state.ev
    .slice()
    .sort((a, b) => a.ts - b.ts)
    .forEach((e) => {
      const key = e.item;
      const qty = +e.qty || 0;

      if (e.kind === 'item') {
        const meta = parseJsonSafe(e.meta);
        items[key] = {
          ...(items[key] || {}),
          ...meta,
          key,
          name: formatItemLabel(meta),
          cost: +e.cost,
          price: +e.price,
          qty: (items[key] ? items[key].qty : 0) + qty
        };
      } else if (e.kind === 'iedit' && items[key]) {
        const meta = parseJsonSafe(e.meta);
        Object.assign(items[key], meta, {
          name: formatItemLabel(meta),
          cost: +e.cost,
          price: +e.price
        });
      } else if (e.kind === 'idel') {
        delete items[key];
      } else if (e.kind === 'pic' && items[key]) {
        items[key].pic = e.meta;
      } else if (e.kind === 'restock' && items[key]) {
        items[key].qty += qty;
      } else if (e.kind === 'sale') {
        saleQtyById[e.id] = [key, qty];
        if (items[key]) items[key].qty -= qty;
      } else if (e.kind === 'sedit' && saleQtyById[key]) {
        const [itemKey, prevQty] = saleQtyById[key];
        if (items[itemKey]) items[itemKey].qty += prevQty - qty;
        saleQtyById[key] = [itemKey, qty];
      } else if (e.kind === 'sdel' && saleQtyById[key]) {
        const [itemKey, prevQty] = saleQtyById[key];
        if (items[itemKey]) items[itemKey].qty += prevQty;
        delete saleQtyById[key];
      }
    });

  return items;
}

export function getCosts() {
  const map = {};
  state.ev
    .slice()
    .sort((a, b) => a.ts - b.ts)
    .forEach((e) => {
      if (e.kind === 'cost') {
        map[e.id] = { id: e.id, cat: e.item, amt: +e.cost, ...parseJsonSafe(e.meta) };
      } else if (e.kind === 'cedit' && map[e.item]) {
        Object.assign(map[e.item], parseJsonSafe(e.meta), { amt: +e.cost });
      } else if (e.kind === 'cdel') {
        delete map[e.item];
      }
    });
  return Object.values(map);
}

export function getClients() {
  const map = {};
  state.ev
    .slice()
    .sort((a, b) => a.ts - b.ts)
    .forEach((e) => {
      if (e.kind === 'cl') {
        map[e.id] = { id: e.id, name: e.item, ...parseJsonSafe(e.meta) };
      } else if (e.kind === 'cle' && map[e.item]) {
        Object.assign(map[e.item], parseJsonSafe(e.meta));
      } else if (e.kind === 'cld') {
        delete map[e.item];
      }
    });
  return Object.values(map);
}

export function createEvent(kind, item, qty, cost, price, meta = '') {
  const event = {
    id: 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    ts: Date.now(),
    kind,
    user: state.user,
    item,
    qty,
    cost,
    price,
    meta
  };
  state.ev.push(event);
  state.pend.push(event.id);
  return event;
}

export function batchEvents(fn, renderFn, syncFn) {
  fn();
  saveState();
  renderFn();
  syncFn();
}

export function recordEvent(kind, item, qty, cost, price, meta, renderFn, syncFn) {
  const ev = createEvent(kind, item, qty, cost, price, meta);
  saveState();
  renderFn();
  syncFn();
  return ev;
}