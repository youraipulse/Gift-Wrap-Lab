import { describe, expect, it } from 'vitest';
import { MOTIFS } from '../../src/core/motifs';
import { buildTile, torusDistance, type MotifShape, type PatternSettings } from '../../src/core/pattern';

const shapes = (ids: string[]): MotifShape[] =>
  MOTIFS.filter((m) => ids.includes(m.id)).map((m) => ({ id: m.id, weight: 1, scale: m.scale, radius: m.r / 100, filler: m.filler, variants: m.variants.length }));
const MIXES = [shapes(['tree', 'gift', 'star', 'dot', 'sparkle']), shapes(['mitten']), shapes(MOTIFS.map((m) => m.id)), shapes(['dot'])];
const base: PatternSettings = { layout: 'scatter', seed: 7, size: 35, spacing: 5, rotation: 20 };

describe('scatter spacing', () => {
  const cases = [1, 2, 3, 4, 5, 6].flatMap((seed) => MIXES.flatMap((mix, m) => [0, 5, 25].map((spacing) => ({ seed, m, spacing, mix }))));

  it('keeps the gap between all motifs, across edges too', () => {
    for (const c of cases) {
      const { size, items } = buildTile({ ...base, seed: c.seed, spacing: c.spacing }, c.mix);
      let slack = Infinity;
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          slack = Math.min(slack, torusDistance(items[i], items[j], size) - (items[i].radius + items[j].radius + c.spacing));
        }
      }
      expect(slack).toBeGreaterThan(-1e-5);
    }
  });

  it('leaves no hole that could take another motif', () => {
    for (const c of cases) {
      const { size, items } = buildTile({ ...base, seed: c.seed, spacing: c.spacing }, c.mix);
      let widest = -Infinity;
      const smallest = Math.min(...items.map((i) => i.radius));
      for (let x = 0; x < 50; x++) {
        for (let y = 0; y < 50; y++) {
          const p = { x: (x * size) / 50, y: (y * size) / 50 };
          const room = Math.min(...items.map((i) => torusDistance(p, i, size) - i.radius - c.spacing));
          widest = Math.max(widest, room);
        }
      }
      expect(widest).toBeLessThan(smallest + size / 64);
    }
  });
});
