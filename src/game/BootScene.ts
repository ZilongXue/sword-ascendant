import Phaser from 'phaser';
import { GLYPHS, GLYPH_CHARS, SPRITES } from './art';
import { addBitmap } from './hd';
import { refine, render } from './pix';
import { makeVfxTextures } from './vfxArt';
import { makeStageTextures } from './stageArt';

// Builds every texture from code, so the game ships with no image files.
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    for (const [key, frames] of Object.entries(SPRITES)) {
      frames.forEach((s, i) => addBitmap(this, `${key}${i}`, render(s)));
    }

    const px = document.createElement('canvas');
    px.width = px.height = 2;
    const pc = px.getContext('2d')!;
    pc.fillStyle = '#fff';
    pc.fillRect(0, 0, 2, 2);
    this.textures.addCanvas('px', px);

    makeStageTextures(this);
    makeVfxTextures(this);
    this.makeFont();
    // the texture table co-op snapshots index into: only what every client builds at boot, never
    // textures made later (terrain chunks survive a scene restart and would shift the indexes)
    this.registry.set('texKeys', this.textures.getTextureKeys().sort());
    this.scene.start('game');
  }

  /** damage numbers: 3x5 glyphs doubled twice, with a dark rim and a little shine; tinted at runtime */
  private makeFont(): void {
    const n = GLYPH_CHARS.length, W = 20, H = 28;
    const c = document.createElement('canvas');
    c.width = n * W;
    c.height = H;
    const x = c.getContext('2d')!;
    [...GLYPH_CHARS].forEach((ch, i) => {
      const rows = Array.from({ length: 5 }, (_, y) => GLYPHS[ch].slice(y * 3, y * 3 + 3).replace(/0/g, '.'));
      const b = refine({ rows, pal: { 1: '#ffffff' } }, 2, false);
      const each = (fn: (px: number, py: number) => void) => { for (let y = 0; y < b.h; y++) for (let q = 0; q < b.w; q++) if (b.data[(y * b.w + q) * 4 + 3]) fn(i * W + 4 + q, 4 + y); };
      x.fillStyle = '#1a1020';
      each((px, py) => x.fillRect(px - 2, py - 2, 5, 6));
      each((px, py) => { x.fillStyle = py < 10 ? '#ffffff' : py < 18 ? '#f0f0f0' : '#cfcfd8'; x.fillRect(px, py, 1, 1); });
    });
    this.textures.addCanvas('font', c);
    const cfg = { image: 'font', width: W, height: H, chars: GLYPH_CHARS, charsPerRow: n, spacing: { x: 0, y: 0 }, offset: { x: 0, y: 0 }, lineSpacing: 0 };
    this.cache.bitmapFont.add('font', Phaser.GameObjects.RetroFont.Parse(this, cfg as unknown as Phaser.Types.GameObjects.BitmapText.RetroFontConfig));
  }
}
