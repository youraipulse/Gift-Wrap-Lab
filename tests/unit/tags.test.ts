import { expect, it } from 'vitest';
import { BLEED, MAX_TAGS, PAGE, fitText, isSupportedText, layoutTag, pageSlots, parseNames, tagSpec, type TagShape, type TagSize } from '../../src/core/tags';

/** Every letter is half as wide as it is tall. */
const measure = (t: string) => t.length * 0.5;

it('packs tags inside the page, bleed never touching', () => {
  for (const shape of ['classic', 'rounded', 'circle'] as TagShape[]) {
    for (const size of ['small', 'medium'] as TagSize[]) {
      const { w, h } = tagSpec(shape, size);
      const slots = pageSlots(w, h);
      expect(slots.length).toBeGreaterThanOrEqual(6);
      for (const s of slots) {
        expect(s.x).toBeGreaterThanOrEqual(PAGE.margin - 1e-9);
        expect(s.y).toBeGreaterThanOrEqual(PAGE.margin - 1e-9);
        expect(s.x + w).toBeLessThanOrEqual(PAGE.w - PAGE.margin + 1e-9);
        expect(s.y + h).toBeLessThanOrEqual(PAGE.h - PAGE.margin + 1e-9);
      }
      expect(PAGE.gap).toBeGreaterThan(2 * BLEED);
    }
  }
  expect(pageSlots(60, 90).length).toBe(9);
  expect(Math.ceil(100 / pageSlots(60, 90).length)).toBe(12);
});

it('reads names line by line', () => {
  expect(parseNames('\uFEFFAnna\r\n\n  \u041e\u043b\u044f   \u0438 \u041a\u043e\u0441\u0442\u044f \n').names).toEqual(['Anna', '\u041e\u043b\u044f \u0438 \u041a\u043e\u0441\u0442\u044f']);
  const many = parseNames(Array.from({ length: 103 }, (_, i) => `N${i}`).join('\n'));
  expect(many.names.length).toBe(MAX_TAGS);
  expect(many.dropped).toBe(3);
});

it('shrinks, then wraps, then warns', () => {
  expect(fitText('Anna', 40, 20, 12, 4, measure)).toMatchObject({ lines: ['Anna'], size: 12, overflow: false });
  expect(fitText('Maximilian', 40, 20, 12, 4, measure)).toMatchObject({ size: 8, overflow: false });
  const two = fitText('Grandmother Vera Ignatova', 40, 20, 12, 4, measure);
  expect(two.lines).toEqual(['Grandmother', 'Vera Ignatova']);
  // A name that would be small on one line takes two before it shrinks that far.
  expect(fitText('Grandma Vera', 40, 20, 12, 4, measure).lines.length).toBe(1);
  expect(fitText('Grandma Vera', 40, 20, 12, 4, measure, 7).lines).toEqual(['Grandma', 'Vera']);
  expect(fitText('Bartholomew-Christopher', 40, 20, 12, 4, measure).lines).toEqual(['Bartholomew-', 'Christopher']);
  const cut = fitText('A'.repeat(60), 40, 20, 12, 4, measure);
  expect(cut.overflow).toBe(true);
  expect(measure(cut.lines[0]) * cut.size).toBeLessThanOrEqual(40);
});

it('keeps all text inside the panel', () => {
  for (const shape of ['classic', 'rounded', 'circle'] as TagShape[]) {
    const spec = tagSpec(shape, 'small');
    for (const name of ['\u042f\u043d', 'Grandmother Vera Ignatova', 'B'.repeat(80)]) {
      for (const run of layoutTag(spec, { toLabel: 'To', name, fromLabel: 'From', from: 'Nora' }, measure).runs) {
        expect(measure(run.text) * run.size).toBeLessThanOrEqual(spec.panel.w);
        expect(run.y - run.size * 0.75).toBeGreaterThanOrEqual(spec.panel.y);
        expect(run.y).toBeLessThanOrEqual(spec.panel.y + spec.panel.h);
      }
    }
  }
});

it('knows which letters the fonts cover', () => {
  expect(isSupportedText('Zoë & \u0401\u0436\u0438\u043a')).toBe(true);
  expect(isSupportedText('さくら')).toBe(false);
});
