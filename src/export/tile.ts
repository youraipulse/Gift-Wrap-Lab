import type { Palette } from '../core/palettes';
import type { Tile } from '../core/pattern';
import { setPngDpi } from '../core/png';
import { tilePixels } from '../core/units';
import type { Art } from '../render/art';
import { renderTile } from '../render/tile';
import { toBlob } from './download';

export async function tilePng(tile: Tile, arts: Art[], palette: Palette, dpi: number, transparent: boolean): Promise<Blob> {
  const out = tilePixels(tile.size, dpi);
  const blob = await toBlob(renderTile(tile, arts, palette, out.px, transparent));
  return new Blob([setPngDpi(new Uint8Array(await blob.arrayBuffer()), out.dpi)], { type: 'image/png' });
}
