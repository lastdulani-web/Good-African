// Custom crisp geometric SVG icons, formatting helpers, views, and event delegation
import {
  state,
  uiState,
  DEFAULT_LISTS,
  LIST_LABELS,
  RANGE_LABELS,
  resetTransientUi,
  saveState,
  todayISO,
  costTimestamp,
  getLists,
  calculateInventory,
  getCosts,
  getClients,
  recordEvent
} from './storage.js';
import { syncData, setSyncStatus } from './sync.js';
import {
  groupItemsByType,
  renderStockRow,
  pickItemPhoto,
  saveInventoryItem,
  deleteInventoryItem,
  restockInventoryItem
} from './inventory.js';
import {
  getOrders,
  getSalesLines,
  getInvoiceNumber,
  renderCartHtml,
  addCartLine,
  submitSale,
  markOrderDelivered,
  recordOrderPayment,
  saveEditedSale,
  deleteSaleOrder
} from './sales.js';
import {
  getClientSummary,
  saveClientRecord,
  deleteClientRecord,
  sendClientWhatsApp
} from './clients.js';
import {
  getRangeStartTimestamp,
  saveCostRecord,
  deleteCostRecord,
  exportExcelReport,
  printPdfReport
} from './reports.js';
import { generateOrderInvoice } from './pdf.js';

function svgIcon(paths, size = 18, strokeWidth = 1.85) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

// Custom minimal editorial icons tailored for Good African
export const icons = {
  pen: svgIcon('<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>'),
  bin: svgIcon('<path d="M4 7h16"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13"/><path d="M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/>'),
  restock: svgIcon('<path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5"/><path d="M12 12v9"/><path d="M16 3.5 8 8"/>'),
  invoice: svgIcon('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/>'),
  chevronDown: svgIcon('<path d="m6 9 6 6 6-6"/>'),
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  moon: '<path d="M12 3a6.364 6.364 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
  cloudOk: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/><path d="m9.5 14 2 2 3.5-3.5"/>',
  offline: '<path d="M22.61 16.95A5 5 0 0 0 18 10h-1.26a8 8 0 0 0-7.05-6M5 5a8 8 0 0 0 4 15h9a5 5 0 0 0 1.7-.3"/><path d="m2 2 20 20"/>',
  device: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 18h4"/>',
  sync: '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
  camera: svgIcon('<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z"/><circle cx="12" cy="13" r="3.5"/>', 22),
  whatsapp: svgIcon('<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z"/>'),
  navSell: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  navStock: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z"/><circle cx="7" cy="7" r="1.5"/>',
  navClients: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  navProfit: '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/>',
  navSetup: '<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>'
};

export const makeHeaderIcon = (paths) => svgIcon(paths, 24);
const makeNavIcon = (paths) => svgIcon(paths, 22);

export const formatRand = (num) =>
  'R' + (+num).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const escapeHtml = (str) =>
  String(str).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

export const isDarkMode = () =>
  state.th ? state.th === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;

const formatShortDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });

const formatTimestampDate = (ts) =>
  new Date(ts).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });

function renderAccordion(key, title, subtitle = '') {
  const isOpen = !!uiState.accordions[key];
  return `
    <button class="accordion ${isOpen ? 'open' : ''}" type="button" data-acc="${key}">
      <span>${title}${subtitle ? `<small>${subtitle}</small>` : ''}</span>
      ${icons.chevronDown}
    </button>
  `;
}

function renderSelectOptions(list, currentVal) {
  const merged = currentVal && !list.includes(currentVal) ? [...list, currentVal] : list;
  return (
    '<option value="">None</option>' +
    merged.map((opt) => `<option${opt === currentVal ? ' selected' : ''}>${escapeHtml(opt)}</option>`).join('')
  );
}

export function showToast(message) {
  const toastEl = document.querySelector('#toast');
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.className = 'show';
  window.clearTimeout(showToast._timer);
  showToast._timer = window.setTimeout(() => {
    toastEl.className = '';
  }, 2200);
}

