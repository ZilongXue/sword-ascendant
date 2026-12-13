import { ICONS, paint, size } from '../game/art';
import { DUALS, MAPS, SCHOOLS, SCHOOL_ORDER, SKILLS, TIER_AT, type School } from '../game/data';
import { sceneryURL } from './scenery';
import { CAST, END, FLOW, MAX_FUSED, fusedDesc, fusedId, fusedName, fusedSources, fusedTags, skillIcon, validFusion, type Fused } from '../game/fusion';
import { START_SKILLS, UNLOCK_COST, UPGRADES, lv, saveMeta, upCost, type Meta } from '../game/meta';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const iconCache = new Map<string, string>();
export function iconURL(id: string): string {
  let u = iconCache.get(id);
  if (u) return u;
  const s = ICONS[skillIcon(id)] ?? ICONS.insight;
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
  hint?: { text: string; strong: boolean };
}

/** 突破时的自创功法：可拆的功法 [id, 等级]、已有的自创功法 id、满了会被替换的那门 */
export interface FuseOffer {
  title: string;
  skills: [string, number][];
  owned: string[];
  replace: string | null;
}

type Seg = 'cast' | 'flow' | 'end';
const SEGS: { k: Seg; name: string; tbl: typeof CAST | typeof FLOW | typeof END; hint: string }[] = [
  { k: 'cast', name: '起手', tbl: CAST, hint: '怎么发出' },
  { k: 'flow', name: '行气', tbl: FLOW, hint: '命中时怎么传开' },
  { k: 'end', name: '收势', tbl: END, hint: '命中处留下什么' },
];

export interface BuildItem {
  id: string;
  name: string;
  level: number;
}

const tagHTML = (tags: School[]) =>
  tags.map((t) => `<span class="tag" style="--tc:${SCHOOLS[t].color}">${SCHOOLS[t].name}</span>`).join('');

function chipsHTML(counts: Record<School, number>): string {
  return SCHOOL_ORDER.map((s) => {
    const n = counts[s] || 0;
    const reached = TIER_AT.filter((t) => n >= t).length;
    const pips = TIER_AT.map((_, i) => (i < reached ? '●' : '○')).join('');
    return `<button class="chip ${reached ? 'on' : ''}" data-s="${s}" style="--sc:${SCHOOLS[s].color}">${SCHOOLS[s].name} ×${n} <i>${pips}</i></button>`;
  }).join('');
}

function detailHTML(s: School, counts: Record<School, number>, duals: string[]): string {
  const n = counts[s] || 0;
  const rows = TIER_AT.map((t, i) => {
    const ok = n >= t;
    return `<li class="${ok ? 'ok' : ''}"><b>${t} 个</b>${ok ? '已激活' : `还差 ${t - n} 个`}：${esc(SCHOOLS[s].tiers[i])}</li>`;
  });
  for (const d of DUALS.filter((d) => d.need.includes(s))) {
    const other = SCHOOLS[d.need[0] === s ? d.need[1] : d.need[0]].name;
    const ok = duals.includes(d.name);
    rows.push(`<li class="${ok ? 'ok' : ''}"><b>双修·${esc(d.name)}</b>${ok ? '已激活' : `本流派和${other}各凑 2 个`}：${esc(d.desc)}</li>`);
  }
  return `<div class="dh" style="color:color-mix(in srgb, ${SCHOOLS[s].color} 50%, #2e2620)">${SCHOOLS[s].name}：现有 ${n} 个标签</div><ul>${rows.join('')}</ul>`;
}

function renderResonance(root: HTMLElement, counts: Record<School, number>, duals: string[]): void {
  const dualLine = duals.length ? `<div class="duals">已激活双修：${duals.map((d) => `<b>${esc(d)}</b>`).join('、')}</div>` : '';
  root.innerHTML = `<div class="res-head">流派共鸣<small>每个功法、心法都带流派标签（卡片上的彩色小字）。同一流派凑满 2 / 4 / 6 个就自动激活加成。点下面的流派查看详情。</small></div>
    <div class="res">${chipsHTML(counts)}</div>${dualLine}<div class="res-detail" hidden></div>`;
  const detail = root.querySelector<HTMLElement>('.res-detail')!;
  let open: string | null = null;
  for (const b of root.querySelectorAll<HTMLButtonElement>('.chip')) {
    b.onclick = () => {
      const s = b.dataset.s as School;
      open = open === s ? null : s;
      root.querySelectorAll('.chip').forEach((c) => c.classList.toggle('sel', (c as HTMLElement).dataset.s === open));
      detail.hidden = !open;
      if (open) detail.innerHTML = detailHTML(s, counts, duals);
    };
  }
}

class Hud {
  constructor() {
    document.documentElement.style.setProperty('--scenery', `url(${sceneryURL()})`);
  }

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

