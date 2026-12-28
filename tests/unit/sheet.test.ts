import { expect, it } from 'vitest';
import { MOTIFS } from '../../src/core/motifs';
import { OVERLAP, PAPERS, SHEETS, SHEET_GROUPS, clampBox, clampSheet, planSheet, sheetForBox } from '../../src/core/sheet';
import { mmToPt } from '../../src/core/units';
import { pathOperators } from '../../src/core/vector';

const sizes: [number, number][] = [...Object.values(SHEETS).map((s): [number, number] => [s.w, s.h]), [100, 100], [700, 500], [2000, 2000], [195, 274], [401.3, 90]];

it('covers the whole sheet, every neighbour overlapping by 10 mm', () => {
  for (const [w, h] of sizes) {
    for (const paper of PAPERS) {
      const plan = planSheet(w, h, paper);
      expect(plan.pages.length).toBe(plan.cols * plan.rows);
      for (const p of plan.pages) {
        expect(p.w).toBeGreaterThan(plan.cols > 1 ? OVERLAP : 0);
        expect(p.left).toBeGreaterThanOrEqual(0);
        expect(p.left + p.w).toBeLessThanOrEqual(plan.paperW + 1e-6);
        expect(p.top + p.h).toBeLessThanOrEqual(plan.paperH + 1e-6);
        const right = plan.pages.find((q) => q.row === p.row && q.col === p.col + 1);
        const below = plan.pages.find((q) => q.col === p.col && q.row === p.row + 1);
        if (right) expect(p.x + p.w - right.x).toBeCloseTo(OVERLAP, 9);
        else expect(p.x + p.w).toBeCloseTo(w, 9);
        if (below) expect(p.y + p.h - below.y).toBeCloseTo(OVERLAP, 9);
        else expect(p.y + p.h).toBeCloseTo(h, 9);
      }
    }
  }
});

it('uses one page when the sheet fits the paper and the fewer pages otherwise', () => {
  expect(planSheet(210, 297, 'a4')).toMatchObject({ edgeToEdge: true, cols: 1, rows: 1 });
  expect(planSheet(297, 210, 'a4')).toMatchObject({ edgeToEdge: true, paperW: 297 });
  expect(planSheet(100, 150, 'a4')).toMatchObject({ edgeToEdge: false, cols: 1, rows: 1 });
  expect(planSheet(297, 420, 'a4').pages.length).toBe(4);
  // Sideways A4 takes 2 x 4 pages here, upright would take 3 x 3.
  expect(planSheet(500, 700, 'a4')).toMatchObject({ cols: 2, rows: 4, paperW: 297 });
});

it('offers every size once, squares with equal sides', () => {
  expect(SHEET_GROUPS.flatMap((g) => g.ids).sort()).toEqual(Object.keys(SHEETS).sort());
  for (const id of SHEET_GROUPS.find((g) => g.name === 'Square')!.ids) expect(SHEETS[id].w).toBe(SHEETS[id].h);
  expect(planSheet(200, 200, 'a4').pages.length).toBe(1);
});

it('finds a sheet that wraps the box, whatever side is called length', () => {
  // The box may stand on any side: once around plus the seam, and end flaps that meet.
  const wraps = (s: { w: number; h: number }, a: number, b: number, along: number) => s.w >= 2 * (a + b) + 20 && s.h >= along + Math.min(a, b) + 20;
  for (const [l, w, h] of [[300, 260, 130], [150, 150, 150], [400, 60, 60], [200, 150, 20], [10, 10, 10], [600, 600, 600], [123.4, 77.7, 31.1]]) {
    const s = sheetForBox(l, w, h);
    expect(wraps(s, l, h, w) || wraps(s, w, h, l) || wraps(s, l, w, h)).toBe(true);
    for (const [a, b, c] of [[w, l, h], [h, w, l], [l, h, w]]) {
      const t = sheetForBox(a, b, c);
      expect(t.w * t.h).toBe(s.w * s.h);
    }
  }
  expect(sheetForBox(150, 150, 150)).toEqual({ w: 620, h: 320 });
  expect(sheetForBox(300, 260, 130)).toEqual({ w: 800, h: 450 });
  expect([clampBox(0), clampBox(NaN), clampBox(5000)]).toEqual([10, 10, 600]);
});

it('a 50 mm scale bar is 50 mm in PDF points', () => {
  expect(mmToPt(50)).toBeCloseTo(141.732, 3);
});

it('limits custom sizes', () => {
  expect([clampSheet(5), clampSheet(9999), clampSheet(NaN), clampSheet(640)]).toEqual([50, 2000, 50, 640]);
});

it('turns arcs into curves that stay on the circle', () => {
  const ops = pathOperators('M-10 0a10 10 0 1 0 20 0a10 10 0 1 0 -20 0Z').split('\n');
  expect(ops.filter((o) => o.endsWith('c')).length).toBe(4);
  for (const o of ops.filter((x) => x.endsWith('c'))) {
    const v = o.split(' ').map(Number);
    expect(Math.hypot(v[4], v[5])).toBeCloseTo(10, 2);
  }
  // Counter-clockwise on screen: from the left end down first.
  expect(ops[1].endsWith('0 10 c')).toBe(true);
});

it('converts every built-in motif', () => {
  for (const m of MOTIFS) {
    for (const l of m.layers) {
      expect(pathOperators(l.d)).not.toMatch(/NaN|undefined/);
      if (l.clip) expect(pathOperators(l.clip)).not.toMatch(/NaN|undefined/);
    }
  }
});
