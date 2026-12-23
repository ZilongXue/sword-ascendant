import Phaser from 'phaser';
import { BOOM_FRAMES, fxTex } from './vfxArt';
import { fxLevel } from './perf';

// Textured effects, drawn afresh every frame: ask for a ring, a beam or a glow and an image from a
// pool is placed for this frame only. Everything is local, so a co-op guest draws its own.

type Img = Phaser.GameObjects.Image;
const TAU = Math.PI * 2;
const ADD = Phaser.BlendModes.ADD, NORMAL = Phaser.BlendModes.NORMAL;
/** under the feet of everything / over everything */
export const UNDER = -9e4, OVER = 9.9e5;
/** effects lie on the ground, seen at an angle */
export const KY = 0.8;

export class Vfx {
  private pool: Img[] = [];
  private n = 0;
  private discs: { box: Phaser.GameObjects.Container; img: Img }[] = [];
  private dn = 0;
  private last = new WeakMap<object, { x: number; y: number; vx: number; vy: number }>();
  constructor(private scene: Phaser.Scene) {}

  /** set each frame. Added light turns white on a sunlit meadow, so by day everything is painted in
   *  flat colour; only at night do the layers marked `add` shine */
  dark = 0;
  private get soft(): boolean { return this.dark > 0.35; }

  begin(): void { this.n = this.dn = 0; }
  end(): void {
    for (let i = this.n; i < this.pool.length && this.pool[i].visible; i++) this.pool[i].setVisible(false);
    for (let i = this.dn; i < this.discs.length && this.discs[i].box.visible; i++) this.discs[i].box.setVisible(false);
  }

  /** one image for this frame; w and h in world units */
  put(tex: string, x: number, y: number, w: number, h: number, tint: number, alpha: number, o: { rot?: number; add?: boolean; depth?: number; ox?: number } = {}): void {
    if (alpha <= 0.01 || this.n > 420) return;
    if (tex.startsWith('fx-')) tex = fxTex(tex, Math.max(w, tex === 'fx-beam' ? 0 : h));
    const i = (this.pool[this.n] ??= this.scene.add.image(0, 0, tex));
    this.n++;
    if (i.texture.key !== tex) i.setTexture(tex);
    i.setVisible(true).setOrigin(o.ox ?? 0.5, 0.5).setPosition(x, y).setDisplaySize(w, h).setTint(tint).setAlpha(Math.min(1, alpha)).setRotation(o.rot ?? 0).setBlendMode(o.add && this.soft ? ADD : NORMAL).setDepth(o.depth ?? OVER);
  }

  glow(x: number, y: number, r: number, c: number, a: number, depth = OVER): void { this.put('st-glow', x, y, r * 2, r * 2, c, a, { add: true, depth }); }

  /** a magic circle spinning on the ground: turned first, then tilted by its container */
  circle(tex: string, x: number, y: number, r: number, c: number, a: number, spin = 0, add = false, depth = UNDER): void {
    if (a <= 0.01) return;
    tex = fxTex(tex, r * 2);
    let d = this.discs[this.dn];
    if (!d) {
      const img = this.scene.add.image(0, 0, tex);
      d = this.discs[this.dn] = { img, box: this.scene.add.container(0, 0, [img]).setScale(1, KY) };
    }
    this.dn++;
    d.box.setVisible(true).setPosition(x, y).setDepth(depth);
    d.img.setTexture(tex).setDisplaySize(r * 2, r * 2).setRotation(spin).setTint(c).setAlpha(Math.min(1, a)).setBlendMode(add && this.soft ? ADD : NORMAL);
  }

  beam(x1: number, y1: number, x2: number, y2: number, w: number, c: number, a: number, add = true, depth = OVER): void {
    const L = Math.hypot(x2 - x1, y2 - y1);
    this.put('fx-beam', x1, y1, L, w, c, a, { rot: Math.atan2(y2 - y1, x2 - x1), add, depth, ox: 0 });
  }

