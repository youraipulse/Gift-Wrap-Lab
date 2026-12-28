// Paints one seamless tile at a whole number of pixels.

import { wrapOffsets, type Tile } from '../core/pattern';
import type { Palette } from '../core/palettes';
import { drawArt, type Art } from './art';

export function renderTile(tile: Tile, arts: Art[], palette: Palette, px: number, transparent = false, into?: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = into ?? document.createElement('canvas');
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext('2d')!;
  if (!transparent) {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, px, px);
  }
  const byId = new Map(arts.map((a) => [a.id, a]));
  const k = px / tile.size;
  for (const item of tile.items) {
    const art = byId.get(item.motif);
    if (!art) continue;
    for (const [ox, oy] of wrapOffsets(item, tile.size)) {
      ctx.save();
      // Whole-pixel offsets keep the antialiasing identical on both edges.
      ctx.translate(item.x * k + ox * px, item.y * k + oy * px);
      ctx.rotate(item.angle);
      ctx.scale((item.size * k) / 100, (item.size * k) / 100);
      drawArt(ctx, art, item.variant, palette);
      ctx.restore();
    }
  }
  return canvas;
}
