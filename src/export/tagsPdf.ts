// A4 sheets of tags at actual size. Text is drawn as glyph outlines of the
// bundled fonts, so it prints the same on every device; pattern areas are images.

import { PDFDocument, rgb, type PDFImage } from 'pdf-lib';
import { BLEED, HOLE_RADIUS, PAGE, circlePath, pageSlots, roundRectPath, type TagLayout, type TagSpec } from '../core/tags';
import { mmToPt, mmToPx } from '../core/units';
import type { Palette } from '../core/palettes';
import type { Tile } from '../core/pattern';
import type { FontId } from '../fonts';
import type { Art } from '../render/art';
import { CUT, RING_RADIUS, drawTagPattern, slotShift } from '../render/tag';
import { renderTile } from '../render/tile';
import { toBlob } from './download';
import { openFont, outline } from './glyphs';

const DPI = 300;

export interface TagsPdfInput {
  spec: TagSpec;
  layouts: TagLayout[];
  tile: Tile;
  arts: Art[];
  palette: Palette;
  font: FontId;
  seed: number;
  /** Pattern size on the tag relative to the paper. */
  scale: number;
}

export async function tagsPdf(input: TagsPdfInput): Promise<Blob> {
  const { spec, layouts, tile, arts, palette, seed } = input;
  const fonts = openFont(input.font);
  const color = (hex: string) => rgb(...([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]));
  const light = color(palette.roles.light);
  const dark = color(palette.roles.dark);

  const pdf = await PDFDocument.create();
  pdf.setTitle('Gift tags');
  pdf.setCreator('Gift Wrap Lab');
  pdf.setProducer('Gift Wrap Lab');

  const slots = pageSlots(spec.w, spec.h);
  const tileMm = tile.size * input.scale;
  const tilePx = Math.min(4096, Math.round(mmToPx(tileMm, DPI)));
  const tileCanvas = renderTile(tile, arts, palette, tilePx);

  // One picture per place on the page, reused on every page.
  const pictures: PDFImage[] = [];
  for (let i = 0; i < Math.min(slots.length, layouts.length); i++) {
    const c = document.createElement('canvas');
    const k = mmToPx(1, DPI);
    c.width = Math.round((spec.w + 2 * BLEED) * k);
    c.height = Math.round((spec.h + 2 * BLEED) * k);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.scale(c.width / (spec.w + 2 * BLEED), c.height / (spec.h + 2 * BLEED));
    ctx.translate(BLEED, BLEED);
    drawTagPattern(ctx, spec, tileCanvas, tileMm, slotShift(seed, i, tileMm));
    pictures.push(await pdf.embedJpg(await (await toBlob(c, 'image/jpeg', 0.94)).arrayBuffer()));
  }

  const scale = mmToPt(1);
  for (let start = 0; start < layouts.length; start += slots.length) {
    const page = pdf.addPage([mmToPt(PAGE.w), mmToPt(PAGE.h)]);
    layouts.slice(start, start + slots.length).forEach((layout, i) => {
      const slot = slots[i];
      const at = { x: mmToPt(slot.x), y: mmToPt(PAGE.h - slot.y), scale };
      page.drawImage(pictures[i], {
        x: mmToPt(slot.x - BLEED),
        y: mmToPt(PAGE.h - slot.y - spec.h - BLEED),
        width: mmToPt(spec.w + 2 * BLEED),
        height: mmToPt(spec.h + 2 * BLEED),
      });
      const { panel, hole } = spec;
      page.drawSvgPath(roundRectPath(panel.x, panel.y, panel.w, panel.h, panel.r), { ...at, color: light });
      page.drawSvgPath(circlePath(hole.x, hole.y, RING_RADIUS), { ...at, color: light });
      page.drawSvgPath(circlePath(hole.x, hole.y, HOLE_RADIUS), { ...at, color: rgb(1, 1, 1), borderColor: dark, borderWidth: CUT.width });
      page.drawSvgPath(spec.outline, { ...at, borderColor: rgb(1, 1, 1), borderWidth: CUT.width * 2.4 });
      page.drawSvgPath(spec.outline, { ...at, borderColor: rgb(0, 0, 0), borderWidth: CUT.width, borderDashArray: CUT.dash });
      for (const run of layout.runs) {
        const { path } = outline(run.text, run.size, fonts);
        if (path) page.drawSvgPath(path, { x: mmToPt(slot.x + run.x), y: mmToPt(PAGE.h - slot.y - run.y), scale, color: dark });
      }
    });
  }
  return new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
}
