const svg = (body: string, box = '0 0 40 40') => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
const dots = (list: number[][]) => list.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.2"/>`).join('');

export const LAYOUT_ICONS = {
  scatter: svg(dots([[8, 9], [23, 6], [34, 15], [17, 19], [6, 26], [28, 28], [16, 34], [36, 35]])),
  grid: svg(dots([[7, 7], [20, 7], [33, 7], [7, 20], [20, 20], [33, 20], [7, 33], [20, 33], [33, 33]])),
  'half-drop': svg(dots([[7, 7], [7, 20], [7, 33], [20, 13.5], [20, 26.5], [33, 7], [33, 20], [33, 33]])),
  brick: svg(dots([[7, 7], [20, 7], [33, 7], [13.5, 20], [26.5, 20], [7, 33], [20, 33], [33, 33]])),
};

const tag = (d: string, hole: [number, number]) => svg(`<path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><circle cx="${hole[0]}" cy="${hole[1]}" r="2.4"/>`);
export const TAG_ICONS = {
  classic: tag('M14 4H26L32 10V36H8V10Z', [20, 11]),
  rounded: tag('M13 4H27A5 5 0 0 1 32 9V31A5 5 0 0 1 27 36H13A5 5 0 0 1 8 31V9A5 5 0 0 1 13 4Z', [20, 11]),
  circle: tag('M4 20A16 16 0 1 1 36 20A16 16 0 1 1 4 20Z', [20, 10]),
};

const PIPS: number[][][] = [
  [[20, 20]], [[12, 12], [28, 28]], [[11, 11], [20, 20], [29, 29]],
  [[12, 12], [28, 12], [12, 28], [28, 28]], [[11, 11], [29, 11], [20, 20], [11, 29], [29, 29]],
  [[12, 10], [28, 10], [12, 20], [28, 20], [12, 30], [28, 30]],
];
export const die = (n: number) =>
  svg(`<rect x="2.5" y="2.5" width="35" height="35" rx="5" fill="#fff" stroke="#000" stroke-width="3.5"/>${PIPS[n % 6].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4"/>`).join('')}`);
