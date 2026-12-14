import './install.css';
import { L } from '../i18n';
import { onSettings, settings } from '../game/perf';

// 「安装到手机」：开始界面上的一个按钮。
// - 安卓 Chrome / Edge / 三星等支持 PWA 安装的浏览器：一键弹出系统安装框
// - 微信、QQ、微博、钉钉、支付宝、抖音、飞书等 App 内置浏览器：装不了，提示点右上角「在浏览器中打开」
// - iPhone / iPad：Safari 没有安装接口，提示「分享 → 添加到主屏幕」
// - 其他安卓浏览器（没触发安装事件）：提示从浏览器菜单「添加到主屏幕」，或换 Chrome / Edge
// - 已经是装好的 App 打开的：不显示按钮

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const ua = navigator.userAgent;
const inApp = /MicroMessenger|\bQQ\/|Weibo|DingTalk|AlipayClient|aweme|Lark|Feishu|baiduboxapp/i.test(ua);
const inWeChat = /MicroMessenger/i.test(ua);
const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const android = /Android/i.test(ua);
const mobile = ios || android;

const standalone = () =>
  ['fullscreen', 'standalone', 'minimal-ui'].some((m) => matchMedia(`(display-mode: ${m})`).matches) ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

let deferred: InstallPrompt | null = null;
let installed = standalone();

// The browser fires this once, early; keep it so the button can open the install dialog later.
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e as InstallPrompt;
  refresh();
});
addEventListener('appinstalled', () => {
  installed = true;
  deferred = null;
  refresh();
  close();
});

const $ = (id: string) => document.getElementById(id);

function refresh(): void {
  const b = $('btn-install');
  if (!b) return;
  // desktop browsers only get the button when they can actually install
  b.hidden = installed || !(deferred || mobile);
}

function close(): void {
  $('ov-install')?.classList.remove('on');
}

function guide(html: string, arrow = false): void {
  let ov = $('ov-install');
  if (!ov) {
    ov = document.createElement('div');
    ov.className = 'ov';
    ov.id = 'ov-install';
    document.body.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
  }
  ov.innerHTML = `${arrow ? '<div class="ins-arrow" aria-hidden="true"></div>' : ''}<div class="box">
    <h2>${L('安装到手机', 'Install the App')}</h2><div class="ins-body">${html}</div>
    <div class="row"><button id="btn-ins-close" class="big">${L('知道了', 'Got it')}</button></div></div>`;
  $('btn-ins-close')!.onclick = close;
  ov.classList.add('on');
}

const step = (n: number, text: string) => `<li><i>${n}</i><span>${text}</span></li>`;

async function onInstall(): Promise<void> {
  if (deferred) {
    const p = deferred;
    deferred = null;
    await p.prompt();
    const { outcome } = await p.userChoice;
    if (outcome === 'accepted') installed = true;
    refresh();
    return;
  }
  if (inApp) {
    guide(L(`<p>${inWeChat ? '微信' : '当前 App'}里的浏览器不能安装应用。</p><ol class="ins-steps">
      ${step(1, '点右上角 <b>···</b>')}
      ${step(2, ios ? '选 <b>在 Safari 中打开</b>' : '选 <b>在浏览器中打开</b>')}
      ${step(3, '在浏览器里再点一次 <b>安装到手机</b>')}</ol>`, `<p>The browser inside ${inWeChat ? 'WeChat' : 'this app'} can't install apps.</p><ol class="ins-steps">
      ${step(1, 'Tap <b>···</b> in the top right')}
      ${step(2, ios ? 'Choose <b>Open in Safari</b>' : 'Choose <b>Open in Browser</b>')}
      ${step(3, 'In the browser, tap <b>Install the App</b> again')}</ol>`), true);
    return;
  }
  if (ios) {
    guide(L(`<p>用 <b>Safari</b> 打开本页，然后：</p><ol class="ins-steps">
      ${step(1, '点底部的 <b>分享</b> 按钮 <span class="ins-share" aria-hidden="true"></span>')}
      ${step(2, '下拉找到 <b>添加到主屏幕</b>')}
      ${step(3, '点右上角 <b>添加</b>，桌面就有御剑登仙了')}</ol>`, `<p>Open this page in <b>Safari</b>, then:</p><ol class="ins-steps">
      ${step(1, 'Tap the <b>Share</b> button at the bottom <span class="ins-share" aria-hidden="true"></span>')}
      ${step(2, 'Scroll down to <b>Add to Home Screen</b>')}
      ${step(3, 'Tap <b>Add</b> in the top right, and Sword Ascendant is on your home screen')}</ol>`));
    return;
  }
  guide(L(`<p>这个浏览器没有弹出安装框，可以手动安装：</p><ol class="ins-steps">
    ${step(1, '点浏览器的 <b>菜单</b>（右上角 ⋮ 或底部 ☰）')}
    ${step(2, '选 <b>安装应用</b> 或 <b>添加到主屏幕</b>')}</ol>
    <p class="ins-tip">没有这个选项的话，用 <b>Chrome</b> 或 <b>Edge</b> 打开本页，就能一键安装。</p>`, `<p>This browser didn't offer to install. You can install it by hand:</p><ol class="ins-steps">
    ${step(1, 'Open the browser <b>menu</b> (⋮ top right or ☰ at the bottom)')}
    ${step(2, 'Choose <b>Install app</b> or <b>Add to Home screen</b>')}</ol>
    <p class="ins-tip">If there's no such option, open this page in <b>Chrome</b> or <b>Edge</b> to install in one tap.</p>`));
}

