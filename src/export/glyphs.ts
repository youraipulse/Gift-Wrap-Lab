// Text as outlines of the bundled fonts, for the PDFs.

import fontkit, { type Font } from '@pdf-lib/fontkit';
import { fontData, type FontId } from '../fonts';

/** The subset files of one font, one per script. */
export const openFont = (id: FontId): Font[] => fontData(id).map((data) => fontkit.create(data));

interface Glyphs { width: number; path: string }

/** Outlines of one line around (0, 0) on the baseline, y down, in the unit of `size`. */
export function outline(text: string, size: number, fonts: Font[], align: 'center' | 'left' = 'center'): Glyphs {
  const pick = (ch: string) => fonts.find((f) => f.hasGlyphForCodePoint(ch.codePointAt(0)!));
  const runs: { font: Font; text: string }[] = [];
  for (const ch of text) {
    const last = runs.at(-1);
    const font = last && last.font.hasGlyphForCodePoint(ch.codePointAt(0)!) ? last.font : pick(ch);
    if (!font) continue;
    if (last?.font === font) last.text += ch;
    else runs.push({ font, text: ch });
  }
  const LETTER: Record<string, string> = { moveTo: 'M', lineTo: 'L', quadraticCurveTo: 'Q', bezierCurveTo: 'C', closePath: 'Z' };
  const draw = (x0: number) => {
    let x = x0;
    let path = '';
    for (const run of runs) {
      const k = size / run.font.unitsPerEm;
      const { glyphs, positions } = run.font.layout(run.text);
      glyphs.forEach((g, i) => {
        const p = positions[i];
        for (const c of (g.path as unknown as { commands: { command: string; args: number[] }[] }).commands) {
          path += LETTER[c.command] + c.args.map((v, n) =>
            (n % 2 ? -(v + p.yOffset) * k : x + (v + p.xOffset) * k).toFixed(3)).join(' ');
        }
        x += p.xAdvance * k;
      });
    }
    return { path, width: x - x0 };
  };
  return draw(align === 'left' ? 0 : -draw(0).width / 2);
}
