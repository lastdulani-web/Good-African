// Sales lines, customer orders, deliveries, payments, and cart management
import {
  state,
  uiState,
  parseJsonSafe,
  calculateInventory,
  getClients,
  createEvent,
  batchEvents,
  recordEvent
} from './storage.js';
import { formatRand, escapeHtml, icons } from './ui.js';

export function getSalesLines() {
  const salesMap = {};

  state.ev
    .slice()
    .sort((a, b) => a.ts - b.ts)
    .forEach((e) => {
      if (e.kind === 'sale') {
        const meta = parseJsonSafe(e.meta);
        salesMap[e.id] = {
          ...meta,
          id: e.id,
          ts: e.ts,
          user: e.user,
          item: e.item,
          qty: +e.qty,
          cost: +e.cost,
          price: +e.price,
          st: meta.st || 'del',
          pf: meta.st ? meta.pf : 1,
          paid: 0
        };
        if (salesMap[e.id].st === 'del') {
          salesMap[e.id].dts = e.ts;
        }
      } else if (e.kind === 'sedit' && salesMap[e.item]) {
        const meta = parseJsonSafe(e.meta);
        const line = salesMap[e.item];
        if (meta.st === 'del' && line.st !== 'del') {
          line.dts = e.ts;
        }
        Object.assign(line, meta, {
          qty: +e.qty,
          price: +e.price
        });
      } else if (e.kind === 'spay' && salesMap[e.item]) {
        salesMap[e.item].paid += +e.price;
      } else if (e.kind === 'sdel') {
        delete salesMap[e.item];
      }
    });

  return Object.values(salesMap).map((line) => {
    line.tot = line.qty * line.price;
    line.bal = line.pf ? 0 : Math.max(0, line.tot - line.paid);
    return line;
  });
}

export function getOrders() {
  const grouped = {};
  getSalesLines().forEach((line) => {
    const orderKey = line.oid || line.id;
    if (!grouped[orderKey]) grouped[orderKey] = { id: orderKey, lines: [] };
    grouped[orderKey].lines.push(line);
  });

  return Object.values(grouped).map((order) => {
    const lines = order.lines;
    const first = lines[0];
    Object.assign(order, {
      ts: Math.min(...lines.map((x) => x.ts)),
      user: first.user,
      dd: first.dd || '',
      client: first.client || '',
      contact: first.contact || '',
      st: lines.every((x) => x.st === 'del') ? 'del' : 'ord',
      tot: lines.reduce((sum, x) => sum + x.tot, 0),
      paid: lines.reduce((sum, x) => sum + x.paid, 0),
      pf: lines.every((x) => x.pf)
    });
    order.bal = order.pf ? 0 : Math.max(0, order.tot - order.paid);
    return order;
  });
}

export function getInvoiceNumber(orderId) {
  const seenOrderIds = [];
  state.ev
    .filter((e) => e.kind === 'sale')
    .sort((a, b) => a.ts - b.ts)
    .forEach((e) => {
      const key = parseJsonSafe(e.meta).oid || e.id;
      if (!seenOrderIds.includes(key)) seenOrderIds.push(key);
    });
  return 'INV-' + String(seenOrderIds.indexOf(orderId) + 1).padStart(4, '0');
}

export function renderCartHtml() {
  const inv = calculateInventory();
  return uiState.cart
    .map(
      (entry, idx) => `
      <div class="li">
        <span>
          ${entry.q} &times; ${escapeHtml((inv[entry.k] || {}).name || entry.k)}
          <small>${formatRand(entry.q * entry.p)}</small>
        </span>
        <button class="action-icon danger" type="button" data-index="${idx}" data-action="remove-cart" aria-label="Remove item">
          ${icons.bin}
        </button>
      </div>
    `
    )
    .join('');
}

export function refreshCartDisplay() {
  const cartEl = document.querySelector('#cart-list');
  if (cartEl) cartEl.innerHTML = renderCartHtml();
}

export function addCartLine(toastFn) {
  const inv = calculateInventory();
  const item = inv[document.querySelector('#sale-item').value];
  const qty = +document.querySelector('#sale-qty').value;
  const price = +document.querySelector('#sale-price').value;

  if (!(qty > 0) || !(price >= 0)) {
    toastFn('Enter a quantity and price');
    return;
  }

  const alreadyInCart = uiState.cart
    .filter((x) => x.k === item.key)
    .reduce((sum, x) => sum + x.q, 0);

  if (qty + alreadyInCart > item.qty) {
    toastFn(`Only ${item.qty - alreadyInCart} left in stock`);
    return;
  }

  uiState.cart.push({ k: item.key, q: qty, p: price });
  document.querySelector('#sale-qty').value = '';
  refreshCartDisplay();
}

