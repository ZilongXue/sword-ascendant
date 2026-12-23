import { moveOrImport } from './move';
import Phaser from 'phaser';
import { registerSW } from 'virtual:pwa-register';
import './style.css';
import { BootScene } from './game/BootScene';
import { GameScene } from './game/GameScene';
import { setupInput } from './game/input';
import { isMuted, setMuted, unlock } from './game/sfx';
import { mountPanel, perf } from './game/perf';
import { setupSettings } from './ui/settings';
import { setupInstall } from './ui/install';
import { setupTextureKeeper } from './game/texkeep';
import { attachView, fitView, initView } from './game/view';
import { EN, applyStatic, setLang } from './i18n';

applyStatic();
document.getElementById('btn-lang')!.onclick = () => setLang(EN ? 'zh' : 'en');

setupInput(document.getElementById('game')!, document.getElementById('joy')!, document.getElementById('knob')!, document.getElementById('atk')!);

// Audio can only start after a user gesture.
addEventListener('pointerdown', unlock, { capture: true });
addEventListener('keydown', unlock, { capture: true });

const muteBtn = document.getElementById('btn-mute')!;
muteBtn.classList.toggle('muted', isMuted());
muteBtn.onpointerdown = (e) => {
  e.preventDefault();
  setMuted(!isMuted());
  muteBtn.classList.toggle('muted', isMuted());
};

// on the old github.io address this navigates away; the game below never gets to run there
moveOrImport();

const host = document.getElementById('game')!;
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#9cd08a',
  pixelArt: true,
  scale: { mode: Phaser.Scale.NONE, ...initView(host) },
  render: { powerPreference: 'high-performance' },
  fps: { target: 60 },
  scene: [BootScene, GameScene],
});

setupTextureKeeper(game);
perf.attach(game);
mountPanel();
setupSettings();
setupInstall();

// Phones report their size late after a rotation or when the address bar slides away, so look
// again a few times after every viewport change, and once a second regardless.
attachView(game);
const settle = () => { for (const ms of [50, 250, 600, 1200]) setTimeout(fitView, ms); };
addEventListener('resize', () => { fitView(); settle(); });
addEventListener('orientationchange', settle);
screen.orientation?.addEventListener('change', settle);
window.visualViewport?.addEventListener('resize', () => { fitView(); settle(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) settle(); });
setInterval(fitView, 1000);

if (import.meta.env.PROD) registerSW({ immediate: true });
