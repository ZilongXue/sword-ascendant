import type Phaser from 'phaser';
import { fxLevel, onSettings } from './perf';

// Canvas size and camera zoom. The camera shows the same amount of world as ever (about 210 units
// along the short side), but the canvas is drawn at the screen's real resolution: the zoom is an
// even number of canvas pixels per world unit, so double-density art lands on whole pixels, and
// CSS scales the canvas to the page. Weak phones fall back to one canvas pixel per CSS pixel.

/** canvas pixels never exceed this, whatever the screen: fill rate is what phones run out of */
const MAX_PIXELS = 3.3e6;

export const view = { zoom: 2, /** canvas pixels per CSS pixel */ k: 1 };

/** round a world position to a whole canvas pixel, so moving things glide instead of stepping */
export const snap = (v: number): number => Math.round(v * view.zoom) / view.zoom;

let game: Phaser.Game | null = null;
let host: HTMLElement | null = null;

function choose(w: number, h: number): void {
  const css = Math.max(1, Math.round(Math.min(w, h) / 210));
  const dpr = fxLevel() ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  let z = Math.max(2, Math.ceil((css * dpr) / 2 - 0.01) * 2);
  if (fxLevel()) z = Math.max(2, Math.floor(css / 2) * 2);
  while (z > 2 && w * h * (z / css) ** 2 > MAX_PIXELS) z -= 2;
  view.zoom = z;
  view.k = z / css;
}

/** match the canvas to its container; cheap when nothing changed */
export function fitView(): void {
  if (!game || !host) return;
  const r = host.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height);
  if (w <= 0 || h <= 0) return;
  choose(w, h);
  // even sizes keep the camera's centre on a whole pixel
  const W = Math.round((w * view.k) / 2) * 2, H = Math.round((h * view.k) / 2) * 2, s = game.scale;
  if (W !== s.gameSize.width || H !== s.gameSize.height) s.resize(W, H);
  const c = game.canvas.style;
  if (c.width !== `${w}px` || c.height !== `${h}px`) { c.width = `${w}px`; c.height = `${h}px`; }
}

export function initView(el: HTMLElement): { width: number; height: number } {
  host = el;
  choose(window.innerWidth, window.innerHeight);
  return { width: Math.round((window.innerWidth * view.k) / 2) * 2, height: Math.round((window.innerHeight * view.k) / 2) * 2 };
}

export function attachView(g: Phaser.Game): void {
  game = g;
  onSettings(fitView);
  fitView();
}
