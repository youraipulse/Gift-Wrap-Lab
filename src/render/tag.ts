// Draws tags on a canvas: the page preview and the pattern pictures for the PDF.

import { BLEED, HOLE_RADIUS, roundRectPath, type Slot, type TagLayout, type TagSpec } from '../core/tags';
import { stream } from '../core/rng';
import type { Palette } from '../core/palettes';
import { cssFont, type FontId } from '../fonts';

export const RING_RADIUS = 4.4;
export const CUT = { width: 0.25, dash: [1.6, 1.1] };

/** Every place on the page shows another part of the pattern. */
export function slotShift(seed: number, index: number, tileMm: number): { x: number; y: number } {
  const rng = stream(seed, `tag-${index}`);
  return { x: rng() * tileMm, y: rng() * tileMm };
}

const probe = document.createElement('canvas').getContext('2d')!;
export const measureWith = (font: FontId) => (text: string) => {
  probe.font = cssFont(font, 100);
  return probe.measureText(text).width / 100;
};

/** Pattern inside the cut line plus bleed. The context is in millimetres, origin at the tag. */
export function drawTagPattern(ctx: CanvasRenderingContext2D, spec: TagSpec, tile: HTMLCanvasElement, tileMm: number, shift: Slot) {
  const pattern = ctx.createPattern(tile, 'repeat')!;
  const k = tileMm / tile.width;
  pattern.setTransform(new DOMMatrix([k, 0, 0, k, -shift.x, -shift.y]));
  const outline = new Path2D(spec.outline);
  ctx.fillStyle = ctx.strokeStyle = pattern;
  ctx.lineJoin = 'miter';
  ctx.lineWidth = 2 * BLEED;
  ctx.fill(outline);
  ctx.stroke(outline);
}

export function drawTagFront(ctx: CanvasRenderingContext2D, spec: TagSpec, layout: TagLayout, palette: Palette, font: FontId) {
  const { panel, hole } = spec;
  const { light, dark } = palette.roles;
  ctx.fillStyle = light;
  ctx.fill(new Path2D(roundRectPath(panel.x, panel.y, panel.w, panel.h, panel.r)));
  const disc = (r: number, fill: string) => {
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  disc(RING_RADIUS, light);
  disc(HOLE_RADIUS, '#FFFFFF');
  ctx.strokeStyle = dark;
  ctx.lineWidth = CUT.width;
  ctx.stroke();

  const outline = new Path2D(spec.outline);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = CUT.width * 2.4;
  ctx.stroke(outline);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = CUT.width;
  ctx.setLineDash(CUT.dash);
  ctx.stroke(outline);
  ctx.setLineDash([]);

  ctx.fillStyle = dark;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const run of layout.runs) {
    // Canvas fonts below 1 px are unreliable, so draw big and scale down.
    ctx.save();
    ctx.translate(run.x, run.y);
    ctx.scale(run.size / 100, run.size / 100);
    ctx.font = cssFont(font, 100);
    ctx.fillText(run.text, 0, 0);
    ctx.restore();
  }
}
