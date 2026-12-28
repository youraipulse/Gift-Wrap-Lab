import { describe, expect, it } from 'vitest';
import { MOTIFS } from '../../src/core/motifs';
import { buildTile, tileSize, torusDistance, wrapOffsets, type Layout, type MotifShape, type PatternSettings, type Tile } from '../../src/core/pattern';

const shapes = (ids: string[]): MotifShape[] =>
  MOTIFS.filter((m) => ids.includes(m.id)).map((m) => ({ id: m.id, weight: 1, scale: m.scale, radius: m.r / 100, filler: m.filler, variants: m.variants.length }));

const MIXES = [shapes(['tree', 'gift', 'star', 'dot', 'sparkle']), shapes(['mitten']), shapes(MOTIFS.map((m) => m.id)), shapes(['dot'])];
const LAYOUTS: Layout[] = ['grid', 'half-drop', 'brick', 'scatter'];
const base: PatternSettings = { layout: 'scatter', seed: 7, size: 35, spacing: 5, rotation: 20 };

/** Paints motif circles without a canvas: which motif covers each pixel. */
function paint(tile: Tile, px: number, shiftX: number, shiftY: number, wrap: boolean): Int16Array {
  const out = new Int16Array(px * px).fill(-1);
  const k = tile.size / px;
  tile.items.forEach((item, n) => {
    const offsets = wrap ? wrapOffsets(item, tile.size) : [-2, -1, 0, 1, 2].flatMap((x) => [-2, -1, 0, 1, 2].map((y) => [x, y]));
    for (const [ox, oy] of offsets) {
      const cx = item.x + ox * tile.size - shiftX;
      const cy = item.y + oy * tile.size - shiftY;
      for (let y = 0; y < px; y++) {
        for (let x = 0; x < px; x++) {
          if (Math.hypot((x + 0.5) * k - cx, (y + 0.5) * k - cy) < item.radius) out[y * px + x] = n;
        }
      }
    }
  });
  return out;
}

describe('seamless tiling', () => {
  it.each(LAYOUTS)('%s: the tile, repeated and cut half a tile further, matches a direct render', (layout) => {
    const tile = buildTile({ ...base, layout, spacing: 2 }, MIXES[0]);
    const px = 80;
    const one = paint(tile, px, 0, 0, true);
    const direct = paint(tile, px, tile.size / 2, tile.size / 2, false);
    const shifted = one.map((_, i) => one[(((i / px) | 0) + px / 2) % px * px + ((i % px) + px / 2) % px]);
    expect(shifted).toEqual(direct);
  });

  it('has motifs that cross the edge, so the test above means something', () => {
    const tile = buildTile(base, MIXES[0]);
    expect(tile.items.some((i) => wrapOffsets(i, tile.size).length > 1)).toBe(true);
  });

  it.each(['half-drop', 'brick'] as Layout[])('%s keeps its half step across the tile edge', (layout) => {
    const tile = buildTile({ ...base, layout }, MIXES[1]);
    for (const a of tile.items) {
      const near = Math.min(...tile.items.filter((b) => b !== a).map((b) => torusDistance(a, b, tile.size)));
      expect(near).toBeCloseTo(base.size + base.spacing, 6);
    }
  });
});

describe('seed', () => {
  it.each(LAYOUTS)('%s: same seed, same tile; new seed, new tile', (layout) => {
    const s = { ...base, layout };
    expect(buildTile(s, MIXES[2])).toEqual(buildTile(s, MIXES[2]));
    expect(buildTile({ ...s, seed: 8 }, MIXES[2])).not.toEqual(buildTile(s, MIXES[2]));
  });

  it('changing the turn does not move the motifs', () => {
    const at = (rotation: number) => buildTile({ ...base, rotation }, MIXES[0]).items.map((i) => [i.motif, i.x, i.y]);
    expect(at(0)).toEqual(at(90));
  });
});

it('uses the motif size as given for the largest motif', () => {
  expect(tileSize(base)).toBe(240);
  for (const mix of MIXES) expect(Math.max(...buildTile(base, mix).items.map((i) => i.size))).toBe(35);
});

it('uses every motif of the mix', () => {
  for (const layout of LAYOUTS) {
    const used = new Set(buildTile({ ...base, layout }, MIXES[2]).items.map((i) => i.motif));
    expect(used.size).toBe(MOTIFS.length);
  }
});
