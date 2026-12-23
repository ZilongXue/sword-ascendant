import './settings.css';
import { DEVICE_ID, perf, setSetting, settings } from '../game/perf';
import { LANG, L, setLang } from '../i18n';

// 设置面板：伤害飘字、简约模式、自动降级、震屏、性能诊断，以及复制诊断日志。

const $ = (id: string) => document.getElementById(id)!;

const ON = L('开', 'On'), OFF = L('关', 'Off');

type Row = { key: keyof typeof settings; name: string; hint: string; opts: [string, string | boolean][] };
const ROWS: Row[] = [
  { key: 'atk', name: L('普攻', 'Basic attack'), hint: L('手动：按「攻」/ J / 鼠标左键出招，伤害 +25%，还能斩落弹幕。自动：妖怪靠近就出手，随时按键仍算手动。功法一直是自动释放。', 'Manual: use the Attack button, J or left click for +25% damage, and cut bullets out of the air. Auto: strikes whenever a demon is near; pressing the button still counts as manual. Techniques always fire on their own.'), opts: [[L('手动', 'Manual'), 'manual'], [L('自动', 'Auto'), 'auto']] },
  { key: 'nums', name: L('伤害飘字', 'Damage numbers'), hint: L('「仅暴击」只显示暴击和自己的掉血/回血，数字少很多。', '"Crits only" shows just crits and your own damage taken / healing: far fewer numbers.'), opts: [[L('全部', 'All'), 'all'], [L('仅暴击', 'Crits only'), 'crit'], [L('关闭', 'Off'), 'off']] },
  { key: 'lite', name: L('简约模式', 'Lite mode'), hint: L('关掉天气、雾、光晕、小动物、震屏，粒子大幅减少。手机卡顿时建议打开。', 'Turns off weather, fog, glow, critters and screen shake, with far fewer particles. Recommended if your phone stutters.'), opts: [[OFF, false], [ON, true]] },
  { key: 'auto', name: L('自动降级', 'Auto downgrade'), hint: L('帧率持续偏低时自动减少特效。', 'Reduces effects automatically when the frame rate stays low.'), opts: [[OFF, false], [ON, true]] },
  { key: 'shake', name: L('震屏', 'Screen shake'), hint: L('受击、Boss 技能时的镜头抖动。', 'Camera shake when you\'re hit or a boss uses a skill.'), opts: [[OFF, false], [ON, true]] },
  { key: 'vib', name: L('震动', 'Vibration'), hint: L('闪避、重击和受伤时手机轻震。', 'A short buzz when you dodge, land a heavy hit or get hurt.'), opts: [[OFF, false], [ON, true]] },
  { key: 'full', name: L('全屏', 'Fullscreen'), hint: L('手机浏览器里点一下屏幕就进入全屏，不用再手动划走顶部地址栏。从桌面图标打开的应用本来就是全屏。', 'In a phone browser, any tap goes fullscreen so you never have to swipe the address bar away. The installed app is fullscreen already.'), opts: [[OFF, false], [ON, true]] },
  { key: 'diag', name: L('性能诊断', 'Diagnostics'), hint: L(`左上角显示帧率、各部分耗时、物体数量和联机延迟；打开期间每 30 秒把这些性能数据（不含个人信息）自动上报给开发者。诊断编号 ${DEVICE_ID}`, `Shows frame rate, timings, object counts and co-op latency in the top left; while on, this performance data (no personal info) is sent to the developer every 30s. Diagnostic ID ${DEVICE_ID}`), opts: [[OFF, false], [ON, true]] },
];

function render(): void {
  $('set-rows').innerHTML = langRow() + ROWS.map((r) => `<div class="set-row"><b>${r.name}</b><div class="seg">${r.opts
    .map(([label, v], i) => `<button data-k="${r.key}" data-i="${i}" class="${settings[r.key] === v ? 'sel' : ''}">${label}</button>`).join('')}</div><small>${r.hint}</small></div>`).join('');
  for (const b of $('set-rows').querySelectorAll<HTMLButtonElement>('[data-lang]')) b.onclick = () => setLang(b.dataset.lang as 'zh' | 'en');
  for (const b of $('set-rows').querySelectorAll<HTMLButtonElement>('[data-k]')) {
    b.onclick = () => {
      const row = ROWS.find((r) => r.key === b.dataset.k)!;
      const v = row.opts[Number(b.dataset.i)][1];
      setSetting(row.key, v as never);
      render();
    };
  }
  const lvl = perf.level;
  $('set-note').textContent = lvl && !settings.lite ? L(`检测到帧率偏低，已自动降级特效（${lvl === 1 ? '减少粒子和震屏' : '等同简约模式'}）。`, `Low frame rate detected, effects were reduced automatically (${lvl === 1 ? 'fewer particles and less shake' : 'same as lite mode'}).`) : '';
}

/** 语言：切换会刷新页面（进行中的一局有本地存档，回来点「继续修行」） */
function langRow(): string {
  const opt = (l: 'zh' | 'en', label: string) => `<button data-lang="${l}" class="${LANG === l ? 'sel' : ''}">${label}</button>`;
  return `<div class="set-row"><b>${L('语言', 'Language')}</b><div class="seg">${opt('zh', '中文')}${opt('en', 'English')}</div><small>${L('切换后页面会刷新。', 'The page reloads after switching.')}</small></div>`;
}

async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  const ta = $('set-log') as HTMLTextAreaElement;
  ta.hidden = false;
  ta.value = text;
  ta.focus();
  ta.select();
  try { return document.execCommand('copy'); } catch { return false; }
}

export function openSettings(): void {
  render();
  ($('set-log') as HTMLTextAreaElement).hidden = true;
  $('ov-settings').classList.add('on');
}

export function setupSettings(): void {
  for (const b of document.querySelectorAll<HTMLElement>('.btn-settings')) b.onclick = (e) => { e.stopPropagation(); openSettings(); };
  $('btn-set-close').onclick = () => $('ov-settings').classList.remove('on');
  $('btn-set-copy').onclick = async () => {
    const text = perf.report();
    if (settings.diag) perf.upload();
    const ok = await copy(text);
    const ta = $('set-log') as HTMLTextAreaElement;
    ta.hidden = false;
    ta.value = text;
    $('set-note').textContent = ok ? L(`日志已复制，粘贴到微信发给开发者即可（诊断编号 ${DEVICE_ID}）。`, `Log copied. Paste it in a message to the developer (diagnostic ID ${DEVICE_ID}).`) : L('复制失败：请长按下面的文本框全选复制。', 'Copy failed: long-press the text box below, select all and copy.');
  };
}

