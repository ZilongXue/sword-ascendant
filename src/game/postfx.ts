import Phaser from 'phaser';
import { fxLevel, onSettings } from './perf';

// The finishing pass on the main camera: bright, colourful pixels bleed a soft halo, then a light
// colour grade. The halo is worked out at a quarter of the resolution, so the cost is one extra
// full-screen draw. Only on full effects with WebGL.

const FRAG = `
#define SHADER_NAME FINISH_FS
precision mediump float;
uniform sampler2D uMainSampler;
uniform sampler2D uGlow;
uniform vec2 uStep;
uniform vec3 uTone;
uniform int uPass;
varying vec2 outTexCoord;
vec3 bright(vec2 uv) {
  vec3 c = texture2D(uMainSampler, uv).rgb;
  float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
  // white ground and paper stay calm: glow needs colour as well as brightness
  return c * smoothstep(0.80, 1.0, hi) * (0.12 + 1.3 * (hi - lo));
}
void main() {
  vec2 uv = outTexCoord;
  if (uPass == 0) {
    vec2 d = uStep;
    gl_FragColor = vec4((bright(uv + d) + bright(uv - d) + bright(uv + vec2(d.x, -d.y)) + bright(uv + vec2(-d.x, d.y))) * 0.25, 1.0);
  } else if (uPass == 1) {
    vec3 c = texture2D(uMainSampler, uv).rgb * 0.2270;
    c += (texture2D(uMainSampler, uv + uStep * 1.3846).rgb + texture2D(uMainSampler, uv - uStep * 1.3846).rgb) * 0.3162;
    c += (texture2D(uMainSampler, uv + uStep * 3.2308).rgb + texture2D(uMainSampler, uv - uStep * 3.2308).rgb) * 0.0703;
    gl_FragColor = vec4(c, 1.0);
  } else {
    vec3 c = texture2D(uMainSampler, uv).rgb;
    c += texture2D(uGlow, uv).rgb * 0.95 * (1.0 - c * 0.55);
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, 1.10);                       // a touch more colour
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);       // and contrast
    c += uTone * (1.0 - l) * 0.05;                   // tinted shadows
    gl_FragColor = vec4(c, 1.0);
  }
}`;

const NAME = 'Finish';
/** shadow tint per map */
const TONES: Record<string, [number, number, number]> = { qingyun: [-0.1, 0.1, 0.5], village: [-0.3, 0.3, 0.4], volcano: [0.5, -0.1, 0.1] };
let tone = TONES.qingyun;

class Finish extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  constructor(game: Phaser.Game) {
    super({ game, name: NAME, fragShader: FRAG, renderTarget: [{ scale: 1 }, { scale: 0.25 }, { scale: 0.25 }] });
  }
  onDraw(src: Phaser.Renderer.WebGL.RenderTarget): void {
    const [, a, b] = this.renderTargets, gl = this.gl;
    this.set1i('uPass', 0); this.set2f('uStep', 1 / src.width, 1 / src.height);
    this.bindAndDraw(src, a);
    this.set1i('uPass', 1); this.set2f('uStep', 1 / a.width, 0);
    this.bindAndDraw(a, b);
    this.set2f('uStep', 0, 1 / a.height);
    this.bindAndDraw(b, a);
    this.set2f('uStep', 2.2 / a.width, 0);
    this.bindAndDraw(a, b);
    this.set2f('uStep', 0, 2.2 / a.height);
    this.bindAndDraw(b, a);
    this.set1i('uPass', 2); this.set1i('uGlow', 1); this.set3f('uTone', ...tone);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, a.texture!.webGLTexture);
    gl.activeTexture(gl.TEXTURE0);
    this.bindAndDraw(src);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
  }
}

let cam: Phaser.Cameras.Scene2D.Camera | null = null;
/** add or remove the pass to match the effects level; safe to call every frame */
export function finish(c: Phaser.Cameras.Scene2D.Camera, mapId: string): void {
  tone = TONES[mapId] ?? TONES.qingyun;
  const r = c.scene.game.renderer;
  if (!(r instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
  const want = fxLevel() === 0 && !new URLSearchParams(location.search).has('nobloom');
  if (cam === c && want === c.hasPostPipeline) return;
  cam = c;
  r.pipelines.addPostPipeline(NAME, Finish);
  if (want && !c.hasPostPipeline) c.setPostPipeline(NAME);
  else if (!want && c.hasPostPipeline) c.resetPostPipeline(true);
}
onSettings(() => { cam = null; });
