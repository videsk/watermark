/**
 * Minimal PDF writer for image-only documents.
 *
 * Only supports embedding JPEG images (DCTDecode), which PDF can carry
 * byte-for-byte without re-encoding. No fonts, no vector content: the
 * watermark is already burned into the raster, so there is no separate
 * layer that could be stripped with a PDF editor.
 */

const encoder = new TextEncoder();

// Page sizes in PDF points (1pt = 1/72 inch), portrait.
export const PAGE_SIZES = {
  A4: [595.28, 841.89],
  LETTER: [612, 792],
  LEGAL: [612, 1008],
};

/**
 * Reads width, height and color components from a JPEG SOF marker.
 *
 * @param {Uint8Array} bytes
 * @returns {{width: number, height: number, components: number}}
 */
export function readJPEGInfo(bytes) {
  if (bytes[0] !== 0xFF || bytes[1] !== 0xD8) throw new Error('Invalid JPEG: missing SOI marker');
  let i = 2;
  while (i < bytes.length) {
    if (bytes[i] !== 0xFF) throw new Error('Invalid JPEG: marker expected');
    const marker = bytes[i + 1];
    // Fill bytes and standalone markers (no length).
    if (marker === 0xFF) { i++; continue; }
    if (marker === 0xD8 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) { i += 2; continue; }
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    // SOF0..SOF15, excluding DHT (C4), JPG (C8) and DAC (CC).
    if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
      return {
        height: (bytes[i + 5] << 8) | bytes[i + 6],
        width: (bytes[i + 7] << 8) | bytes[i + 8],
        components: bytes[i + 9],
      };
    }
    i += 2 + length;
  }
  throw new Error('Invalid JPEG: SOF marker not found');
}

/**
 * Encodes a string as a PDF text string (UTF-16BE hex with BOM),
 * so non-ASCII metadata (e.g. "Cédula") is preserved.
 */
function pdfTextString(value) {
  let hex = 'FEFF';
  for (let i = 0; i < value.length; i++) hex += value.charCodeAt(i).toString(16).padStart(4, '0');
  return `<${hex.toUpperCase()}>`;
}

function pdfDate(date) {
  const p = (n) => String(n).padStart(2, '0');
  return `(D:${date.getUTCFullYear()}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}`
    + `${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}Z)`;
}

function num(n) {
  return Number(n.toFixed(3)).toString();
}

/**
 * Resolves the page size in points.
 *
 * @param {string|number[]} pageSize - 'A4' | 'Letter' | 'Legal' | [width, height] in points.
 * @param {'portrait'|'landscape'} orientation
 * @returns {number[]}
 */
export function resolvePageSize(pageSize, orientation = 'portrait') {
  let size;
  if (Array.isArray(pageSize)) size = pageSize.map(Number);
  else size = PAGE_SIZES[String(pageSize).toUpperCase()];
  if (!size || size.length !== 2 || !size.every((v) => v > 0)) throw new Error(`Invalid page size: ${pageSize}`);
  const [a, b] = size;
  return orientation === 'landscape' ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)];
}

/**
 * Lays out images on pages. Each page is split into `imagesPerPage`
 * vertical slots; every image is fitted (contain) and centered in its slot.
 * With pageSize 'fit', each image gets its own page sized to the image.
 *
 * @returns {Array<{width: number, height: number, items: Array<{image: number, x: number, y: number, w: number, h: number}>}>}
 */
