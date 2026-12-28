import { MOTIFS } from '../core/motifs';
import { PALETTES, type Role } from '../core/palettes';
import type { Layout } from '../core/pattern';
import { BOX_SPARE, PAPERS, SHEETS, SHEET_GROUPS, clampBox, clampSheet, planSheet, sheetForBox, type PaperId, type SheetId } from '../core/sheet';
import { formatNumber, formatLength, tilePixels, toMm, type Unit } from '../core/units';
import { download } from '../export/download';
import { sheetPdf } from '../export/sheetPdf';
import { tilePng } from '../export/tile';
import { FONTS, type FontId } from '../fonts';
import { loadImage } from '../input/images';
import { drawArt, shapeOf, type Art, type ImageShape } from '../render/art';
import { choices, h, slider } from './dom';
import { renderTile } from '../render/tile';
import { LAYOUT_ICONS, die } from './icons';
import { activeArts, currentTile, palette, state } from './state';
import { PatternView } from './view';

const THUMB = 58;

function thumb(art: Art, variant = 0, px = THUMB): HTMLCanvasElement {
  const dpr = Math.max(2, window.devicePixelRatio || 1);
  const c = h('canvas', { width: px * dpr, height: px * dpr, 'aria-hidden': 'true' });
  const ctx = c.getContext('2d')!;
  ctx.translate(c.width / 2, c.height / 2);
  const fill = art.kind === 'builtin' && art.motif.filler ? Math.min(0.72, art.motif.scale * 1.25) : 0.8;
  const k = (c.width / 100) * Math.min(fill, (fill * 0.56) / Math.max(0.5, shapeOf(art).radius) + 0.04);
  ctx.scale(k, k);
  drawArt(ctx, art, variant, palette());
  return c;
}