export function submitSale(renderFn, syncFn, toastFn) {
  const lines = [...uiState.cart];
  const pendingQty = +document.querySelector('#sale-qty').value;
  const inv = calculateInventory();

  if (pendingQty > 0) {
    const item = inv[document.querySelector('#sale-item').value];
    const price = +document.querySelector('#sale-price').value;
    const alreadyInCart = lines
      .filter((x) => x.k === item.key)
      .reduce((sum, x) => sum + x.q, 0);

    if (!(price >= 0)) {
      toastFn('Enter a price');
      return;
    }
    if (pendingQty + alreadyInCart > item.qty) {
      toastFn(`Only ${item.qty - alreadyInCart} left in stock`);
      return;
    }
    lines.push({ k: item.key, q: pendingQty, p: price });
  }

  if (!lines.length) {
    toastFn('Add at least one item');
    return;
  }

  const clientName = document.querySelector('#sale-client').value.trim();
  const isOrder = document.querySelector('#sale-mode').value === 'o';
  if (isOrder && !clientName) {
    toastFn('Enter the client name for an order');
    return;
  }

  const dueDate = document.querySelector('#sale-due').value;
  const baseMeta = isOrder
    ? { client: clientName, st: 'ord', dd: dueDate }
    : { client: clientName, st: 'del', pf: 1 };

  let orderId;
  uiState.cart = [];
  uiState.addingSale = false;

  batchEvents(
    () => {
      if (
        clientName &&
        !getClients().some((c) => c.name.toLowerCase() === clientName.toLowerCase())
      ) {
        createEvent('cl', clientName, '', '', '', '{}');
      }
      lines.forEach((line) => {
        const lineMeta = orderId ? { ...baseMeta, oid: orderId } : baseMeta;
        const ev = createEvent('sale', line.k, line.q, inv[line.k].cost, line.p, JSON.stringify(lineMeta));
        if (!orderId) orderId = ev.id;
      });
    },
    renderFn,
    syncFn
  );

  toastFn(isOrder ? 'Order recorded' : 'Sale recorded');
}

export function markOrderDelivered(orderId, renderFn, syncFn, toastFn) {
  const order = getOrders().find((o) => o.id === orderId);
  if (!order) return;
  batchEvents(
    () => {
      order.lines.forEach((line) => {
        createEvent('sedit', line.id, line.qty, '', line.price, JSON.stringify({ st: 'del' }));
      });
    },
    renderFn,
    syncFn
  );
  toastFn('Marked delivered');
}

export function recordOrderPayment(orderId, renderFn, syncFn, toastFn) {
  const order = getOrders().find((o) => o.id === orderId);
  if (!order) return;
  const promptText = `Amount received${order.client ? ' from ' + order.client : ''}?`;
  const amount = +prompt(promptText, order.bal.toFixed(2));
  if (!(amount > 0)) return;
  if (amount > order.bal + 0.005) {
    toastFn('That is more than the balance');
    return;
  }
  recordEvent('spay', orderId, '', '', amount, '', renderFn, syncFn);
  toastFn('Payment recorded');
}

export function saveEditedSale(renderFn, syncFn, toastFn) {
  const order = getOrders().find((o) => o.id === uiState.editingSaleId);
  if (!order) return;
  const inv = calculateInventory();
  const clientName = document.querySelector('#edit-sale-client').value.trim();
  const ddInput = document.querySelector('#edit-sale-due');
  const dueDate = ddInput ? ddInput.value : undefined;
  const updates = [];

  for (let i = 0; i < order.lines.length; i++) {
    const line = order.lines[i];
    const qty = +document.querySelector(`#edit-q-${i}`).value;
    const price = +document.querySelector(`#edit-p-${i}`).value;
    const item = inv[line.item];

    if (!(qty > 0) || !(price >= 0)) {
      toastFn('Enter a quantity and price for every item');
      return;
    }
    if (item && qty > item.qty + line.qty) {
      toastFn(`Only ${item.qty + line.qty} available`);
      return;
    }
    updates.push([line, qty, price]);
  }

  uiState.editingSaleId = null;
  batchEvents(
    () => {
      updates.forEach(([line, qty, price]) => {
        createEvent('sedit', line.id, qty, '', price, JSON.stringify({ client: clientName, dd: dueDate }));
      });
    },
    renderFn,
    syncFn
  );
  toastFn('Order updated');
}

export function deleteSaleOrder(orderId, renderFn, syncFn, toastFn) {
  const order = getOrders().find((o) => o.id === orderId);
  if (!order) return;
  if (confirm('Delete this order? The stock goes back.')) {
    if (uiState.editingSaleId === orderId) uiState.editingSaleId = null;
    if (uiState.invoiceOrderId === orderId) uiState.invoiceOrderId = null;
    batchEvents(
      () => {
        order.lines.forEach((line) => {
          createEvent('sdel', line.id, '', '', '', '');
        });
      },
      renderFn,
      syncFn
    );
    toastFn('Order deleted');
  }
}