// Draws one motif: built-in, the user's image or text. The context is already
// moved and scaled so that the motif box runs from -50 to 50.

import type { BuiltinMotif, Slot, Variant } from '../core/motifs';
import type { MotifShape } from '../core/pattern';
import { mix, type Palette, type Role } from '../core/palettes';
import { cssFont, type FontId } from '../fonts';

export type ImageShape = 'plain' | 'rounded' | 'circle' | 'sticker';

export interface BuiltinArt { kind: 'builtin'; id: string; name: string; weight: number; motif: BuiltinMotif }
export interface ImageArt { kind: 'image'; id: string; name: string; weight: number; bitmap: HTMLCanvasElement; opaque: boolean; shape: ImageShape }
export interface TextArt { kind: 'text'; id: string; name: string; weight: number; font: FontId; color: Role | 'mix' }
export type Art = BuiltinArt | ImageArt | TextArt;

export const TEXT_VARIANTS: Role[] = ['red', 'green', 'blue', 'gold'];

const paths = new Map<string, Path2D>();
function path(d: string): Path2D {
  let p = paths.get(d);
  if (!p) paths.set(d, (p = new Path2D(d)));
  return p;
}

export function slotColor(slot: Slot, v: Variant, palette: Palette): string {
  const c = palette.roles;
  if (slot === 'light' || slot === 'dark') return c[slot];
  const base = c[v[slot[0] === 'a' ? 0 : slot[0] === 'b' ? 1 : 2]];
  if (slot[1] === 'D') return mix(base, c.dark, base === c.light ? 0.16 : 0.22);
  if (slot[1] === 'L') return mix(base, '#FFFFFF', 0.5);
  return base;
}

/** Drawn width and height of an image inside the 100-unit box. */
function imageBox(a: ImageArt): [number, number] {
  if (a.shape === 'circle') return [100, 100];
  const k = 100 / Math.max(a.bitmap.width, a.bitmap.height);
  return [a.bitmap.width * k, a.bitmap.height * k];
}

const probe = document.createElement('canvas').getContext('2d')!;
interface TextBox { px: number; w: number; h: number; lines: { text: string; x: number; y: number }[] }
const boxes = new Map<string, TextBox>();

/** Every way to break words into one, two or three lines. */
function lineBreaks(words: string[]): string[][] {
  const out: string[][] = [[words.join(' ')]];
  for (let i = 1; i < words.length; i++) {
    out.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
    for (let j = i + 1; j < words.length; j++) out.push([words.slice(0, i), words.slice(i, j), words.slice(j)].map((w) => w.join(' ')));
  }
  return out;
}

/** Breaks the text the way that fills the motif box best, so letters stay large. */
export function textBox(a: TextArt): TextBox {
  const key = `${a.font}|${a.name}`;
  const known = boxes.get(key);
  if (known) return known;
  probe.font = cssFont(a.font, 100);
  probe.textAlign = 'left';
  const leading = a.font === 'caveat' ? 78 : 96;
  let best: TextBox | null = null;
  for (const texts of lineBreaks(a.name.split(/\s+/))) {
    const m = texts.map((t) => probe.measureText(t));
    const w = Math.max(...m.map((x) => x.actualBoundingBoxLeft + x.actualBoundingBoxRight));
    const top = -m[0].actualBoundingBoxAscent;
    const bottom = (texts.length - 1) * leading + m[m.length - 1].actualBoundingBoxDescent;
    const k = 100 / Math.max(w, bottom - top, 1);
    if (best && 100 * k <= best.px) continue;
    best = {
      px: 100 * k, w: w * k, h: (bottom - top) * k,
      lines: texts.map((text, i) => ({
        text,
        x: ((m[i].actualBoundingBoxLeft - m[i].actualBoundingBoxRight) / 2) * k,
        y: (i * leading - (top + bottom) / 2) * k,
      })),
    };
  }
  boxes.set(key, best!);
  return best!;
}

export function shapeOf(a: Art): MotifShape {
  const base = { id: a.id, weight: a.weight, scale: 1, filler: false, variants: 1 };
  if (a.kind === 'builtin') {
    return { ...base, scale: a.motif.scale, filler: a.motif.filler, radius: a.motif.r / 100, variants: a.motif.variants.length };
  }
  if (a.kind === 'text') {
    const b = textBox(a);
    return { ...base, radius: Math.hypot(b.w, b.h) / 200, variants: a.color === 'mix' ? TEXT_VARIANTS.length : 1 };
  }
  const [w, h] = imageBox(a);
  // Rounded corners never reach the full diagonal.
  const k = a.shape === 'rounded' || a.shape === 'sticker' ? 0.94 : 1;
  return { ...base, radius: a.shape === 'circle' ? 0.5 : (Math.hypot(w, h) / 200) * k };
}

export function drawArt(ctx: CanvasRenderingContext2D, a: Art, variant: number, palette: Palette) {
  if (a.kind === 'builtin') {
    const v = a.motif.variants[variant % a.motif.variants.length];
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const l of a.motif.layers) {
      ctx.save();
      if (l.clip) ctx.clip(path(l.clip));
      if (l.t) ctx.translate(...l.t);
      if (l.fill) {
        ctx.fillStyle = slotColor(l.fill, v, palette);
        ctx.fill(path(l.d));
      }
      if (l.stroke) {
        ctx.strokeStyle = slotColor(l.stroke, v, palette);
        ctx.lineWidth = l.w ?? 4;
        ctx.stroke(path(l.d));
      }
      ctx.restore();
    }
    return;
  }

  if (a.kind === 'text') {
    const b = textBox(a);
    ctx.font = cssFont(a.font, b.px);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = palette.roles[a.color === 'mix' ? TEXT_VARIANTS[variant % TEXT_VARIANTS.length] : a.color];
    for (const l of b.lines) ctx.fillText(l.text, l.x, l.y);
    return;
  }

  const [w, h] = imageBox(a);
  const { width: iw, height: ih } = a.bitmap;
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  if (a.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, Math.PI * 2);
    ctx.clip();
    const k = 100 / Math.min(iw, ih);
    ctx.drawImage(a.bitmap, (-iw * k) / 2, (-ih * k) / 2, iw * k, ih * k);
  } else if (a.shape === 'plain') {
    ctx.drawImage(a.bitmap, -w / 2, -h / 2, w, h);
  } else {
    const border = a.shape === 'sticker' ? 5 : 0;
    if (border) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 14);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.roundRect(-w / 2 + border, -h / 2 + border, w - 2 * border, h - 2 * border, border ? 10 : 14);
    ctx.clip();
    const k = Math.max((w - 2 * border) / iw, (h - 2 * border) / ih);
    ctx.drawImage(a.bitmap, (-iw * k) / 2, (-ih * k) / 2, iw * k, ih * k);
  }
  ctx.restore();
}
