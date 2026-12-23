import type Phaser from 'phaser';
import type { Bitmap } from './pix';

/** put a drawing into Phaser as a texture, one pixel per world unit */
export function addBitmap(scene: Phaser.Scene, key: string, b: Bitmap): void {
  const c = document.createElement('canvas');
  c.width = b.w;
  c.height = b.h;
  c.getContext('2d')!.putImageData(new ImageData(b.data as Uint8ClampedArray<ArrayBuffer>, b.w, b.h), 0, 0);
  scene.textures.addCanvas(key, c);
}

/** cut soft alpha into a few flat steps, so shapes drawn with the 2D canvas end in hard pixel edges */
export function posterize(x: CanvasRenderingContext2D, w: number, h: number, steps: readonly [number, number][] = [[0.75, 1], [0.42, 0.66], [0.14, 0.33]]): void {
  const img = x.getImageData(0, 0, w, h), d = img.data;
  for (let i = 3; i < d.length; i += 4) {
    const a = d[i] / 255;
    d[i] = 255 * (steps.find(([from]) => a >= from)?.[1] ?? 0);
  }
  x.putImageData(img, 0, 0);
}
