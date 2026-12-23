import Phaser from 'phaser';
import { GLYPHS, GLYPH_CHARS, SPRITES } from './art';
import { addBitmap } from './texture';
import { INK, render } from './pix';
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

  /** damage numbers: 3x5 glyphs in an ink rim, one pixel per world unit; tinted at runtime */
  private makeFont(): void {
    const n = GLYPH_CHARS.length, W = 5, H = 7;
    const c = document.createElement('canvas');
    c.width = n * W;
    c.height = H;
    const x = c.getContext('2d')!;
    [...GLYPH_CHARS].forEach((ch, i) => {
      const dots = [...GLYPHS[ch]].flatMap((b, k) => (b === '1' ? [[i * W + 1 + (k % 3), 1 + Math.floor(k / 3)]] : []));
      x.fillStyle = INK;
      for (const [px, py] of dots) x.fillRect(px - 1, py - 1, 3, 3);
      x.fillStyle = '#ffffff';
      for (const [px, py] of dots) x.fillRect(px, py, 1, 1);
    });
    this.textures.addCanvas('font', c);
    const cfg = { image: 'font', width: W, height: H, chars: GLYPH_CHARS, charsPerRow: n, spacing: { x: 0, y: 0 }, offset: { x: 0, y: 0 }, lineSpacing: 0 };
    this.cache.bitmapFont.add('font', Phaser.GameObjects.RetroFont.Parse(this, cfg as unknown as Phaser.Types.GameObjects.BitmapText.RetroFontConfig));
  }
}
