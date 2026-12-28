// Splits a sheet of wrapping paper into printer pages that are taped together.
// Millimetres, y grows downwards, no canvas and no PDF here.

export type SheetId = 'a4' | 'a3' | 'a2' | 'letter' | 'tabloid' | 'sq20' | 'sq30' | 'sq40' | 'sq50' | 'sq60' | 'sq70' | 'sq100' | 'roll' | 'roll100' | 'box' | 'custom';
export type PaperId = 'a4' | 'letter' | 'a3';

export const SHEETS: Record<Exclude<SheetId, 'box' | 'custom'>, { name?: string; w: number; h: number }> = {
  a4: { name: 'A4', w: 210, h: 297 },
  a3: { name: 'A3', w: 297, h: 420 },
  a2: { name: 'A2', w: 420, h: 594 },
  letter: { name: 'US Letter', w: 215.9, h: 279.4 },
  tabloid: { name: 'US Tabloid', w: 279.4, h: 431.8 },
  sq20: { w: 200, h: 200 },
  sq30: { w: 300, h: 300 },
  sq40: { w: 400, h: 400 },
  sq50: { w: 500, h: 500 },
  sq60: { w: 600, h: 600 },
  sq70: { w: 700, h: 700 },
  sq100: { w: 1000, h: 1000 },
  roll: { w: 500, h: 700 },
  roll100: { w: 700, h: 1000 },
};
/** How the sizes are grouped in the menu. Sizes without a name show their measurements. */
export const SHEET_GROUPS: { name: string; ids: Exclude<SheetId, 'box' | 'custom'>[] }[] = [
  { name: 'Paper sizes', ids: ['a4', 'a3', 'a2', 'letter', 'tabloid'] },
  { name: 'Square', ids: ['sq20', 'sq30', 'sq40', 'sq50', 'sq60', 'sq70', 'sq100'] },
  { name: 'Gift wrap sheets', ids: ['roll', 'roll100'] },
];
export const PAPERS: PaperId[] = ['a4', 'letter', 'a3'];

export const OVERLAP = 10;
export const SCALE_BAR = 50;
export const SHEET_MIN = 50;
export const SHEET_MAX = 2000;
/** Room for marks; the wider bottom margin also holds the scale bar. */
export const MARGIN = { side: 8, top: 8, bottom: 16 };

export interface SheetPage {
  col: number;
  row: number;
  /** Part of the sheet shown on this page. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Where that part starts on the paper. */
  left: number;
  top: number;
}

export interface SheetPlan {
  w: number;
  h: number;
  paperW: number;
  paperH: number;
  cols: number;
  rows: number;
  /** Distance between the starts of two neighbouring pages. */
  stepX: number;
  stepY: number;
  /** One page, pattern up to the paper edge, no margins. */
  edgeToEdge: boolean;
  pages: SheetPage[];
}

export const clampSheet = (mm: number) => (Number.isFinite(mm) ? Math.min(SHEET_MAX, Math.max(SHEET_MIN, mm)) : SHEET_MIN);

export const BOX_MIN = 10;
export const BOX_MAX = 600;
/** Extra paper where the edges meet: along the closing seam and across both ends. */
export const BOX_SPARE = 20;

export const clampBox = (mm: number) => (Number.isFinite(mm) ? Math.min(BOX_MAX, Math.max(BOX_MIN, mm)) : BOX_MIN);

/**
 * The smallest sheet that wraps a box: once around it plus the seam, and at both
 * ends flaps that meet in the middle. Tries the paper around each side of the box.
 */
export function sheetForBox(length: number, width: number, height: number): { w: number; h: number } {
  const around = (a: number, b: number, along: number) => ({ w: Math.ceil(2 * (a + b) + BOX_SPARE - EPS), h: Math.ceil(along + Math.min(a, b) + BOX_SPARE - EPS) });
  return [around(length, height, width), around(width, height, length), around(length, width, height)]
    .reduce((best, s) => (s.w * s.h < best.w * best.h ? s : best));
}

const EPS = 1e-6;

function tiled(w: number, h: number, paperW: number, paperH: number): SheetPlan {
  const areaW = paperW - 2 * MARGIN.side;
  const areaH = paperH - MARGIN.top - MARGIN.bottom;
  const stepX = areaW - OVERLAP;
  const stepY = areaH - OVERLAP;
  const count = (size: number, step: number) => Math.max(1, Math.ceil((size - OVERLAP) / step - EPS));
  const cols = count(w, stepX);
  const rows = count(h, stepY);
  const pages: SheetPage[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = col * stepX;
      const y = row * stepY;
      pages.push({ col, row, x, y, w: Math.min(areaW, w - x), h: Math.min(areaH, h - y), left: MARGIN.side, top: MARGIN.top });
    }
  }
  return { w, h, paperW, paperH, cols, rows, stepX, stepY, edgeToEdge: false, pages };
}

/** Uses the paper upright or sideways, whichever needs fewer pages. */
export function planSheet(w: number, h: number, paper: PaperId): SheetPlan {
  const { w: pw, h: ph } = SHEETS[paper];
  const upright = tiled(w, h, pw, ph);
  const sideways = tiled(w, h, ph, pw);
  const best = sideways.pages.length < upright.pages.length ? sideways : upright;
  if (best.pages.length === 1) return best;

  // The sheet is as large as the paper itself: one page without margins.
  for (const [paperW, paperH] of [[pw, ph], [ph, pw]]) {
    if (w <= paperW + EPS && h <= paperH + EPS) {
      const page: SheetPage = { col: 0, row: 0, x: 0, y: 0, w, h, left: (paperW - w) / 2, top: (paperH - h) / 2 };
      return { w, h, paperW, paperH, cols: 1, rows: 1, stepX: w, stepY: h, edgeToEdge: true, pages: [page] };
    }
  }
  return best;
}
