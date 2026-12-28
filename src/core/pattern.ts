// Pattern generation: a pure, seeded function. The same input always gives the
// same tile. All lengths are millimetres; the tile is square and wraps around.

import { shuffle, stream, type Rng } from './rng';

export type Layout = 'grid' | 'half-drop' | 'brick' | 'scatter';

/** What the engine needs to know about a motif. The drawing itself lives elsewhere. */
export interface MotifShape {
  id: string;
  /** Share of this motif in the mix: 1, 2 or 3. */
  weight: number;
  /** Size relative to the size set by the user (1 = full size). */
  scale: number;
  /** Radius of the surrounding circle, relative to the drawn size (0.5 = a disc). */
  radius: number;
  filler: boolean;
  /** Number of colour variants. */
  variants: number;
}

export interface PatternSettings {
  layout: Layout;
  seed: number;
  /** Size of the largest motif. */
  size: number;
  /** Gap between motifs. */
  spacing: number;
  /** Largest random turn to either side, in degrees. */
  rotation: number;
}

export interface Item {
  motif: string;
  x: number;
  y: number;
  /** Drawn size of the motif box. */
  size: number;
  /** Radians. */
  angle: number;
  variant: number;
  /** Radius of the surrounding circle. */
  radius: number;
}

export interface Tile {
  size: number;
  items: Item[];
}

/** Steps per tile side. Even, so half-drop and brick close seamlessly. */
export const STEPS = 6;

const wrap = (v: number, size: number) => ((v % size) + size) % size;
/** Shortest signed distance on a wrapped axis. Both points lie inside the tile. */
const delta = (a: number, b: number, size: number) => {
  const d = a - b;
  return d > size / 2 ? d - size : d < -size / 2 ? d + size : d;
};
export function torusDistance(a: { x: number; y: number }, b: { x: number; y: number }, size: number): number {
  const dx = delta(a.x, b.x, size);
  const dy = delta(a.y, b.y, size);
  return Math.sqrt(dx * dx + dy * dy);
}

/** Splits `count` places between motifs by weight (largest remainder). */
function distribute(motifs: MotifShape[], count: number, rng: Rng): MotifShape[] {
  const total = motifs.reduce((s, m) => s + m.weight, 0);
  const rows = motifs.map((m) => {
    const exact = (count * m.weight) / total;
    return { m, n: Math.floor(exact), rest: exact % 1 };
  });
  let left = count - rows.reduce((s, r) => s + r.n, 0);
  for (const r of shuffle(rows, rng).sort((a, b) => b.rest - a.rest)) {
    if (left-- <= 0) break;
    r.n++;
  }
  return shuffle(rows.flatMap((r) => Array<MotifShape>(r.n).fill(r.m)), rng);
}

interface Spot { x: number; y: number; motif: MotifShape; size: number; radius: number }

/** Swaps motifs between places until equal ones are far apart. */
function spreadEqual(spots: Spot[], tile: number, rng: Rng) {
  const n = spots.length;
  if (n < 3) return;
  const energy = (i: number, id: string, skip: number) => {
    let e = 0;
    for (let k = 0; k < n; k++) {
      if (k === i || k === skip || spots[k].motif.id !== id) continue;
      e += 1 / Math.max(1e-6, torusDistance(spots[i], spots[k], tile) ** 3);
    }
    return e;
  };
  for (let step = 0; step < n * 60; step++) {
    const i = Math.floor(rng() * n);
    const j = Math.floor(rng() * n);
    const a = spots[i];
    const b = spots[j];
    if (a.motif.id === b.motif.id || a.motif.filler !== b.motif.filler) continue;
    // Only motifs of the same footprint may trade places, so no overlap can appear.
    if (Math.abs(a.radius - b.radius) > 1e-6) continue;
    const before = energy(i, a.motif.id, j) + energy(j, b.motif.id, i);
    const after = energy(i, b.motif.id, j) + energy(j, a.motif.id, i);
    if (after < before) {
      [a.motif, b.motif] = [b.motif, a.motif];
      [a.size, b.size] = [b.size, a.size];
    }
  }
}

