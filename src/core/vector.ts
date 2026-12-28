// SVG path strings to PDF path operators. Covers what the app draws: absolute
// M L H V C S Q A Z, plus relative a, with circular unrotated arcs only.

const num = (v: number) => {
  const s = v.toFixed(3).replace(/\.?0+$/, '');
  return s === '-0' ? '0' : s;
};

const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7, a: 7, Z: 0 };

type Cubic = [number, number, number, number, number, number];

function arc(x0: number, y0: number, r: number, large: boolean, sweep: boolean, x1: number, y1: number): Cubic[] {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const chord = Math.hypot(dx, dy);
  if (!chord) return [];
  r = Math.max(r, chord / 2);
  const off = Math.sqrt(Math.max(0, r * r - (chord * chord) / 4)) * (large === sweep ? -1 : 1);
  const cx = (x0 + x1) / 2 - (dy / chord) * off;
  const cy = (y0 + y1) / 2 + (dx / chord) * off;
  const from = Math.atan2(y0 - cy, x0 - cx);
  let turn = Math.atan2(y1 - cy, x1 - cx) - from;
  if (sweep && turn <= 0) turn += 2 * Math.PI;
  if (!sweep && turn >= 0) turn -= 2 * Math.PI;
  const parts = Math.max(1, Math.ceil(Math.abs(turn) / (Math.PI / 2) - 1e-9));
  const step = turn / parts;
  const k = (4 / 3) * Math.tan(step / 4) * r;
  return Array.from({ length: parts }, (_, i): Cubic => {
    const a = from + i * step;
    const b = a + step;
    const ex = cx + Math.cos(b) * r;
    const ey = cy + Math.sin(b) * r;
    return [cx + Math.cos(a) * r - Math.sin(a) * k, cy + Math.sin(a) * r + Math.cos(a) * k, ex + Math.sin(b) * k, ey - Math.cos(b) * k, ex, ey];
  });
}

export function pathOperators(d: string): string {
  const out: string[] = [];
  let x = 0, y = 0, sx = 0, sy = 0;
  let cx = 0, cy = 0; // last cubic control point, for S
  const curve = (c: Cubic) => {
    out.push(`${c.map(num).join(' ')} c`);
    [cx, cy, x, y] = [c[2], c[3], c[4], c[5]];
  };
  for (const [, cmd, rest] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const size = ARGS[cmd];
    if (size === undefined) throw new Error(`Unsupported path command ${cmd}`);
    const v = (rest.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
    if (cmd === 'Z') {
      out.push('h');
      [x, y] = [sx, sy];
    }
    for (let i = 0; size && i < v.length; i += size) {
      const p = v.slice(i, i + size);
      if (cmd === 'C') { curve(p as Cubic); continue; }
      if (cmd === 'S') { curve([2 * x - cx, 2 * y - cy, ...p] as Cubic); continue; }
      if (cmd === 'Q') {
        curve([x + (2 / 3) * (p[0] - x), y + (2 / 3) * (p[1] - y), p[2] + (2 / 3) * (p[0] - p[2]), p[3] + (2 / 3) * (p[1] - p[3]), p[2], p[3]]);
      } else if (cmd === 'A' || cmd === 'a') {
        const [bx, by] = cmd === 'a' ? [x, y] : [0, 0];
        arc(x, y, p[0], p[3] === 1, p[4] === 1, bx + p[5], by + p[6]).forEach(curve);
      } else {
        x = cmd === 'V' ? x : p[0];
        y = cmd === 'H' ? y : cmd === 'V' ? p[0] : p[1];
        if (cmd === 'M' && i === 0) [sx, sy] = [x, y];
        out.push(`${num(x)} ${num(y)} ${cmd === 'M' && i === 0 ? 'm' : 'l'}`);
      }
      [cx, cy] = [x, y];
    }
  }
  return out.join('\n');
}
