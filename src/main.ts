import { moveOrImport } from './move';
import Phaser from 'phaser';
import { registerSW } from 'virtual:pwa-register';
import './style.css';
import { BootScene } from './game/BootScene';
import { GameScene } from './game/GameScene';
import { setupInput } from './game/input';
import { isMuted, setMuted, unlock } from './game/sfx';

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

const moving = moveOrImport();

if (!moving) new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#9cd08a',
  pixelArt: true,
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  fps: { target: 60 },
  scene: [BootScene, GameScene],
});

if (import.meta.env.PROD) registerSW({ immediate: true });