function latticeSpots(s: PatternSettings, motifs: MotifShape[], tile: number): Spot[] {
  const pitch = tile / STEPS;
  const rng = stream(s.seed, 'mix');
  const big = motifs.filter((m) => !m.filler);
  const small = big.length ? motifs.filter((m) => m.filler) : [];
  const mains = big.length ? big : motifs;

  const cells: { x: number; y: number }[] = [];
  const gaps: { x: number; y: number }[] = [];
  for (let i = 0; i < STEPS; i++) {
    for (let j = 0; j < STEPS; j++) {
      const x = (i + 0.5) * pitch;
      const y = (j + 0.5) * pitch;
      const odd = 0.5 * pitch;
      if (s.layout === 'grid') {
        cells.push({ x, y });
        gaps.push({ x: x + odd, y: y + odd });
      } else if (s.layout === 'half-drop') {
        const cy = y + (i % 2 ? odd : 0);
        cells.push({ x, y: cy });
        gaps.push({ x: x + 0.375 * pitch, y: cy + odd }, { x: x - 0.375 * pitch, y: cy + odd });
      } else {
        const cx = x + (j % 2 ? odd : 0);
        cells.push({ x: cx, y });
        gaps.push({ x: cx + odd, y: y + 0.375 * pitch }, { x: cx + odd, y: y - 0.375 * pitch });
      }
    }
  }
  const place = (at: { x: number; y: number }, motif: MotifShape, limit: number): Spot => {
    const full = s.size * motif.scale;
    const size = Math.min(full, limit / motif.radius);
    return { x: wrap(at.x, tile), y: wrap(at.y, tile), motif, size, radius: size * motif.radius };
  };

  const list = distribute(mains, cells.length, rng);
  // Swaps compare footprints; in a lattice every place is equal, so level them.
  const spots = cells.map((c, i) => ({ ...place(c, list[i], Infinity), radius: 0 }));
  spreadEqual(spots, tile, rng);
  for (const p of spots) p.radius = p.size * p.motif.radius;
  if (!small.length) return spots;

  const hole = (s.layout === 'grid' ? Math.SQRT1_2 : 0.625) * pitch - s.size / 2;
  const pick = distribute(small, gaps.length, rng);
  const extra = gaps.map((g, i) => ({ ...place(g, pick[i], Math.max(1, hole - s.spacing * 0.3)), radius: 0 }));
  spreadEqual(extra, tile, rng);
  for (const p of extra) p.radius = p.size * p.motif.radius;
  return [...spots, ...extra];
}

/** Share of the tile covered by motif circles (each grown by half the gap). */
const SCATTER_FILL = 0.8;