export function paperTab(changed: () => void, notify: (text: string, bad?: boolean) => void) {
  const view = new PatternView();
  let nextId = 1;

  /** Never leaves the pattern empty: the last motif in the mix stays on. */
  const canRemove = () => {
    if (activeArts().length > 1) return true;
    notify('Keep at least one motif in the pattern.');
    return false;
  };

  // --- Motif tray -----------------------------------------------------------
  const tray = h('div', { class: 'tray' });
  const own = h('div', { class: 'own' });

  const cell = (art: Art, weight: number, setWeight: (w: number) => void) => {
    const on = weight > 0;
    const button = h('button', {
      type: 'button', class: 'motif', title: art.name, 'aria-label': art.name, 'aria-pressed': String(on),
      onclick: () => { if (!on || canRemove()) { setWeight(on ? 0 : 1); changed(); } },
    }, thumb(art));
    if (on) button.style.background = palette().bg;
    return h('div', { class: 'cell' }, button, on && h('button', {
      type: 'button', class: 'weight', title: 'How often it appears', 'aria-label': `${art.name}: ${weight} of 3 in the mix. Change`,
      onclick: () => { setWeight((weight % 3) + 1); changed(); },
    }, `×${weight}`));
  };

  // Rebuilding the tray must not drop keyboard focus.
  const keepFocus = (root: HTMLElement, build: () => void) => {
    const label = root.contains(document.activeElement) ? document.activeElement!.getAttribute('aria-label') : null;
    const cls = document.activeElement?.className;
    build();
    if (!label) return;
    const name = label.split(':')[0];
    [...root.querySelectorAll<HTMLElement>('button')].find((b) => b.className === cls && b.getAttribute('aria-label')?.split(':')[0] === name)?.focus();
  };

  const drawTray = () => keepFocus(tray, () => tray.replaceChildren(...MOTIFS.map((motif) =>
    cell({ kind: 'builtin', id: motif.id, name: motif.name, weight: 1, motif }, state.builtins[motif.id] ?? 0, (w) => { state.builtins[motif.id] = w; }))));

  const drawOwn = () => keepFocus(own, () => own.replaceChildren(...[...state.images, ...state.texts].map((art) => {
    const remove = h('button', {
      type: 'button', class: 'remove', 'aria-label': `Remove ${art.name}`, title: 'Remove',
      onclick: () => {
        if (art.weight > 0 && !canRemove()) return;
        if (art.kind === 'image') state.images = state.images.filter((a) => a !== art);
        else state.texts = state.texts.filter((a) => a !== art);
        changed();
      },
    }, '✕');
    const option = art.kind === 'image'
      ? h('select', { 'aria-label': `Shape of ${art.name}`, onchange: (e: Event) => { art.shape = (e.target as HTMLSelectElement).value as ImageShape; changed(); } },
          ...([['plain', 'As it is'], ['circle', 'Circle'], ['rounded', 'Rounded'], ['sticker', 'Sticker']] as const).map(([v, t]) =>
            h('option', { value: v, selected: art.shape === v }, t)))
      : h('select', { 'aria-label': `Colour of ${art.name}`, onchange: (e: Event) => { art.color = (e.target as HTMLSelectElement).value as Role | 'mix'; changed(); } },
          ...([['mix', 'Mixed'], ['red', 'Colour 1'], ['green', 'Colour 2'], ['gold', 'Colour 3'], ['blue', 'Colour 4'], ['light', 'Light'], ['dark', 'Dark']] as const).map(([v, t]) =>
            h('option', { value: v, selected: art.color === v }, t)));
    return h('div', { class: 'own-row' },
      cell(art, art.weight, (w) => { art.weight = w; }),
      h('div', { class: 'own-info' }, h('span', { class: 'own-name' }, art.name), option), remove);
  })));

  const addFiles = async (files: Iterable<File>) => {
    for (const file of files) {
      try {
        const { bitmap, opaque } = await loadImage(file);
        state.images.push({ kind: 'image', id: `img-${nextId++}`, name: file.name.replace(/\.[^.]+$/, ''), weight: 1, bitmap, opaque, shape: opaque ? 'circle' : 'plain' });
        changed();
      } catch (e) {
        notify((e as Error).message, true);
      }
    }
  };
  const picker = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml', multiple: true, hidden: true, onchange: () => { void addFiles([...picker.files!]); picker.value = ''; } });

  const textInput = h('input', { type: 'text', maxlength: 24, placeholder: '2027', 'aria-label': 'Text motif' });
  const textFont = h('select', { 'aria-label': 'Font' }, ...FONTS.map((f) => h('option', { value: f.id }, f.name)));
  const textForm = h('form', {
    class: 'text-form',
    onsubmit: (e: Event) => {
      e.preventDefault();
      const text = textInput.value.trim() || textInput.placeholder;
      state.texts.push({ kind: 'text', id: `text-${nextId++}`, name: text, weight: 1, font: textFont.value as FontId, color: 'mix' });
      textInput.value = '';
      changed();
    },
  }, textInput, textFont, h('button', { type: 'submit', class: 'btn' }, 'Add text'));

  const left = h('section', { class: 'panel left', 'aria-label': 'Motifs' },
    h('h2', {}, 'Motifs'), tray,
    h('h2', {}, 'Your own'), own,
    h('button', { type: 'button', class: 'btn wide', onclick: () => picker.click() }, 'Add images'), picker,
    h('p', { class: 'hint' }, 'PNG, JPG, WebP or SVG. Transparent PNGs look best, the background is not removed.'),
    textForm);

  // --- Look -----------------------------------------------------------------
  const layout = choices<Layout>('Layout', [
    { value: 'scatter', label: 'Scatter', icon: LAYOUT_ICONS.scatter },
    { value: 'grid', label: 'Grid', icon: LAYOUT_ICONS.grid },
    { value: 'half-drop', label: 'Half\u2011drop', icon: LAYOUT_ICONS['half-drop'] },
    { value: 'brick', label: 'Brick', icon: LAYOUT_ICONS.brick },
  ], () => state.pattern.layout, (v) => { state.pattern.layout = v; changed(); }, 'layouts');

  const swatches = PALETTES.map((p) => h('button', {
    type: 'button', class: 'swatch', title: p.name, 'aria-label': p.name,
    onclick: () => { state.paletteId = p.id; changed(); },
  }, h('span', { class: 'swatch-bg', style: `background:${p.bg}` }, ...(['red', 'green', 'gold', 'blue'] as Role[]).map((r) => h('i', { style: `background:${p.roles[r]}` })))));
  const paletteName = h('span', { class: 'value' });

  const length = (v: number) => formatLength(v, state.unit);
  const sliders = [
    slider({ label: 'Motif size', min: 10, max: 100, step: 1, get: () => state.pattern.size, set: (v) => { state.pattern.size = v; changed(); }, format: length }),
    slider({ label: 'Spacing', min: 0, max: 40, step: 1, get: () => state.pattern.spacing, set: (v) => { state.pattern.spacing = v; changed(); }, format: length }),
    slider({ label: 'Random turn', min: 0, max: 180, step: 1, get: () => state.pattern.rotation, set: (v) => { state.pattern.rotation = v; changed(); }, format: (v) => (v ? `±${v}°` : 'None') }),
  ];
  const units = choices<Unit>('Units', (['mm', 'cm', 'in'] as Unit[]).map((u) => ({ value: u, label: u })), () => state.unit, (v) => { state.unit = v; changed(); });

  const right = h('section', { class: 'panel right', 'aria-label': 'Look' },
    h('h2', {}, 'Layout'), layout.el,
    h('div', { class: 'head-row' }, h('h2', {}, 'Colours'), paletteName), h('div', { class: 'swatches', role: 'group', 'aria-label': 'Palette' }, ...swatches),
    h('div', { class: 'head-row' }, h('h2', {}, 'Size'), units.el), ...sliders.map((s) => s.el));

  // --- Dice and view controls ----------------------------------------------
  const face = h('span', { class: 'die' });
  const roll = () => {
    const now = state.pattern.seed;
    state.pattern.seed = Math.floor(Math.random() * 1e9);
    if (state.pattern.seed === now) state.pattern.seed++;
    changed();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      face.animate([{ transform: 'rotate(-200deg) scale(.7)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
    }
  };
  const dice = h('button', { type: 'button', class: 'dice', title: 'Shuffle (Space)', onclick: roll }, face, 'Shuffle');
  const zoomLabel = h('button', { type: 'button', class: 'btn zoom', title: 'Show at actual size', onclick: () => view.actualSize() });
  view.onZoom = (p) => { zoomLabel.textContent = `${Math.round(p)}%`; };
  const edges = h('button', { type: 'button', class: 'btn', 'aria-pressed': 'false', onclick: () => {
    view.showEdges = !view.showEdges;
    edges.setAttribute('aria-pressed', String(view.showEdges));
    view.draw();
  } }, 'Tile edges');
  const bar = h('div', { class: 'viewbar' }, dice,
    h('div', { class: 'zoomer' },
      h('button', { type: 'button', class: 'btn', 'aria-label': 'Zoom out', onclick: () => view.zoomBy(1 / 1.25) }, '−'), zoomLabel,
      h('button', { type: 'button', class: 'btn', 'aria-label': 'Zoom in', onclick: () => view.zoomBy(1.25) }, '+')), edges);

  // --- Export ---------------------------------------------------------------
  let dpi = '300';
  let transparent = false;
  const facts = h('p', { class: 'facts' });
  const quality = choices('Resolution', [{ value: '150', label: '150 DPI' }, { value: '300', label: '300 DPI' }], () => dpi, (v) => { dpi = v; syncExport(); });
  const saveButton = (label: string, busy: string, run: () => Promise<void>) => {
    const b = h('button', { type: 'button', class: 'btn primary wide' }, label);
    b.addEventListener('click', async () => {
      b.disabled = true;
      b.textContent = busy;
      try {
        await run();
      } catch (e) {
        notify((e as Error).message, true);
      }
      b.textContent = label;
      b.disabled = false;
    });
    return b;
  };
  const tileBox = h('div', { class: 'export-part' }, quality.el,
    h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e: Event) => { transparent = (e.target as HTMLInputElement).checked; } }), 'Transparent background'),
    facts,
    saveButton('Download PNG', 'Making the PNG', async () => {
      const arts = activeArts();
      download(await tilePng(currentTile(arts), arts, palette(), Number(dpi), transparent), `gift-wrap-tile-${state.paletteId}.png`);
      notify('Tile PNG downloaded.');
    }));

  const sheet = state.sheet;
  const plan = () => {
    const s = sheet.size === 'custom' ? sheet : sheet.size === 'box' ? sheetForBox(sheet.box.l, sheet.box.w, sheet.box.h) : SHEETS[sheet.size];
    return planSheet(s.w, s.h, sheet.paper);
  };
  const sheetSelect = h('select', { onchange: () => { sheet.size = sheetSelect.value as SheetId; syncExport(); } });
  const paperSelect = h('select', { onchange: () => { sheet.paper = paperSelect.value as PaperId; syncExport(); } },
    ...PAPERS.map((id) => h('option', { value: id }, SHEETS[id].name!)));
  const side = <K extends string>(of: Record<K, number>, key: K, label: string, clamp: (mm: number) => number) => {
    const input = h('input', { type: 'number', min: 0, step: 'any', onchange: () => { of[key] = clamp(toMm(Number(input.value), state.unit)); syncExport(); } });
    const text = h('span', {}, label);
    return { el: h('label', { class: 'field' }, text, input), sync: () => { text.textContent = `${label} ${state.unit}`; input.value = formatNumber(of[key], state.unit); } };
  };
  const width = side(sheet, 'w', 'Width', clampSheet);
  const height = side(sheet, 'h', 'Height', clampSheet);
  const custom = h('div', { class: 'fields' }, width.el, height.el);
  const boxSides = [side(sheet.box, 'l', 'Length', clampBox), side(sheet.box, 'w', 'Width', clampBox), side(sheet.box, 'h', 'Height', clampBox)];
  const box = h('div', { class: 'fields box-fields', role: 'group', 'aria-label': 'Box size' }, ...boxSides.map((s) => s.el));
  const map = h('canvas', { class: 'sheet-map', role: 'img' });
  const sheetFacts = h('p', { class: 'facts' });
  const sheetBox = h('div', { class: 'export-part' },
    h('div', { class: 'fields sheet-fields' },
      h('label', { class: 'field' }, h('span', {}, 'Sheet'), sheetSelect),
      h('label', { class: 'field' }, h('span', {}, 'Printer paper'), paperSelect)),
    custom, box, map, sheetFacts,
    saveButton('Download PDF', 'Making the PDF', async () => {
      const arts = activeArts();
      download(await sheetPdf({ plan: plan(), tile: currentTile(arts), arts, palette: palette() }), `gift-wrap-sheet-${state.paletteId}.pdf`);
      notify('Sheet PDF downloaded. Print it at 100 percent, not "fit to page".');
    }));

  /** The sheet as it will look, with the lines where the pages meet. */
  const drawMap = () => {
    const p = plan();
    const dpr = window.devicePixelRatio || 1;
    const scale = Math.min(262 / p.w, 230 / p.h);
    const k = scale * dpr;
    map.width = Math.max(1, Math.round(p.w * k));
    map.height = Math.max(1, Math.round(p.h * k));
    map.style.width = `${p.w * scale}px`;
    const ctx = map.getContext('2d')!;
    const arts = activeArts();
    const tile = currentTile(arts);
    const px = Math.max(8, Math.round(tile.size * k));
    const pattern = ctx.createPattern(renderTile(tile, arts, palette(), px), 'repeat')!;
    const fit = (tile.size * k) / px;
    pattern.setTransform(new DOMMatrix([fit, 0, 0, fit, 0, 0]));
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, map.width, map.height);
    const lines = new Path2D();
    for (let c = 1; c < p.cols; c++) { lines.moveTo(c * p.stepX * k, 0); lines.lineTo(c * p.stepX * k, map.height); }
    for (let r = 1; r < p.rows; r++) { lines.moveTo(0, r * p.stepY * k); lines.lineTo(map.width, r * p.stepY * k); }
    ctx.lineWidth = 4 * dpr;
    ctx.strokeStyle = '#fff';
    ctx.stroke(lines);
    ctx.lineWidth = 2 * dpr;
    ctx.strokeStyle = '#000';
    ctx.stroke(lines);
  };

  let part: 'sheet' | 'tile' = 'sheet';
  const parts = choices<'sheet' | 'tile'>('What to export', [{ value: 'sheet', label: 'Print sheet' }, { value: 'tile', label: 'Seamless tile' }], () => part, (v) => { part = v; syncExport(); });
  const exportBox = h('section', { class: 'panel export', 'aria-label': 'Export', hidden: true }, parts.el, sheetBox, tileBox);
  const syncExport = () => {
    sheetBox.hidden = part !== 'sheet';
    tileBox.hidden = part !== 'tile';
    if (exportBox.hidden) return;
    const tile = currentTile(activeArts());
    const out = tilePixels(tile.size, Number(dpi));
    const length = formatNumber(tile.size, state.unit);
    facts.textContent = `${length} × ${length} ${state.unit}, ${out.px} × ${out.px} px` + (out.capped ? `. Limited to ${out.px} px, so ${Math.round(out.dpi)} DPI.` : '');

    const size = (s: { w: number; h: number }) => `${formatNumber(s.w, state.unit)} × ${formatNumber(s.h, state.unit)} ${state.unit}`;
    sheetSelect.replaceChildren(
      ...SHEET_GROUPS.map((g) => h('optgroup', { label: g.name }, ...g.ids.map((id) => h('option', { value: id }, SHEETS[id].name ?? size(SHEETS[id]))))),
      h('option', { value: 'box' }, 'Fit my box'), h('option', { value: 'custom' }, 'Custom size'));
    sheetSelect.value = sheet.size;
    paperSelect.value = sheet.paper;
    custom.hidden = sheet.size !== 'custom';
    width.sync();
    height.sync();
    box.hidden = sheet.size !== 'box';
    boxSides.forEach((s) => s.sync());
    const p = plan();
    const paper = SHEETS[sheet.paper].name;
    map.setAttribute('aria-label', `Sheet ${size(p)}, ${p.rows} rows and ${p.cols} columns of pages`);
    sheetFacts.textContent = p.pages.length > 1
      ? `${size(p)} on ${p.pages.length} pages of ${paper}. Cut each page along its left and top ticks and tape it over the dashed line of the page before.`
      : `${size(p)} on one page of ${paper}.${p.edgeToEdge ? ' Most home printers leave a thin white edge.' : ''}`;
    if (sheet.size === 'box') sheetFacts.prepend(`Wraps the box with ${formatNumber(BOX_SPARE, state.unit)} ${state.unit} to spare. The ${formatNumber(p.w, state.unit)} ${state.unit} side goes around it. `);
    drawMap();
  };

  const el = h('main', { class: 'paper' }, view.canvas, left, right, bar, exportBox);
  el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drop'); });
  el.addEventListener('dragleave', (e) => { if (!el.contains(e.relatedTarget as Node)) el.classList.remove('drop'); });
  el.addEventListener('drop', (e) => {
    e.preventDefault();
    el.classList.remove('drop');
    void addFiles([...(e.dataTransfer?.files ?? [])]);
  });

  let trayKey = '';
  const sync = () => {
    const key = JSON.stringify([state.paletteId, state.builtins, state.images.map((a) => [a.id, a.weight, a.shape]), state.texts.map((a) => [a.id, a.weight, a.color])]);
    if (key !== trayKey) {
      trayKey = key;
      drawTray();
      drawOwn();
    }
    PALETTES.forEach((p, i) => swatches[i].setAttribute('aria-pressed', String(p.id === state.paletteId)));
    paletteName.textContent = palette().name;
    sliders.forEach((s) => s.sync());
    layout.sync();
    units.sync();
    face.innerHTML = die(state.pattern.seed % 6);
    syncExport();
    view.draw();
  };

  return {
    el, sync, roll,
    nudgeSpacing: (d: number) => { state.pattern.spacing = Math.min(40, Math.max(0, state.pattern.spacing + d)); changed(); },
    toggleExport: (open = exportBox.hidden) => { exportBox.hidden = !open; syncExport(); return open; },
    exportBox,
  };
}
