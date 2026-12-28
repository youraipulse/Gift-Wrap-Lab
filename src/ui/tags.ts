import { MAX_TAGS, PAGE, isSupportedText, layoutTag, pageSlots, parseNames, tagSpec, type TagShape, type TagSize } from '../core/tags';
import { formatNumber } from '../core/units';
import { download } from '../export/download';
import { tagsPdf } from '../export/tagsPdf';
import { FONTS, type FontId } from '../fonts';
import { drawTagFront, drawTagPattern, measureWith, slotShift } from '../render/tag';
import { renderTile } from '../render/tile';
import { choices, h, slider } from './dom';
import { TAG_ICONS } from './icons';
import { activeArts, currentTile, palette, state } from './state';

export function tagsTab(changed: () => void, notify: (text: string, bad?: boolean) => void) {
  const t = state.tags;
  const field = (label: string, key: 'toLabel' | 'fromLabel' | 'from') =>
    h('label', { class: 'field' }, h('span', {}, label), h('input', { type: 'text', maxlength: 40, value: t[key], oninput: (e: Event) => { t[key] = (e.target as HTMLInputElement).value; changed(); } }));

  const shape = choices<TagShape>('Tag shape', [
    { value: 'classic', label: 'Classic', icon: TAG_ICONS.classic },
    { value: 'rounded', label: 'Rounded', icon: TAG_ICONS.rounded },
    { value: 'circle', label: 'Circle', icon: TAG_ICONS.circle },
  ], () => t.shape, (v) => { t.shape = v; changed(); }, 'layouts three');

  const sizeBox = h('div', {});
  const names = h('textarea', { rows: 9, spellcheck: false, 'aria-label': 'Names, one per line', value: t.names, oninput: () => { t.names = names.value; changed(); } });
  const count = h('span', { class: 'value' });
  const warning = h('p', { class: 'warning', role: 'status', hidden: true });
  const font = choices<FontId>('Font', FONTS.map((f) => ({ value: f.id, label: f.name })), () => t.font, (v) => { t.font = v; changed(); });
  const scale = slider({ label: 'Pattern on the tag', min: 0.25, max: 1, step: 0.05, get: () => t.scale, set: (v) => { t.scale = v; changed(); }, format: (v) => `${Math.round(v * 100)}%` });

  const left = h('section', { class: 'panel left', 'aria-label': 'Tags' },
    h('div', { class: 'head-row' }, h('h2', {}, 'Names'), count), names, warning,
    h('p', { class: 'hint' }, 'One per line. The list stays on this device.'),
    h('div', { class: 'fields' }, field('Text for “To”', 'toLabel'), field('Text for “From”', 'fromLabel')),
    field('From', 'from'),
    h('h2', {}, 'Tag'), shape.el, sizeBox, scale.el, font.el);
  const pages = h('div', { class: 'pages' });
  const el = h('main', { class: 'tags' }, left, pages);

  const build = () => {
    const parsed = parseNames(t.names);
    const spec = tagSpec(t.shape, t.size);
    const measure = measureWith(t.font);
    const layouts = parsed.names.map((name) => layoutTag(spec, { toLabel: t.toLabel.trim(), name, fromLabel: t.fromLabel.trim(), from: t.from.trim() }, measure, t.font === 'caveat' ? 1.35 : 1));
    return { parsed, spec, layouts };
  };

  let queued = false;
  const draw = () => {
    queued = false;
    if (state.tab !== 'tags') return;
    const { parsed, spec, layouts } = build();
    const slots = pageSlots(spec.w, spec.h);
    const total = Math.ceil(layouts.length / slots.length);
    count.textContent = `${layouts.length} ${layouts.length === 1 ? 'tag' : 'tags'}`;

    const problems = [];
    const long = parsed.names.filter((_, i) => layouts[i].overflow);
    const foreign = [...parsed.names, t.from, t.toLabel, t.fromLabel].filter((x) => !isSupportedText(x));
    if (parsed.dropped) problems.push(`Only the first ${MAX_TAGS} names are used, ${parsed.dropped} left out.`);
    if (long.length) problems.push(`Too long for the tag: ${long.join(', ')}. Use a larger tag or a shorter text.`);
    if (foreign.length) problems.push(`Only Latin and Cyrillic letters print. Check: ${foreign.join(', ')}.`);
    warning.textContent = problems.join(' ');
    warning.hidden = !problems.length;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    // The whole sheet stays in view where the window allows it.
    const byHeight = Math.max(440, ((pages.clientHeight - 110) * PAGE.w) / PAGE.h);
    const pageCss = Math.floor(Math.max(260, Math.min(620, byHeight, pages.clientWidth - 100)));
    const k = (pageCss * dpr) / PAGE.w;
    const arts = activeArts();
    const tile = currentTile(arts);
    const tileMm = tile.size * t.scale;
    const tileCanvas = renderTile(tile, arts, palette(), Math.min(4096, Math.max(16, Math.round(tileMm * k))));

    if (!total) {
      pages.replaceChildren(h('p', { class: 'empty' }, 'Type a name on the left to get the first tag.'));
      return;
    }
    pages.replaceChildren(...Array.from({ length: total }, (_, p) => {
      const c = h('canvas', { width: Math.round(PAGE.w * k), height: Math.round(PAGE.h * k), role: 'img', 'aria-label': `Page ${p + 1}: ${parsed.names.slice(p * slots.length, (p + 1) * slots.length).join(', ')}` });
      c.style.width = `${pageCss}px`;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, c.width, c.height);
      layouts.slice(p * slots.length, (p + 1) * slots.length).forEach((layout, i) => {
        ctx.save();
        ctx.scale(k, k);
        ctx.translate(slots[i].x, slots[i].y);
        drawTagPattern(ctx, spec, tileCanvas, tileMm, slotShift(state.pattern.seed, i, tileMm));
        drawTagFront(ctx, spec, layout, palette(), t.font);
        ctx.restore();
      });
      return h('figure', {}, c, h('figcaption', {}, `Page ${p + 1} of ${total}, A4`));
    }));
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    setTimeout(draw, 30);
  };
  new ResizeObserver(schedule).observe(pages);

  const sync = () => {
    const label = (size: TagSize) => {
      const s = tagSpec(t.shape, size);
      const w = formatNumber(s.w, state.unit);
      return t.shape === 'circle' ? `⌀ ${w} ${state.unit}` : `${w} × ${formatNumber(s.h, state.unit)} ${state.unit}`;
    };
    const focused = sizeBox.contains(document.activeElement);
    const size = choices<TagSize>('Tag size', [{ value: 'small', label: label('small') }, { value: 'medium', label: label('medium') }], () => t.size, (v) => { t.size = v; changed(); });
    sizeBox.replaceChildren(size.el);
    if (focused) size.el.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
    schedule();
  };

  const exportPdf = async () => {
    const { spec, layouts } = build();
    if (!layouts.length) return notify('Add at least one name first.', true);
    try {
      const arts = activeArts();
      download(await tagsPdf({ spec, layouts, tile: currentTile(arts), arts, palette: palette(), font: t.font, seed: state.pattern.seed, scale: t.scale }), 'gift-tags.pdf');
      notify('Tags PDF downloaded. Print it at 100 percent, not "fit to page".');
    } catch (e) {
      notify((e as Error).message, true);
    }
  };
  return { el, sync, exportPdf };
}
