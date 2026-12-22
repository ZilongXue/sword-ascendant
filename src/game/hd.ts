import Phaser from 'phaser';
import { DENSITY, refineImage, type Bitmap } from './pix';

// Puts high-density art into Phaser: the texture holds DENSITY pixels per world unit, while every
// image made from it still measures (and is positioned) in world units.

function toCanvas(b: Bitmap): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = b.w;
  c.height = b.h;
  c.getContext('2d')!.putImageData(new ImageData(b.data as Uint8ClampedArray<ArrayBuffer>, b.w, b.h), 0, 0);
  return c;
}

/** report the texture at 1 / `density` of its pixel size; its coordinates still cover all of it */
export function setDensity(tex: Phaser.Textures.Texture, density = DENSITY): void {
  const f = tex.get(), { width, height } = tex.source[0];
  f.setSize(width / density, height / density);
  f.u0 = f.v0 = 0;
  f.u1 = f.v1 = 1;
}

export function addBitmap(scene: Phaser.Scene, key: string, b: Bitmap): void {
  addHD(scene, key, toCanvas(b));
}

/** a canvas already painted at DENSITY pixels per unit */
export function addHD(scene: Phaser.Scene, key: string, c: HTMLCanvasElement, density = DENSITY): void {
  if (scene.game.renderer.type !== Phaser.WEBGL) {
    // the 2D-canvas fallback draws frames by pixel size: give it world-sized textures
    const s = document.createElement('canvas');
    s.width = Math.ceil(c.width / density);
    s.height = Math.ceil(c.height / density);
    s.getContext('2d')!.drawImage(c, 0, 0, s.width, s.height);
    scene.textures.addCanvas(key, s);
    return;
  }
  const tex = scene.textures.addCanvas(key, c);
  if (tex) setDensity(tex, density);
}

/** a picture painted at one pixel per unit: double it, round its corners and light it */
export function addRefined(scene: Phaser.Scene, key: string, c: HTMLCanvasElement, lit = 1): void {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
  addBitmap(scene, key, refineImage(new Uint32Array(d.data.buffer), c.width, c.height, lit));
}
