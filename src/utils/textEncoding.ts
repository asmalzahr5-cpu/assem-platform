// Smart client-side text decoding & DOCX extraction so Arabic .txt/.md/.csv/.docx files open cleanly and fast

function hasUtf8Replacement(str: string): boolean {
  return str.includes('\uFFFD');
}

export function decodeSmartArabicBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  if (bytes.length === 0) return '';

  // UTF-8 BOM
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3)).replace(/\r\n/g, '\n');
  }

  // UTF-16 LE BOM
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2)).replace(/\r\n/g, '\n');
  }

  // UTF-16 BE BOM
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes.subarray(2)).replace(/\r\n/g, '\n');
  }

  // Strict UTF-8 check first
  try {
    const strictUtf8 = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    if (!hasUtf8Replacement(strictUtf8)) {
      return strictUtf8.replace(/\r\n/g, '\n');
    }
  } catch {
    // Fallback to Windows-1256 (standard Arabic ANSI encoding)
  }

  try {
    const win1256 = new TextDecoder('windows-1256').decode(bytes);
    return win1256.replace(/\r\n/g, '\n');
  } catch {
    return new TextDecoder('utf-8').decode(bytes).replace(/\r\n/g, '\n');
  }
}

async function decompressDeflateRaw(compressed: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const ds = new DecompressionStream('deflate-raw');
    const copy = new Uint8Array(compressed.byteLength);
    copy.set(compressed);
    const stream = new Blob([copy]).stream().pipeThrough(ds);
    const outBuf = await new Response(stream).arrayBuffer();
    return new Uint8Array(outBuf);
  } catch {
    return null;
  }
}

function readU16(view: DataView, offset: number): number {
  return view.getUint16(offset, true);
}

function readU32(view: DataView, offset: number): number {
  return view.getUint32(offset, true);
}

function parseZipXmlTextEntries(bytes: Uint8Array): Array<{
  name: string;
  compression: number;
  compressedSize: number;
  localHeaderOffset: number;
}> | null {
  if (bytes.length < 22) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Locate End of Central Directory (PK\x05\x06) scanning backwards from end
  const minOffset = Math.max(0, bytes.length - 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return null;

  const totalEntries = readU16(view, eocdOffset + 10);
  const cdOffset = readU32(view, eocdOffset + 16);
  if (cdOffset >= bytes.length) return null;

  const entries: Array<{
    name: string;
    compression: number;
    compressedSize: number;
    localHeaderOffset: number;
  }> = [];

  let ptr = cdOffset;
  const utf8Dec = new TextDecoder('utf-8');
  for (let idx = 0; idx < totalEntries && ptr + 46 <= bytes.length; idx++) {
    if (
      bytes[ptr] !== 0x50 ||
      bytes[ptr + 1] !== 0x4b ||
      bytes[ptr + 2] !== 0x01 ||
      bytes[ptr + 3] !== 0x02
    ) {
      break;
    }
    const compression = readU16(view, ptr + 10);
    const compressedSize = readU32(view, ptr + 20);
    const nameLen = readU16(view, ptr + 28);
    const extraLen = readU16(view, ptr + 30);
    const commentLen = readU16(view, ptr + 32);
    const localHeaderOffset = readU32(view, ptr + 42);
    const name = utf8Dec.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    entries.push({ name, compression, compressedSize, localHeaderOffset });
    ptr += 46 + nameLen + extraLen + commentLen;
  }

  return entries;
}

function extractEntryBytes(
  bytes: Uint8Array,
  entry: {
    compression: number;
    compressedSize: number;
    localHeaderOffset: number;
  }
): Uint8Array | null {
  const lh = entry.localHeaderOffset;
  if (lh + 30 > bytes.length) return null;
  if (
    bytes[lh] !== 0x50 ||
    bytes[lh + 1] !== 0x4b ||
    bytes[lh + 2] !== 0x03 ||
    bytes[lh + 3] !== 0x04
  ) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const nameLen = readU16(view, lh + 26);
  const extraLen = readU16(view, lh + 28);
  const dataStart = lh + 30 + nameLen + extraLen;
  const dataEnd = Math.min(bytes.length, dataStart + entry.compressedSize);
  if (dataStart >= dataEnd) return null;
  return bytes.subarray(dataStart, dataEnd);
}

function xmlDocToReadableParagraphs(xmlText: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const paragraphs = Array.from(doc.getElementsByTagName('w:p'));

  if (paragraphs.length === 0) {
    // ODT or generic XML fallback
    const genericPs = Array.from(doc.getElementsByTagName('text:p'));
    if (genericPs.length > 0) {
      return genericPs
        .map((p) => (p.textContent || '').trim())
        .filter(Boolean)
        .join('\n\n');
    }
    return (doc.documentElement?.textContent || '').replace(/\s+/g, ' ').trim();
  }

  const lines: string[] = [];
  for (const p of paragraphs) {
    const runs = Array.from(p.getElementsByTagName('w:t'));
    const text = runs.map((r) => r.textContent || '').join('');
    if (text.trim()) {
      lines.push(text.trim());
    }
  }
  return lines.join('\n\n');
}

export async function extractZipDocumentText(buffer: ArrayBuffer): Promise<string | null> {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 30 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    return null;
  }

  const entries = parseZipXmlTextEntries(bytes);
  if (!entries) return null;

  const target =
    entries.find((e) => e.name === 'word/document.xml') ||
    entries.find((e) => e.name === 'content.xml');
  if (!target) return null;

  const rawSlice = extractEntryBytes(bytes, target);
  if (!rawSlice) return null;

  let xmlBytes: Uint8Array | null = null;
  if (target.compression === 0) {
    xmlBytes = rawSlice;
  } else if (target.compression === 8) {
    xmlBytes = await decompressDeflateRaw(rawSlice);
  }

  if (!xmlBytes) return null;
  const xmlStr = new TextDecoder('utf-8').decode(xmlBytes);
  const extracted = xmlDocToReadableParagraphs(xmlStr);
  return extracted || null;
}

export async function readSmartFileAsText(
  blob: Blob,
  fileName = ''
): Promise<{ text: string; isExtractedDoc: boolean }> {
  const buffer = await blob.arrayBuffer();
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.docx') || lower.endsWith('.odt')) {
    const extracted = await extractZipDocumentText(buffer);
    if (extracted) {
      return { text: extracted, isExtractedDoc: true };
    }
  }

  // Also detect ZIP PK header even if extension wasn't explicit
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    const extracted = await extractZipDocumentText(buffer);
    if (extracted) {
      return { text: extracted, isExtractedDoc: true };
    }
  }

  return {
    text: decodeSmartArabicBuffer(buffer),
    isExtractedDoc: false,
  };
}