function scatterSpots(s: PatternSettings, motifs: MotifShape[], tile: number): Spot[] {
  const rng = stream(s.seed, 'scatter');
  const grown = (m: MotifShape) => s.size * m.scale * m.radius + s.spacing / 2;
  const share = (m: MotifShape) => m.weight * (m.filler ? 1.6 : 1);
  const mean = motifs.reduce((sum, m) => sum + share(m) * Math.PI * grown(m) ** 2, 0) / motifs.reduce((sum, m) => sum + share(m), 0);
  const count = Math.max(1, Math.round((SCATTER_FILL * tile * tile) / mean));
  const list = distribute(motifs.map((m) => ({ ...m, weight: share(m) })), count, rng)
    .map((m) => motifs.find((x) => x.id === m.id)!)
    .sort((a, b) => grown(b) - grown(a));

  const spots: Spot[] = [];
  const make = (x: number, y: number, motif: MotifShape): Spot => {
    const size = s.size * motif.scale;
    return { x, y, motif, size, radius: size * motif.radius };
  };
  // Clearance left around a point after existing motifs and the gap.
  const room = (x: number, y: number) => {
    let best = Infinity;
    for (const o of spots) best = Math.min(best, torusDistance({ x, y }, o, tile) - o.radius - s.spacing);
    return best;
  };

  // 1. Best-candidate start: big motifs first, each into the emptiest of a few places.
  for (const motif of list) {
    let best = { x: 0, y: 0, d: -Infinity };
    for (let k = 0; k < 24; k++) {
      const x = rng() * tile;
      const y = rng() * tile;
      const d = room(x, y);
      if (d > best.d) best = { x, y, d };
    }
    spots.push(make(best.x, best.y, motif));
  }

  // 2. Push overlapping neighbours apart on the wrapped tile.
  for (let round = 0; round < 400; round++) {
    let moved = false;
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        const a = spots[i];
        const b = spots[j];
        const need = a.radius + b.radius + s.spacing;
        let dx = delta(a.x, b.x, tile);
        let dy = delta(a.y, b.y, tile);
        let d = dx * dx + dy * dy;
        if (d >= need * need) continue;
        d = Math.sqrt(d);
        if (d < 1e-6) { dx = 1; dy = 0; d = 1; }
        const push = (need * 1.004 - d) / 2 / d;
        a.x = wrap(a.x + dx * push, tile);
        a.y = wrap(a.y + dy * push, tile);
        b.x = wrap(b.x - dx * push, tile);
        b.y = wrap(b.y - dy * push, tile);
        moved = true;
      }
    }
    if (!moved) break;
  }

  // 3. Whatever still collides goes away, smallest first.
  for (let i = spots.length - 1; i >= 0; i--) {
    const a = spots[i];
    const hit = spots.some((b, j) => j !== i && torusDistance(a, b, tile) < a.radius + b.radius + s.spacing - 1e-6);
    if (hit && spots.length > 1) spots.splice(i, 1);
  }

  // 4. Fill every remaining hole that can take a motif.
  const bySize = [...motifs].sort((a, b) => b.scale * b.radius - a.scale * a.radius);
  const cells = 64;
  const probes = Array.from({ length: cells * cells }, (_, i) => {
    const x = (((i % cells) + 0.5) * tile) / cells;
    const y = ((Math.floor(i / cells) + 0.5) * tile) / cells;
    return { x, y, d: room(x, y) };
  });
  for (let guard = 0; guard < 200; guard++) {
    let best = probes[0];
    for (const p of probes) if (p.d > best.d) best = p;
    const fit = bySize.filter((m) => s.size * m.scale * m.radius <= best.d);
    if (!fit.length) break;
    const widest = fit[0].scale * fit[0].radius;
    const same = fit.filter((m) => m.scale * m.radius > widest - 1e-6);
    const added = make(best.x, best.y, same[Math.floor(rng() * same.length)]);
    spots.push(added);
    for (const p of probes) p.d = Math.min(p.d, torusDistance(p, added, tile) - added.radius - s.spacing);
  }

  spreadEqual(spots, tile, rng);
  return spots;
}

/** Scales are relative to the largest chosen motif, so "size" is always honest. */
function normalise(motifs: MotifShape[]): MotifShape[] {
  const top = Math.max(...motifs.map((m) => m.scale));
  return motifs.map((m) => ({ ...m, scale: m.scale / top }));
}

export const tileSize = (s: Pick<PatternSettings, 'size' | 'spacing'>) => (s.size + s.spacing) * STEPS;

export function buildTile(s: PatternSettings, input: MotifShape[]): Tile {
  const size = tileSize(s);
  if (!input.length) return { size, items: [] };
  const motifs = normalise(input);
  const spots = s.layout === 'scatter' ? scatterSpots(s, motifs, size) : latticeSpots(s, motifs, size);

  const turn = stream(s.seed, 'turn');
  const colour = stream(s.seed, 'colour');
  const next = new Map<string, number>();
  const items = spots.map((p): Item => {
    const k = next.get(p.motif.id) ?? Math.floor(colour() * p.motif.variants);
    next.set(p.motif.id, k + 1);
    return {
      motif: p.motif.id,
      x: p.x,
      y: p.y,
      size: p.size,
      radius: p.radius,
      angle: ((turn() * 2 - 1) * s.rotation * Math.PI) / 180,
      variant: k % p.motif.variants,
    };
  });
  return { size, items };
}

/**
 * Offsets (in tiles) at which a motif must be drawn so that the part that
 * crosses an edge comes back in on the opposite side.
 */
export function wrapOffsets(item: Item, tile: number): [number, number][] {
  const axis = (v: number) => {
    const out = [0];
    if (v - item.radius < 1) out.push(1);
    if (v + item.radius > tile - 1) out.push(-1);
    return out;
  };
  return axis(item.x).flatMap((ox) => axis(item.y).map((oy): [number, number] => [ox, oy]));
}
