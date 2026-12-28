// The endless pattern preview: pan with drag, zoom with wheel, pinch or keys.

import { renderTile } from '../render/tile';
import { activeArts, currentTile, paintKey, palette } from './state';

const MIN = 0.6;
const MAX = 24;
/** CSS pixels per millimetre at actual size. */
const REAL = 96 / 25.4;

export class PatternView {
  readonly canvas = document.createElement('canvas');
  showEdges = false;
  onZoom: (percent: number) => void = () => {};
  private zoom = 2.3;
  private x = 0;
  private y = 0;
  private tileCanvas = document.createElement('canvas');
  private key = '';
  private queued = false;
  private pointers = new Map<number, { x: number; y: number }>();

  constructor() {
    const c = this.canvas;
    c.tabIndex = 0;
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', 'Pattern preview. Drag to move, scroll to zoom.');
    new ResizeObserver(() => this.draw()).observe(c);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.offsetX, e.offsetY);
    }, { passive: false });
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      c.classList.add('dragging');
    });
    c.addEventListener('pointermove', (e) => this.move(e));
    const end = (e: PointerEvent) => {
      this.pointers.delete(e.pointerId);
      if (!this.pointers.size) c.classList.remove('dragging');
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
  }

  private move(e: PointerEvent) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const others = [...this.pointers.entries()].filter(([id]) => id !== e.pointerId).map(([, q]) => q);
    const share = others.length ? 0.5 : 1;
    this.x -= ((e.offsetX - p.x) * share) / this.zoom;
    this.y -= ((e.offsetY - p.y) * share) / this.zoom;
    if (others.length) {
      const o = others[0];
      const k = Math.hypot(e.offsetX - o.x, e.offsetY - o.y) / Math.max(1, Math.hypot(p.x - o.x, p.y - o.y));
      this.zoomBy(k, (e.offsetX + o.x) / 2, (e.offsetY + o.y) / 2);
    }
    this.pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    this.draw();
  }

  zoomBy(k: number, px = this.canvas.clientWidth / 2, py = this.canvas.clientHeight / 2) {
    const next = Math.min(MAX, Math.max(MIN, this.zoom * k));
    const dx = px - this.canvas.clientWidth / 2;
    const dy = py - this.canvas.clientHeight / 2;
    this.x += dx / this.zoom - dx / next;
    this.y += dy / this.zoom - dy / next;
    this.zoom = next;
    this.draw();
  }

  actualSize() {
    this.zoomBy(REAL / this.zoom);
  }

  draw() {
    if (this.queued) return;
    this.queued = true;
    // A hidden tab gets no animation frames, so a timer backs them up.
    const run = () => {
      if (!this.queued) return;
      this.queued = false;
      this.paint();
    };
    requestAnimationFrame(run);
    setTimeout(run, 80);
  }

  private paint() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    const dpr = window.devicePixelRatio || 1;
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    if (this.canvas.width !== cw) this.canvas.width = cw;
    if (this.canvas.height !== ch) this.canvas.height = ch;

    const arts = activeArts();
    const tile = currentTile(arts);
    const px = Math.min(4096, Math.max(16, Math.round(tile.size * this.zoom * dpr)));
    const key = paintKey(arts) + px;
    if (key !== this.key) {
      renderTile(tile, arts, palette(), px, false, this.tileCanvas);
      this.key = key;
    }
    // Below the size cap the tile maps to screen pixels one to one.
    const k = px < 4096 ? px / tile.size : this.zoom * dpr;
    const size = tile.size * k;
    const ox = Math.round(cw / 2 - this.x * k);
    const oy = Math.round(ch / 2 - this.y * k);
    const ctx = this.canvas.getContext('2d')!;
    const pattern = ctx.createPattern(this.tileCanvas, 'repeat')!;
    pattern.setTransform(new DOMMatrix([size / px, 0, 0, size / px, ox, oy]));
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, cw, ch);

    if (this.showEdges) {
      ctx.lineWidth = 2 * dpr;
      for (const [color, dash] of [['#fff', []], ['#000', [8 * dpr, 8 * dpr]]] as const) {
        ctx.strokeStyle = color;
        ctx.setLineDash([...dash]);
        ctx.beginPath();
        for (let x = ((ox % size) + size) % size; x < cw; x += size) { ctx.moveTo(x, 0); ctx.lineTo(x, ch); }
        for (let y = ((oy % size) + size) % size; y < ch; y += size) { ctx.moveTo(0, y); ctx.lineTo(cw, y); }
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    this.onZoom((this.zoom / REAL) * 100);
  }
}
