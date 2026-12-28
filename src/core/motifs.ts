// The built-in motifs: original drawings made of plain vector paths in a box
// from -50 to 50. Paths are SVG path strings, so they can go to a canvas now and
// to a vector PDF later.

import type { Role } from './palettes';

/** a, b, c are the three colours of a variant; D is a darker shade, L a tint. */
export type Slot = 'a' | 'aD' | 'aL' | 'b' | 'bD' | 'bL' | 'c' | 'light' | 'dark';

export interface Layer {
  d: string;
  fill?: Slot;
  stroke?: Slot;
  /** Stroke width. Caps and joins are round. */
  w?: number;
  /** Draw only inside this path. */
  clip?: string;
  /** Shift of the drawn path (the clip stays in place). */
  t?: [number, number];
}

export type Variant = [Role, Role, Role];

export interface BuiltinMotif {
  id: string;
  name: string;
  layers: Layer[];
  variants: Variant[];
  /** Size relative to the motif size set by the user. */
  scale: number;
  /** Small motifs that go into the gaps between the big ones. */
  filler: boolean;
  /** Radius of the circle around the drawing, in box units. */
  r: number;
}

type P = [number, number];
const f = (n: number) => String(Math.round(n * 100) / 100);

const circle = (x: number, y: number, r: number) =>
  `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;

function roundPoly(pts: P[], r: number): string {
  let d = '';
  pts.forEach((v, i) => {
    const toward = (o: P): P => {
      const k = Math.min(r / Math.hypot(o[0] - v[0], o[1] - v[1]), 0.5);
      return [v[0] + (o[0] - v[0]) * k, v[1] + (o[1] - v[1]) * k];
    };
    const a = toward(pts[(i + pts.length - 1) % pts.length]);
    const b = toward(pts[(i + 1) % pts.length]);
    d += `${i ? 'L' : 'M'}${f(a[0])} ${f(a[1])}Q${f(v[0])} ${f(v[1])} ${f(b[0])} ${f(b[1])}`;
  });
  return d + 'Z';
}

const rect = (x: number, y: number, w: number, h: number, r: number) =>
  roundPoly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], r);

function star(x: number, y: number, outer: number, inner: number, round: number, turn = 0): string {
  const pts: P[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + turn + (i * Math.PI) / 5;
    const r = i % 2 ? inner : outer;
    pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  return roundPoly(pts, round);
}

function heart(x: number, y: number, s: number): string {
  const q = (n: number, o: number) => f(n * s + o);
  const c = (...v: number[]) => 'C' + v.map((n, i) => q(n, i % 2 ? y : x)).join(' ');
  return `M${q(0, x)} ${q(44, y)}` + c(-14, 32, -47, 10, -47, -14) + c(-47, -32, -34, -42, -21, -42) + c(-11, -42, -3, -36, 0, -28) +
    c(3, -36, 11, -42, 21, -42) + c(34, -42, 47, -32, 47, -14) + c(47, 10, 14, 32, 0, 44) + 'Z';
}

/** A pointed leaf from its base, growing in the given direction (degrees, 0 = up). */
function leaf(x: number, y: number, deg: number, len: number, w: number): string {
  const a = (deg * Math.PI) / 180;
  const at = (u: number, v: number) => `${f(x + Math.sin(a) * v + Math.cos(a) * u)} ${f(y - Math.cos(a) * v + Math.sin(a) * u)}`;
  return `M${at(0, 0)}C${at(-w, len * 0.25)} ${at(-w * 0.8, len * 0.75)} ${at(0, len)}C${at(w * 0.8, len * 0.75)} ${at(w, len * 0.25)} ${at(0, 0)}Z`;
}

const line = (x1: number, y1: number, x2: number, y2: number) => `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;

/** Flat body with a darker edge at the bottom right. */
const body = (d: string, slot: 'a' | 'b' = 'a', t: [number, number] = [-4, -4]): Layer[] => [
  { d, fill: slot === 'a' ? 'aD' : 'bD' },
  { d, fill: slot, clip: d, t },
];