  /** the sky dial under the clock: time of day and weather */
  sky(text: string, icon: 'sun' | 'dusk' | 'moon' | 'storm') {
    this.set('skyt', 'text', text);
    if (this.last.skyi !== icon) { this.last.skyi = icon; $('skyi').className = icon; }
  }

  update(s: { hp: number; mhp: number; xp: number; next: number; realm: string; time: number; kills: number; ult: number }) {
    const low = s.hp > 0 && s.hp / s.mhp < 0.3 ? '1' : '';
    if (this.last.low !== low) { this.last.low = low; $('lowhp').classList.toggle('on', !!low); }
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

  /** Running event objective, shown under the status plate; null hides it. */
  tracker(text: string | null, ratio = 0) {
    const el = $('evt');
    el.hidden = !text;
    if (!text) return;
    this.set('evtt', 'text', text);
    this.set('evtf', 'width', `${Math.max(0, Math.min(1, ratio)) * 100}%`);
  }

  boss(show: boolean, ratio = 1, name = '') {
    $('boss').hidden = !show;
    document.body.classList.toggle('boss-on', show);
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

  showStart(best: string, onStart: () => void, cont: { info: string; onContinue: () => void } | undefined, onSect: () => void) {
    $('best').textContent = best;
    $('btn-sect').onclick = () => onSect();
    const cb = $('btn-continue');
    cb.hidden = !cont;
    $('cont-info').textContent = cont ? `上次的修行：${cont.info}` : '';
    $('btn-start').textContent = cont ? '新的修行' : '开始修行';
    $('btn-start').classList.toggle('big', !cont);
    if (cont) cb.onclick = () => { this.overlay(null); cont.onContinue(); };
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
    renderResonance($('res'), counts, duals);
    $('cards').innerHTML = opts
      .map(
        (o, i) => `<button class="card" data-i="${i}"><img alt="" src="${iconURL(o.icon)}">
        <div class="nm">${esc(o.name)}</div>
        <div class="lv ${o.isNew ? 'new' : ''}">${esc(o.level)}</div>
        <div class="tags">${tagHTML(o.tags)}</div>
        <div class="ds">${esc(o.desc)}</div>${o.hint ? `<div class="hint ${o.hint.strong ? 'strong' : ''}">${esc(o.hint.text)}</div>` : ''}</button>`,
      )
      .join('');
    const rr = $<HTMLButtonElement>('btn-reroll');
    rr.textContent = `重修（${rerolls}）`;
    rr.disabled = rerolls <= 0;
    rr.hidden = rerolls < 0; // 夺取神通的抉择不能重修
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

  /** 功法拼接：三行各点一门功法的那一段，下方实时显示拼出来的功法 */
  showFusion(offer: FuseOffer, onDone: (f: Fused | null) => void) {
    const ids = offer.skills.map(([id]) => id);
    const lvOf = (id: string) => offer.skills.find(([x]) => x === id)?.[1] ?? 1;
    // 默认：起手取等级最高的，行气和收势取第二门
    const byLv = [...ids].sort((a, b) => lvOf(b) - lvOf(a));
    const sel: Fused = { cast: byLv[0], flow: byLv[1] ?? byLv[0], end: byLv[1] ?? byLv[0] };
    $('fz-title').textContent = offer.title;
    const rows = $('fz-rows');
    rows.innerHTML = SEGS.map((g) => `<div class="fz-row"><div class="fz-seg"><b>${g.name}</b><small>${g.hint}</small></div><div class="fz-opts">${ids
      .map((id) => `<button class="fz-opt" data-seg="${g.k}" data-id="${id}"><img alt="" src="${iconURL(id)}"><span><b>${esc(g.tbl[id].label)}</b><small>${esc(SKILLS[id].name)}</small></span></button>`)
      .join('')}</div></div>`).join('');
    const ok = $<HTMLButtonElement>('btn-fz-ok');
    const render = () => {
      for (const b of rows.querySelectorAll<HTMLButtonElement>('.fz-opt')) b.classList.toggle('on', sel[b.dataset.seg as Seg] === b.dataset.id);
      const valid = validFusion(sel);
      const dup = offer.owned.includes(fusedId(sel));
      const src = fusedSources(sel);
      const notes: string[] = [];
      if (!valid) notes.push('至少要用到两门不同的功法');
      else if (dup) notes.push('这门功法已经领悟过了');
      else {
        notes.push(`代价：${src.map((id) => `${SKILLS[id].name} Lv${lvOf(id)}→${Math.max(1, lvOf(id) - 1)}`).join('、')}`);
        notes.push(`新功法 Lv${Math.max(1, Math.floor(src.reduce((a, id) => a + lvOf(id), 0) / src.length))}，之后升级卡里可以继续提升`);
        if (offer.replace) notes.push(`自创功法最多 ${MAX_FUSED} 门，将替换「${offer.replace}」`);
      }
      $('fz-preview').innerHTML = `<img alt="" src="${iconURL(sel.cast)}">
        <div class="nm">${valid ? esc(fusedName(sel)) : '？？？'}</div>
        <div class="lv new">自创功法</div>
        <div class="tags">${valid ? tagHTML(fusedTags(sel)) : ''}</div>
        <div class="ds">${valid ? esc(fusedDesc(sel)) : '三段都来自同一门功法，那就是它本身。'}</div>
        <div class="hint ${valid && !dup ? '' : 'strong'}">${notes.map(esc).join('<br>')}</div>`;
      ok.disabled = !valid || dup;
    };
    for (const b of rows.querySelectorAll<HTMLButtonElement>('.fz-opt')) {
      b.onclick = () => { sel[b.dataset.seg as Seg] = b.dataset.id!; render(); };
    }
    render();
    ok.onclick = () => { if (!ok.disabled) { this.overlay(null); onDone({ ...sel }); } };
    $('btn-fz-skip').onclick = () => { this.overlay(null); onDone(null); };
    this.overlay('ov-fuse');
  }

  showPause(skills: BuildItem[], passives: BuildItem[], counts: Record<School, number>, duals: string[], onResume: () => void, onQuit: () => void) {
    const list = (a: BuildItem[]) => (a.length ? a.map((i) => `<span>${esc(i.name)} Lv${i.level}</span>`).join('') : '<span>暂无</span>');
    $('pause-build').innerHTML = `<div id="pause-res"></div>
      <div><h3>功法</h3><div class="pb-list">${list(skills)}</div></div>
      <div><h3>心法</h3><div class="pb-list">${list(passives)}</div></div>`;
    renderResonance($('pause-res'), counts, duals);
    this.overlay('ov-pause');
    $('btn-resume').onclick = () => { this.overlay(null); onResume(); };
    $('btn-quit').onclick = () => { this.overlay(null); onQuit(); };
  }

  hidePause() {
    if ($('ov-pause').classList.contains('on')) this.overlay(null);
  }

  showGameOver(title: string, rows: [string, string][], onAgain: () => void, onSect: () => void) {
    const get = (k: string) => rows.find((r) => r[0] === k)?.[1];
    const kind = title === '身死道消' ? 'dead' : title === '凯旋下山' ? 'win' : 'rest';
    $('over-box').className = `box over ${kind}`;
    $('over-title').textContent = title;
    $('over-seal').textContent = kind === 'dead' ? '殒' : kind === 'win' ? '捷' : '憩';
    const mapTxt = get('地图') || '';
    const md = MAPS.find((m) => mapTxt.startsWith(m.name));
    $('over-map').style.backgroundImage = md ? `var(--thumb-${md.id})` : '';
    $('over-sub').textContent = mapTxt;
    const BIG: [string, string][] = [['坚持时间', '坚持'], ['境界', '境界'], ['斩妖', '斩妖'], ['斩杀 Boss', 'Boss']];
    $('over-tiles').innerHTML = BIG.filter(([k]) => get(k) != null)
      .map(([k, l]) => `<div class="ot"><b${/^\d+$/.test(get(k)!) ? ` data-n="${get(k)}"` : ''}>${esc(get(k)!)}</b><span>${l}</span></div>`).join('');
    const st = get('灵石');
    const sm = st?.match(/^\+(\d+)(.*)$/);
    $('over-reward').innerHTML = st ? `<i class="gem"></i><span>灵石</span><b${sm ? ` data-n="${sm[1]}" data-pre="+"` : ''}>${esc(sm ? '+' + sm[1] : st)}</b><small>${esc(sm ? sm[2] : '')}</small>` : '';
    $('over-reward').style.display = st ? '' : 'none';
    const byName = new Map(SCHOOL_ORDER.map((id) => [SCHOOLS[id].name, SCHOOLS[id].color]));
    const skip = new Set(['地图', '灵石', ...BIG.map(([k]) => k)]);
    $('over-stats').innerHTML = rows.filter(([k]) => !skip.has(k)).map(([k, v]) => {
      if (k === '伤害构成' && v !== '无') {
        const parts = v.split('、').map((p) => { const m = p.match(/^(.*) (\d+)%$/); return m ? { n: m[1], p: +m[2], c: byName.get(m[1]) || '#b8ab94' } : null; }).filter((x) => x) as { n: string; p: number; c: string }[];
        if (parts.length) return `<span>${esc(k)}</span><b class="dmgb"><i class="bar">${parts.map((x) => `<i style="flex:${x.p};background:${x.c}"></i>`).join('')}</i>`
          + `<i class="lg">${parts.map((x) => `<i><s style="background:${x.c}"></s>${esc(x.n)} ${x.p}%</i>`).join('')}</i></b>`;
      }
      return `<span>${esc(k)}</span><b>${esc(v)}</b>`;
    }).join('');
    this.countUp($('ov-over'));
    this.overlay('ov-over');
    $('btn-again').onclick = () => { this.overlay(null); onAgain(); };
    $('btn-sect2').onclick = () => onSect();
  }

  /** Rolls every [data-n] number inside el up from zero. */
  private countUp(el: HTMLElement) {
    const nums = [...el.querySelectorAll<HTMLElement>('[data-n]')];
    if (!nums.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t0 = performance.now(), dur = 1100;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      for (const n of nums) n.textContent = (n.dataset.pre || '') + Math.round(+n.dataset.n! * e);
      if (k < 1 && el.classList.contains('on')) requestAnimationFrame(step);
      else for (const n of nums) n.textContent = (n.dataset.pre || '') + n.dataset.n;
    };
    requestAnimationFrame(step);
  }

  renderMaps(m: Meta, onPick: (id: string) => void) {
    const el = $('maps');
    el.innerHTML = MAPS.map((d) => {
      const open = !d.need || m.cleared.includes(d.need), on = m.map === d.id, done = m.cleared.includes(d.id);
      const lock = MAPS.find((x) => x.id === d.need)?.name ?? '';
      return `<button class="mp ${on ? 'on' : ''}" data-mp="${d.id}" ${open ? '' : 'disabled'} style="--mc:${d.bg}">
        <b>${esc(d.name)}${done ? ' ✓' : ''}</b><small>${esc(open ? d.desc : `通关${lock}解锁`)}</small></button>`;
    }).join('');
    for (const b of el.querySelectorAll<HTMLButtonElement>('[data-mp]')) b.onclick = () => onPick(b.dataset.mp!);
  }

  showClear(name: string, unlocked: string, bonus: number, onContinue: () => void, onLeave: () => void) {
    $('clear-text').textContent = `${name}已平定，通关奖励 ${bonus} 灵石。${unlocked ? `新地图「${unlocked}」已解锁。` : ''}可以继续无尽挑战，也可以凯旋下山结算。`;
    this.overlay('ov-clear');
    $('btn-endless').onclick = () => { this.overlay(null); onContinue(); };
    $('btn-leave').onclick = () => { this.overlay(null); onLeave(); };
  }

  /** 宗门界面：修炼（永久强化）+ 藏经阁（起手功法）。back 回到打开它的那个界面。 */
  showSect(m: Meta, back: string, onClose: () => void) {
    const render = () => {
      $('sect-stones').textContent = String(m.stones);
      $('sect-ups').innerHTML = UPGRADES.map((u) => {
        const l = lv(m, u.id), maxed = l >= u.max, cost = upCost(u, l);
        return `<div class="up"><img alt="" src="${iconURL(u.icon)}"><div><b>${esc(u.name)}</b> <small>${l}/${u.max}</small>
          <p>${esc(l ? u.desc(l) : '未修炼')}${maxed ? '' : `　<span class="nx">→ ${esc(u.desc(l + 1))}</span>`}</p></div>
          <button data-up="${u.id}" ${maxed || m.stones < cost ? 'disabled' : ''}>${maxed ? '圆满' : `${cost} 灵石`}</button></div>`;
      }).join('');
      $('sect-skills').innerHTML = START_SKILLS.map((id) => {
        const own = m.owned.includes(id), on = m.start === id;
        return `<button class="sk ${on ? 'on' : ''}" data-sk="${id}" ${!own && m.stones < UNLOCK_COST ? 'disabled' : ''}>
          <img alt="" src="${iconURL(id)}"><b>${esc(SKILLS[id].name)}</b><small>${on ? '起手中' : own ? '点选起手' : `${UNLOCK_COST} 灵石解锁`}</small></button>`;
      }).join('');
      for (const b of $('sect-ups').querySelectorAll<HTMLButtonElement>('[data-up]')) {
        b.onclick = () => {
          const u = UPGRADES.find((x) => x.id === b.dataset.up)!, l = lv(m, u.id), cost = upCost(u, l);
          if (l >= u.max || m.stones < cost) return;
          m.stones -= cost; m.up[u.id] = l + 1; saveMeta(m); render();
        };
      }
      for (const b of $('sect-skills').querySelectorAll<HTMLButtonElement>('[data-sk]')) {
        b.onclick = () => {
          const id = b.dataset.sk!;
          if (!m.owned.includes(id)) { if (m.stones < UNLOCK_COST) return; m.stones -= UNLOCK_COST; m.owned.push(id); }
          m.start = id; saveMeta(m); render();
        };
      }
    };
    render();
    this.overlay('ov-sect');
    $('btn-sect-back').onclick = () => { this.overlay(back); onClose(); };
  }
}

export const hud = new Hud();
