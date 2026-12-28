import { MOTIFS } from '../core/motifs';
import { buildTile, type PatternSettings, type Tile } from '../core/pattern';
import { paletteById } from '../core/palettes';
import type { PaperId, SheetId } from '../core/sheet';
import type { TagShape, TagSize } from '../core/tags';
import type { Unit } from '../core/units';
import type { FontId } from '../fonts';
import { shapeOf, type Art, type ImageArt, type TextArt } from '../render/art';

export interface TagState { shape: TagShape; size: TagSize; names: string; toLabel: string; fromLabel: string; from: string; font: FontId; scale: number }

export interface State {
  tab: 'paper' | 'tags';
  unit: Unit;
  paletteId: string;
  pattern: PatternSettings;
  /** Weight per built-in motif in the mix; absent = not used. */
  builtins: Record<string, number>;
  images: ImageArt[];
  texts: TextArt[];
  sheet: { size: SheetId; w: number; h: number; paper: PaperId; box: { l: number; w: number; h: number } };
  tags: TagState;
}

export const state: State = {
  tab: 'paper',
  unit: 'mm',
  paletteId: 'winter-berry',
  pattern: { layout: 'scatter', seed: 2027, size: 35, spacing: 5, rotation: 16 },
  builtins: { tree: 1, gift: 1, mitten: 1, bauble: 1, star: 1, snowflake: 1, sparkle: 1, dot: 2 },
  images: [],
  texts: [],
  sheet: { size: 'a3', w: 600, h: 400, paper: 'a4', box: { l: 200, w: 150, h: 80 } },
  tags: {
    shape: 'classic', size: 'medium', toLabel: 'To', fromLabel: 'From', from: 'Nora', font: 'rubik', scale: 0.5,
    names: 'Anna\nLeo\nMia\nGrandma Vera\nRuby and Sam\nMaximilian\nTom\nSophie\nAunt Josephine',
  },
};

export const palette = () => paletteById(state.paletteId);

export function activeArts(): Art[] {
  return [
    ...MOTIFS.filter((m) => state.builtins[m.id]).map((motif): Art => ({ kind: 'builtin', id: motif.id, name: motif.name, weight: state.builtins[motif.id], motif })),
    ...state.images.filter((a) => a.weight > 0),
    ...state.texts.filter((a) => a.weight > 0),
  ];
}

let last: { key: string; tile: Tile } | null = null;
/** The current tile, rebuilt only when something that shapes it has changed. */
export function currentTile(arts: Art[]): Tile {
  const shapes = arts.map(shapeOf);
  const key = JSON.stringify([state.pattern, shapes]);
  if (last?.key !== key) last = { key, tile: buildTile(state.pattern, shapes) };
  return last.tile;
}

/** Everything the painted tile depends on, as a cache key. */
export const paintKey = (arts: Art[]) =>
  JSON.stringify([state.pattern, state.paletteId, arts.map((a) => [a.id, a.weight, a.kind === 'image' ? a.shape : a.kind === 'text' ? [a.name, a.font, a.color] : 0])]);