const face = (x: number, y: number, s = 1): Layer[] => [
  { d: circle(x - 10 * s, y, 2.8 * s) + circle(x + 10 * s, y, 2.8 * s), fill: 'dark' },
  { d: `M${f(x - 5 * s)} ${f(y + 4 * s)}Q${f(x)} ${f(y + 11 * s)} ${f(x + 5 * s)} ${f(y + 4 * s)}`, stroke: 'dark', w: 2.6 * s },
  { d: circle(x - 17 * s, y + 6 * s, 3.8 * s) + circle(x + 17 * s, y + 6 * s, 3.8 * s), fill: 'c' },
];

function snowflake(): Layer[] {
  let arms = '';
  let tips = '';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 2;
    const at = (r: number, off = 0): P => [Math.cos(a) * r - Math.sin(a) * off, Math.sin(a) * r + Math.cos(a) * off];
    const [ex, ey] = at(37);
    arms += line(0, 0, ex, ey);
    for (const s of [-1, 1]) {
      arms += line(...at(16), ...at(24, 10 * s));
      arms += line(...at(27), ...at(35, 10 * s));
    }
    tips += circle(...at(43), 4.6);
  }
  return [
    { d: arms, stroke: 'a', w: 5.6 },
    { d: tips, fill: 'b' },
    { d: circle(0, 0, 9), fill: 'a' },
    { d: circle(0, 0, 4.5), fill: 'b' },
  ];
}

const STAR = star(0, 3, 51, 28, 13);
const HEART = heart(0, 0, 1);
const BALL = circle(0, 10, 38);
const T1 = roundPoly([[0, -10], [42, 38], [-42, 38]], 9);
const T2 = roundPoly([[0, -28], [34, 17], [-34, 17]], 8);
const T3 = roundPoly([[0, -46], [25, -5], [-25, -5]], 7);
const BELL = 'M0 -32C18 -32 27 -20 28 -3C29 10 33 18 40 26L-40 26C-33 18 -29 10 -28 -3C-27 -20 -18 -32 0 -32Z';
const MITTEN = 'M-26 24L-28 -14C-28 -36 -16 -48 -4 -48C9 -48 18 -37 18 -18L18 -8C21 -17 28 -22 35 -19C43 -16 44 -7 40 2C35 13 27 19 19 24Z';
const BOX = rect(-37, -10, 74, 56, 7);
const LID = rect(-43, -21, 86, 19, 6);
const LOOP_L = 'M0 0C-12 -24 -40 -35 -46 -20C-50 -8 -50 9 -46 17C-39 29 -12 17 0 0Z';
const LOOP_R = 'M0 0C12 -24 40 -35 46 -20C50 -8 50 9 46 17C39 29 12 17 0 0Z';
const MOON = 'M12 -45A46 46 0 1 0 45 14A35 35 0 1 1 12 -45Z';
const CLOUD = 'M-30 20C-50 20 -53 -5 -37 -10C-39 -31 -14 -40 -4 -27C7 -43 33 -34 31 -13C51 -14 52 20 32 20Z';

const zigzag = 'M-42 16L-35 5L-28 16L-21 5L-14 16L-7 5L0 16L7 5L14 16L21 5L28 16L35 5L42 16';

const main = (id: string, name: string, r: number, variants: Variant[], layers: Layer[]): BuiltinMotif =>
  ({ id, name, r, variants, layers, scale: 1, filler: false });
const small = (id: string, name: string, r: number, scale: number, variants: Variant[], layers: Layer[]): BuiltinMotif =>
  ({ id, name, r, variants, layers, scale, filler: true });

