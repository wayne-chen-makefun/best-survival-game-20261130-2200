// main.js — Pinehollow boot: the loop, the keys, and the staged scenes
// the screenshots use (?shot=start|play|night|end&seed=1). The scenes are
// real game states rendered by the same code the player sees.

import { CFG } from './config.js';
import { Game } from './game.js';
import { Input } from './input.js';
import { AudioSys } from './audio.js';
import { Renderer } from './render.js';
import { Wolf } from './entities.js';

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
const shot = params.get('shot') || '';

const canvas = document.getElementById('game');
const startBtn = document.getElementById('startBtn');
const muteBtn = document.getElementById('muteBtn');

const game = new Game(seed);
const input = new Input();
const audio = new AudioSys();
const renderer = new Renderer(canvas);

// Exposed for automated playtests: read-only-ish access to live state.
window.__pinehollow = { game, input, audio, CFG };

// ---- staged screenshot scenes -------------------------------------------
// Each one sets up a genuine state, then lets the normal loop run it.

function stageScene(name) {
  if (name === 'start') {
    // Title over a quiet valley at noon, one campfire already burning.
    game.world.addCampfire(game.player.x + 120, game.player.y + 60);
    return;
  }
  if (name === 'play') {
    game.start();
    // Mid-swing beside a pine, berries in hand, morning light.
    const tree = game.world.trees
      .map((t) => ({ t, d: Math.hypot(t.x - game.player.x, t.y - game.player.y) }))
      .sort((a, b) => a.d - b.d)[0].t;
    game.player.x = tree.x - 46;
    game.player.y = tree.y + 10;
    game.player.facing = 0;
    game.player.wood = 6;
    game.player.berries = 2;
    game.player.swing();
    game.addParticles(tree.x, tree.y - 20, 8, '#c98f4a', 120);
    game.world.addCampfire(game.player.x - 90, game.player.y + 90);
    return;
  }
  if (name === 'night') {
    game.start();
    // Deep night: the clock is forced into the night phase and a pack
    // closes in around a burning campfire while the ranger swings.
    game.phaseIndex = 2;
    game.phaseT = 6;
    game.nightToSpawn = 5;
    game.nightSpawned = 5;
    game.world.addCampfire(game.player.x + 90, game.player.y - 40);
    const spots = [
      [-280, -140], [300, -90], [-320, 110], [220, 260], [-120, 300],
    ];
    for (const [dx, dy] of spots) {
      game.wolves.push(new Wolf(game.player.x + dx, game.player.y + dy, 1));
    }
    game.player.wood = 14;
    game.player.berries = 3;
    game.player.hp = 78;
    game.player.facing = Math.PI / 4;
    game.player.swing();
    game.showBanner('Night 1 — 5 wolves are coming');
    game.bannerT = 3.2;
    return;
  }
  if (name === 'end') {
    game.start();
    game.day = 4;
    game.kills = 11;
    game.player.hp = 0;
    game.phase = 'over';
    game.causeOfDeath = 'Mauled by wolves in the dark';
    return;
  }
}

stageScene(shot);

// ---- input ---------------------------------------------------------------

startBtn.addEventListener('click', () => {
  audio.ensure();
  if (game.phase === 'title') game.start();
  else if (game.phase === 'over') game.restart();
  startBtn.blur();
});

muteBtn.addEventListener('click', () => {
  audio.ensure();
  audio.setMuted(!audio.muted);
  muteBtn.textContent = audio.muted ? 'Unmute (M)' : 'Mute (M)';
  muteBtn.blur();
});

function refreshButtons() {
  if (game.phase === 'title') {
    startBtn.style.display = '';
    startBtn.textContent = 'START';
  } else if (game.phase === 'over') {
    startBtn.style.display = '';
    startBtn.textContent = 'PLAY AGAIN';
  } else {
    startBtn.style.display = 'none';
  }
}

// ---- main loop ------------------------------------------------------------

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (input.wasPressed('KeyM')) {
    audio.ensure();
    audio.setMuted(!audio.muted);
    muteBtn.textContent = audio.muted ? 'Unmute (M)' : 'Mute (M)';
  }

  if (game.phase === 'title' && (input.wasPressed('Enter') || input.wasPressed('Space'))) {
    audio.ensure();
    game.start();
  } else if (game.phase === 'over' && (input.wasPressed('KeyR') || input.wasPressed('Enter'))) {
    audio.ensure();
    game.restart();
  } else if (game.phase === 'playing' && input.wasPressed('KeyR')) {
    game.restart();
  }

  if (game.phase === 'playing') game.update(dt, input, audio);
  renderer.draw(game);
  refreshButtons();
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
