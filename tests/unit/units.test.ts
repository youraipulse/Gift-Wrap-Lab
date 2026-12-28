import { expect, it } from 'vitest';
import { formatLength, fromMm, mmToPt, mmToPx, tilePixels, toMm } from '../../src/core/units';
import { readPngPpm, setPngDpi } from '../../src/core/png';

it('converts between units', () => {
  expect(toMm(1, 'in')).toBe(25.4);
  expect(toMm(3.5, 'cm')).toBe(35);
  expect(fromMm(toMm(2.25, 'in'), 'in')).toBeCloseTo(2.25, 12);
  expect(mmToPt(25.4)).toBe(72);
  expect(mmToPt(210)).toBeCloseTo(595.276, 3);
  expect(mmToPx(50, 300)).toBeCloseTo(590.55, 2);
});

it('formats lengths', () => {
  expect(formatLength(35, 'mm')).toBe('35 mm');
  expect(formatLength(35, 'cm')).toBe('3.5 cm');
  expect(formatLength(35, 'in')).toBe('1.38 in');
});

it('rounds the tile to whole pixels and reports the real resolution', () => {
  const t = tilePixels(240, 300);
  expect(t.px).toBe(2835);
  expect(t.capped).toBe(false);
  expect((t.px / t.dpi) * 25.4).toBeCloseTo(240, 9);
  const big = tilePixels(600, 300);
  expect(big).toMatchObject({ px: 4096, capped: true });
  expect((big.px / big.dpi) * 25.4).toBeCloseTo(600, 9);
});

it('writes one pHYs chunk with the right value', () => {
  const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
  expect(readPngPpm(png)).toBeNull();
  const once = setPngDpi(png, 300);
  expect(readPngPpm(once)).toBe(11811);
  const twice = setPngDpi(once, 150);
  expect(readPngPpm(twice)).toBe(5906);
  expect(twice.length).toBe(once.length);
});
