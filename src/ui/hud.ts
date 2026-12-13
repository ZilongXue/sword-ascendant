import { ICONS, paint, size } from '../game/art';
import { SCHOOLS, SCHOOL_ORDER, TIER_AT, type School } from '../game/data';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const iconCache = new Map<string, string>();
export function iconURL(id: string): string {
  let u = iconCache.get(id);
  if (u) return u;
  const s = ICONS[id] ?? ICONS.insight;
  const { w, h } = size(s);
  const c = document.createElement('canvas');
  c.width = w * 6;
  c.height = h * 6;
  paint(c.getContext('2d')!, s, 0, 0, 6);
  u = c.toDataURL();
  iconCache.set(id, u);
  return u;
}

export interface CardOption {
  icon: string;
  name: string;
  tags: School[];
  level: string;
  isNew: boolean;
  desc: string;
}

export interface BuildItem {
  id: string;
  name: string;
  level: number;
}

const tagHTML = (tags: School[]) =>
  tags.map((t) => `<span class="tag" style="color:${SCHOOLS[t].color}">${SCHOOLS[t].name}</span>`).join('');

function resonanceHTML(counts: Record<School, number>, duals: string[]): string {
  const parts = SCHOOL_ORDER.map((s) => {
    const n = counts[s] || 0;
    const next = TIER_AT.find((t) => n < t);
    const on = n >= TIER_AT[0];
    const style = on ? `background:${SCHOOLS[s].color}` : '';
    return `<span class="${on ? 'on' : ''}" style="${style}">${SCHOOLS[s].name} ${n}${next ? '/' + next : ''}</span>`;
  });
  for (const d of duals) parts.push(`<span class="on" style="background:#f0c060">双修·${esc(d)}</span>`);
  return parts.join('');
}

class Hud {
  private bannerT = 0;
  private toastT = 0;
  private last: Record<string, string> = {};

  private set(id: string, prop: 'text' | 'width', v: string) {
    const k = id + prop;
    if (this.last[k] === v) return;
    this.last[k] = v;
    const el = $(id);
    if (prop === 'text') el.textContent = v;
    else el.style.width = v;
  }

  show(on: boolean) {
    $('hud').hidden = !on;
  }

  update(s: { hp: number; mhp: number; xp: number; next: number; realm: string; time: number; kills: number; ult: number }) {
    this.set('xpf', 'width', `${Math.min(100, (100 * s.xp) / s.next).toFixed(1)}%`);
    this.set('hpf', 'width', `${Math.max(0, (100 * s.hp) / s.mhp).toFixed(1)}%`);
    this.set('hpt', 'text', `${Math.max(0, Math.ceil(s.hp))} / ${Math.round(s.mhp)}`);
    this.set('realm', 'text', s.realm);
    const t = Math.floor(s.time);
    this.set('time', 'text', `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
    this.set('kills', 'text', `斩妖 ${s.kills}`);
    const h = `${Math.round(Math.min(1, s.ult) * 100)}%`;
    if (this.last.ulth !== h) {
      this.last.ulth = h;
      $('ultf').style.height = h;
      $('ult').classList.toggle('ready', s.ult >= 1);
    }
  }

  boss(show: boolean, ratio = 1, name = '') {
    $('boss').hidden = !show;
    if (show) {
      this.set('bossn', 'text', name);
      this.set('bossf', 'width', `${Math.max(0, ratio * 100).toFixed(1)}%`);
    }
  }

  inventory(items: BuildItem[]) {
    $('inv').innerHTML = items
      .map((i) => `<div class="it" title="${esc(i.name)}"><img alt="" src="${iconURL(i.id)}"><b>${i.level}</b></div>`)
      .join('');
  }

  banner(text: string, color = '#f0c060', ms = 2200) {
    const b = $('banner');
    b.textContent = text;
    b.style.color = color;
    b.classList.add('on');
    clearTimeout(this.bannerT);
    this.bannerT = window.setTimeout(() => b.classList.remove('on'), ms);
  }

  toast(text: string, ms = 2600) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('on');
    clearTimeout(this.toastT);
    this.toastT = window.setTimeout(() => t.classList.remove('on'), ms);
  }

  private overlay(id: string | null) {
    for (const o of document.querySelectorAll('.ov')) o.classList.toggle('on', o.id === id);
  }

  showStart(best: string, onStart: () => void) {
    $('best').textContent = best;
    this.overlay('ov-start');
    $('btn-start').onclick = () => { this.overlay(null); onStart(); };
  }

  showLevelUp(
    title: string,
    opts: CardOption[],
    rerolls: number,
    counts: Record<School, number>,
    duals: string[],
    onPick: (i: number) => void,
    onReroll: () => void,
  ) {
    $('lv-title').textContent = title;
    $('res').innerHTML = resonanceHTML(counts, duals);
    $('cards').innerHTML = opts
      .map(
        (o, i) => `<button class="card" data-i="${i}"><img alt="" src="${iconURL(o.icon)}">
        <div class="nm">${esc(o.name)}</div>
        <div class="lv ${o.isNew ? 'new' : ''}">${esc(o.level)}</div>
        <div class="tags">${tagHTML(o.tags)}</div>
        <div class="ds">${esc(o.desc)}</div></button>`,
      )
      .join('');
    const rr = $<HTMLButtonElement>('btn-reroll');
    rr.textContent = `重修（${rerolls}）`;
    rr.disabled = rerolls <= 0;
    rr.onclick = () => onReroll();
    for (const b of $('cards').querySelectorAll<HTMLButtonElement>('.card')) {
      b.onclick = () => { this.overlay(null); onPick(Number(b.dataset.i)); };
    }
    this.overlay('ov-level');
    const keyPick = (e: KeyboardEvent) => {
      if (!$('ov-level').classList.contains('on')) return removeEventListener('keydown', keyPick);
      const n = Number(e.key);
      if (n >= 1 && n <= opts.length) { removeEventListener('keydown', keyPick); this.overlay(null); onPick(n - 1); }
      if (e.key.toLowerCase() === 'r' && rerolls > 0) { removeEventListener('keydown', keyPick); onReroll(); }
    };
    addEventListener('keydown', keyPick);
  }

  showPause(skills: BuildItem[], passives: BuildItem[], counts: Record<School, number>, duals: string[], onResume: () => void, onQuit: () => void) {
    const list = (a: BuildItem[]) => (a.length ? a.map((i) => `<span>${esc(i.name)} Lv${i.level}</span>`).join('') : '<span>暂无</span>');
    $('pause-build').innerHTML = `<div><h3>流派</h3><div class="res">${resonanceHTML(counts, duals)}</div></div>
      <div><h3>功法</h3><div class="pb-list">${list(skills)}</div></div>
      <div><h3>心法</h3><div class="pb-list">${list(passives)}</div></div>`;
    this.overlay('ov-pause');
    $('btn-resume').onclick = () => { this.overlay(null); onResume(); };
    $('btn-quit').onclick = () => { this.overlay(null); onQuit(); };
  }

  hidePause() {
    if ($('ov-pause').classList.contains('on')) this.overlay(null);
  }

  showGameOver(rows: [string, string][], onAgain: () => void) {
    $('over-stats').innerHTML = rows.map(([k, v]) => `<span>${esc(k)}</span><b>${esc(v)}</b>`).join('');
    this.overlay('ov-over');
    $('btn-again').onclick = () => { this.overlay(null); onAgain(); };
  }
}

export const hud = new Hud();
