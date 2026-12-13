import Phaser from 'phaser';
import { GLYPHS, GLYPH_CHARS, SPRITES, paint, size } from './art';
import { makeStageTextures } from './stageArt';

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
    makeStageTextures(this);
    this.makeFont();
    // the texture table co-op snapshots index into: only what every client builds at boot, never
    // textures made later (terrain chunks survive a scene restart and would shift the indexes)
    this.registry.set('texKeys', this.textures.getTextureKeys().sort());
    this.scene.start('game');
  }

  private makeTile(): void {
    // 青云山：明亮春草
    this.paintTile('tile-qingyun', 1337, {
      base: '#9cd08a', speck: ['#a8d896', '#8fc47e'], patch: ['#b2de9e', '#b9e2a6'], tuft: ['#6aa860', '#7cb86a'],
      pebble: ['#c8ccd2', '#9aa0aa'], flowers: ['#ffffff', '#ffd24a', '#f2a6c0', '#c8b0ff'], stem: '#5a9a50',
    });
    // 荒村鬼市：灰绿荒地
    this.paintTile('tile-village', 4242, {
      base: '#6a7462', speck: ['#727c68', '#606a58'], patch: ['#7a7460', '#827c66'], tuft: ['#4f5a44', '#5a6650'],
      pebble: ['#9a9a9a', '#6a6a6a'], flowers: ['#a0c0ff', '#e8e8f0'], stem: '#4a5a40',
    });
    // 赤焰火山：焦土与熔岩裂缝
    this.paintTile('tile-volcano', 777, {
      base: '#4a302a', speck: ['#553830', '#40282a'], patch: ['#5e4a44', '#66524a'], tuft: ['#3a2420', '#2a1a18'],
      pebble: ['#2a1a18', '#1a0c0a'], flowers: [], stem: '#000', cracks: true,
    });
  }

  private paintTile(key: string, seed0: number, P: { base: string; speck: string[]; patch: string[]; tuft: string[]; pebble: string[]; flowers: string[]; stem: string; cracks?: boolean }): void {
    const S = 192;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const x = c.getContext('2d')!;
    let seed = seed0;
    const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const px = (col: string, X: number, Y: number, w = 1, h = 1) => {
      x.fillStyle = col;
      x.fillRect(Math.floor(X), Math.floor(Y), w, h);
    };
    px(P.base, 0, 0, S, S);
    for (let i = 0; i < 1400; i++) px(r() < 0.5 ? P.speck[0] : P.speck[1], r() * S, r() * S);
    for (let i = 0; i < 9; i++) {
      const X = r() * S, Y = r() * S, w = 14 + r() * 26;
      px(P.patch[0], X, Y, w, 3);
      px(P.patch[1], X + 3, Y - 1, w - 6, 1);
    }
    for (let i = 0; i < 70; i++) {
      const X = r() * S, Y = r() * S;
      px(P.tuft[0], X, Y, 1, 2);
      px(P.tuft[1], X + 1, Y - 1, 1, 3);
      px(P.tuft[0], X + 2, Y, 1, 2);
    }
    for (let i = 0; i < 10; i++) {
      const X = r() * S, Y = r() * S;
      px(P.pebble[0], X, Y, 2, 1);
      px(P.pebble[1], X, Y + 1, 2, 1);
    }
    if (P.flowers.length)
      for (let i = 0; i < 26; i++) {
        const X = r() * S, Y = r() * S;
        px(P.flowers[(r() * P.flowers.length) | 0], X, Y);
        px(P.stem, X, Y + 1);
      }
    if (P.cracks)
      for (let i = 0; i < 7; i++) {
        let X = r() * S, Y = r() * S;
        for (let k = 0; k < 14; k++) {
          px('#1a0c0a', X, Y, 2, 1);
          if (k > 2 && k < 11) px(k % 3 ? '#ff6a2a' : '#ffb050', X, Y, 1, 1);
          X += r() < 0.5 ? 1 : 2; Y += (r() - 0.5) * 3;
        }
      }
    this.textures.addCanvas(key, c);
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
