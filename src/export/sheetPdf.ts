// The sheet of wrapping paper at actual size. Built-in motifs and text stay
// vector; the user's images are embedded once each and placed many times.

import { PDFDocument, PDFName, type PDFRef } from 'pdf-lib';
import { MARGIN, OVERLAP, SCALE_BAR, type SheetPage, type SheetPlan } from '../core/sheet';
import { roundRectPath } from '../core/tags';
import { mmToPt, mmToPx } from '../core/units';
import { pathOperators } from '../core/vector';
import type { Palette } from '../core/palettes';
import type { Tile } from '../core/pattern';
import { TEXT_VARIANTS, drawArt, slotColor, textBox, type Art } from '../render/art';
import { toBlob } from './download';
import { openFont, outline } from './glyphs';

const IMAGE_DPI = 300;
const n = (v: number) => String(Number(v.toFixed(4)));
const rgb = (hex: string) => [1, 3, 5].map((i) => n(parseInt(hex.slice(i, i + 2), 16) / 255)).join(' ');
const fill = (d: string, color: string) => `${rgb(color)} rg\n${pathOperators(d)}\nf`;

export interface SheetPdfInput { plan: SheetPlan; tile: Tile; arts: Art[]; palette: Palette }

/** One reusable drawing per motif and colour variant, in the -50..50 box, y down. */
async function motifForm(pdf: PDFDocument, art: Art, variant: number, palette: Palette, sizeMm: number): Promise<PDFRef> {
  const form = (body: string, resources = {}) =>
    pdf.context.register(pdf.context.flateStream(body, { Type: 'XObject', Subtype: 'Form', BBox: [-80, -80, 80, 80], Resources: resources }));

  if (art.kind === 'builtin') {
    const v = art.motif.variants[variant % art.motif.variants.length];
    return form(['1 J 1 j', ...art.motif.layers.map((l) => [
      'q',
      l.clip ? `${pathOperators(l.clip)}\nW n` : '',
      l.t ? `1 0 0 1 ${l.t[0]} ${l.t[1]} cm` : '',
      l.fill ? fill(l.d, slotColor(l.fill, v, palette)) : '',
      l.stroke ? `${rgb(slotColor(l.stroke, v, palette))} RG ${l.w ?? 4} w\n${pathOperators(l.d)}\nS` : '',
      'Q',
    ].filter(Boolean).join('\n'))].join('\n'));
  }

  if (art.kind === 'text') {
    const box = textBox(art);
    const fonts = openFont(art.font);
    const color = palette.roles[art.color === 'mix' ? TEXT_VARIANTS[variant % TEXT_VARIANTS.length] : art.color];
    return form(box.lines.map((l) => `q 1 0 0 1 ${n(l.x)} ${n(l.y)} cm\n${fill(outline(l.text, box.px, fonts, 'left').path, color)}\nQ`).join('\n'));
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(2048, Math.ceil(mmToPx(sizeMm, IMAGE_DPI)));
  const ctx = canvas.getContext('2d')!;
  ctx.scale(canvas.width / 100, canvas.height / 100);
  ctx.translate(50, 50);
  drawArt(ctx, art, 0, palette);
  const image = await pdf.embedPng(await (await toBlob(canvas)).arrayBuffer());
  return form('q 100 0 0 -100 -50 50 cm /Im Do Q', { XObject: { Im: image.ref } });
}

export async function sheetPdf({ plan, tile, arts, palette }: SheetPdfInput): Promise<Blob> {
  const pdf = await PDFDocument.create();
  pdf.setTitle('Wrapping paper');
  pdf.setCreator('Gift Wrap Lab');
  pdf.setProducer('Gift Wrap Lab');

  const byId = new Map(arts.map((a) => [a.id, a]));
  const forms: Record<string, PDFRef> = {};
  const nameOf = (motif: string, variant: number) => `M${arts.findIndex((a) => a.id === motif)}v${variant}`;
  for (const item of tile.items) {
    const name = nameOf(item.motif, item.variant);
    if (!forms[name]) forms[name] = await motifForm(pdf, byId.get(item.motif)!, item.variant, palette, item.size);
  }

  const label = openFont('rubik');
  const text = (t: string, size: number, x: number, y: number) =>
    `q 1 0 0 1 ${n(x)} ${n(y)} cm\n${fill(outline(t, size, label, 'left').path, '#000000')}\nQ`;

  const scaleBar = (x: number, y: number) => [
    '0 0 0 RG 0.3 w 0 J',
    ...[[x, y, x + SCALE_BAR, y], // The outer ticks sit inside the bar, so it measures 50 mm from edge to edge.
      ...[0.15, 10, 20, 30, 40, SCALE_BAR - 0.15].map((d) => [x + d, y - (d % 10 ? 2 : 1), x + d, y])]
      .map(([x1, y1, x2, y2]) => `${n(x1)} ${n(y1)} m ${n(x2)} ${n(y2)} l S`),
    text('50 mm', 2.6, x + SCALE_BAR + 2, y),
  ].join('\n');

  const pattern = (page: SheetPage) => {
    const out = ['q', `${n(page.left)} ${n(page.top)} ${n(page.w)} ${n(page.h)} re W n`,
      `${rgb(palette.bg)} rg ${n(page.left)} ${n(page.top)} ${n(page.w)} ${n(page.h)} re f`];
    // Sheet coordinates to paper coordinates.
    const dx = page.left - page.x;
    const dy = page.top - page.y;
    for (const item of tile.items) {
      const from = (start: number, at: number) => Math.ceil((start - item.radius - at) / tile.size);
      const to = (end: number, at: number) => Math.floor((end + item.radius - at) / tile.size);
      const k = item.size / 100;
      const c = Math.cos(item.angle) * k;
      const s = Math.sin(item.angle) * k;
      for (let i = from(page.x, item.x); i <= to(page.x + page.w, item.x); i++) {
        for (let j = from(page.y, item.y); j <= to(page.y + page.h, item.y); j++) {
          out.push(`q ${c.toFixed(6)} ${s.toFixed(6)} ${(-s).toFixed(6)} ${c.toFixed(6)} ${n(item.x + i * tile.size + dx)} ${n(item.y + j * tile.size + dy)} cm /${nameOf(item.motif, item.variant)} Do Q`);
        }
      }
    }
    return [...out, 'Q'].join('\n');
  };

  /** Cut ticks in the margin, and the line under the strip that the next page covers. */
  const marks = (page: SheetPage) => {
    const l = page.left;
    const t = page.top;
    const r = l + page.w;
    const b = t + page.h;
    const lastCol = page.col === plan.cols - 1;
    const lastRow = page.row === plan.rows - 1;
    const seg = (x1: number, y1: number, x2: number, y2: number) => `${n(x1)} ${n(y1)} m ${n(x2)} ${n(y2)} l S`;
    const out = ['0 0 0 RG 0 0 0 rg 0.25 w 0 J'];
    for (const x of lastCol ? [l, r] : [l]) out.push(seg(x, t - 5, x, t - 1), seg(x, b + 1, x, b + 5));
    for (const y of lastRow ? [t, b] : [t]) out.push(seg(l - 5, y, l - 1, y), seg(r + 1, y, r + 5, y));

    // Both lines sit just inside the covered strip, so none shows after taping.
    const edge = (x1: number, y1: number, x2: number, y2: number, ox: number, oy: number) => {
      out.push('1 1 1 RG 0.6 w', seg(x1 + ox * 0.4, y1 + oy * 0.4, x2 + ox * 0.4, y2 + oy * 0.4));
      out.push('0 0 0 RG 0.25 w [2 1.4] 0 d', seg(x1 + ox * 0.4, y1 + oy * 0.4, x2 + ox * 0.4, y2 + oy * 0.4), '[] 0 d');
      for (const k of [0.25, 0.5, 0.75]) {
        const x = x1 + (x2 - x1) * k + ox * 0.8;
        const y = y1 + (y2 - y1) * k + oy * 0.8;
        // Arrow that points at the line.
        out.push(`1 1 1 RG 0.5 w ${n(x)} ${n(y)} m ${n(x + ox * 4 + oy * 2)} ${n(y + oy * 4 + ox * 2)} l ${n(x + ox * 4 - oy * 2)} ${n(y + oy * 4 - ox * 2)} l h B`);
      }
    };
    if (!lastCol) edge(r - OVERLAP, t, r - OVERLAP, b, 1, 0);
    if (!lastRow) edge(l, b - OVERLAP, r, b - OVERLAP, 0, 1);
    return out.join('\n');
  };

  plan.pages.forEach((page, i) => {
    const body = [pattern(page)];
    if (plan.edgeToEdge) {
      const y = page.top + page.h - 16;
      const x = page.left + 8;
      body.push(fill(roundRectPath(x, y, 68, 8, 1), '#FFFFFF'), scaleBar(x + 3, y + 5.6));
    } else {
      const y = page.top + page.h + 9;
      body.push(marks(page), scaleBar(MARGIN.side + 8, y));
      const where = plan.pages.length > 1 ? `Page ${i + 1} of ${plan.pages.length}, row ${page.row + 1}, column ${page.col + 1}. ` : '';
      body.push(text(`${where}Print at 100 percent, not "fit to page".`, 2.6, MARGIN.side + 73, y));
    }
    const k = mmToPt(1);
    const height = mmToPt(plan.paperH);
    const content = pdf.context.register(pdf.context.flateStream(`${n(k)} 0 0 ${n(-k)} 0 ${n(height)} cm\n${body.join('\n')}`));
    const node = pdf.addPage([mmToPt(plan.paperW), height]).node;
    node.set(PDFName.of('Contents'), content);
    node.set(PDFName.of('Resources'), pdf.context.obj({ XObject: forms }));
  });
  return new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
}
