import Phaser from 'phaser';
import { fxLevel } from './perf';
import { darkness, type RGB } from './color';

// Light and shade over the whole picture. The scene is multiplied by a tiny light map: the hour's
// ambient colour, darker towards the screen's corners, plus a pool of coloured light around every
// hero, lamp, fire and spell. At night the world goes dark and those pools are what you see by.
// On trimmed effects a flat multiply rectangle stands in for it.

/** world units per light-map pixel: light is soft, so it needs very little resolution */
const CELL = 5;
const KEY = 'light-map';

/** how far the shade reaches past the view, so a camera shake or a quick pan never bares an edge */
const EDGE = 24;

export class LightMap {
  /** x, y, radius, colour, strength of each light this frame */
  private lights: number[] = [];
  private ambient = 0xffffff;
  private img: Phaser.GameObjects.Image | null = null;
  private tex: Phaser.Textures.CanvasTexture | null = null;
  private flat: Phaser.GameObjects.Rectangle;
  private dark = 0;
  /** light levels, three floats per cell; and how deep each cell sits in the corners' shade */
  private sum = new Float32Array(0);
  private rim = new Float32Array(0);
  private data: ImageData | null = null;

  constructor(private scene: Phaser.Scene, private depth: number) {
    this.flat = scene.add.rectangle(0, 0, 4, 4, 0xffffff).setOrigin(0).setDepth(depth).setBlendMode(Phaser.BlendModes.MULTIPLY).setVisible(false);
  }

  setAmbient(c: number): void { this.ambient = c; this.dark = darkness(c); }
  /** 0 in full daylight, 1 in the dead of night */
  get night(): number { return this.dark; }

  /** a pool of light at a world position */
  add(x: number, y: number, r: number, c: number, a: number): void {
    if (this.lights.length < 110 * 5) this.lights.push(x, y, r, c, a);
  }

  render(v: Phaser.Geom.Rectangle, rich: boolean): void {
    const full = rich && fxLevel() === 0;
    this.flat.setVisible(!full && rich && this.ambient !== 0xffffff);
    this.img?.setVisible(full);
    if (this.flat.visible) this.flat.setPosition(v.x - EDGE, v.y - EDGE).setSize(v.width + EDGE * 2, v.height + EDGE * 2).setFillStyle(this.ambient);
    if (full) this.paint(v);
    this.lights.length = 0;
  }

  /** the map is only about 90 x 45 cells, so summing the lights here is cheaper than another render target */
  private paint(v: Phaser.Geom.Rectangle): void {
    const w = Math.ceil((v.width + EDGE * 2) / CELL) + 1, h = Math.ceil((v.height + EDGE * 2) / CELL) + 1;
    if (!this.data || this.data.width !== w || this.data.height !== h) this.resize(w, h);
    // cells sit on a fixed world grid, so light does not shimmer while the camera moves
    const gx = Math.floor((v.x - EDGE) / CELL), gy = Math.floor((v.y - EDGE) / CELL), S = this.sum, L = this.lights, d = this.data!.data;
    const [ar, ag, ab] = split(this.ambient), rim = this.rim, k = 0.3 + this.dark * 0.35;
    for (let i = 0, j = 0; i < rim.length; i++, j += 3) {
      const q = rim[i] * k;
      S[j] = ar * (1 - q); S[j + 1] = ag * (1 - q); S[j + 2] = ab * (1 - q * 0.7);
    }
    for (let i = 0; i < L.length; i += 5) {
      const cx = L[i] / CELL - gx, cy = L[i + 1] / CELL - gy, r = L[i + 2] / CELL, a = L[i + 4], [lr, lg, lb] = split(L[i + 3]);
      const x0 = Math.max(0, Math.ceil(cx - r)), x1 = Math.min(w - 1, Math.floor(cx + r)), y0 = Math.max(0, Math.ceil(cy - r)), y1 = Math.min(h - 1, Math.floor(cy + r));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const q = 1 - ((x - cx) ** 2 + (y - cy) ** 2) / (r * r);
          if (q <= 0) continue;
          const f = q * q * a, j = (y * w + x) * 3;
          S[j] += lr * f; S[j + 1] += lg * f; S[j + 2] += lb * f;
        }
    }
    for (let i = 0, j = 0; j < S.length; i += 4, j += 3) { d[i] = S[j]; d[i + 1] = S[j + 1]; d[i + 2] = S[j + 2]; }
    this.tex!.context.putImageData(this.data!, 0, 0);
    this.tex!.source[0].update();
    this.tex!.setFilter(Phaser.Textures.FilterMode.LINEAR); // an upload resets it to nearest
    this.img!.setPosition((gx - 0.5) * CELL, (gy - 0.5) * CELL);
  }

  private resize(w: number, h: number): void {
    const old = this.img, T = this.scene.textures;
    if (T.exists(KEY)) { old?.setTexture('px'); T.remove(KEY); }
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    // written every frame and never drawn on: keep it off the GPU
    c.getContext('2d', { willReadFrequently: true });
    this.tex = T.addCanvas(KEY, c)!;
    this.tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.img = (old ?? this.scene.add.image(0, 0, KEY).setDepth(this.depth).setBlendMode(Phaser.BlendModes.MULTIPLY)).setTexture(KEY).setOrigin(0).setScale(CELL);
    this.data = new ImageData(w, h);
    this.data.data.fill(255);
    this.sum = new Float32Array(w * h * 3);
    this.rim = Float32Array.from({ length: w * h }, (_, i) => {
      const x = ((i % w) / (w - 1)) * 2 - 1, y = (Math.floor(i / w) / (h - 1)) * 2 - 1;
      return Math.max(0, Math.min(1, (Math.hypot(x, y) - 0.62) / 0.8)) ** 1.5;
    });
  }
}

const split = (c: number): RGB => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
