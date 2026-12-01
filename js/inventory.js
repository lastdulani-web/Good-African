// Apparel inventory grouping, photos, stock adjustments, and CRUD actions
import {
  state,
  uiState,
  calculateInventory,
  formatItemLabel,
  recordEvent
} from './storage.js';
import { formatRand, escapeHtml, icons } from './ui.js';

export function normalizeText(text) {
  return String(text || '').toLowerCase().replace(/[^a-z]/g, '');
}

export function isSameCategory(a, b) {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  return na === nb || `${na}s` === nb || `${na}es` === nb || `${nb}s` === na || `${nb}es` === na;
}

export function groupItemsByType(itemsList, preferredOrder) {
  const groups = {};
  preferredOrder.forEach((cat) => {
    groups[cat] = [];
  });

  itemsList.forEach((item) => {
    const matched = preferredOrder.find((cat) => isSameCategory(cat, item.t)) || item.t || 'Other';
    if (!groups[matched]) groups[matched] = [];
    groups[matched].push(item);
  });

  return Object.entries(groups).filter(([, list]) => list.length > 0);
}

export function renderStockRow(item) {
  const lowClass = item.qty <= 2 ? 'low' : '';
  const thumbContent = item.pic
    ? `<img src="${item.pic}" alt="${escapeHtml(item.name)}">`
    : icons.camera;

  return `
    <div class="li">
      <span style="display:flex;align-items:center;gap:12px;min-width:0">
        <button class="thumb-btn" type="button" data-key="${escapeHtml(item.key)}" data-action="pick-pic" aria-label="Item photo">
          ${thumbContent}
        </button>
        <span>
          ${escapeHtml(item.name)}
          <small class="${lowClass}">${item.qty} in stock, cost ${formatRand(item.cost)}, sells ${formatRand(item.price)}</small>
        </span>
      </span>
      <span style="white-space:nowrap">
        <button class="action-icon" type="button" data-key="${escapeHtml(item.key)}" data-action="edit-item" aria-label="Edit item">${icons.pen}</button>
        <button class="action-icon danger" type="button" data-key="${escapeHtml(item.key)}" data-action="delete-item" aria-label="Delete item">${icons.bin}</button>
        <button class="action-icon" type="button" data-key="${escapeHtml(item.key)}" data-action="restock-item" aria-label="Restock item">${icons.restock}</button>
      </span>
    </div>
  `;
}

export function pickItemPhoto(itemKey, renderFn, syncFn, toastFn) {
  const fileInput = document.querySelector('#photo-input');
  if (!fileInput) return;
  fileInput.value = '';
  fileInput.onchange = () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      const size = Math.min(img.width, img.height);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 96, 96);
      ctx.drawImage(img, (img.width - size) / 2, (img.height - size) / 2, size, size, 0, 0, 96, 96);
      URL.revokeObjectURL(objectUrl);
      recordEvent('pic', itemKey, '', '', '', canvas.toDataURL('image/jpeg', 0.7), renderFn, syncFn);
      toastFn('Photo saved');
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      toastFn('Could not read that photo');
    };

    img.src = objectUrl;
  };
  fileInput.click();
}

export function saveInventoryItem(renderFn, syncFn, toastFn) {
  const n = document.querySelector('#item-name').value.trim();
  const t = document.querySelector('#item-type').value;
  const s = document.querySelector('#item-size').value;
  const c = document.querySelector('#item-colour').value;
  const cost = +document.querySelector('#item-cost').value;
  const price = +document.querySelector('#item-price').value;
  const qty = +document.querySelector('#item-qty').value || 0;

  if (!(n || t) || !(price > 0) || !(cost >= 0)) {
    toastFn('Enter a name or type, a cost, and a selling price');
    return;
  }

  const metaJson = JSON.stringify({ n, t, s, c });
  uiState.addingItem = false;

  if (uiState.editingItemKey) {
    const key = uiState.editingItemKey;
    const currentQty = calculateInventory()[key].qty;
    uiState.editingItemKey = null;
    recordEvent('iedit', key, '', cost, price, metaJson, renderFn, syncFn);
    if (qty !== currentQty) {
      recordEvent('restock', key, qty - currentQty, '', '', '', renderFn, syncFn);
    }
    toastFn('Item updated');
  } else {
    recordEvent('item', formatItemLabel({ n, t, s, c }), qty, cost, price, metaJson, renderFn, syncFn);
    toastFn('Item saved');
  }
  void state;
}

export function deleteInventoryItem(key, renderFn, syncFn, toastFn) {
  const item = calculateInventory()[key];
  if (!item) return;
  if (confirm(`Delete ${item.name}? Past sales are kept.`)) {
    if (uiState.editingItemKey === key) uiState.editingItemKey = null;
    recordEvent('idel', key, '', '', '', '', renderFn, syncFn);
    toastFn('Item deleted');
  }
}

export function restockInventoryItem(key, renderFn, syncFn, toastFn) {
  const item = calculateInventory()[key];
  if (!item) return;
  const addedQty = +prompt(`How many ${item.name} came in?`);
  if (addedQty > 0) {
    recordEvent('restock', key, addedQty, '', '', '', renderFn, syncFn);
    toastFn('Stock updated');
  }
}