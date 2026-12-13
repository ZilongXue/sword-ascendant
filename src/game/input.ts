// Keyboard + floating virtual joystick (touch or mouse drag anywhere on the game area).
export const input = { x: 0, y: 0 };
const keys = new Set<string>();
let joy: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
const handlers: Record<string, () => void> = {};

export function onKey(name: 'pause' | 'ult', fn: () => void): void {
  handlers[name] = fn;
}

export function setupInput(area: HTMLElement, base: HTMLElement, knob: HTMLElement): void {
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === 'escape' || k === 'p') handlers.pause?.();
    if (k === ' ' || k === 'e') { handlers.ult?.(); e.preventDefault(); }
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => { keys.clear(); joy = null; base.style.display = 'none'; });

  const R = 46;
  area.addEventListener('pointerdown', (e) => {
    if (joy) return;
    joy = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    base.style.display = 'block';
    base.style.left = e.clientX + 'px';
    base.style.top = e.clientY + 'px';
    knob.style.transform = 'translate(-50%,-50%)';
  });
  addEventListener('pointermove', (e) => {
    if (!joy || e.pointerId !== joy.id) return;
    let dx = e.clientX - joy.x;
    let dy = e.clientY - joy.y;
    const l = Math.hypot(dx, dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    joy.dx = dx / R;
    joy.dy = dy / R;
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  });
  const end = (e: PointerEvent) => {
    if (joy && e.pointerId === joy.id) { joy = null; base.style.display = 'none'; }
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
    if (m > 0.15) { x = joy.dx; y = joy.dy; }
  }
  const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  input.x = x;
  input.y = y;
  return input;
}

export function clearInput(): void {
  keys.clear();
}
