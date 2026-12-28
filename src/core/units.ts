// Every length inside the app is in millimetres. Other units exist only at the
// edges: labels, PDF points and DPI.

export type Unit = 'mm' | 'cm' | 'in';

export const MM_PER_INCH = 25.4;
const MM_PER_UNIT: Record<Unit, number> = { mm: 1, cm: 10, in: MM_PER_INCH };

export const toMm = (value: number, unit: Unit) => value * MM_PER_UNIT[unit];
export const fromMm = (mm: number, unit: Unit) => mm / MM_PER_UNIT[unit];
export const mmToPt = (mm: number) => (mm * 72) / MM_PER_INCH;
export const mmToPx = (mm: number, dpi: number) => (mm * dpi) / MM_PER_INCH;

export function formatNumber(mm: number, unit: Unit): string {
  const f = unit === 'mm' ? 1 : unit === 'cm' ? 10 : 100;
  return String(Math.round(fromMm(mm, unit) * f) / f);
}

export const formatLength = (mm: number, unit: Unit) => `${formatNumber(mm, unit)} ${unit}`;

export interface TilePixels {
  /** Whole pixels, so the tile repeats without a hairline gap. */
  px: number;
  /** Real resolution after rounding and after the size cap. */
  dpi: number;
  capped: boolean;
}

export const MAX_TILE_PX = 4096;

export function tilePixels(tileMm: number, dpi: number): TilePixels {
  const wanted = Math.max(1, Math.round(mmToPx(tileMm, dpi)));
  const px = Math.min(MAX_TILE_PX, wanted);
  return { px, dpi: (px * MM_PER_INCH) / tileMm, capped: wanted > px };
}
