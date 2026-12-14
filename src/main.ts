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
import { EN, applyStatic, setLang } from './i18n';

applyStatic();
document.getElementById('btn-lang')!.onclick = () => setLang(EN ? 'zh' : 'en');

setupInput(document.getElementById('game')!, document.getElementById('joy')!, document.getElementById('knob')!);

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

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#9cd08a',
  pixelArt: true,
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  fps: { target: 60 },
  scene: [BootScene, GameScene],
});

setupTextureKeeper(game);
perf.attach(game);
mountPanel();
setupSettings();
setupInstall();

// Phaser's RESIZE mode can miss a rotation: when the parent changes size while a refresh is
// running, it records the new parent size but keeps the old game size, so a phone that opens
// in landscape can stay stuck at the portrait size (half the screen) until it is rotated again.
// Compare the canvas with its container after every viewport change, and refresh if they differ.
const host = document.getElementById('game')!;
const fitGame = () => {
  const r = host.getBoundingClientRect();
  const g = game.scale.gameSize;
  if (r.width > 0 && r.height > 0 && (Math.round(r.width) !== Math.round(g.width) || Math.round(r.height) !== Math.round(g.height))) {
    game.scale.getParentBounds();
    game.scale.refresh();
  }
};
const settle = () => { for (const ms of [50, 250, 600, 1200]) setTimeout(fitGame, ms); };
addEventListener('resize', settle);
addEventListener('orientationchange', settle);
screen.orientation?.addEventListener('change', settle);
window.visualViewport?.addEventListener('resize', settle);
document.addEventListener('visibilitychange', () => { if (!document.hidden) settle(); });
setInterval(fitGame, 1000);

if (import.meta.env.PROD) registerSW({ immediate: true });
