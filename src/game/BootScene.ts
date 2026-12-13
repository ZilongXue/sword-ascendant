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
    // bright spring meadow
    px('#9cd08a', 0, 0, S, S);
    for (let i = 0; i < 1400; i++) px(r() < 0.5 ? '#a8d896' : '#8fc47e', r() * S, r() * S);
    // soft light patches
    for (let i = 0; i < 9; i++) {
      const X = r() * S, Y = r() * S, w = 14 + r() * 26;
      px('#b2de9e', X, Y, w, 3);
      px('#b9e2a6', X + 3, Y - 1, w - 6, 1);
    }
    // grass tufts
    for (let i = 0; i < 70; i++) {
      const X = r() * S, Y = r() * S;
      px('#6aa860', X, Y, 1, 2);
      px('#7cb86a', X + 1, Y - 1, 1, 3);
      px('#6aa860', X + 2, Y, 1, 2);
    }
    // pebbles
    for (let i = 0; i < 10; i++) {
      const X = r() * S, Y = r() * S;
      px('#c8ccd2', X, Y, 2, 1);
      px('#9aa0aa', X, Y + 1, 2, 1);
    }
    // tiny flowers
    const fl = ['#ffffff', '#ffd24a', '#f2a6c0', '#c8b0ff'];
    for (let i = 0; i < 26; i++) {
      const X = r() * S, Y = r() * S;
      px(fl[(r() * fl.length) | 0], X, Y);
      px('#5a9a50', X, Y + 1);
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
