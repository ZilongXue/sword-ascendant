// 因果轴：挂在气血条下面的一条细条，中间是 0，左边红色业力，右边金色功德。
import './karma.css';
import { ULT_NAME, type Path } from '../game/karma';
import { L } from '../i18n';

let root: HTMLElement | null = null;
let last = '';

function mount(): HTMLElement | null {
  if (root?.isConnected) return root;
  const hp = document.getElementById('hpbar');
  if (!hp) return null;
  root = document.createElement('div');
  root.id = 'karma';
  root.innerHTML = '<i class="neg"></i><i class="pos"></i><b></b>';
  hp.after(root);
  return root;
}

/** v: -100…100；path: -1 入魔，1 证道 */
export function karmaHud(v: number, path: Path, label: string): void {
  const key = `${Math.round(v)}|${path}|${label}`;
  if (key === last) return;
  last = key;
  const el = mount();
  if (!el) return;
  const [neg, pos] = el.querySelectorAll('i');
  (neg as HTMLElement).style.width = `${Math.max(0, -v) / 2}%`;
  (pos as HTMLElement).style.width = `${Math.max(0, v) / 2}%`;
  el.querySelector('b')!.textContent = label;
  el.dataset.path = String(path);
  const ult = document.getElementById('ult');
  if (ult) {
    ult.dataset.path = String(path);
    const s = ult.querySelector('span');
    if (s) s.textContent = ULT_NAME[path];
  }
}

export function resetKarmaHud(): void {
  last = '';
  karmaHud(0, 0, L('因果未定', 'Karma unsettled'));
}