  /** a jagged bolt through the points, in flat colour with a white core and side branches */
  bolt(pts: number[][], c: number, k: number, w = 1): void {
    if (pts.length < 2) return;
    k = Math.min(1, k * 2.5);
    const path: number[][] = [pts[0]], rough = fxLevel() ? 1 : 3;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0), n = Math.min(rough, Math.ceil(L / 14)), nx = -(y1 - y0) / (L || 1), ny = (x1 - x0) / (L || 1);
      for (let j = 1; j <= n; j++) {
        const t = j / n, off = j < n || i < pts.length - 1 ? (Math.random() - 0.5) * Math.min(9, L * 0.35) : 0;
        path.push([x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off]);
      }
    }
    for (let i = 1; i < path.length; i++) {
      const [x0, y0] = path[i - 1], [x1, y1] = path[i];
      this.beam(x0, y0, x1, y1, 5 * w, c, k);
      this.beam(x0, y0, x1, y1, 1.6 * w, 0xffffff, k);
      if (rough > 1 && Math.random() < 0.3) {
        const a = Math.atan2(y1 - y0, x1 - x0) + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6), L = 7 + Math.random() * 12;
        this.beam(x1, y1, x1 + Math.cos(a) * L, y1 + Math.sin(a) * L, 3 * w, c, k);
        this.beam(x1, y1, x1 + Math.cos(a) * L * 0.8, y1 + Math.sin(a) * L * 0.8, w, 0xffffff, k);
      }
    }
    const [ex, ey] = path[path.length - 1];
    this.put('fx-flash', ex, ey, 18 * w, 18 * w, 0xffffff, k, { add: true, rot: Math.random() * 3 });
  }

  /** p: 0 at the start of the blast, 1 at its end */
  boom(x: number, y: number, r: number, c: number, p: number): void {
    const f = Math.min(BOOM_FRAMES - 1, Math.floor(p * BOOM_FRAMES)), s = r * 2.3, rot = (x * 0.7 + y) % TAU;
    this.put(`fx-boom${f}`, x, y, s, s, c, p < 0.75 ? 1 : 0.6, { rot });
    this.put(`fx-boom${f}`, x, y, s * 0.72, s * 0.72, 0xffd870, p < 0.6 ? 1 : 0.5, { rot: rot + 1 });
    if (p < 0.4) this.put(`fx-boom${f}`, x, y, s * 0.42, s * 0.42, 0xffffff, 1, { rot: rot + 2 });
    const e = 1 - (1 - p) ** 3;
    this.put('fx-ring', x, y, r * 2.5 * e, r * 2.5 * KY * e, 0xfff0c8, p < 0.7 ? 0.9 : 0.5);
    if (p < 0.2) this.put('fx-flash', x, y, r * 2.4, r * 2.4, 0xffffff, 1, { rot });
  }

  /** a tail behind a moving thing; its speed is worked out from where it was last frame */
  tail(id: object, x: number, y: number, dt: number, w: number, len: number, c: number, a: number, depth: number): void {
    let m = this.last.get(id);
    if (!m) { m = { x, y, vx: 0, vy: 0 }; this.last.set(id, m); }
    if (dt > 0) {
      const dx = x - m.x, dy = y - m.y;
      if (Math.abs(dx) + Math.abs(dy) > 60) { m.vx = m.vy = 0; } // reused for something new
      else { m.vx += (dx / dt - m.vx) * 0.5; m.vy += (dy / dt - m.vy) * 0.5; }
      m.x = x; m.y = y;
    }
    const v = Math.hypot(m.vx, m.vy);
    if (v < 24) return;
    const L = Math.min(len, v * 0.16);
    this.put('fx-tail', x, y, L, w, c, a, { rot: Math.atan2(m.vy, m.vx), add: true, depth, ox: 0.94 });
  }
}
