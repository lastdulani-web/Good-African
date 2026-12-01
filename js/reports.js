// Profit & loss calculations, business costs, Excel (.xls) export, and print reports
import {
  uiState,
  RANGE_LABELS,
  calculateInventory,
  getCosts,
  costTimestamp,
  todayISO,
  recordEvent
} from './storage.js';
import { getSalesLines } from './sales.js';
import { formatRand, escapeHtml } from './ui.js';

export function getRangeStartTimestamp() {
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const map = {
    t: midnight.getTime(),
    '7': Date.now() - 6048e5,
    m: new Date(midnight.getFullYear(), midnight.getMonth(), 1).getTime(),
    a: 0
  };
  return map[uiState.range] ?? 0;
}

export function saveCostRecord(renderFn, syncFn, toastFn) {
  const amt = +document.querySelector('#cost-amt').value;
  if (!(amt > 0)) {
    toastFn('Enter the amount');
    return;
  }

  const cat = document.querySelector('#cost-cat').value;
  const note = document.querySelector('#cost-note').value.trim();
  const date = document.querySelector('#cost-date').value || todayISO();
  const metaJson = JSON.stringify({ cat, note, d: date });

  if (uiState.editingCostId) {
    const id = uiState.editingCostId;
    uiState.editingCostId = null;
    recordEvent('cedit', id, '', amt, '', metaJson, renderFn, syncFn);
  } else {
    uiState.addingCost = false;
    recordEvent('cost', cat, '', amt, '', metaJson, renderFn, syncFn);
  }
  toastFn('Saved');
}

export function deleteCostRecord(costId, renderFn, syncFn, toastFn) {
  if (confirm('Delete this cost?')) {
    if (uiState.editingCostId === costId) uiState.editingCostId = null;
    recordEvent('cdel', costId, '', '', '', '', renderFn, syncFn);
    toastFn('Deleted');
  }
}

export function buildReportDatasets() {
  const inv = calculateInventory();
  const since = getRangeStartTimestamp();
  const filteredSales = getSalesLines()
    .filter((line) => +(line.dts || line.ts) >= since)
    .sort((a, b) => a.ts - b.ts);

  const salesRows = [
    ['Date', 'By', 'Item', 'Type', 'Size', 'Colour', 'Qty', 'Price each', 'Cost each', 'Profit', 'Client', 'Status', 'Paid', 'Balance', 'Delivery date'],
    ...filteredSales.map((line) => {
      const item = inv[line.item] || {};
      return [
        new Date(+line.ts).toLocaleDateString('en-ZA'),
        line.user || '',
        item.n || item.name || line.item,
        item.t || '',
        item.s || '',
        item.c || '',
        +line.qty,
        +line.price,
        +line.cost,
        (line.price - line.cost) * line.qty,
        line.client || '',
        line.st === 'del' ? 'Delivered' : 'Ordered',
        line.pf ? line.tot : line.paid,
        line.bal,
        line.dd || ''
      ];
    })
  ];

  const stockRows = [
    ['Item', 'Type', 'Size', 'Colour', 'In stock', 'Cost', 'Price'],
    ...Object.values(inv).map((item) => [
      item.n || item.name,
      item.t || '',
      item.s || '',
      item.c || '',
      item.qty,
      item.cost,
      item.price
    ])
  ];

  const costRows = [
    ['Date', 'Category', 'Note', 'Amount'],
    ...getCosts()
      .filter((c) => costTimestamp(c) >= since)
      .sort((a, b) => costTimestamp(a) - costTimestamp(b))
      .map((c) => [c.d || '', c.cat, c.note || '', c.amt])
  ];

  return { sales: salesRows, stock: stockRows, costs: costRows };
}

export function exportExcelReport() {
  const datasets = buildReportDatasets();
  const makeCell = (val) =>
    typeof val === 'number'
      ? `<Cell><Data ss:Type="Number">${val}</Data></Cell>`
      : `<Cell><Data ss:Type="String">${escapeHtml(val)}</Data></Cell>`;

  const makeSheet = (sheetName, rows) =>
    `<Worksheet ss:Name="${sheetName}"><Table>${rows
      .map((r) => `<Row>${r.map(makeCell).join('')}</Row>`)
      .join('')}</Table></Worksheet>`;

  const xml =
    `<?xml version="1.0"?>` +
    `<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">` +
    makeSheet('Sales', datasets.sales) +
    makeSheet('Stock', datasets.stock) +
    makeSheet('Costs', datasets.costs) +
    `</Workbook>`;

  const blob = new Blob([xml], { type: 'application/vnd.ms-excel' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'Good-African-report.xls';
  link.click();
}

export function printPdfReport() {
  const datasets = buildReportDatasets();
  const makeTable = (rows) =>
    `<table>${rows
      .map(
        (r, idx) =>
          `<tr>${r
            .map((cell) => {
              const formatted =
                typeof cell === 'number' && !Number.isInteger(cell) ? cell.toFixed(2) : cell;
              return idx === 0 ? `<th>${escapeHtml(formatted)}</th>` : `<td>${escapeHtml(formatted)}</td>`;
            })
            .join('')}</tr>`
      )
      .join('')}</table>`;

  const delivered = datasets.sales.slice(1).filter((r) => r[11] === 'Delivered');
  const revenue = delivered.reduce((sum, r) => sum + r[6] * r[7], 0);
  const otherCosts = datasets.costs.slice(1).reduce((sum, r) => sum + r[3], 0);
  const netProfit = delivered.reduce((sum, r) => sum + r[9], 0) - otherCosts;

  const container = document.querySelector('#report-print');
  container.innerHTML =
    `<h2>Good African Report</h2>` +
    `<p>${RANGE_LABELS[uiState.range]}, printed ${new Date().toLocaleDateString('en-ZA')}. Sales ${formatRand(revenue)}, profit ${formatRand(netProfit)}.</p>` +
    `<h3>Sales</h3>${makeTable(datasets.sales)}` +
    `<h3>Stock</h3>${makeTable(datasets.stock)}` +
    `<h3>Costs</h3>${makeTable(datasets.costs)}`;

  window.print();
}