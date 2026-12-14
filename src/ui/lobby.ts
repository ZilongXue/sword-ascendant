// 双人联机大厅：建房（得到 4 位房间码）或输入房间码加入。
import { COOP_SERVER, Link, setLink, getLink, savedRoom } from '../game/net';
import { loadMeta, type Meta } from '../game/meta';
import { L } from '../i18n';

export interface LobbyHooks {
  mapName(): string;
  meta(): Meta;
  view(): { w: number; h: number };
  onHost(l: Link): void;
  onHostStart(): void;
  onGuestInit(init: { map: string }): void;
}

const $ = (id: string) => document.getElementById(id)!;
let hooks: LobbyHooks | null = null;

function show(id: string | null): void {
  for (const o of document.querySelectorAll('.ov')) o.classList.toggle('on', o.id === id);
}

function ensureDom(): void {
  if (document.getElementById('ov-coop')) return;
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.id = 'ov-coop';
  ov.innerHTML = `<div class="box">
    <h2>${L('双人同修', 'Co-op Cultivation')}</h2>
    <p class="sub">${L('两台手机各开一局：一人建房，把房间码告诉队友，队友输入房间码加入。境界共享，升级时各选各的功法；队友倒下时靠近 3 秒可以扶起。', 'Two phones, one run: one player creates a room and shares the code, the other enters it to join. You share a realm but each picks your own techniques on level-up; stand next to a fallen partner for 3s to revive them.')}</p>
    <div id="coop-body"></div>
    <p id="coop-msg" class="best"></p>
  </div>`;
  document.body.appendChild(ov);
  const st = document.createElement('style');
  st.textContent = `#coop-code{font:700 40px var(--serif, serif);letter-spacing:10px;color:var(--red-d,#f0c060);margin:6px 0}
    #coop-in{font:700 24px monospace;letter-spacing:8px;text-transform:uppercase;width:7.5em;text-align:center;min-height:44px;background:var(--paper,#0008);color:var(--ink,inherit);border:2px solid var(--line,#456)}
    #coop-body .sub{margin:6px 0}`;
  document.head.appendChild(st);
}

function msg(text: string): void { $('coop-msg').textContent = text; }

function body(html: string): void { $('coop-body').innerHTML = html; }

function home(): void {
  if (!COOP_SERVER) {
    body(`<p class="sub">${L('联机服务还没有配置（需要先部署 server/ 目录里的 Cloudflare Worker）。', 'The co-op server is not configured (deploy the Cloudflare Worker in server/ first).')}</p><div class="row"><button id="coop-back" class="big">${L('返回', 'Back')}</button></div>`);
    $('coop-back').onclick = back;
    return;
  }
  body(`<div class="row"><button id="coop-host" class="big">${L('创建房间', 'Create Room')}</button></div>
    <div class="row"><input id="coop-in" maxlength="4" placeholder="${L('房间码', 'CODE')}" autocomplete="off" autocapitalize="characters"><button id="coop-join">${L('加入', 'Join')}</button></div>
    <div class="row"><button id="coop-back">${L('返回', 'Back')}</button></div>`);
  $('coop-host').onclick = () => void host();
  $('coop-join').onclick = () => void join(($('coop-in') as HTMLInputElement).value);
  $('coop-back').onclick = back;
  msg('');
}

function back(): void {
  setLink(null);
  show('ov-start');
}

function hostRoom(l: Link): void {
  body(`<p class="sub">${L('房间码', 'Room code')}</p><div id="coop-code">${l.code}</div>
    <p class="sub">${L('地图：', 'Map: ')}${hooks?.mapName() ?? ''}</p>
    <div class="row"><button id="coop-cancel">${L('解散', 'Close Room')}</button><button id="coop-go" class="big" ${l.peer && l.hello ? '' : 'disabled'}>${L('开始同修', 'Start Together')}</button></div>`);
  $('coop-cancel').onclick = () => { l.send({ t: 'bye' }); setLink(null); home(); };
  $('coop-go').onclick = () => { if (getLink()?.hello) hooks?.onHostStart(); };
  msg(l.peer ? (l.hello ? L('队友已加入，可以开始了', 'Your partner has joined. Ready to start') : L('队友正在加入…', 'Your partner is joining…')) : L('把房间码告诉队友，等 Ta 加入…（切到别的 App 再回来，房间还在）', 'Share the room code and wait for your partner… (the room stays open if you switch apps)'));
}

async function host(): Promise<void> {
  msg(L('正在建房…', 'Creating room…'));
  for (let i = 0; i < 4; i++) {
    const l = new Link('host', Link.newCode());
    setLink(l);
    hooks?.onHost(l);
    try {
      await l.connect();
      hostRoom(l);
      return;
    } catch (e) {
      if ((e as Error).message !== 'taken') { setLink(null); msg(L('连不上联机服务，请检查网络后再试', 'Can\'t reach the co-op server. Check your connection and try again')); return; }
    }
  }
  msg(L('建房失败，请再试一次', 'Couldn\'t create a room. Please try again'));
}