const views = {
  sell: (inv) => {
    const itemsList = Object.values(inv);
    const labelFor = (key) => (inv[key] || {}).name || key;
    const allOrders = getOrders();
    const editingOrder = uiState.editingOrderId && allOrders.find((o) => o.id === uiState.editingOrderId);
    const invoiceOrder = uiState.invoiceOrderId && allOrders.find((o) => o.id === uiState.invoiceOrderId);
    const clientMatch =
      invoiceOrder &&
      getClients().find((c) => c.name.toLowerCase() === (invoiceOrder.client || '').toLowerCase());

    const editSaleCard = editingOrder
      ? `
      <div class="card">
        <b>Edit order</b>
        <label>Client name<input id="edit-sale-client" value="${escapeHtml(editingOrder.client)}"></label>
        ${
          editingOrder.st === 'ord'
            ? `<label>Delivery date (optional)<input id="edit-sale-due" type="date" value="${editingOrder.dd}"></label>`
            : ''
        }
        ${editingOrder.lines
          .map(
            (line, idx) => `
          <small>${escapeHtml(labelFor(line.item))}</small>
          <div class="row">
            <label>Qty<input id="edit-q-${idx}" type="number" min="1" value="${line.qty}"></label>
            <label>Price each<input id="edit-p-${idx}" type="number" step="0.01" value="${line.price}"></label>
          </div>
        `
          )
          .join('')}
        <button class="big" type="button" data-action="save-edited-sale">Update order</button>
        <button class="big btn-secondary" type="button" data-action="cancel-edit-sale">Cancel</button>
      </div>
    `
      : '';

    const invoiceCard = invoiceOrder
      ? `
      <div class="card">
        <b>Invoice ${getInvoiceNumber(invoiceOrder.id)}</b>
        <small>${invoiceOrder.lines.length} item${invoiceOrder.lines.length > 1 ? 's' : ''}, ${formatRand(invoiceOrder.tot)}</small>
        <label>Client name<input id="inv-client-name" value="${escapeHtml(invoiceOrder.client)}"></label>
        <label>Client contact or address<input id="inv-client-contact" value="${escapeHtml(
          invoiceOrder.contact ||
            (clientMatch ? [clientMatch.addr, clientMatch.tel].filter(Boolean).join(', ') : '')
        )}"></label>
        <button class="big" type="button" data-action="create-invoice-pdf">Create invoice PDF</button>
        <button class="big btn-secondary" type="button" data-action="cancel-invoice">Cancel</button>
      </div>
    `
      : '';

    if (!itemsList.length) {
      return '<p class="empty">No items yet. Add your first item under Stock.</p>';
    }

    const todayStr = todayISO();
    const dueNowCount = allOrders.filter((o) => o.st === 'ord' && o.dd && o.dd <= todayStr).length;
    const dueBanner = dueNowCount
      ? `<p class="low" data-action="filter-due-now">${dueNowCount} deliver${dueNowCount > 1 ? 'ies' : 'y'} due today or late. Tap to see.</p>`
      : '';

    const totalReceivable = allOrders.reduce((sum, o) => sum + o.bal, 0);
    const filterTabs = {
      a: 'All',
      d: 'To deliver',
      dt: 'Due now',
      p: 'Unpaid',
      x: 'Paid'
    };
    const filterPredicates = {
      a: () => true,
      d: (o) => o.st === 'ord',
      dt: (o) => o.st === 'ord' && o.dd && o.dd <= todayStr,
      p: (o) => o.bal > 0.005,
      x: (o) => o.st === 'del' && o.bal <= 0.005
    };

    const filteredOrders = allOrders
      .filter(filterPredicates[uiState.salesFilter])
      .sort(
        uiState.salesFilter === 'd' || uiState.salesFilter === 'dt'
          ? (a, b) => ((a.dd || '9') < (b.dd || '9') ? -1 : 1)
          : (a, b) => b.ts - a.ts
      )
      .slice(0, 30);

    const newSaleForm = uiState.addingSale
      ? `
      <div class="card">
        <label>Item
          <select id="sale-item" data-action="sale-item-change">
            ${itemsList
              .map(
                (item) =>
                  `<option value="${escapeHtml(item.key)}">${escapeHtml(item.name)} (${item.qty} left)</option>`
              )
              .join('')}
          </select>
        </label>
        <div class="row">
          <label>Qty<input id="sale-qty" type="number" min="1" value="1"></label>
          <label>Price each<input id="sale-price" type="number" step="0.01" value="${itemsList[0].price}"></label>
        </div>
        <button class="btn-sm2" type="button" data-action="add-cart-line">+ Add item to order</button>
        <div id="cart-list">${renderCartHtml()}</div>
        <label>Client name
          <input id="sale-client" list="client-datalist" placeholder="Needed for orders">
          <datalist id="client-datalist">
            ${getClients()
              .map((c) => `<option value="${escapeHtml(c.name)}">`)
              .join('')}
          </datalist>
        </label>
        <label>Payment
          <select id="sale-mode">
            <option value="o">Order: deliver, then they pay</option>
            <option value="c">Paid now</option>
          </select>
        </label>
        <label>Delivery date (optional)<input id="sale-due" type="date"></label>
        <button class="big" type="button" data-action="submit-sale">Record order</button>
        <button class="big btn-secondary" type="button" data-action="cancel-sale">Cancel</button>
      </div>
    `
      : `<button class="btn-primary-add" type="button" data-action="open-sale-form"><b>+</b> Record sale</button>`;

    const ordersHtml = filteredOrders
      .map((order) => {
        const statusTag = `<span class="tag ${order.st === 'del' ? 'solid' : ''}">${
          order.st === 'del' ? 'Delivered' : 'Ordered'
        }</span>`;
        const dueTag =
          order.st === 'ord' && order.dd
            ? `<span class="tag ${order.dd < todayStr ? 'solid' : 'outline-dashed'}">${
                order.dd < todayStr
                  ? `Late: ${formatShortDate(order.dd)}`
                  : order.dd === todayStr
                    ? 'Due today'
                    : `Due ${formatShortDate(order.dd)}`
              }</span>`
            : '';
        const payTag =
          order.bal > 0.005
            ? `<span class="tag outline-dashed">Owes ${formatRand(order.bal)}</span>`
            : '<span class="tag solid">Paid</span>';

        return `
          <div class="order-entry">
            <div class="r1">
              <span>
                ${order.lines.map((l) => `${l.qty} &times; ${escapeHtml(labelFor(l.item))}`).join('<br>')}
                <small>${new Date(+order.ts).toLocaleString('en-ZA', {
                  dateStyle: 'short',
                  timeStyle: 'short'
                })}${order.user ? ' by ' + escapeHtml(order.user) : ''}${
                  order.client ? ' for ' + escapeHtml(order.client) : ''
                }</small>
                ${statusTag}${dueTag}${payTag}
              </span>
              <b>${formatRand(order.tot)}</b>
            </div>
            <div class="r2">
              <span>
                ${
                  order.st === 'ord'
                    ? `<button class="btn-sm2" type="button" data-id="${order.id}" data-action="mark-delivered">Mark delivered</button>`
                    : ''
                }
                ${
                  order.bal > 0.005
                    ? `<button class="btn-sm2" type="button" data-id="${order.id}" data-action="record-payment">Record payment</button>`
                    : ''
                }
              </span>
              <span style="white-space:nowrap">
                <button class="action-icon" type="button" data-id="${order.id}" data-action="edit-order" aria-label="Edit order">${icons.pen}</button>
                <button class="action-icon danger" type="button" data-id="${order.id}" data-action="delete-order" aria-label="Delete order">${icons.bin}</button>
                <button class="action-icon" type="button" data-id="${order.id}" data-action="open-invoice" aria-label="Invoice">${icons.invoice}</button>
              </span>
            </div>
          </div>
        `;
      })
      .join('');

    return `
      ${dueBanner}
      ${editSaleCard}
      ${invoiceCard}
      <div class="grid-stats three-col">
        <div><small>To deliver</small><b>${allOrders.filter((o) => o.st === 'ord').length}</b></div>
        <div><small>Due now</small><b>${dueNowCount}</b></div>
        <div><small>Customers owe you</small><b>${formatRand(totalReceivable)}</b></div>
      </div>
      ${newSaleForm}
      <div class="seg">
        ${Object.entries(filterTabs)
          .map(
            ([key, label]) =>
              `<button class="${key === uiState.salesFilter ? 'on' : ''}" type="button" data-filter="${key}" data-action="set-sales-filter">${label}</button>`
          )
          .join('')}
      </div>
      ${ordersHtml || '<p class="empty">Nothing here.</p>'}
    `;
  },

  stock: (inv) => {
    const lists = getLists();
    const itemsList = Object.values(inv).sort((a, b) => a.name.localeCompare(b.name));
    const editingItem = (uiState.editingItemKey && inv[uiState.editingItemKey]) || {};
    const isEditing = !!editingItem.key;
    const totalUnits = itemsList.reduce((sum, i) => sum + Math.max(i.qty, 0), 0);
    const totalSold = getSalesLines().reduce((sum, s) => sum + s.qty, 0);
    const grouped = groupItemsByType(itemsList, lists.type);

    const itemForm =
      uiState.editingItemKey || uiState.addingItem
        ? `
      <div class="card">
        <b>${isEditing ? 'Edit item' : 'Add or update an item'}</b>
        <label>Name (optional)<input id="item-name" value="${escapeHtml(editingItem.n || '')}"></label>
        <label>Item type<select id="item-type">${renderSelectOptions(lists.type, editingItem.t)}</select></label>
        <div class="row">
          <label>Item size<select id="item-size">${renderSelectOptions(lists.size, editingItem.s)}</select></label>
          <label>Colour<select id="item-colour">${renderSelectOptions(lists.colour, editingItem.c)}</select></label>
        </div>
        <div class="row">
          <label>Cost<input id="item-cost" type="number" step="0.01" value="${isEditing ? editingItem.cost : ''}"></label>
          <label>Selling price<input id="item-price" type="number" step="0.01" value="${isEditing ? editingItem.price : ''}"></label>
          <label>${isEditing ? 'Qty in stock' : 'Qty in'}<input id="item-qty" type="number" value="${isEditing ? editingItem.qty : 0}"></label>
        </div>
        <button class="big" type="button" data-action="save-item">${isEditing ? 'Update item' : 'Save item'}</button>
        <button class="big btn-secondary" type="button" data-action="cancel-item">Cancel</button>
        ${
          isEditing
            ? ''
            : '<small>The same name, type, size and colour updates prices and adds to stock.</small>'
        }
      </div>
    `
        : `<button class="btn-primary-add" type="button" data-action="open-item-form"><b>+</b> Add item</button>`;

    const groupsHtml = grouped
      .map(([groupName, groupItems]) => {
        const unitsInGroup = groupItems.reduce((sum, i) => sum + Math.max(i.qty, 0), 0);
        const accKey = 's_' + groupName.toLowerCase().replace(/[^a-z]/g, '');
        return (
          renderAccordion(
            accKey,
            escapeHtml(groupName),
            `${groupItems.length} item${groupItems.length > 1 ? 's' : ''}, ${unitsInGroup} in stock`
          ) + (uiState.accordions[accKey] ? groupItems.map(renderStockRow).join('') : '')
        );
      })
      .join('');

    return `
      <div class="grid-stats">
        <div><small>Units in stock</small><b>${totalUnits}</b></div>
        <div><small>Units sold</small><b>${totalSold}</b></div>
      </div>
      ${itemForm}
      ${groupsHtml}
    `;
  },

  profit: (inv) => {
    let revenue = 0;
    let goodsCost = 0;
    let unitsSold = 0;
    const profitByItem = {};
    const since = getRangeStartTimestamp();
    const filteredCosts = getCosts()
      .filter((c) => costTimestamp(c) >= since)
      .sort((a, b) => costTimestamp(b) - costTimestamp(a));
    const totalOtherCosts = filteredCosts.reduce((sum, c) => sum + c.amt, 0);
    const lists = getLists();
    const editingCost =
      (uiState.editingCostId &&
        (filteredCosts.find((c) => c.id === uiState.editingCostId) ||
          getCosts().find((c) => c.id === uiState.editingCostId))) ||
      {};

    const allSales = getSalesLines();
    allSales
      .filter((line) => line.st === 'del' && +(line.dts || line.ts) >= since)
      .forEach((line) => {
        const lineRev = line.qty * line.price;
        const lineCost = line.qty * line.cost;
        revenue += lineRev;
        goodsCost += lineCost;
        unitsSold += +line.qty;
        profitByItem[line.item] = (profitByItem[line.item] || 0) + lineRev - lineCost;
      });

    const netProfit = revenue - goodsCost - totalOtherCosts;
    const stockAtCost = Object.values(inv).reduce(
      (sum, item) => sum + Math.max(item.qty, 0) * item.cost,
      0
    );

    const costCategories =
      editingCost.cat && !lists.exp.includes(editingCost.cat)
        ? [...lists.exp, editingCost.cat]
        : lists.exp;

    const soldQtyByItem = {};
    const lastSaleTsByItem = {};
    allSales.forEach((line) => {
      if (+(line.dts || line.ts) >= since) {
        soldQtyByItem[line.item] = (soldQtyByItem[line.item] || 0) + line.qty;
      }
      lastSaleTsByItem[line.item] = Math.max(lastSaleTsByItem[line.item] || 0, +line.ts);
    });

    const bestSellers = Object.entries(soldQtyByItem)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const slowMovers = Object.values(inv)
      .filter((item) => item.qty > 0 && !soldQtyByItem[item.key])
      .sort((a, b) => b.qty * b.cost - a.qty * a.cost)
      .slice(0, 5);

    const costForm =
      uiState.addingCost || uiState.editingCostId
        ? `
      <div class="card" id="cost-form-card">
        <b>${uiState.editingCostId ? 'Edit cost' : 'Add a cost'}</b>
        <label>Category
          <select id="cost-cat">
            ${costCategories
              .map((cat) => `<option${cat === editingCost.cat ? ' selected' : ''}>${escapeHtml(cat)}</option>`)
              .join('')}
          </select>
        </label>
        <div class="row">
          <label>Amount<input id="cost-amt" type="number" step="0.01" value="${editingCost.amt || ''}"></label>
          <label>Date<input id="cost-date" type="date" value="${editingCost.d || todayISO()}"></label>
        </div>
        <label>Note (optional)<input id="cost-note" value="${escapeHtml(editingCost.note || '')}"></label>
        <button class="big" type="button" data-action="save-cost">${uiState.editingCostId ? 'Update' : 'Save'}</button>
        <button class="big btn-secondary" type="button" data-action="cancel-cost">Cancel</button>
      </div>
    `
        : `<button class="btn-primary-add" type="button" data-action="open-cost-form"><b>+</b> Add a cost</button>`;

    const costsListHtml =
      filteredCosts
        .map(
          (costItem) => `
        <div class="li">
          <span>${escapeHtml(costItem.cat)}<small>${escapeHtml(costItem.note || '')}${
            costItem.note ? ', ' : ''
          }${escapeHtml(costItem.d || '')}</small></span>
          <span style="white-space:nowrap">
            <b>${formatRand(costItem.amt)}</b>
            <button class="action-icon" type="button" data-id="${costItem.id}" data-action="edit-cost" aria-label="Edit cost">${icons.pen}</button>
            <button class="action-icon danger" type="button" data-id="${costItem.id}" data-action="delete-cost" aria-label="Delete cost">${icons.bin}</button>
          </span>
        </div>
      `
        )
        .join('') || '<p class="empty">No costs in this period.</p>';

    return `
      <div class="seg">
        ${Object.entries(RANGE_LABELS)
          .map(
            ([key, label]) =>
              `<button class="${key === uiState.range ? 'on' : ''}" type="button" data-range="${key}" data-action="set-range">${label}</button>`
          )
          .join('')}
      </div>
      <div class="card">
        <small>Net profit (after costs)</small>
        <div class="kpi-number ${netProfit < 0 ? 'neg' : ''}">${formatRand(netProfit)}</div>
        <small>${
          revenue ? `${Math.round((netProfit / revenue) * 100)}% margin` : 'No sales in this period'
        }</small>
      </div>
      <div class="grid-stats">
        <div><small>Sales</small><b>${formatRand(revenue)}</b></div>
        <div><small>Cost of goods</small><b>${formatRand(goodsCost)}</b></div>
        <div><small>Other costs</small><b>${formatRand(totalOtherCosts)}</b></div>
        <div><small>Units sold</small><b>${unitsSold}</b></div>
        <div><small>Stock value at cost</small><b>${formatRand(stockAtCost)}</b></div>
      </div>
      <div class="export-bar">
        <button class="btn-sm" type="button" data-action="export-xls">Export Excel</button>
        <button class="btn-sm" type="button" data-action="export-pdf">Export PDF</button>
      </div>
      <h3>Costs (courier, packaging, transport)</h3>
      ${costForm}
      ${costsListHtml}
      ${renderAccordion('by', 'Profit by item')}
      ${
        uiState.accordions.by
          ? Object.entries(profitByItem)
              .sort((a, b) => b[1] - a[1])
              .map(
                ([itemKey, profitVal]) =>
                  `<div class="li"><span>${escapeHtml((inv[itemKey] || {}).name || itemKey)}</span><b>${formatRand(profitVal)}</b></div>`
              )
              .join('') || '<p class="empty">Nothing to show yet.</p>'
          : ''
      }
      ${renderAccordion('best', 'Best sellers (units sold)')}
      ${
        uiState.accordions.best
          ? bestSellers
              .map(
                ([itemKey, qty]) =>
                  `<div class="li"><span>${escapeHtml((inv[itemKey] || {}).name || itemKey)}</span><b>${qty}</b></div>`
              )
              .join('') || '<p class="empty">No sales in this period.</p>'
          : ''
      }
      ${renderAccordion('slow', 'Slow movers (in stock, not sold in this period)')}
      ${
        uiState.accordions.slow
          ? slowMovers
              .map(
                (item) => `
              <div class="li">
                <span>${escapeHtml(item.name)}<small>${item.qty} in stock, ${
                  lastSaleTsByItem[item.key]
                    ? 'last sold ' + formatTimestampDate(lastSaleTsByItem[item.key])
                    : 'never sold'
                }</small></span>
                <b>${formatRand(item.qty * item.cost)}</b>
              </div>
            `
              )
              .join('') || '<p class="empty">Nothing stuck on the shelf.</p>'
          : ''
      }
    `;
  },

  clients: () => {
    const clientList = getClients().sort((a, b) => a.name.localeCompare(b.name));
    const ordersList = getOrders();
    const editingClient =
      uiState.editingClientId && clientList.find((c) => c.id === uiState.editingClientId);

    const clientForm =
      uiState.editingClientId || uiState.addingClient
        ? `
      <div class="card">
        <b>${editingClient ? 'Edit client' : 'Add a client'}</b>
        <label>Name<input id="client-name" value="${escapeHtml(editingClient ? editingClient.name : '')}"${
          editingClient ? ' readonly' : ''
        }></label>
        <label>WhatsApp number<input id="client-tel" type="tel" value="${escapeHtml(
          (editingClient && editingClient.tel) || ''
        )}" placeholder="e.g. 082 123 4567"></label>
        <label>Address (optional)<input id="client-addr" value="${escapeHtml(
          (editingClient && editingClient.addr) || ''
        )}"></label>
        <button class="big" type="button" data-action="save-client">${editingClient ? 'Update' : 'Save'}</button>
        <button class="big btn-secondary" type="button" data-action="cancel-client">Cancel</button>
      </div>
    `
        : `<button class="btn-primary-add" type="button" data-action="open-client-form"><b>+</b> Add client</button>`;

    const clientsHtml =
      clientList
        .map((client) => {
          const summary = getClientSummary(client.name, ordersList);
          return `
          <div class="order-entry">
            <div class="r1">
              <span>
                ${escapeHtml(client.name)}
                <small>${escapeHtml(client.tel || 'No number saved')}${
                  client.addr ? ', ' + escapeHtml(client.addr) : ''
                }</small>
                <span class="tag">${summary.count} order${summary.count === 1 ? '' : 's'}</span>
                ${
                  summary.owes > 0.005
                    ? `<span class="tag outline-dashed">Owes ${formatRand(summary.owes)}</span>`
                    : ''
                }
              </span>
            </div>
            <div class="r2" style="justify-content:flex-end">
              <button class="action-icon" type="button" data-id="${client.id}" data-action="edit-client" aria-label="Edit client">${icons.pen}</button>
              <button class="action-icon danger" type="button" data-id="${client.id}" data-action="delete-client" aria-label="Delete client">${icons.bin}</button>
              ${
                client.tel
                  ? `<button class="action-icon" type="button" data-id="${client.id}" data-action="whatsapp-client" aria-label="WhatsApp">${icons.whatsapp}</button>`
                  : ''
              }
            </div>
          </div>
        `;
        })
        .join('') ||
      '<p class="empty">No clients yet. They are added automatically when you record an order, or add one here.</p>';

    return clientForm + clientsHtml;
  },

  setup: () => {
    const lists = getLists();
    const profileSection =
      state.user && !uiState.editingSetup
        ? `<button type="button" data-action="edit-setup">Change name or connection</button>`
        : `
      <div class="card">
        <label>Your name<input id="setup-name" value="${escapeHtml(state.user)}" placeholder="Shows next to each sale you record"></label>
        <label>Google Sheet link (web app URL)<input id="setup-url" value="${escapeHtml(state.url)}" placeholder="https://script.google.com/macros/s/…/exec"></label>
        <button class="big" type="button" data-action="save-setup">Save and sync</button>
      </div>
    `;

    return `
      ${profileSection}
      <div class="card">
        <label>Appearance
          <select id="setup-theme" data-action="theme-select">
            <option value="">Match my device</option>
            <option value="light"${state.th === 'light' ? ' selected' : ''}>Light</option>
            <option value="dark"${state.th === 'dark' ? ' selected' : ''}>Dark</option>
          </select>
        </label>
      </div>
      <div class="card">
        <b>Lists and invoice details</b>
        <small>One entry per line. Changes sync to every device. Invoice details print at the top of every invoice, banking details underneath the items.</small>
        ${Object.keys(DEFAULT_LISTS)
          .map(
            (key) =>
              `<label>${LIST_LABELS[key]}<textarea id="list_${key}" rows="4">${escapeHtml(
                lists[key].join('\n')
              )}</textarea></label>`
          )
          .join('')}
        <button class="big" type="button" data-action="save-lists">Save lists</button>
      </div>
      <p class="empty">Leave the link empty to use the app on this device only.</p>
      <p class="empty">Good African app</p>
    `;
  }
};

