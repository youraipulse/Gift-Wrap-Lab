// PNG metadata: write the physical pixel size (pHYs) so the file opens at its
// real print size.

let table: Uint32Array | null = null;
function crc32(bytes: Uint8Array, start: number, end: number): number {
  if (!table) {
    table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = table[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

interface Chunk { type: string; start: number; end: number }

function chunks(b: Uint8Array): Chunk[] {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length < 8 || dv.getUint32(0) !== 0x89504e47) throw new Error('Not a PNG file');
  const out: Chunk[] = [];
  for (let p = 8; p + 12 <= b.length; ) {
    const end = p + 12 + dv.getUint32(p);
    if (end > b.length) break;
    out.push({ type: String.fromCharCode(...b.subarray(p + 4, p + 8)), start: p, end });
    p = end;
  }
  return out;
}

/** Returns a copy of the PNG with exactly one pHYs chunk (unit: metre). */
export function setPngDpi(png: Uint8Array, dpi: number): Uint8Array<ArrayBuffer> {
  const ppm = Math.round(dpi / 0.0254);
  const phys = new Uint8Array(21);
  const dv = new DataView(phys.buffer);
  dv.setUint32(0, 9);
  phys.set([0x70, 0x48, 0x59, 0x73], 4);
  dv.setUint32(8, ppm);
  dv.setUint32(12, ppm);
  phys[16] = 1;
  dv.setUint32(17, crc32(phys, 4, 17));

  const parts: Uint8Array[] = [png.subarray(0, 8)];
  for (const c of chunks(png)) {
    if (c.type === 'pHYs') continue;
    parts.push(png.subarray(c.start, c.end));
    if (c.type === 'IHDR') parts.push(phys);
  }
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** Pixels per metre stored in the file, or null. */
export function readPngPpm(png: Uint8Array): number | null {
  const c = chunks(png).find((k) => k.type === 'pHYs');
  return c ? new DataView(png.buffer, png.byteOffset).getUint32(c.start + 8) : null;
}
