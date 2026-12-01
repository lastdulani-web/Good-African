// Zero-dependency PDF invoice builder & share/download helper for Good African
import {
  uiState,
  calculateInventory,
  getLists,
  createEvent,
  batchEvents
} from './storage.js';
import { getOrders, getInvoiceNumber } from './sales.js';
import { formatRand } from './ui.js';

let invoiceLogoBytes = null;

(async function loadInvoiceLogo() {
  try {
    const img = new Image();
    img.src = 'logo-pdf.png';
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 160, 160);
    ctx.drawImage(img, 0, 0, 160, 160);
    const pixels = ctx.getImageData(0, 0, 160, 160).data;
    let rawRgb = '';
    for (let i = 0; i < pixels.length; i += 4) {
      rawRgb += String.fromCharCode(pixels[i], pixels[i + 1], pixels[i + 2]);
    }
    invoiceLogoBytes = rawRgb;
  } catch {
    invoiceLogoBytes = null;
  }
})();

function pdfText(text, x, y, size, isBold = false) {
  const safe = String(text)
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/[^\x20-\x7e\xa0-\xff]/g, '?')
    .replace(/[\\()]/g, '\\$&');
  return `BT /F${isBold ? 2 : 1} ${size} Tf ${x} ${y} Td (${safe}) Tj ET\n`;
}

function pdfLine(y, startX = 40, endX = 555) {
  return `0.5 w ${startX} ${y} m ${endX} ${y} l S\n`;
}

