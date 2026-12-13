import './install.css';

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
    <h2>安装到手机</h2><div class="ins-body">${html}</div>
    <div class="row"><button id="btn-ins-close" class="big">知道了</button></div></div>`;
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
    guide(`<p>${inWeChat ? '微信' : '当前 App'}里的浏览器不能安装应用。</p><ol class="ins-steps">
      ${step(1, '点右上角 <b>···</b>')}
      ${step(2, ios ? '选 <b>在 Safari 中打开</b>' : '选 <b>在浏览器中打开</b>')}
      ${step(3, '在浏览器里再点一次 <b>安装到手机</b>')}</ol>`, true);
    return;
  }
  if (ios) {
    guide(`<p>用 <b>Safari</b> 打开本页，然后：</p><ol class="ins-steps">
      ${step(1, '点底部的 <b>分享</b> 按钮 <span class="ins-share" aria-hidden="true"></span>')}
      ${step(2, '下拉找到 <b>添加到主屏幕</b>')}
      ${step(3, '点右上角 <b>添加</b>，桌面就有御剑登仙了')}</ol>`);
    return;
  }
  guide(`<p>这个浏览器没有弹出安装框，可以手动安装：</p><ol class="ins-steps">
    ${step(1, '点浏览器的 <b>菜单</b>（右上角 ⋮ 或底部 ☰）')}
    ${step(2, '选 <b>安装应用</b> 或 <b>添加到主屏幕</b>')}</ol>
    <p class="ins-tip">没有这个选项的话，用 <b>Chrome</b> 或 <b>Edge</b> 打开本页，就能一键安装。</p>`);
}

/** add the 安装到手机 button to the start screen (next to 宗门 / 设置) */
export function setupInstall(): void {
  if ($('btn-install')) return;
  const row = $('btn-sect')?.closest('.row');
  if (!row) return;
  const b = document.createElement('button');
  b.id = 'btn-install';
  b.className = 'sect-btn ins-btn';
  b.textContent = '安装到手机';
  b.onclick = (e) => { e.stopPropagation(); void onInstall(); };
  row.appendChild(b);
  refresh();
}
