import { ICONS, SPRITES, paint, size } from '../game/art';
import { DUALS, MAPS, SCHOOLS, SCHOOL_ORDER, SKILLS, TIER_AT, type School } from '../game/data';
import { sceneryURL } from './scenery';
import { L, SEP } from '../i18n';
import { CAST, END, FLOW, MAX_FUSED, fusedDesc, fusedId, fusedName, fusedSources, fusedTags, skillIcon, validFusion, type Fused } from '../game/fusion';
import { artOf } from '../game/combat';
import { START_SKILLS, UNLOCK_COST, UPGRADES, lv, saveMeta, upCost, type Meta } from '../game/meta';
import { RUSH_BOSSES, TRIAL_NAME, fmtClock, type TrialMode } from '../game/trial';
import { HEROES, LUNHUI, ROMAN, ZT_STEP, lunhuiBest, lunhuiOpen, lunhuiPeak, lunhuiStoneMul, ztCap, ztCost } from '../game/endgame';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const iconCache = new Map<string, string>();
export function iconURL(id: string): string {
  let u = iconCache.get(id);
  if (u) return u;
  const s = ICONS[skillIcon(id)] ?? ICONS.insight;
  const { w, h } = size(s);
  const c = document.createElement('canvas');
  c.width = w * 12;
  c.height = h * 12;
  paint(c.getContext('2d')!, s, 0, 0, 12);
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
  { k: 'cast', name: L('起手', 'Opening'), tbl: CAST, hint: L('怎么发出', 'how it\'s cast') },
  { k: 'flow', name: L('行气', 'Flow'), tbl: FLOW, hint: L('命中时怎么传开', 'how it spreads on hit') },
  { k: 'end', name: L('收势', 'Finisher'), tbl: END, hint: L('命中处留下什么', 'what it leaves behind') },
];

export interface BuildItem {
  id: string;
  name: string;
  level: number;
}

const stonesTxt = (n: number) => L(`${n} 灵石`, `${n} stones`);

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
    return `<li class="${ok ? 'ok' : ''}"><b>${L(`${t} 个`, `${t} tags`)}</b>${ok ? L('已激活', 'Active') : L(`还差 ${t - n} 个`, `${t - n} more`)}${L('：', ': ')}${esc(SCHOOLS[s].tiers[i])}</li>`;
  });
  for (const d of DUALS.filter((d) => d.need.includes(s))) {
    const other = SCHOOLS[d.need[0] === s ? d.need[1] : d.need[0]].name;
    const ok = duals.includes(d.name);
    rows.push(`<li class="${ok ? 'ok' : ''}"><b>${L('双修·', 'Dual Path · ')}${esc(d.name)}</b>${ok ? L('已激活', 'Active') : L(`本流派和${other}各凑 2 个`, `2 tags each of this and ${other}`)}${L('：', ': ')}${esc(d.desc)}</li>`);
  }
  return `<div class="dh" style="color:color-mix(in srgb, ${SCHOOLS[s].color} 50%, #2e2620)">${L(`${SCHOOLS[s].name}：现有 ${n} 个标签`, `${SCHOOLS[s].name}: ${n} tag${n === 1 ? '' : 's'} so far`)}</div><ul>${rows.join('')}</ul>`;
}