export function buildPdfDocument(contentStream, logoRgb, thumbJpegs = []) {
  const xObjects = [];
  let nextObjNum = 6;
  if (logoRgb) xObjects.push(`/Im1 ${++nextObjNum} 0 R`);
  thumbJpegs.forEach((_, idx) => {
    xObjects.push(`/P${idx} ${++nextObjNum} 0 R`);
  });

  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 5 0 R/F2 6 0 R>>${
      xObjects.length ? `/XObject<<${xObjects.join('')}>>` : ''
    }>>/Contents 4 0 R>>`,
    `<</Length ${contentStream.length}>>\nstream\n${contentStream}\nendstream`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>',
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>'
  ];

  if (logoRgb) {
    objects.push(
      `<</Type/XObject/Subtype/Image/Width 160/Height 160/ColorSpace/DeviceRGB/BitsPerComponent 8/Length ${logoRgb.length}>>\nstream\n${logoRgb}\nendstream`
    );
  }

  thumbJpegs.forEach((jpegStr) => {
    objects.push(
      `<</Type/XObject/Subtype/Image/Width 96/Height 96/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpegStr.length}>>\nstream\n${jpegStr}\nendstream`
    );
  });

  let pdfStr = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((obj, i) => {
    offsets.push(pdfStr.length);
    pdfStr += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });

  const xrefOffset = pdfStr.length;
  pdfStr += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((off) => {
    pdfStr += `${String(off).padStart(10, '0')} 00000 n \n`;
  });
  pdfStr += `trailer\n<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${xrefOffset}\n%%EOF`;

  const bytes = new Uint8Array(pdfStr.length);
  for (let i = 0; i < pdfStr.length; i++) {
    bytes[i] = pdfStr.charCodeAt(i) & 255;
  }
  return bytes;
}

export function buildInvoicePdfBytes(data, logoRgb) {
  let stream = logoRgb ? 'q 70 0 0 70 40 752 cm /Im1 Do Q\n' : '';
  let y = 800;

  stream += pdfText('GOOD AFRICAN APPAREL', 125, y, 16, true);
  data.inv.forEach((line) => {
    y -= 13;
    stream += pdfText(line, 125, y, 9, false);
  });

  y = Math.min(y - 30, 715);
  stream += pdfText(`INVOICE ${data.no}`, 40, y, 14, true) + pdfText(`Date: ${data.date}`, 40, y - 18, 10, false);

  y -= 48;
  stream += pdfText('Bill to', 40, y, 10, true);
  y -= 14;
  stream += pdfText(data.client || '-', 40, y, 11, false);
  data.contact.split('\n').forEach((line) => {
    if (line.trim()) {
      y -= 13;
      stream += pdfText(line, 40, y, 10, false);
    }
  });

  y -= 34;
  stream +=
    pdfText('Item', 40, y, 10, true) +
    pdfText('Qty', 340, y, 10, true) +
    pdfText('Price each', 400, y, 10, true) +
    pdfText('Total', 490, y, 10, true) +
    pdfLine(y - 6);

  const anyPhoto = data.lines.some((row) => row[4] != null);
  data.lines.forEach((row) => {
    const photoIdx = row[4];
    y -= anyPhoto ? 44 : 20;
    const textY = anyPhoto ? y + 18 : y;
    const textX = anyPhoto ? 86 : 40;
    if (photoIdx != null) {
      stream += `q 36 0 0 36 40 ${y + 4} cm /P${photoIdx} Do Q\n`;
    }
    stream +=
      pdfText(row[0], textX, textY, 10, false) +
      pdfText(row[1], 340, textY, 10, false) +
      pdfText(row[2], 400, textY, 10, false) +
      pdfText(row[3], 490, textY, 10, false);
  });

  stream += pdfLine(y - 8);
  y -= 30;
  stream += pdfText(`Total: ${data.total}`, 370, y, 11, false);
  y -= 16;
  stream += pdfText(`Paid: ${data.paid}`, 370, y, 11, false);
  y -= 20;
  stream += pdfText(`Balance due: ${data.bal}`, 370, y, 13, true);

  if (data.bank.length) {
    y -= 40;
    stream += pdfText('Banking details', 40, y, 10, true);
    data.bank.forEach((line) => {
      y -= 14;
      stream += pdfText(line, 40, y, 10, false);
    });
  }

  return buildPdfDocument(stream, logoRgb, data.pics || []);
}

export async function outputPdfBytes(bytes, fileName, toastFn) {
  try {
    const file = new File([bytes], fileName, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: fileName });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
        toastFn(`Share failed (${err.name}), trying another way`);
      }
    }
    const url = URL.createObjectURL(file);
    if (!window.open(url, '_blank')) {
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
    }
  } catch (err) {
    toastFn(`Could not create the PDF: ${err.message}`);
  }
}

export function generateOrderInvoice(renderFn, syncFn, toastFn) {
  try {
    const order = getOrders().find((o) => o.id === uiState.invoiceOrderId);
    if (!order) return;
    const inv = calculateInventory();
    const clientName = document.querySelector('#inv-client-name').value.trim();
    const contact = document.querySelector('#inv-client-contact').value.trim();
    const invNumber = getInvoiceNumber(order.id);
    const lists = getLists();
    const pics = [];
    const picIndexByItem = {};

    const lines = order.lines.map((line) => {
      const item = inv[line.item] || {};
      let picIdx = null;
      if (item.pic) {
        if (picIndexByItem[line.item] == null) {
          picIndexByItem[line.item] = pics.length;
          pics.push(atob(item.pic.split(',')[1]));
        }
        picIdx = picIndexByItem[line.item];
      }
      return [
        (item.name || line.item).slice(0, 44),
        String(line.qty),
        formatRand(line.price),
        formatRand(line.tot),
        picIdx
      ];
    });

    const pdfBytes = buildInvoicePdfBytes(
      {
        no: invNumber,
        date: new Date(+order.ts).toLocaleDateString('en-ZA'),
        client: clientName,
        contact,
        inv: lists.inv.filter(Boolean),
        bank: lists.bank.filter(Boolean),
        lines,
        pics,
        total: formatRand(order.tot),
        paid: formatRand(order.pf ? order.tot : order.paid),
        bal: formatRand(order.bal)
      },
      invoiceLogoBytes
    );

    batchEvents(
      () => {
        order.lines.forEach((line) => {
          createEvent('sedit', line.id, line.qty, '', line.price, JSON.stringify({ client: clientName, contact }));
        });
      },
      renderFn,
      syncFn
    );

    uiState.invoiceOrderId = null;
    renderFn();
    const safeFileName = `${invNumber}${clientName ? ' ' + clientName : ''}`.replace(/[^\w .-]/g, '') + '.pdf';
    outputPdfBytes(pdfBytes, safeFileName, toastFn);
  } catch (err) {
    toastFn(`Invoice error: ${err.message}`);
  }
}