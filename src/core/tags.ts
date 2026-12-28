// Gift tags: shapes, text fitting and packing on the page. Millimetres only,
// no canvas and no PDF here, so the screen and the PDF share one layout.

export type TagShape = 'classic' | 'rounded' | 'circle';
export type TagSize = 'small' | 'medium';

export const MAX_TAGS = 100;
export const PAGE = { w: 210, h: 297, margin: 8, gap: 5 };
/** The pattern runs past the cut line, so a slightly crooked cut stays clean. */
export const BLEED = 1.5;
export const HOLE_RADIUS = 2.5;

export interface Rect { x: number; y: number; w: number; h: number }

export interface TagSpec {
  w: number;
  h: number;
  /** Cut line as an SVG path, origin at the top left corner of the tag. */
  outline: string;
  hole: { x: number; y: number };
  panel: Rect & { r: number };
}

const n = (v: number) => String(Math.round(v * 1000) / 1000);

export function roundRectPath(x: number, y: number, w: number, h: number, r: number): string {
  return `M${n(x + r)} ${n(y)}H${n(x + w - r)}A${r} ${r} 0 0 1 ${n(x + w)} ${n(y + r)}V${n(y + h - r)}A${r} ${r} 0 0 1 ${n(x + w - r)} ${n(y + h)}` +
    `H${n(x + r)}A${r} ${r} 0 0 1 ${n(x)} ${n(y + h - r)}V${n(y + r)}A${r} ${r} 0 0 1 ${n(x + r)} ${n(y)}Z`;
}

export const circlePath = (cx: number, cy: number, r: number) =>
  `M${n(cx - r)} ${n(cy)}A${r} ${r} 0 1 1 ${n(cx + r)} ${n(cy)}A${r} ${r} 0 1 1 ${n(cx - r)} ${n(cy)}Z`;

export function tagSpec(shape: TagShape, size: TagSize): TagSpec {
  if (shape === 'circle') {
    const d = size === 'small' ? 60 : 75;
    const pw = d * 0.8;
    const ph = d * 0.38;
    return { w: d, h: d, outline: circlePath(d / 2, d / 2, d / 2), hole: { x: d / 2, y: 7 }, panel: { x: (d - pw) / 2, y: d * 0.42, w: pw, h: ph, r: 3 } };
  }
  const [w, h] = size === 'small' ? [50, 80] : [60, 90];
  const cut = w * 0.24;
  const outline = shape === 'classic'
    ? `M${n(cut)} 0H${n(w - cut)}L${w} ${n(cut)}V${h}H0V${n(cut)}Z`
    : roundRectPath(0, 0, w, h, 7);
  const ph = h * 0.4;
  return { w, h, outline, hole: { x: w / 2, y: 8 }, panel: { x: 5, y: h - ph - 5, w: w - 10, h: ph, r: 2.5 } };
}

export interface Slot { x: number; y: number }

/** Places on one page, centred, in reading order. */
export function pageSlots(w: number, h: number): Slot[] {
  const fit = (space: number, item: number) => Math.max(1, Math.floor((space - 2 * PAGE.margin + PAGE.gap + 1e-6) / (item + PAGE.gap)));
  const cols = fit(PAGE.w, w);
  const rows = fit(PAGE.h, h);
  const x0 = (PAGE.w - cols * w - (cols - 1) * PAGE.gap) / 2;
  const y0 = (PAGE.h - rows * h - (rows - 1) * PAGE.gap) / 2;
  return Array.from({ length: cols * rows }, (_, i) => ({
    x: x0 + (i % cols) * (w + PAGE.gap),
    y: y0 + Math.floor(i / cols) * (h + PAGE.gap),
  }));
}

/** One name per line; blank lines are skipped. */
export function parseNames(text: string): { names: string[]; dropped: number } {
  const all = text.replace(/^\uFEFF/, '').split(/\r?\n/).map((l) => l.trim().replace(/\s+/g, ' ')).filter(Boolean);
  return { names: all.slice(0, MAX_TAGS), dropped: Math.max(0, all.length - MAX_TAGS) };
}

