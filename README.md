# Gift Wrap Lab

Make your own wrapping paper and matching gift tags. Drop in a logo, a doodle or a photo cut-out,
mix it with the built-in winter motifs, and print the sheet at real size on a home printer.
Everything runs in your browser.

**Try it: [gift-wrap-lab.vercel.app](https://gift-wrap-lab.vercel.app)**

![A box wrapped in paper made with the tool, with a red ribbon and a "Happy New Year" tag (3D illustration)](docs/images/gift.jpg)

Your images and your list of names are never uploaded. There is no account, no server and no
tracking, and the page makes no network requests after it loads.

Made by AI Pulse.

![The app: motifs on the left, a pattern of trees, gifts and stars in the middle, layout and colours on the right](docs/images/app.jpg)

## How it works

1. **Motifs.** Pick from 16 built-in motifs, add your own PNG, JPG, WebP or SVG files, or type a short
   text. Set how often each one appears.
2. **Look.** Choose a layout and one of 8 palettes, set the motif size, the spacing and the random turn.
   Press Shuffle for a new arrangement.
3. **Export.** Choose a sheet size and download the PDF, or save the pattern as a seamless tile.
4. **Tags.** Paste names, one per line, and get a page of tags in the same pattern.

## Sheet sizes

![The export panel with "Fit my box": box dimensions, a preview of the sheet split into pages](docs/images/box.jpg)

- **Fit my box:** type the length, width and height of the gift. The tool finds the smallest sheet that
  wraps it, with 20 mm to spare, and tells you which side goes around the box.
- **Square:** 20, 30, 40, 50, 60, 70 and 100 cm.
- **Paper sizes:** A4, A3, A2, US Letter, US Tabloid.
- **Gift wrap sheets:** 50 × 70 cm and 70 × 100 cm.
- **Custom size:** anything from 5 cm to 2 m per side.

A sheet larger than your printer paper (A4, A3 or US Letter) is split into pages that overlap by 10 mm.
Cut along the ticks, lay each page over the dashed line of the one before and tape them together.

## Tags

![The tags page: a list of names on the left, nine matching tags on an A4 page on the right](docs/images/tags.jpg)

Three shapes, two sizes and three fonts, with Latin and Cyrillic letters. Long names shrink or wrap to
fit. The PDF has cut lines and hole marks and holds up to 100 tags.

## Files you get

| File | What it is |
| --- | --- |
| **Sheet PDF** | The pattern at actual size, split into pages when needed. Built-in motifs and text are vector shapes, your own images are embedded at 300 DPI at the size they print. |
| **Tile PNG** | One seamless repeat of the pattern, optionally with a transparent background. |
| **Tags PDF** | A4 pages with tags, cut lines and hole marks. |

Print PDFs at 100 % (actual size), not "fit to page". Every page of the sheet PDF has a 50 mm bar:
measure it on a test page before you print the rest.

## Quick start

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev
```

Then open the address Vite prints.

## Build and tests

```bash
npm run build     # static site in dist/
npm run preview   # serve dist/ locally
npm test          # unit tests (Vitest): pattern, sheet and page layout, tags, units
```

## Known limits

- Output is RGB. There is no CMYK conversion. Print a test page on plain paper first.
- Home printers cannot print to the edge of the paper, and a taped seam may be visible.
- The background of your images is not removed. Transparent PNGs look best.
- Tags support Latin and Cyrillic letters only.
- "Fit my box" is for rectangular boxes.
- The tool is made for a computer screen. The phone layout is still rough.

## Privacy

Images and names are processed locally and are never uploaded. There are no cookies, analytics or
tracking, and nothing is saved between visits.

## Licence

MIT, (c) 2026 AI Pulse. See [LICENSE](LICENSE). The bundled fonts are under the SIL Open Font License.
See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

The motifs, icons and palettes are original work made for this project. When you add a logo or a picture
of your own, make sure you have the right to use it.
