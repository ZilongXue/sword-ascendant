import Phaser from 'phaser';
import { GLYPHS, GLYPH_CHARS, SPRITES, paint, size } from './art';

// Builds every texture from the text pixel art, so the game ships with no image files.
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    for (const [key, frames] of Object.entries(SPRITES)) {
      frames.forEach((s, i) => {
        const { w, h } = size(s);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        paint(c.getContext('2d')!, s);
        this.textures.addCanvas(`${key}${i}`, c);
      });
    }

    const px = document.createElement('canvas');
    px.width = px.height = 2;
    const pc = px.getContext('2d')!;
    pc.fillStyle = '#fff';
    pc.fillRect(0, 0, 2, 2);
    this.textures.addCanvas('px', px);

    this.makeTile();
    this.makeFont();
    this.scene.start('game');
  }

  private makeTile(): void {
    const S = 192;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const x = c.getContext('2d')!;
    let seed = 1337;
    const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const px = (col: string, X: number, Y: number, w = 1, h = 1) => {
      x.fillStyle = col;
      x.fillRect(Math.floor(X), Math.floor(Y), w, h);
    };
    px('#1a2236', 0, 0, S, S);
    for (let i = 0; i < 900; i++) px(r() < 0.5 ? '#1e2740' : '#161d2f', r() * S, r() * S);
    // mist bands
    for (let i = 0; i < 10; i++) {
      const X = r() * S, Y = r() * S, w = 18 + r() * 30;
      px('#222c48', X, Y, w, 2);
      px('#27324f', X + 4, Y - 1, w - 8, 1);
    }
    // stones
    for (let i = 0; i < 7; i++) {
      const X = r() * (S - 8), Y = r() * (S - 6);
      px('#2a3148', X, Y, 6, 4);
      px('#3a4362', X + 1, Y, 3, 1);
      px('#141a2a', X, Y + 4, 6, 1);
    }
    // grass tufts
    for (let i = 0; i < 40; i++) {
      const X = r() * S, Y = r() * S;
      px('#24403f', X, Y, 1, 2);
      px('#2f5a52', X + 1, Y - 1, 1, 3);
      px('#24403f', X + 2, Y, 1, 2);
    }
    // spirit flowers
    for (let i = 0; i < 6; i++) {
      const X = r() * S, Y = r() * S;
      px('#d07090', X, Y);
      px('#f0a0b8', X + 1, Y);
      px('#d07090', X, Y + 1);
      px('#2f5a52', X, Y + 2);
    }
    this.textures.addCanvas('tile', c);
  }

  private makeFont(): void {
    // 5x7 cells: 3x5 glyph with a baked black outline. Tinted at runtime.
    const n = GLYPH_CHARS.length;
    const c = document.createElement('canvas');
    c.width = n * 5;
    c.height = 7;
    const x = c.getContext('2d')!;
    for (let pass = 0; pass < 2; pass++) {
      x.fillStyle = pass ? '#ffffff' : '#000000';
      [...GLYPH_CHARS].forEach((ch, i) => {
        const g = GLYPHS[ch];
        for (let p = 0; p < 15; p++) {
          if (g[p] !== '1') continue;
          const X = i * 5 + 1 + (p % 3), Y = 1 + Math.floor(p / 3);
          if (pass) x.fillRect(X, Y, 1, 1);
          else x.fillRect(X - 1, Y - 1, 3, 3);
        }
      });
    }
    this.textures.addCanvas('font', c);
    this.cache.bitmapFont.add(
      'font',
      Phaser.GameObjects.RetroFont.Parse(this, {
        image: 'font',
        width: 5,
        height: 7,
        chars: GLYPH_CHARS,
        charsPerRow: n,
        'spacing.x': 0,
        'spacing.y': 0,
        'offset.x': 0,
        'offset.y': 0,
        lineSpacing: 0,
        spacing: { x: 0, y: 0 },
        offset: { x: 0, y: 0 },
      } as unknown as Phaser.Types.GameObjects.BitmapText.RetroFontConfig),
    );
  }
}
