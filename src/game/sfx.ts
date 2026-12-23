// Tiny WebAudio synth: no audio files needed. Call unlock() from a user gesture first.
let ac: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = false;
const last: Record<string, number> = {};
let pickStep = 0;
let pickT = 0;

export function unlock(): void {
  try {
    if (!ac) ac = new AudioContext();
    if (ac.state === 'suspended') void ac.resume();
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
  } catch {
    ac = null;
  }
}

export function audioCtx(): AudioContext | null {
  return ac;
}
export function noiseBuffer(): AudioBuffer | null {
  return noiseBuf;
}

export function setMuted(m: boolean): void {
  muted = m;
}
export function isMuted(): boolean {
  return muted;
}

function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.05, slide = 0, delay = 0): void {
  if (!ac) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol = 0.06, freq = 1500, type: BiquadFilterType = 'lowpass'): void {
  if (!ac || !noiseBuf) return;
  const t = ac.currentTime;
  const s = ac.createBufferSource();
  s.buffer = noiseBuf;
  const fl = ac.createBiquadFilter();
  fl.type = type;
  fl.frequency.value = freq;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl).connect(g).connect(ac.destination);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.02);
}

const GAP: Record<string, number> = { slash: 0.08, thud: 0.05, hit: 0.035, crit: 0.06, die: 0.045, qi: 0.08, pick: 0.025, zap: 0.08, boom: 0.07, strike: 0.08 };

export type Sfx = 'hit' | 'crit' | 'die' | 'qi' | 'pick' | 'zap' | 'boom' | 'strike' | 'hurt' | 'level' | 'chest' | 'dash' | 'boss' | 'ult' | 'realm' | 'click' | 'slash' | 'dodge' | 'just' | 'counter' | 'thud' | 'smash';

export function sfx(name: Sfx): void {
  if (!ac || muted) return;
  const now = ac.currentTime;
  const gap = GAP[name] ?? 0;
  if (gap && last[name] !== undefined && now - last[name] < gap) return;
  last[name] = now;
  switch (name) {
    case 'hit': noise(0.05, 0.05, 2600); break;
    case 'crit': tone(1000, 0.08, 'square', 0.035, 0.5); noise(0.06, 0.06, 4200); break;
    case 'die': tone(240, 0.09, 'square', 0.03, 0.4); break;
    case 'qi': tone(1400, 0.06, 'triangle', 0.025, 0.55); break;
    case 'pick': {
      if (now - pickT > 0.35) pickStep = 0;
      pickT = now;
      pickStep = Math.min(pickStep + 1, 24);
      tone(620 * 2 ** (pickStep / 12), 0.06, 'sine', 0.05, 1.4);
      break;
    }
    case 'zap': noise(0.12, 0.05, 6000, 'highpass'); tone(1700, 0.1, 'sawtooth', 0.015, 0.3); break;
    case 'strike': noise(0.25, 0.08, 3000); tone(120, 0.2, 'square', 0.05, 0.4); break;
    case 'boom': noise(0.3, 0.1, 700); tone(90, 0.25, 'sine', 0.1, 0.4); break;
    case 'hurt': tone(170, 0.18, 'square', 0.07, 0.5); noise(0.12, 0.07, 900); break;
    case 'level': [523, 659, 784, 1047].forEach((fq, i) => tone(fq, 0.14, 'square', 0.04, 0, i * 0.07)); break;
    case 'realm': [392, 523, 659, 784, 1047, 1319].forEach((fq, i) => tone(fq, 0.2, 'triangle', 0.06, 0, i * 0.08)); noise(0.6, 0.08, 1200); break;
    case 'chest': [659, 784, 988, 1319].forEach((fq, i) => tone(fq, 0.18, 'triangle', 0.05, 0, i * 0.09)); break;
    case 'dash': tone(120, 0.3, 'sawtooth', 0.05, 0.3); break;
    case 'boss': tone(70, 1.2, 'sawtooth', 0.08, 0.5); tone(105, 1.2, 'sawtooth', 0.05, 0.5); break;
    case 'ult': tone(1800, 0.5, 'triangle', 0.05, 0.25); noise(0.8, 0.08, 5000, 'highpass'); break;
    case 'slash': noise(0.09, 0.05, 3400, 'highpass'); tone(760, 0.07, 'triangle', 0.02, 0.4); break;
    // 普攻落到肉上：低频一沉，叠一层脆响
    case 'thud': tone(170, 0.11, 'sine', 0.17, 0.35); noise(0.05, 0.12, 1700); break;
    case 'smash': tone(120, 0.26, 'sine', 0.26, 0.3); tone(240, 0.09, 'square', 0.04, 0.4); noise(0.16, 0.16, 1100); break;
    case 'dodge': noise(0.16, 0.06, 1800, 'highpass'); tone(420, 0.12, 'sine', 0.04, 2.2); break;
    case 'just': tone(1320, 0.35, 'sine', 0.06, 0.75); tone(1980, 0.3, 'triangle', 0.035, 0.8, 0.04); break;
    case 'counter': noise(0.22, 0.1, 2400); tone(520, 0.22, 'sawtooth', 0.045, 0.3); break;
    case 'click': tone(900, 0.04, 'square', 0.03); break;
  }
}
