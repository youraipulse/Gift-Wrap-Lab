// Bundled fonts (SIL Open Font License 1.1, licence texts in this folder).
// Loaded from local files through the FontFace API; nothing comes from the network.

const files = import.meta.glob<string>('./files/*.woff2', { eager: true, query: '?url', import: 'default' });

/** Script subsets, in the order in which the PDF looks for a glyph. */
const RANGES: Record<string, string> = {
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212',
  cyrillic: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116',
  'latin-ext': 'U+0100-0130,U+0132-0151,U+0154-024F,U+1E00-1EFF,U+20AD-20C0',
  'cyrillic-ext': 'U+0460-048F,U+0492-04AF,U+04B2-052F',
};

export type FontId = 'rubik' | 'caveat' | 'lora';
export const FONTS: { id: FontId; name: string; family: string }[] = [
  { id: 'rubik', name: 'Round', family: 'Rubik' },
  { id: 'caveat', name: 'Handwritten', family: 'Caveat' },
  { id: 'lora', name: 'Serif', family: 'Lora' },
];

const url = (id: FontId, subset: string, weight: number) => files[`./files/${id}-${subset}-${weight}-normal.woff2`];

const kept = new Map<string, ArrayBuffer>();

/** The four subset files of a font, for drawing its outlines in the PDF. */
export const fontData = (id: FontId): Uint8Array[] => Object.keys(RANGES).map((s) => new Uint8Array(kept.get(`${id}-${s}`)!));

export const cssFont = (id: FontId, px: number) => `700 ${px}px "${FONTS.find((f) => f.id === id)!.family}"`;

/** Reads every face once at start; nothing is requested later, not even for the PDF. */
export async function loadFonts(): Promise<void> {
  await Promise.all(FONTS.flatMap((f) =>
    (f.id === 'rubik' ? [500, 700, 900] : [700]).flatMap((weight) =>
      Object.entries(RANGES).map(async ([subset, unicodeRange]) => {
        const data = await (await fetch(url(f.id, subset, weight))).arrayBuffer();
        if (weight === 700) kept.set(`${f.id}-${subset}`, data);
        const face = new FontFace(f.family, data.slice(0), { weight: String(weight), unicodeRange, display: 'block' });
        document.fonts.add(await face.load());
      }),
    ),
  ));
}