/** Phones in a browser tab: go fullscreen on any tap (a browser only allows it from a tap), so the
 *  address bar never has to be swiped away by hand. Re-enters after the phone left fullscreen, e.g.
 *  after switching apps. Off in 设置 → 全屏. Installed apps opened from the icon are fullscreen already. */
function autoFullscreen(): void {
  const el = document.documentElement;
  if (!mobile || !el.requestFullscreen) return;
  const go = () => {
    if (!settings.full || document.fullscreenElement || matchMedia('(display-mode: fullscreen)').matches) return;
    el.requestFullscreen({ navigationUI: 'hide' }).catch(() => { /* refused: keep playing windowed */ });
  };
  addEventListener('pointerup', go, true);
  addEventListener('touchend', go, true);
  onSettings(() => { if (!settings.full && document.fullscreenElement) void document.exitFullscreen().catch(() => {}); });
}

/** opened from an icon installed at the old github.io address: explain the title bar and how to fix it */
function oldAppNotice(): void {
  const q = new URLSearchParams(location.search);
  if (!q.has('oldapp')) return;
  q.delete('oldapp');
  const qs = q.toString();
  history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
  if (installed) return;
  // the start screen closes every other overlay when it opens, so wait for it
  const start = $('ov-start');
  if (start && !start.classList.contains('on')) {
    const mo = new MutationObserver(() => { if (start.classList.contains('on')) { mo.disconnect(); setTimeout(showOldAppGuide, 0); } });
    mo.observe(start, { attributes: true, attributeFilter: ['class'] });
  } else showOldAppGuide();
}

function showOldAppGuide(): void {
  guide(L(`<p>你打开的是<b>旧地址</b>装的桌面图标，所以顶部会多一条黑色标题栏。换成新版就是全屏：</p><ol class="ins-steps">
    ${step(1, '长按桌面上的旧图标，<b>卸载 / 移除</b>')}
    ${step(2, '回到这里点 <b>安装到手机</b>，装好新图标')}
    ${step(3, '以后从新图标打开，存档会保留')}</ol>
    <div class="row"><button id="btn-ins-now" class="sect-btn ins-btn">现在安装</button></div>`, `<p>You opened a home-screen icon installed from the <b>old address</b>, which is why there's a black title bar at the top. Switch to the new one for full screen:</p><ol class="ins-steps">
    ${step(1, 'Long-press the old icon and <b>uninstall / remove</b> it')}
    ${step(2, 'Come back here and tap <b>Install the App</b> to add the new icon')}
    ${step(3, 'Open the game from the new icon from now on; your save is kept')}</ol>
    <div class="row"><button id="btn-ins-now" class="sect-btn ins-btn">Install Now</button></div>`));
  const now = $('btn-ins-now');
  if (now) now.onclick = () => { close(); void onInstall(); };
}

/** add the 安装到手机 button to the start screen (next to 宗门 / 设置) */
export function setupInstall(): void {
  if ($('btn-install')) return;
  const row = $('btn-sect')?.closest('.row');
  if (!row) return;
  const b = document.createElement('button');
  b.id = 'btn-install';
  b.className = 'sect-btn ins-btn';
  b.textContent = L('安装到手机', 'Install App');
  b.onclick = (e) => { e.stopPropagation(); void onInstall(); };
  row.appendChild(b);
  refresh();
  autoFullscreen();
  oldAppNotice();
}
