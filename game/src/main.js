// Boot: build the renderer, game, overlay and input, then run the loop.

import { Renderer } from './render.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';
import { readParams, signalReady, waitForFonts } from './shots.js';

function fail(err) {
  const box = document.createElement('div');
  box.style.cssText =
    'position:fixed;inset:0;display:grid;place-items:center;padding:32px;' +
    'background:#15212b;color:#f5efe2;font:16px/1.5 ui-sans-serif,system-ui,sans-serif;text-align:center;z-index:99';
  box.innerHTML =
    '<div><h1 style="font-size:22px;letter-spacing:.14em">UPDRAFT NEEDS WEBGL</h1>' +
    '<p style="opacity:.7;max-width:44ch;margin:12px auto">' +
    'This quarry renders in 3D and could not start a WebGL context.</p>' +
    `<pre style="opacity:.45;font-size:12px;white-space:pre-wrap">${String(err && err.message ? err.message : err)}</pre></div>`;
  document.body.appendChild(box);
}

function boot() {
  if (!window.THREE) {
    fail(new Error('three.js failed to load from ./vendor/three.min.js'));
    return;
  }

  const canvas = document.getElementById('view');
  const uiRoot = document.getElementById('ui');
  const { shot, seed } = readParams();

  let renderer;
  try {
    renderer = new Renderer(canvas);
  } catch (err) {
    fail(err);
    return;
  }

  const audio = new GameAudio();
  const ui = new UI(uiRoot);
  const game = new Game({ renderer, ui, audio, seed });

  const input = new Input(canvas, {
    onLook: (dx, dy) => {
      if (game.state === 'play') game.player.look(dx, dy);
    },
    onMine: () => {
      if (game.state !== 'play') return;
      if (!game.tryDispel()) game.mine();
    },
    onPlace: () => {
      if (game.state === 'play') game.place();
    },
    onMute: () => {
      const muted = audio.toggle();
      ui.setMuted(muted);
    },
    onEnter: () => {
      if (game.state === 'start') startRun();
      else if (game.state === 'win' || game.state === 'lose') restartRun();
    },
    onRestart: () => {
      if (game.state === 'win' || game.state === 'lose') restartRun();
    },
  });
  game.inputControls = input.controls;

  function startRun() {
    audio.ensure();
    game.beginPlay();
    input.requestLock();
  }

  function restartRun() {
    audio.ensure();
    game.restart();
    input.requestLock();
  }

  ui.onStart = startRun;
  ui.onRestart = restartRun;
  ui.onMute = () => {
    const muted = audio.toggle();
    ui.setMuted(muted);
  };
  ui.setMuted(audio.muted);

  canvas.addEventListener('click', () => {
    if (game.state === 'play' && !input.locked) input.requestLock();
  });

  window.addEventListener('resize', () => renderer.resize());
  document.addEventListener('pointerlockchange', () => renderer.resize());

  if (shot) {
    game.applyShot(shot);
    ui.tick(0.001);
    waitForFonts().then(() => {
      signalReady(() => {
        game.update(0);
        renderer.resize();
        game.render();
      });
    });
    return;
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    input.repeat(dt, 0.17, 0.24);
    game.update(dt);
    ui.tick(dt);
    renderer.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // A tiny readiness signal for humans and test harnesses alike.
  window.__updraft = { game, renderer, input };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
