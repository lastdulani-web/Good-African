// Client records, order totals/balances, and WhatsApp reminders for Good African
import { uiState, getClients, recordEvent } from './storage.js';
import { getOrders } from './sales.js';
import { formatRand, getLists } from './storage.js';

export function formatWhatsAppNumber(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.startsWith('0')) return '27' + digits.slice(1);
  return digits;
}

export function getClientSummary(clientName, ordersList = getOrders()) {
  const matches = ordersList.filter(
    (o) => (o.client || '').toLowerCase() === String(clientName || '').toLowerCase()
  );
  return {
    count: matches.length,
    owes: matches.reduce((sum, o) => sum + o.bal, 0)
  };
}

export function saveClientRecord(renderFn, syncFn, toastFn) {
  const name = document.querySelector('#client-name').value.trim();
  const tel = document.querySelector('#client-tel').value.trim();
  const addr = document.querySelector('#client-addr').value.trim();

  if (!name) {
    toastFn('Enter the client name');
    return;
  }

  const metaJson = JSON.stringify({ tel, addr });

  if (uiState.editingClientId) {
    const id = uiState.editingClientId;
    uiState.editingClientId = null;
    recordEvent('cle', id, '', '', '', metaJson, renderFn, syncFn);
    toastFn('Saved');
  } else {
    const exists = getClients().some((c) => c.name.toLowerCase() === name.toLowerCase());
    if (exists) {
      toastFn('That client already exists');
      return;
    }
    uiState.addingClient = false;
    recordEvent('cl', name, '', '', '', metaJson, renderFn, syncFn);
    toastFn('Saved');
  }
}

export function deleteClientRecord(clientId, renderFn, syncFn, toastFn) {
  if (confirm('Delete this client? Their orders are kept.')) {
    if (uiState.editingClientId === clientId) uiState.editingClientId = null;
    recordEvent('cld', clientId, '', '', '', '', renderFn, syncFn);
    toastFn('Deleted');
  }
}

export function sendClientWhatsApp(clientId) {
  const client = getClients().find((c) => c.id === clientId);
  if (!client || !client.tel) return;

  const summary = getClientSummary(client.name);
  const bankLines = getLists().bank.filter(Boolean);
  let message = `Hi ${client.name}`;

  if (summary.owes > 0.005) {
    message += `, this is a friendly reminder from Good African that ${formatRand(summary.owes)} is still outstanding on your order.`;
    if (bankLines.length) {
      message += `\n\nBanking details:\n${bankLines.join('\n')}`;
    }
    message += '\n\nThank you!';
  }

  const waUrl = `https://wa.me/${formatWhatsAppNumber(client.tel)}?text=${encodeURIComponent(message)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
}