export const MOTIFS: BuiltinMotif[] = [
  main('tree', 'Tree', 53, [['green', 'gold', 'red'], ['green', 'gold', 'blue']], [
    { d: rect(-7, 32, 14, 18, 4), fill: 'dark' },
    { d: T1, fill: 'a' },
    { d: T2, fill: 'aD', clip: T1, t: [0, 6] },
    { d: T2, fill: 'a' },
    { d: T3, fill: 'aD', clip: T2, t: [0, 6] },
    { d: T3, fill: 'a' },
    { d: circle(-8, -15, 3.6) + circle(15, 9, 4) + circle(-22, 29, 4.4), fill: 'c' },
    { d: circle(8, -13, 3) + circle(-15, 8, 3.6) + circle(3, 27, 4), fill: 'light' },
    { d: circle(24, 30, 3.8) + circle(1, 5, 3), fill: 'b' },
    { d: star(0, -40, 11, 5.6, 2), fill: 'b' },
  ]),
  main('gift', 'Gift box', 57, [['red', 'gold', 'light'], ['blue', 'light', 'gold'], ['green', 'red', 'light']], [
    ...body(BOX),
    { d: circle(-24, 11, 3.6) + circle(-16, 26, 3.6) + circle(-27, 36, 3.6) + circle(16, 11, 3.6) + circle(27, 23, 3.6) + circle(17, 36, 3.6), fill: 'light' },
    { d: rect(-37, -4, 74, 8, 0), fill: 'aD', clip: BOX },
    { d: rect(-8, -6, 16, 52, 0), fill: 'b' },
    { d: LID, fill: 'a' },
    { d: rect(-8, -21, 16, 19, 0), fill: 'b' },
    { d: rect(-8, -2, 16, 5, 0), fill: 'bD' },
    { d: 'M0 -21C-8 -45 -32 -54 -34 -38C-35 -25 -14 -20 0 -21ZM0 -21C8 -45 32 -54 34 -38C35 -25 14 -20 0 -21Z', fill: 'b' },
    { d: 'M-6 -25C-13 -38 -26 -43 -27 -36C-27 -29 -14 -25 -6 -25ZM6 -25C13 -38 26 -43 27 -36C27 -29 14 -25 6 -25Z', fill: 'bD' },
    { d: rect(-7, -30, 14, 12, 4), fill: 'b' },
  ]),
  main('mitten', 'Mitten', 53, [['red', 'light', 'gold'], ['blue', 'light', 'red'], ['green', 'gold', 'light']], [
    ...body(MITTEN),
    { d: heart(-5, -17, 0.27), fill: 'b' },
    { d: circle(-19, 7, 2.6) + circle(-8, 7, 2.6) + circle(3, 7, 2.6) + circle(14, 7, 2.6), fill: 'c' },
    ...body(rect(-32, 19, 56, 27, 9), 'b', [0, -4]),
    { d: line(-20, 26, -20, 36) + line(-9, 26, -9, 36) + line(2, 26, 2, 36) + line(13, 26, 13, 36), stroke: 'bD', w: 3.4 },
  ]),
  main('bauble', 'Bauble', 50, [['gold', 'dark', 'red'], ['red', 'gold', 'green'], ['blue', 'gold', 'red'], ['green', 'gold', 'red']], [
    { d: circle(0, -42, 5.5), stroke: 'b', w: 4 },
    { d: rect(-11, -38, 22, 14, 4), fill: 'b' },
    ...body(BALL, 'a', [-6, -5]),
    { d: rect(-50, -2, 100, 25, 0), fill: 'light', clip: BALL },
    { d: zigzag, stroke: 'c', w: 4.4, clip: BALL },
    { d: circle(-14, 34, 3) + circle(0, 38, 3) + circle(14, 34, 3), fill: 'light' },
    { d: 'M-24 -9C-20 -16 -14 -20 -7 -21', stroke: 'aL', w: 5 },
  ]),
  main('bell', 'Bell', 55, [['gold', 'red', 'green'], ['gold', 'green', 'red'], ['red', 'gold', 'light']], [
    { d: circle(0, 36, 10), fill: 'bD' },
    ...body(BELL),
    { d: rect(-50, 3, 100, 8, 0), fill: 'c', clip: BELL },
    { d: 'M-16 -6C-15 -14 -12 -19 -6 -22', stroke: 'aL', w: 5 },
    { d: rect(-44, 21, 88, 13, 6.5), fill: 'a' },
    { d: rect(-44, 29, 88, 5, 2.5), fill: 'aD' },
    { d: 'M0 -34C-8 -50 -29 -53 -28 -39C-27 -27 -10 -28 0 -34ZM0 -34C8 -50 29 -53 28 -39C27 -27 10 -28 0 -34Z', fill: 'b' },
    { d: circle(0, -35, 6), fill: 'bD' },
  ]),
  main('star', 'Star', 50, [['gold', 'red', 'red'], ['gold', 'blue', 'red']], [...body(STAR), ...face(0, 1)]),
  main('snowflake', 'Snowflake', 48, [['light', 'blue', 'blue'], ['blue', 'light', 'light']], snowflake()),
  main('heart', 'Heart', 52.5, [['red', 'light', 'gold'], ['blue', 'light', 'gold']], [
    ...body(HEART),
    { d: 'M-35 -14C-35 -24 -29 -30 -21 -31', stroke: 'aL', w: 6 },
  ]),
  main('bow', 'Ribbon bow', 51, [['red', 'gold', 'light'], ['gold', 'red', 'light'], ['green', 'gold', 'light']], [
    { d: 'M-3 0C-8 16 -17 28 -30 38L-15 38L-11 49C1 36 5 20 5 2Z', fill: 'aD' },
    { d: 'M3 0C8 16 17 28 30 38L15 38L11 49C-1 36 -5 20 -5 2Z', fill: 'aD' },
    { d: LOOP_L + LOOP_R, fill: 'a' },
    { d: 'M-8 -2C-18 -14 -33 -20 -37 -12C-40 -5 -39 5 -37 9C-32 16 -17 8 -8 -2ZM8 -2C18 -14 33 -20 37 -12C40 -5 39 5 37 9C32 16 17 8 8 -2Z', fill: 'aD' },
    { d: rect(-10, -12, 20, 23, 8), fill: 'b' },
  ]),
  main('moon', 'Moon', 48, [['gold', 'light', 'red'], ['light', 'gold', 'red']], [
    ...body(MOON, 'a', [-3, -4]),
    { d: 'M-32 0Q-27 5 -22 0', stroke: 'dark', w: 2.8 },
    { d: 'M-13 8Q-8 13 -3 8', stroke: 'dark', w: 2.8 },
    { d: 'M-24 13Q-21 18 -16 16', stroke: 'dark', w: 2.6 },
    { d: circle(-34, 9, 3.8) + circle(-6, 19, 3.8), fill: 'c' },
    { d: star(25, -13, 13, 6.6, 3, 0.2), fill: 'b' },
  ]),
  main('cloud', 'Snow cloud', 50, [['light', 'blue', 'red'], ['blue', 'light', 'red']], [
    ...body(CLOUD, 'a', [0, -5]),
    ...face(-3, -7),
    { d: circle(-24, 32, 4.4) + circle(-2, 39, 4.4) + circle(21, 32, 4.4), fill: 'b' },
  ]),
  main('sprig', 'Leaf sprig', 50, [['green', 'red', 'red'], ['green', 'gold', 'gold']], [
    { d: 'M-3 48C3 24 0 0 0 -22', stroke: 'aD', w: 4.4 },
    { d: leaf(0, -14, 0, 35, 13) + leaf(0, 32, -56, 40, 12) + leaf(1, 26, 56, 40, 12) + leaf(0, 8, -48, 38, 12) + leaf(1, 3, 48, 38, 12), fill: 'a' },
    { d: line(0, -14, 0, -36) + line(-6, 28, -24, 16) + line(7, 22, 25, 10) + line(-6, 3, -20, -10) + line(7, -3, 21, -15), stroke: 'aD', w: 2.2 },
    { d: circle(-6, 14, 6) + circle(8, 15, 6) + circle(1, -10, 6), fill: 'b' },
  ]),
  small('sparkle', 'Sparkle', 48, 0.5, [['light', 'light', 'light'], ['gold', 'gold', 'gold']], [
    { d: 'M0 -48C5 -16 16 -5 48 0C16 5 5 16 0 48C-5 16 -16 5 -48 0C-16 -5 -5 -16 0 -48Z', fill: 'a' },
  ]),
  small('dot', 'Dot', 46, 0.22, [['red', 'red', 'red'], ['light', 'light', 'light'], ['gold', 'gold', 'gold'], ['green', 'green', 'green']], [
    { d: circle(0, 0, 46), fill: 'a' },
  ]),
  small('squiggle', 'Squiggle', 50, 0.56, [['blue', 'blue', 'blue'], ['red', 'red', 'red'], ['gold', 'gold', 'gold']], [
    { d: 'M-42 7C-36 -15 -26 -15 -20 0S-5 15 2 0S17 -15 24 0S37 13 42 -6', stroke: 'a', w: 12 },
  ]),
  small('stars', 'Tiny stars', 50.5, 0.62, [['gold', 'light', 'red'], ['light', 'gold', 'blue']], [
    { d: star(-14, 10, 30, 15.5, 7, -0.2), fill: 'a' },
    { d: star(25, -22, 19, 10, 4, 0.25), fill: 'b' },
    { d: star(28, 27, 13, 6.8, 3), fill: 'c' },
  ]),
];

export const motifById = (id: string) => MOTIFS.find((m) => m.id === id);