function renderResonance(root: HTMLElement, counts: Record<School, number>, duals: string[]): void {
  const dualLine = duals.length ? `<div class="duals">${L('已激活双修：', 'Dual Paths active: ')}${duals.map((d) => `<b>${esc(d)}</b>`).join(SEP)}</div>` : '';
  root.innerHTML = `<div class="res-head">${L('流派共鸣', 'School Resonance')}<small>${L('每个功法、心法都带流派标签（卡片上的彩色小字）。同一流派凑满 2 / 4 / 6 个就自动激活加成。点下面的流派查看详情。', 'Every technique and art carries school tags (the colored labels on cards). Collect 2 / 4 / 6 of one school to unlock its bonuses. Tap a school below for details.')}</small></div>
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

/** 角色头像：第一帧走路图 */
function heroURL(sprite: string): string {
  let u = iconCache.get(sprite);
  if (u) return u;
  const s = SPRITES[sprite][0], { w, h } = size(s), c = document.createElement('canvas');
  c.width = w * 4; c.height = h * 4;
  paint(c.getContext('2d')!, s, 0, 0, 4);
  u = c.toDataURL();
  iconCache.set(sprite, u);
  return u;
}

/** 换角色：顺便把起手功法换成它的招牌功法（白送，藏经阁里还能换回去） */
function pickHero(m: Meta, id: string): void {
  const h = HEROES.find((x) => x.id === id);
  if (!h || !m.heroes.includes(id)) return;
  m.hero = id;
  if (!m.owned.includes(h.start)) m.owned.push(h.start);
  m.start = h.start;
  saveMeta(m);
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
    this.set('kills', 'text', L(`斩妖 ${s.kills}`, `Slain ${s.kills}`));
    const h = `${Math.round(Math.min(1, s.ult) * 100)}%`;
    if (this.last.ulth !== h) {
      this.last.ulth = h;
      $('ultf').style.height = h;
      $('ult').classList.toggle('ready', s.ult >= 1);
    }
  }

  /** 攻击和闪避按钮：可用次数、回复进度、反击提示、自动开关 */
  combat(s: { charge: number; max: number; counter: boolean; auto: boolean }) {
    const n = Math.floor(s.charge + 1e-6), f = n >= s.max ? '100%' : `${Math.round((s.charge - n) * 25) * 4}%`;
    this.set('dashn', 'text', String(n));
    if (this.last.dashf !== f) { this.last.dashf = f; $('dashf').style.height = f; }
    const st = `${n > 0}|${s.counter}|${s.auto}`;
    if (this.last.cb === st) return;
    this.last.cb = st;
    $('dash').classList.toggle('empty', n < 1);
    $('atk').classList.toggle('counter', s.counter);
    $('atk-auto').classList.toggle('on', s.auto);
    $('atk-auto').setAttribute('aria-pressed', String(s.auto));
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
    $('cont-info').textContent = cont ? L(`上次的修行：${cont.info}`, `Last journey: ${cont.info}`) : '';
    $('btn-start').textContent = cont ? L('新的修行', 'New Journey') : L('开始修行', 'Begin');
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
    rr.textContent = L(`重修（${rerolls}）`, `Reroll (${rerolls})`);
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
      if (!valid) notes.push(L('至少要用到两门不同的功法', 'Use at least two different techniques'));
      else if (dup) notes.push(L('这门功法已经领悟过了', 'You have already created this technique'));
      else {
        notes.push(L('代价：', 'Cost: ') + src.map((id) => `${SKILLS[id].name} Lv${lvOf(id)}→${Math.max(1, lvOf(id) - 1)}`).join(SEP));
        const nl = Math.max(1, Math.floor(src.reduce((a, id) => a + lvOf(id), 0) / src.length));
        notes.push(L(`新功法 Lv${nl}，之后升级卡里可以继续提升`, `New technique at Lv${nl}; level it up further from level-up cards`));
        if (offer.replace) notes.push(L(`自创功法最多 ${MAX_FUSED} 门，将替换「${offer.replace}」`, `You can hold at most ${MAX_FUSED} created techniques; this replaces "${offer.replace}"`));
      }
      $('fz-preview').innerHTML = `<img alt="" src="${iconURL(sel.cast)}">
        <div class="nm">${valid ? esc(fusedName(sel)) : L('？？？', '???')}</div>
        <div class="lv new">${L('自创功法', 'Created Technique')}</div>
        <div class="tags">${valid ? tagHTML(fusedTags(sel)) : ''}</div>
        <div class="ds">${valid ? esc(fusedDesc(sel)) : L('三段都来自同一门功法，那就是它本身。', 'All three parts come from the same technique, so it is just that technique.')}</div>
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
    const list = (a: BuildItem[]) => (a.length ? a.map((i) => `<span>${esc(i.name)} Lv${i.level}</span>`).join('') : `<span>${L('暂无', 'None yet')}</span>`);
    $('pause-build').innerHTML = `<div id="pause-res"></div>
      <div><h3>${L('功法', 'Techniques')}</h3><div class="pb-list">${list(skills)}</div></div>
      <div><h3>${L('心法', 'Arts')}</h3><div class="pb-list">${list(passives)}</div></div>`;
    renderResonance($('pause-res'), counts, duals);
    this.overlay('ov-pause');
    $('btn-resume').onclick = () => { this.overlay(null); onResume(); };
    $('btn-quit').onclick = () => { this.overlay(null); onQuit(); };
  }

  hidePause() {
    if ($('ov-pause').classList.contains('on')) this.overlay(null);
  }

  /** 结算：「再入轮回」原地图直接再开一局，「回到首页」回开始界面换地图 */
  showGameOver(title: string, rows: [string, string][], onAgain: () => void, onSect: () => void, onHome: () => void, againNote = '') {
    const get = (k: string) => rows.find((r) => r[0] === k)?.[1];
    const kind = title === L('身死道消', 'Fallen') ? 'dead' : title === L('凯旋下山', 'Triumphant Return') ? 'win' : 'rest';
    $('over-box').className = `box over ${kind}`;
    $('over-title').textContent = title;
    $('over-seal').textContent = kind === 'dead' ? '殒' : kind === 'win' ? '捷' : '憩';
    const mapTxt = get(L('地图', 'Map')) || '';
    const md = MAPS.find((m) => mapTxt.startsWith(m.name));
    $('over-map').style.backgroundImage = md ? `var(--thumb-${md.id})` : '';
    $('over-sub').textContent = mapTxt;
    const BIG: [string, string][] = [[L('登塔', 'Floors cleared'), L('登塔', 'Floors')], [L('连斩', 'Bosses in a row'), L('连斩', 'Streak')], [L('坚持时间', 'Time survived'), L('坚持', 'Time')], [L('境界', 'Realm'), L('境界', 'Realm')], [L('斩妖', 'Demons slain'), L('斩妖', 'Slain')], [L('斩杀 Boss', 'Bosses slain'), 'Boss']];
    $('over-tiles').innerHTML = BIG.filter(([k]) => get(k) != null)
      .map(([k, l]) => `<div class="ot"><b${/^\d+$/.test(get(k)!) ? ` data-n="${get(k)}"` : ''}>${esc(get(k)!)}</b><span>${l}</span></div>`).join('');
    const st = get(L('灵石', 'Spirit Stones'));
    const sm = st?.match(/^\+(\d+)(.*)$/);
    $('over-reward').innerHTML = st ? `<i class="gem"></i><span>${L('灵石', 'Spirit Stones')}</span><b${sm ? ` data-n="${sm[1]}" data-pre="+"` : ''}>${esc(sm ? '+' + sm[1] : st)}</b><small>${esc(sm ? sm[2] : '')}</small>` : '';
    $('over-reward').style.display = st ? '' : 'none';
    const byName = new Map(SCHOOL_ORDER.map((id) => [SCHOOLS[id].name, SCHOOLS[id].color]));
    const skip = new Set([L('地图', 'Map'), L('灵石', 'Spirit Stones'), ...BIG.map(([k]) => k)]);
    $('over-stats').innerHTML = rows.filter(([k]) => !skip.has(k)).map(([k, v]) => {
      if (k === L('伤害构成', 'Damage by school') && v !== L('无', 'None')) {
        const parts = v.split(SEP).map((p) => { const m = p.match(/^(.*) (\d+)%$/); return m ? { n: m[1], p: +m[2], c: byName.get(m[1]) || '#b8ab94' } : null; }).filter((x) => x) as { n: string; p: number; c: string }[];
        if (parts.length) return `<span>${esc(k)}</span><b class="dmgb"><i class="bar">${parts.map((x) => `<i style="flex:${x.p};background:${x.c}"></i>`).join('')}</i>`
          + `<i class="lg">${parts.map((x) => `<i><s style="background:${x.c}"></s>${esc(x.n)} ${x.p}%</i>`).join('')}</i></b>`;
      }
      return `<span>${esc(k)}</span><b>${esc(v)}</b>`;
    }).join('');
    $('over-note').textContent = againNote;
    this.countUp($('ov-over'));
    this.overlay('ov-over');
    $('btn-again').onclick = () => { this.overlay(null); onAgain(); };
    $('btn-home').onclick = () => { this.overlay(null); onHome(); };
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
        <b>${esc(d.name)}${done ? ' ✓' : ''}</b><small>${esc(open ? d.desc : L(`通关${lock}解锁`, `Clear ${lock} to unlock`))}</small></button>`;
    }).join('');
    for (const b of el.querySelectorAll<HTMLButtonElement>('[data-mp]')) b.onclick = () => onPick(b.dataset.mp!);
  }

  /** 开始界面的轮回境：通关过这张图才出现，只能选到通关过的最高档 + 1 */
  renderLunhui(m: Meta, onChange: () => void) {
    const best = lunhuiBest(m, m.map), open = lunhuiOpen(m, m.map);
    $('lh-wrap').hidden = best < 0;
    if (best < 0) return;
    const cur = Math.min(m.lh, open);
    $('lh').innerHTML = Array.from({ length: open + 1 }, (_, n) =>
      `<button data-lh="${n}" class="${n === cur ? 'on' : ''}">${n ? ROMAN[n] : L('不入', 'Off')}${n && n <= best ? '<small>✓</small>' : ''}</button>`).join('');
    const rules = LUNHUI.slice(0, cur).map((t) => t.rule);
    $('lh-rule').textContent = cur
      ? L(`${rules.join('；')}。灵石 ×${lunhuiStoneMul(cur).toFixed(1)}${cur > best ? '，首次通关另有奖励' : ''}`,
        `${rules.join('; ')}. Spirit stones ×${lunhuiStoneMul(cur).toFixed(1)}${cur > best ? ', plus a first-clear reward' : ''}`)
      : best ? L(`本图最高通关轮回 ${ROMAN[best]}。`, `Highest Samsara cleared here: ${ROMAN[best]}.`) : L('通关本图后可入轮回：每档加一条规则，灵石更多。', 'Clear this map to enter Samsara: each tier adds a rule and more spirit stones.');
    for (const b of $('lh').querySelectorAll<HTMLButtonElement>('[data-lh]')) {
      b.onclick = () => { m.lh = Number(b.dataset.lh); saveMeta(m); this.renderLunhui(m, onChange); onChange(); };
    }
  }

  /** 开始界面的试炼：点了直接开打；onGo 返回 false 表示现在不能进 */
  renderTrials(m: Meta, onGo: (mode: TrialMode) => boolean) {
    const note: Record<TrialMode, string> = {
      tower: m.tower ? L(`最高 ${m.tower} 层`, `Best: floor ${m.tower}`) : L('一层一个规则，过关选门', 'A new rule each floor, then pick a gate'),
      rush: m.rush.time ? L(`最佳 ${fmtClock(m.rush.time)}`, `Best ${fmtClock(m.rush.time)}`) : m.rush.n ? L(`最多连斩 ${m.rush.n}/${RUSH_BOSSES}`, `Best ${m.rush.n}/${RUSH_BOSSES} bosses`) : L('七个 Boss 连战，比用时', 'Seven bosses back to back, against the clock'),
    };
    $('trials').innerHTML = (['tower', 'rush'] as const).map((k) => `<button data-trial="${k}"><b>${TRIAL_NAME[k]}</b><small>${esc(note[k])}</small></button>`).join('');
    for (const b of $('trials').querySelectorAll<HTMLButtonElement>('[data-trial]')) b.onclick = () => { if (onGo(b.dataset.trial as TrialMode)) this.overlay(null); };
  }

  /** 开始界面的角色：已解锁的可点选，未解锁的去宗门买 */
  renderHeroes(m: Meta, onChange: () => void) {
    $('heroes').innerHTML = HEROES.map((h) => {
      const own = m.heroes.includes(h.id);
      return `<button data-hero="${h.id}" class="${m.hero === h.id ? 'on' : ''}" ${own ? '' : 'disabled'} title="${esc(h.perk + L('；', '; ') + h.cost2)}"><img alt="" src="${heroURL(h.sprite)}">${esc(h.name)}<i>${own ? esc(SKILLS[h.start].name) : L('宗门解锁', 'In the Sect')}</i></button>`;
    }).join('');
    for (const b of $('heroes').querySelectorAll<HTMLButtonElement>('[data-hero]')) {
      b.onclick = () => { pickHero(m, b.dataset.hero!); this.renderHeroes(m, onChange); onChange(); };
    }
  }

  showClear(name: string, unlocked: string, bonus: number, note: string, onContinue: () => void, onLeave: () => void) {
    $('clear-text').textContent = L(
      `${name}已平定，通关奖励 ${bonus} 灵石。${note}${unlocked ? `新地图「${unlocked}」已解锁。` : ''}可以继续无尽挑战，也可以凯旋下山结算。`,
      `${name} is at peace. Clear reward: ${bonus} spirit stones. ${note}${unlocked ? `New map "${unlocked}" unlocked. ` : ''}Keep going in endless mode, or return in triumph and settle up.`,
    );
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
          <p>${esc(l ? u.desc(l) : L('未修炼', 'Not trained'))}${maxed ? '' : `　<span class="nx">→ ${esc(u.desc(l + 1))}</span>`}</p></div>
          <button data-up="${u.id}" ${maxed || m.stones < cost ? 'disabled' : ''}>${maxed ? L('圆满', 'Perfected') : stonesTxt(cost)}</button></div>`;
      }).join('');
      const zl = m.zt ?? 0, zcap = ztCap(m), zc = ztCost(zl), zfull = zl >= zcap;
      const pct = (l: number) => Math.round(l * ZT_STEP * 100);
      $('sect-zt').innerHTML = `<div class="up"><img alt="" src="${iconURL('insight')}"><div><b>${L('周天', 'Celestial Cycle')}</b> <small>${zl}/${zcap}</small>
        <p>${L(`全部伤害、气血上限各 +${pct(zl)}%`, `All damage and max HP +${pct(zl)}%`)}　<span class="nx">→ +${pct(zl + 1)}%</span></p>
        <p>${zfull ? L(`已到上限。通关更高的轮回境（现为 ${lunhuiPeak(m) ? ROMAN[lunhuiPeak(m)] : '无'}）再开 10 级`, `At the cap. Clear a higher Samsara tier (now ${lunhuiPeak(m) ? ROMAN[lunhuiPeak(m)] : 'none'}) to open 10 more levels`) : L('每通关一档轮回境，上限 +10 级', 'Each Samsara tier cleared raises the cap by 10')}</p></div>
        <button data-zt="1" ${zfull || m.stones < zc ? 'disabled' : ''}>${zfull ? L('待破境', 'Capped') : stonesTxt(zc)}</button></div>`;
      $('sect-heroes').innerHTML = HEROES.map((h) => {
        const own = m.heroes.includes(h.id), on = m.hero === h.id;
        return `<div class="up hero"><img alt="" src="${heroURL(h.sprite)}"><div><b>${esc(h.name)}</b> <small>${L('起手', 'Starts with')} ${esc(SKILLS[h.start].name)} · ${L('普攻', 'Attack')} ${esc(artOf(h.id).name)}</small>
          <p>${esc(h.perk)}　<span class="nx">${esc(h.cost2)}</span></p></div>
          <button data-hero="${h.id}" ${on || (!own && m.stones < h.cost) ? 'disabled' : ''}>${on ? L('出战中', 'Selected') : own ? L('出战', 'Select') : stonesTxt(h.cost)}</button></div>`;
      }).join('');
      const zb = $('sect-zt').querySelector<HTMLButtonElement>('[data-zt]')!;
      zb.onclick = () => {
        const l = m.zt ?? 0, c = ztCost(l);
        if (l >= ztCap(m) || m.stones < c) return;
        m.stones -= c; m.zt = l + 1; saveMeta(m); render();
      };
      for (const b of $('sect-heroes').querySelectorAll<HTMLButtonElement>('[data-hero]')) {
        b.onclick = () => {
          const h = HEROES.find((x) => x.id === b.dataset.hero)!;
          if (!m.heroes.includes(h.id)) { if (m.stones < h.cost) return; m.stones -= h.cost; m.heroes.push(h.id); }
          pickHero(m, h.id); render();
        };
      }
      $('sect-skills').innerHTML = START_SKILLS.map((id) => {
        const own = m.owned.includes(id), on = m.start === id;
        return `<button class="sk ${on ? 'on' : ''}" data-sk="${id}" ${!own && m.stones < UNLOCK_COST ? 'disabled' : ''}>
          <img alt="" src="${iconURL(id)}"><b>${esc(SKILLS[id].name)}</b><small>${on ? L('起手中', 'Starting') : own ? L('点选起手', 'Tap to start with') : L(`${UNLOCK_COST} 灵石解锁`, `Unlock: ${UNLOCK_COST} stones`)}</small></button>`;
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