export function renderApp() {
  const dark = isDarkMode();
  document.documentElement.dataset.theme = state.th || '';
  document.querySelector('#theme-toggle').innerHTML = makeHeaderIcon(dark ? icons.sun : icons.moon);
  document.querySelector('#settings-btn').innerHTML = makeHeaderIcon(icons.gear);
  document
    .querySelector('#theme-toggle')
    .setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');

  const navTabs = {
    sell: ['Sell', icons.navSell],
    stock: ['Stock', icons.navStock],
    clients: ['Clients', icons.navClients],
    profit: ['Profit', icons.navProfit]
  };
  if (!state.user) {
    navTabs.setup = ['Setup', icons.navSetup];
  }

  document.querySelector('#nav').innerHTML = Object.entries(navTabs)
    .map(
      ([key, [label, path]]) => `
      <button class="${key === uiState.tab ? 'on' : ''}" type="button" data-tab="${key}" data-action="switch-tab">
        <span class="nav-icon">${makeNavIcon(path)}</span>
        ${label}
      </button>
    `
    )
    .join('');

  document.querySelector('#main').innerHTML = views[uiState.tab](calculateInventory());
}

export function bindGlobalEvents() {
  const triggerSync = () => syncData(renderApp);

  document.querySelector('#theme-toggle').addEventListener('click', () => {
    state.th = isDarkMode() ? 'light' : 'dark';
    saveState();
    renderApp();
  });

  document.querySelector('#settings-btn').addEventListener('click', () => {
    uiState.tab = 'setup';
    resetTransientUi();
    renderApp();
  });

  document.querySelector('#nav').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-action="switch-tab"]');
    if (!btn) return;
    uiState.tab = btn.dataset.tab;
    resetTransientUi();
    renderApp();
  });

  document.querySelector('#main').addEventListener('click', (event) => {
    const accBtn = event.target.closest('[data-acc]');
    if (accBtn) {
      const k = accBtn.dataset.acc;
      uiState.accordions[k] = !uiState.accordions[k];
      renderApp();
      return;
    }

    const actionEl = event.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    const id = actionEl.dataset.id;
    const key = actionEl.dataset.key;

    switch (action) {
      case 'filter-due-now':
        uiState.salesFilter = 'dt';
        renderApp();
        break;
      case 'set-sales-filter':
        uiState.salesFilter = actionEl.dataset.filter;
        renderApp();
        break;
      case 'open-sale-form':
        uiState.addingSale = true;
        renderApp();
        break;
      case 'cancel-sale':
        uiState.addingSale = false;
        uiState.cart = [];
        renderApp();
        break;
      case 'add-cart-line':
        addCartLine(showToast);
        break;
      case 'remove-cart':
        uiState.cart.splice(+actionEl.dataset.index, 1);
        refreshCartListDom();
        break;
      case 'submit-sale':
        submitSale(renderApp, triggerSync, showToast);
        break;
      case 'mark-delivered':
        markOrderDelivered(id, renderApp, triggerSync, showToast);
        break;
      case 'record-payment':
        recordOrderPayment(id, renderApp, triggerSync, showToast);
        break;
      case 'edit-order':
        uiState.editingSaleId = id;
        uiState.invoiceOrderId = null;
        renderApp();
        window.scrollTo(0, 0);
        break;
      case 'cancel-edit-sale':
        uiState.editingSaleId = null;
        renderApp();
        break;
      case 'save-edited-sale':
        saveEditedSale(renderApp, triggerSync, showToast);
        break;
      case 'delete-order':
        deleteSaleOrder(id, renderApp, triggerSync, showToast);
        break;
      case 'open-invoice':
        uiState.invoiceOrderId = id;
        uiState.editingSaleId = null;
        renderApp();
        window.scrollTo(0, 0);
        break;
      case 'cancel-invoice':
        uiState.invoiceOrderId = null;
        renderApp();
        break;
      case 'create-invoice-pdf':
        generateOrderInvoice(renderApp, triggerSync, showToast);
        break;
      case 'open-item-form':
        uiState.addingItem = true;
        renderApp();
        break;
      case 'cancel-item':
        uiState.editingItemKey = null;
        uiState.addingItem = false;
        renderApp();
        break;
      case 'save-item':
        saveInventoryItem(renderApp, triggerSync, showToast);
        break;
      case 'edit-item':
        uiState.editingItemKey = key;
        renderApp();
        window.scrollTo(0, 0);
        break;
      case 'delete-item':
        deleteInventoryItem(key, renderApp, triggerSync, showToast);
        break;
      case 'restock-item':
        restockInventoryItem(key, renderApp, triggerSync, showToast);
        break;
      case 'pick-pic':
        pickItemPhoto(key, renderApp, triggerSync, showToast);
        break;
      case 'set-range':
        uiState.range = actionEl.dataset.range;
        uiState.addingCost = false;
        uiState.editingCostId = null;
        renderApp();
        break;
      case 'open-cost-form':
        uiState.addingCost = true;
        renderApp();
        break;
      case 'cancel-cost':
        uiState.addingCost = false;
        uiState.editingCostId = null;
        renderApp();
        break;
      case 'save-cost':
        saveCostRecord(renderApp, triggerSync, showToast);
        break;
      case 'edit-cost':
        uiState.editingCostId = id;
        renderApp();
        document.querySelector('#cost-form-card')?.scrollIntoView();
        break;
      case 'delete-cost':
        deleteCostRecord(id, renderApp, triggerSync, showToast);
        break;
      case 'export-xls':
        exportExcelReport();
        break;
      case 'export-pdf':
        printPdfReport();
        break;
      case 'open-client-form':
        uiState.addingClient = true;
        renderApp();
        break;
      case 'cancel-client':
        uiState.editingClientId = null;
        uiState.addingClient = false;
        renderApp();
        break;
      case 'save-client':
        saveClientRecord(renderApp, triggerSync, showToast);
        break;
      case 'edit-client':
        uiState.editingClientId = id;
        renderApp();
        window.scrollTo(0, 0);
        break;
      case 'delete-client':
        deleteClientRecord(id, renderApp, triggerSync, showToast);
        break;
      case 'whatsapp-client':
        sendClientWhatsApp(id);
        break;
      case 'edit-setup':
        uiState.editingSetup = true;
        renderApp();
        break;
      case 'save-setup': {
        const nameVal = document.querySelector('#setup-name').value.trim();
        const urlVal = document.querySelector('#setup-url').value.trim();
        if (!nameVal) {
          showToast('Enter your name');
          return;
        }
        state.user = nameVal;
        state.url = urlVal;
        uiState.editingSetup = false;
        uiState.tab = 'sell';
        saveState();
        renderApp();
        triggerSync();
        break;
      }
      case 'save-lists': {
        const currentLists = getLists();
        for (const listKey in DEFAULT_LISTS) {
          const nextArr = document
            .querySelector(`#list_${listKey}`)
            .value.split('\n')
            .map((line) => line.trim())
            .filter(Boolean);
          if (nextArr.join('|') !== currentLists[listKey].join('|')) {
            recordEvent('list', listKey, '', '', '', JSON.stringify(nextArr), renderApp, triggerSync);
          }
        }
        showToast('Lists saved');
        break;
      }
    }
  });

  document.querySelector('#main').addEventListener('change', (event) => {
    const target = event.target;
    if (target.id === 'sale-item') {
      const selected = calculateInventory()[target.value];
      const priceInput = document.querySelector('#sale-price');
      if (selected && priceInput) priceInput.value = selected.price;
    } else if (target.dataset.action === 'theme-select') {
      state.th = target.value;
      saveState();
      renderApp();
    }
  });

  void setSyncStatus;
}

function refreshCartListDom() {
  const el = document.querySelector('#cart-list');
  if (el) el.innerHTML = renderCartHtml();
}