/** Bundled tag fonts cover Latin and Cyrillic only. */
export const isSupportedText = (text: string) =>
  /^[\u0020-\u007E\u00A0-\u024F\u0400-\u052F\u1E00-\u1EFF\u2010-\u2027\u2030-\u203A\u20AC\u20BD\u2116\u2122]*$/.test(text);

/** Text width at font size 1. */
export type Measure = (text: string) => number;

export interface Fitted { lines: string[]; size: number; overflow: boolean }

const LINE = 1.12;

/**
 * One line, shrunk while it stays comfortable to read; then two lines if that is
 * larger; then down to the minimum; then cut and flagged.
 */
export function fitText(text: string, maxW: number, maxH: number, max: number, min: number, measure: Measure, comfort = min): Fitted {
  const top = Math.min(max, maxH / LINE);
  const one = Math.min(top, maxW / Math.max(1e-6, measure(text)));
  if (one >= comfort) return { lines: [text], size: one, overflow: false };

  let best: Fitted = { lines: [text], size: one, overflow: false };
  // A line may end at a space or after a hyphen.
  for (const m of text.matchAll(/ |(?<=\S)-(?=\S)/g)) {
    const lines = [text.slice(0, m.index + 1).trimEnd(), text.slice(m.index + 1)];
    const size = Math.min(max, maxH / (2 * LINE), maxW / Math.max(...lines.map(measure)));
    if (size > best.size) best = { lines, size, overflow: false };
  }
  if (best.size >= min) return best;

  // Still too long at the smallest readable size: cut it and say so.
  let cut = text;
  const size = Math.min(min, top);
  while (cut.length > 1 && measure(cut + '…') * size > maxW) cut = cut.slice(0, -1);
  return { lines: [cut.trimEnd() + '…'], size, overflow: true };
}

export interface TextRun { text: string; size: number; /** Centre. */ x: number; /** Baseline. */ y: number; strong: boolean }

export interface TagText { toLabel: string; name: string; fromLabel: string; from: string }

export interface TagLayout { runs: TextRun[]; overflow: boolean }

/**
 * Lays out the text panel: "To", the name as large as it fits, then "From".
 * fontScale evens out fonts that look small at the same size, like handwriting.
 */
export function layoutTag(spec: TagSpec, t: TagText, measure: Measure, fontScale = 1): TagLayout {
  const { panel } = spec;
  const cx = panel.x + panel.w / 2;
  const maxW = panel.w - 6;
  const k = panel.h / 36;
  const small = 4.4 * k * fontScale;
  const runs: TextRun[] = [];
  let overflow = false;
  let top = panel.y + 3 * k;
  let bottom = panel.y + panel.h - 3 * k;

  if (t.toLabel) {
    const f = fitText(t.toLabel, maxW, small * 1.2, small, 2.2, measure);
    runs.push({ text: f.lines[0], size: f.size, x: cx, y: top + small * 0.85, strong: false });
    overflow ||= f.overflow;
    top += small * 1.3;
  }
  const from = [t.fromLabel, t.from].filter(Boolean).join(' ');
  if (t.from) {
    const f = fitText(from, maxW, small * 1.2, small, 2.2, measure);
    runs.push({ text: f.lines[0], size: f.size, x: cx, y: bottom - small * 0.2, strong: false });
    overflow ||= f.overflow;
    bottom -= small * 1.3;
  }
  const f = fitText(t.name, maxW, bottom - top, 13 * k * fontScale, 3.2 * fontScale, measure, 7.5 * k);
  const block = f.lines.length * f.size * LINE;
  f.lines.forEach((text, i) => {
    runs.push({ text, size: f.size, x: cx, y: (top + bottom) / 2 - block / 2 + (i + 0.5) * f.size * LINE + f.size * 0.34, strong: true });
  });
  return { runs, overflow: overflow || f.overflow };
}
