// Keyboard + floating virtual joystick (touch drag anywhere on the game area), plus the attack
// button (hold to keep striking, drag to aim) and the mouse (left: attack toward it, right: dodge).
export const input = { x: 0, y: 0 };
const keys = new Set<string>();
let joy: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
let atk: { id: number; x: number; y: number; aim: number | null } | null = null;
let mouse: { x: number; y: number } | null = null;
/** a quick tap still counts for a moment, so it is never lost between two frames or during a swing */
let tapped = 0, tapAim: number | null = null;
const TAP_MS = 180;
type Action = 'pause' | 'ult' | 'dash' | 'auto';
const handlers: Partial<Record<Action, () => void>> = {};

export function onKey(name: Action, fn: () => void): void {
  handlers[name] = fn;
}

export function setupInput(area: HTMLElement, base: HTMLElement, knob: HTMLElement, atkBtn: HTMLElement): void {
  addEventListener('keydown', (e) => {
    // typing a room code is not playing
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === 'escape' || k === 'p') handlers.pause?.();
    if (k === ' ' || k === 'e') { handlers.ult?.(); e.preventDefault(); }
    if (e.repeat) return;
    if (k === 'k' || k === 'shift') handlers.dash?.();
    if (k === 'q') handlers.auto?.();
    if (k === 'j') { tapped = performance.now(); tapAim = null; }
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  const release = () => { atk = null; atkBtn.classList.remove('held'); atkBtn.style.removeProperty('--ax'); atkBtn.style.removeProperty('--ay'); };
  addEventListener('blur', () => { keys.clear(); joy = null; mouse = null; release(); base.style.display = 'none'; });

  const R = 46;
  area.addEventListener('contextmenu', (e) => e.preventDefault());
  area.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') {
      if (e.button === 0) { mouse = { x: e.clientX, y: e.clientY }; tapped = 0; }
      return;
    }
    if (joy) return;
    joy = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    base.style.display = 'block';
    base.style.left = e.clientX + 'px';
    base.style.top = e.clientY + 'px';
    knob.style.transform = 'translate(-50%,-50%)';
  });
  // mousedown, not pointerdown: a second mouse button pressed while the first is held fires no pointerdown
  area.addEventListener('mousedown', (e) => { if (e.button === 2) handlers.dash?.(); });
  addEventListener('mouseup', (e) => { if (e.button === 0) mouse = null; });

  // the attack button doubles as a second stick: past a small dead zone the drag direction is the aim
  atkBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (atk) return;
    atk = { id: e.pointerId, x: e.clientX, y: e.clientY, aim: null };
    tapped = performance.now();
    tapAim = null;
    atkBtn.classList.add('held');
  });
  atkBtn.addEventListener('contextmenu', (e) => e.preventDefault());

  addEventListener('pointermove', (e) => {
    if (mouse && e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; }
    if (atk && e.pointerId === atk.id) {
      const dx = e.clientX - atk.x, dy = e.clientY - atk.y, l = Math.hypot(dx, dy), m = Math.min(1, 24 / (l || 1));
      atk.aim = l > 16 ? Math.atan2(dy, dx) : null;
      tapAim = atk.aim;
      atkBtn.style.setProperty('--ax', `${dx * m}px`);
      atkBtn.style.setProperty('--ay', `${dy * m}px`);
    }
    if (!joy || e.pointerId !== joy.id) return;
    let dx = e.clientX - joy.x;
    let dy = e.clientY - joy.y;
    const l = Math.hypot(dx, dy);
    // the stick's base trails a finger that leaves its ring, so turning back responds at once
    if (l > R) {
      const over = 1 - R / l;
      joy.x += dx * over; joy.y += dy * over;
      dx *= R / l; dy *= R / l;
      base.style.left = joy.x + 'px';
      base.style.top = joy.y + 'px';
    }
    joy.dx = dx / R;
    joy.dy = dy / R;
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  });
  const end = (e: PointerEvent) => {
    if (joy && e.pointerId === joy.id) { joy = null; base.style.display = 'none'; }
    if (atk && e.pointerId === atk.id) release();
  };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
}

export function readInput(): { x: number; y: number } {
  let x = 0;
  let y = 0;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) y -= 1;
  if (keys.has('s') || keys.has('arrowdown')) y += 1;
  if (joy) {
    const m = Math.hypot(joy.dx, joy.dy);
    // full speed from half way out: no need to drag the thumb to the rim
    if (m > 0.12) { const k = Math.min(1, m / 0.5) / m; x = joy.dx * k; y = joy.dy * k; }
  }
  const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  input.x = x;
  input.y = y;
  return input;
}

/** is the player attacking by hand; aim: a dragged direction; at: the mouse, in page pixels */
export function readAttack(): { held: boolean; aim: number | null; at: { x: number; y: number } | null } {
  if (mouse) return { held: true, aim: null, at: mouse };
  if (atk) return { held: true, aim: atk.aim, at: null };
  if (keys.has('j')) return { held: true, aim: null, at: null };
  const tap = performance.now() - tapped < TAP_MS;
  return { held: tap, aim: tap ? tapAim : null, at: null };
}

export function clearInput(): void {
  keys.clear();
  tapped = 0;
  mouse = null;
}
