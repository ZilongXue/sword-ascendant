import Phaser from 'phaser';

// Every texture in the game is painted into a 2D canvas at runtime (no image files). On Android the
// browser can drop the GPU when the app goes to the background: the WebGL context is lost, and so is
// the content of every GPU-backed 2D canvas. Phaser restores the WebGL context by re-uploading its
// textures from those canvases, which by then are blank, so the run comes back with an empty field:
// no hero, no ground, no monsters, only what Graphics draws.
//
// Keep a CPU copy of each canvas texture's pixels and paint it back after a loss, then upload again.

type Ctx2D = CanvasRenderingContext2D & { isContextLost?: () => boolean };

const kept = new Map<string, ImageData>();
let game: Phaser.Game | null = null;
let pending = 0;

function canvasOf(key: string): HTMLCanvasElement | null {
  if (!game || !game.textures.exists(key)) return null;
  const img = game.textures.get(key).source[0]?.image;
  return img instanceof HTMLCanvasElement ? img : null;
}

function ctxOf(c: HTMLCanvasElement): Ctx2D | null {
  return c.getContext('2d') as Ctx2D | null;
}

function snapshot(key: string): void {
  const c = canvasOf(key);
  const x = c && ctxOf(c);
  if (!c || !x || !c.width || !c.height || x.isContextLost?.()) return;
  try {
    kept.set(key, x.getImageData(0, 0, c.width, c.height));
  } catch { /* tainted or unavailable: nothing to keep */ }
  watch(c);
}

const watched = new WeakSet<HTMLCanvasElement>();
function watch(c: HTMLCanvasElement): void {
  if (watched.has(c)) return;
  watched.add(c);
  // a 2D canvas can also come back blank without the WebGL context going (Chrome fires this on it)
  c.addEventListener('contextrestored', () => schedule());
}

/** a texture whose canvas the caller repaints later: remember these pixels instead of reading them back */
export function keepTexture(key: string, data: ImageData): void {
  kept.set(key, data);
  const c = canvasOf(key);
  if (c) watch(c);
}

function schedule(): void {
  if (pending) return;
  pending = requestAnimationFrame(() => { pending = 0; restoreTextures(); });
}

/** paint every kept texture back into its canvas and upload it again */
export function restoreTextures(): void {
  if (!game) return;
  const r = game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  if (r.type === Phaser.WEBGL && (r.contextLost || r.gl?.isContextLost())) return;
  for (const [key, data] of kept) {
    const c = canvasOf(key);
    const x = c && ctxOf(c);
    if (!c || !x || x.isContextLost?.() || c.width !== data.width || c.height !== data.height) continue;
    x.putImageData(data, 0, 0);
    const src = game.textures.get(key).source[0], smooth = src.scaleMode === Phaser.ScaleModes.LINEAR;
    src.update();
    if (smooth) src.setFilter(Phaser.Textures.FilterMode.LINEAR); // an upload resets the filter
  }
  // objects that keep their own canvas copy: tile sprites (repeat fill) and text
  for (const s of game.scene.getScenes(false)) {
    for (const o of s.children?.list ?? []) {
      if (o instanceof Phaser.GameObjects.TileSprite) o.dirty = true;
      else if (o instanceof Phaser.GameObjects.Text) o.updateText();
    }
  }
}

export function setupTextureKeeper(g: Phaser.Game): void {
  game = g;
  // canvases are painted before they are added, so the pixels read back right away are the real ones
  g.textures.on(Phaser.Textures.Events.ADD, (key: string) => snapshot(key));
  g.textures.on(Phaser.Textures.Events.REMOVE, (key: string) => kept.delete(key));
  const hook = () => {
    if (g.renderer.type === Phaser.WEBGL) (g.renderer as Phaser.Renderer.WebGL.WebGLRenderer).on(Phaser.Renderer.Events.RESTORE_WEBGL, () => schedule());
  };
  if (g.renderer) hook(); else g.events.once(Phaser.Core.Events.READY, hook);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); });
}
