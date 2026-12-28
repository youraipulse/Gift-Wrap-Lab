// Turns a dropped file into a bitmap motif. Files never leave the browser.

const MAX_SIDE = 2048;
const TYPES = /^image\/(png|jpeg|webp|svg\+xml)$/;

export interface LoadedImage { bitmap: HTMLCanvasElement; opaque: boolean }

async function svgWithSize(file: File): Promise<Blob> {
  const doc = new DOMParser().parseFromString(await file.text(), 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.nodeName.toLowerCase() !== 'svg') throw new Error(`${file.name} is not a valid SVG.`);
  const box = svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
  const w = box?.[2] || parseFloat(svg.getAttribute('width') ?? '') || 300;
  const h = box?.[3] || parseFloat(svg.getAttribute('height') ?? '') || 300;
  if (!box) svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const k = MAX_SIDE / 2 / Math.max(w, h);
  svg.setAttribute('width', String(w * k));
  svg.setAttribute('height', String(h * k));
  return new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' });
}

export async function loadImage(file: File): Promise<LoadedImage> {
  if (!TYPES.test(file.type)) throw new Error(`${file.name}: use a PNG, JPG, WebP or SVG file.`);
  const url = URL.createObjectURL(file.type === 'image/svg+xml' ? await svgWithSize(file) : file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {
      throw new Error(`${file.name} could not be opened. Save it again as PNG and retry.`);
    });
    const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k));
    const h = Math.max(1, Math.round(img.naturalHeight * k));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return trim(canvas, ctx, file.name);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Cuts empty transparent margins, so the motif size is the size of the drawing. */
function trim(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, name: string): LoadedImage {
  const { width: w, height: h } = canvas;
  const data = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1, clear = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] < 16) { clear++; continue; }
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) throw new Error(`${name} is fully transparent.`);
  const opaque = clear < w * h * 0.01;
  if (opaque) return { bitmap: canvas, opaque };
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext('2d')!.drawImage(canvas, -x0, -y0);
  return { bitmap: out, opaque };
}