export function layoutPages(images, { pageSize = 'A4', orientation = 'portrait', margin = 36, gap = 18, imagesPerPage = 1, dpi = 150 } = {}) {
  if (String(pageSize).toLowerCase() === 'fit') {
    return images.map((img, index) => {
      const w = img.width * 72 / dpi;
      const h = img.height * 72 / dpi;
      return { width: w + margin * 2, height: h + margin * 2, items: [{ image: index, x: margin, y: margin, w, h }] };
    });
  }

  const [pageW, pageH] = resolvePageSize(pageSize, orientation);
  const perPage = Math.max(1, parseInt(imagesPerPage, 10) || 1);
  const slotW = pageW - margin * 2;
  const slotH = (pageH - margin * 2 - gap * (perPage - 1)) / perPage;
  if (slotW <= 0 || slotH <= 0) throw new Error('Margins and gap leave no room for images');

  const pages = [];
  for (let start = 0; start < images.length; start += perPage) {
    const items = [];
    images.slice(start, start + perPage).forEach((img, slot) => {
      const scale = Math.min(slotW / img.width, slotH / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      // PDF origin is bottom-left; slot 0 is the top one.
      const slotTop = pageH - margin - slot * (slotH + gap);
      items.push({ image: start + slot, x: margin + (slotW - w) / 2, y: slotTop - slotH + (slotH - h) / 2, w, h });
    });
    pages.push({ width: pageW, height: pageH, items });
  }
  return pages;
}

/**
 * Builds a PDF document from JPEG images.
 *
 * @param {Uint8Array[]} jpegs - JPEG-encoded images, in order.
 * @param {Object} [options]
 * @param {string|number[]} [options.pageSize='A4'] - 'A4' | 'Letter' | 'Legal' | 'fit' | [w, h] in points.
 * @param {'portrait'|'landscape'} [options.orientation='portrait']
 * @param {number} [options.margin=36] - Page margin in points.
 * @param {number} [options.gap=18] - Space between images on the same page, in points.
 * @param {number} [options.imagesPerPage=1]
 * @param {number} [options.dpi=150] - Only for pageSize 'fit': pixels per inch used to size the page.
 * @param {string} [options.title]
 * @param {string} [options.author]
 * @param {string} [options.subject]
 * @param {Date} [options.creationDate=new Date()]
 * @returns {Blob} - application/pdf blob.
 */
export function buildImagePDF(jpegs, options = {}) {
  if (!jpegs.length) throw new Error('At least one image is required');

  const images = jpegs.map((bytes) => ({ bytes, ...readJPEGInfo(bytes) }));
  const pages = layoutPages(images, options);

  // Object ids: 1 catalog, 2 page tree, 3 info, then images, then (page, content) pairs.
  const imageIds = images.map((_, i) => 4 + i);
  const pageIds = pages.map((_, i) => 4 + images.length + i * 2);
  const contentIds = pageIds.map((id) => id + 1);
  const objectCount = 4 + images.length + pages.length * 2;

  const chunks = [];
  const offsets = new Array(objectCount).fill(0);
  let position = 0;
  const write = (data) => {
    const bytes = typeof data === 'string' ? encoder.encode(data) : data;
    chunks.push(bytes);
    position += bytes.length;
  };
  const writeObject = (id, body) => {
    offsets[id] = position;
    write(`${id} 0 obj\n${body}\nendobj\n`);
  };
  const writeStream = (id, dict, data) => {
    offsets[id] = position;
    write(`${id} 0 obj\n<< ${dict} /Length ${data.length} >>\nstream\n`);
    write(data);
    write('\nendstream\nendobj\n');
  };

  // Header + binary comment so transfer tools treat the file as binary.
  write('%PDF-1.4\n');
  write(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));

  writeObject(1, '<< /Type /Catalog /Pages 2 0 R >>');
  writeObject(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`);

  const info = [`/Producer ${pdfTextString('@videsk/id-watermark')}`, `/CreationDate ${pdfDate(options.creationDate || new Date())}`];
  if (options.title) info.push(`/Title ${pdfTextString(String(options.title))}`);
  if (options.author) info.push(`/Author ${pdfTextString(String(options.author))}`);
  if (options.subject) info.push(`/Subject ${pdfTextString(String(options.subject))}`);
  writeObject(3, `<< ${info.join(' ')} >>`);

  images.forEach((img, i) => {
    let colorSpace;
    if (img.components === 1) colorSpace = '/DeviceGray';
    else if (img.components === 3) colorSpace = '/DeviceRGB';
    else if (img.components === 4) colorSpace = '/DeviceCMYK /Decode [1 0 1 0 1 0 1 0]';
    else throw new Error(`Unsupported JPEG with ${img.components} components`);
    writeStream(imageIds[i], `/Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace ${colorSpace} /BitsPerComponent 8 /Filter /DCTDecode`, img.bytes);
  });

  pages.forEach((page, i) => {
    const xobjects = page.items.map((it) => `/Im${it.image} ${imageIds[it.image]} 0 R`).join(' ');
    writeObject(pageIds[i], `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(page.width)} ${num(page.height)}] /Resources << /XObject << ${xobjects} >> >> /Contents ${contentIds[i]} 0 R >>`);
    const content = page.items.map((it) => `q ${num(it.w)} 0 0 ${num(it.h)} ${num(it.x)} ${num(it.y)} cm /Im${it.image} Do Q`).join('\n');
    writeStream(contentIds[i], '', encoder.encode(content));
  });

  const xrefOffset = position;
  let xref = `xref\n0 ${objectCount}\n0000000000 65535 f \n`;
  for (let id = 1; id < objectCount; id++) xref += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  write(xref);
  write(`trailer\n<< /Size ${objectCount} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  return new Blob(chunks, { type: 'application/pdf' });
}