async function join(raw: string): Promise<void> {
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(code)) { msg(L('房间码是 4 位字母或数字', 'The room code is 4 letters or digits')); return; }
  msg(L('正在加入…', 'Joining…'));
  const l = new Link('guest', code);
  setLink(l);
  try {
    await l.connect();
  } catch (e) {
    setLink(null);
    const why = (e as Error).message;
    msg(why === 'noroom' ? L('没有这个房间，检查一下房间码', 'No such room. Check the code') : why === 'full' ? L('这个房间已经满了', 'That room is full') : L('连不上联机服务，请检查网络后再试', 'Can\'t reach the co-op server. Check your connection and try again'));
    return;
  }
  guestRoom(l);
}

/** guest: in the room, waiting for the host to start */
function guestRoom(l: Link): void {
  l.on({
    msg: (m) => {
      if (m.t === 'init') hooks?.onGuestInit(m as unknown as { map: string });
      if (m.t === 'bye') { msg(L('房主解散了房间', 'The host closed the room')); setLink(null); home(); }
    },
    peer: (here) => {
      if (here) { sayHello(l); msg(L('等房主开始…', 'Waiting for the host to start…')); }
      else msg(L('房主暂时离开了，等 Ta 回来…', 'The host stepped away. Waiting for them to return…'));
    },
    state: (s) => {
      if (s === 'reconnecting') msg(L('网络断了，正在重连…', 'Connection lost, reconnecting…'));
      if (s === 'online') { sayHello(l); msg(L('等房主开始…', 'Waiting for the host to start…')); }
      if (s === 'lost') { msg(L('联机断开了', 'Disconnected')); setLink(null); home(); }
    },
  });
  sayHello(l);
  body(`<p class="sub">${L('已加入房间', 'Joined room')}</p><div id="coop-code">${l.code}</div><div class="row"><button id="coop-leave">${L('离开', 'Leave')}</button></div>`);
  $('coop-leave').onclick = () => { l.send({ t: 'bye' }); setLink(null); home(); };
  msg(l.peer ? L('等房主开始…', 'Waiting for the host to start…') : L('房主暂时离开了，等 Ta 回来…', 'The host stepped away. Waiting for them to return…'));
}

function sayHello(l: Link): void {
  const v = hooks?.view() ?? { w: 400, h: 220 };
  l.send({ t: 'hello', meta: hooks?.meta() ?? loadMeta(), vw: v.w, vh: v.h });
}

export const lobby = {
  /** add the 双人联机 button to the start screen */
  mount(h: LobbyHooks): void {
    hooks = h;
    ensureDom();
    if (!document.getElementById('btn-coop')) {
      const row = document.createElement('div');
      row.className = 'row';
      row.innerHTML = `<button id="btn-coop">${L('双人联机', 'Co-op')}</button>`;
      const anchor = document.getElementById('btn-sect')?.closest('.row');
      if (anchor) anchor.after(row);
      else document.querySelector('#ov-start .box')?.appendChild(row);
    }
    $('btn-coop').onclick = () => { home(); show('ov-coop'); };
  },

  /** host: the guest joined (ready once their hello arrived) or left */
  peer(here: boolean, ready: boolean): void {
    const go = document.getElementById('coop-go') as HTMLButtonElement | null;
    if (!go) return;
    go.disabled = !(here && ready);
    msg(here ? (ready ? L('队友已加入，可以开始了', 'Your partner has joined. Ready to start') : L('队友正在加入…', 'Your partner is joining…')) : L('队友离开了，等 Ta 重新加入…', 'Your partner left. Waiting for them to rejoin…'));
  },

  closeAll(): void { show(null); },

  /** guest: back from a run to the waiting room (the host restarted their page) */
  waitAsGuest(l: Link): void {
    ensureDom();
    guestRoom(l);
    show('ov-coop');
  },

  /** after a reload or a long trip to another app: go back into the room this device was in */
  restore(): void {
    const r = savedRoom();
    if (!r || getLink() || !COOP_SERVER) return;
    ensureDom();
    const l = new Link(r.role, r.code, r.token);
    setLink(l);
    if (r.role === 'host') hooks?.onHost(l);
    show('ov-coop');
    body(`<p class="sub">${L('正在回到房间', 'Returning to room')}</p><div id="coop-code">${r.code}</div><div class="row"><button id="coop-cancel">${L('不回了', 'Cancel')}</button></div>`);
    $('coop-cancel').onclick = () => { l.send({ t: 'bye' }); setLink(null); home(); };
    msg(L('正在重连…', 'Reconnecting…'));
    l.connect().then(
      () => { if (getLink() !== l) return; if (r.role === 'host') hostRoom(l); else guestRoom(l); },
      () => { if (getLink() !== l) return; setLink(null); home(); msg(L('那个房间已经没有了', 'That room no longer exists')); },
    );
  },
};
