// Boot and the one loop. Builds the renderer, audio, world and game, binds the HUD, and runs fixed
// steps for play. Shows the title, pause, win and lost screens. R restarts, P pauses, M mutes.
//
// ?seed=N fixes the world (7 by default under ?shot=). ?shot=start|play|sky|end stages that scene
// instead of the live loop, paints twice, then sets window.__shotReady for a screenshot.
import { DAY_SECONDS, HEARTS, ISLAND, SCORE, SKY, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { ACT, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('stage');
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);
const game = createGame(seed, renderer || null, audio);

const dom = {
  hud: document.getElementById('hud'),
  barNum: document.getElementById('bar-num'),
  barGoal: document.getElementById('bar-goal'),
  barFill: document.getElementById('bar-fill'),
  timerText: document.getElementById('timer-text'),
  timerFill: document.getElementById('timer-fill'),
  hearts: document.getElementById('hearts'),
  packNum: document.getElementById('pack-num'),
  gems: document.getElementById('gems'),
  shards: document.getElementById('shards'),
  wisps: document.getElementById('wisps'),
  score: document.getElementById('score'),
  mute: document.getElementById('mute'),
  toast: document.getElementById('toast'),
  crosshair: document.getElementById('crosshair'),
  crack: document.getElementById('crack'),
  crackFill: document.querySelector('#crack i'),
  hitflash: document.getElementById('hitflash'),
  title: document.getElementById('title'),
  win: document.getElementById('win'),
  lose: document.getElementById('lose'),
  pause: document.getElementById('pause'),
  winBreak: document.getElementById('win-breakdown'),
  loseBreak: document.getElementById('lose-breakdown'),
  loseTitle: document.getElementById('lose-title'),
  loseWhy: document.getElementById('lose-why'),
  winWhy: document.getElementById('win-why'),
};

function resize() {
  renderer.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function show(node, on) {
  node.classList.toggle('show', on);
}

function setScreen(mode) {
  show(dom.title, mode === MODE_TITLE);
  show(dom.win, mode === MODE_WON);
  show(dom.lose, mode === MODE_LOST);
  show(dom.pause, mode === MODE_PAUSED);
  dom.hud.classList.toggle('on', mode === MODE_PLAY || mode === MODE_PAUSED || mode === MODE_WON);
  dom.hud.style.visibility = mode === MODE_TITLE && !shot ? 'hidden' : 'visible';
}

function breakdownHTML(g, won) {
  const lines = [
    ['Sky island', `${g.filled.size} × ${SCORE.block}`, g.filled.size * SCORE.block],
    ['Gems', `${g.gems} × ${SCORE.gem}`, g.gems * SCORE.gem],
    ['Sky shards', `${g.shards} × ${SCORE.shard}`, g.shards * SCORE.shard],
    ['Wisps', `${g.wispsDown} × ${SCORE.wisp}`, g.wispsDown * SCORE.wisp],
  ];
  const rows = lines.map(([label, count, value]) => `<div class="line"><span>${label}</span><span>${count} <b>${value}</b></span></div>`).join('');
  void won;
  return `${rows}<div class="total"><span>SCORE</span><span>${g.score()}</span></div>`;
}

function refreshHud() {
  const ratio = Math.max(0, game.timeLeft / DAY_SECONDS);
  dom.barNum.textContent = game.filled.size;
  dom.barGoal.textContent = ISLAND.target;
  dom.barFill.style.width = `${Math.min(100, (game.filled.size / ISLAND.target) * 100).toFixed(1)}%`;
  dom.timerText.textContent = fmtTime(game.timeLeft);
  dom.timerFill.style.width = `${((1 - ratio) * 100).toFixed(1)}%`;
  dom.packNum.textContent = game.pack;
  dom.gems.textContent = game.gems;
  dom.shards.textContent = game.shards;
  dom.wisps.textContent = game.wispsDown;
  dom.score.textContent = game.score();
  const hearts = dom.hearts.querySelectorAll('.heart');
  hearts.forEach((h, i) => h.classList.toggle('dead', i >= game.hearts));
  dom.crosshair.classList.toggle('hot', !!game.aim);
  const crackOn = game.crack > 0.02;
  dom.crack.classList.toggle('on', crackOn);
  dom.crackFill.style.width = `${Math.min(100, game.crack * 100).toFixed(0)}%`;
  const toastOn = game.toastTime > 0;
  dom.toast.classList.toggle('on', toastOn);
  if (toastOn) dom.toast.textContent = game.toast;
  dom.mute.textContent = `SOUND: ${audio.muted ? 'OFF' : 'ON'}`;
  renderer.setDaylight(ratio);
}

function beginPlay() {
  audio.ensure();
  game.reset();
  game.startPlaying();
  setScreen(MODE_PLAY);
  refreshHud();
  input.requestLock();
}

function restart() {
  game.reset();
  game.startPlaying();
  setScreen(MODE_PLAY);
  refreshHud();
  input.requestLock();
}

function pause(on) {
  if (on && game.mode === MODE_PLAY) {
    game.mode = MODE_PAUSED;
    input.releaseLock();
    setScreen(MODE_PAUSED);
  } else if (!on && game.mode === MODE_PAUSED) {
    game.mode = MODE_PLAY;
    setScreen(MODE_PLAY);
    input.requestLock();
  }
}

document.getElementById('playbtn').addEventListener('click', beginPlay);
document.getElementById('win-again').addEventListener('click', restart);
document.getElementById('win-keep').addEventListener('click', () => {
  game.mode = MODE_PLAY;
  game.say('FORGE ON — THE SKY KEEPS GROWING', 2.4);
  setScreen(MODE_PLAY);
  input.requestLock();
});
document.getElementById('lose-again').addEventListener('click', restart);
document.getElementById('pause-resume').addEventListener('click', () => pause(false));
dom.mute.addEventListener('click', () => {
  audio.toggle();
  dom.mute.textContent = `SOUND: ${audio.muted ? 'OFF' : 'ON'}`;
});

// Flash on damage.
let lastHearts = game.hearts;
function checkDamage() {
  if (game.hearts < lastHearts) {
    dom.hitflash.classList.add('on');
    setTimeout(() => dom.hitflash.classList.remove('on'), 260);
  }
  lastHearts = game.hearts;
}

let accumulator = 0;
let last = performance.now();
let titleAngle = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dtRaw = Math.min((now - last) / 1000, 0.2);
  last = now;
  const actions = input.takeActions();
  const mode = game.mode;

  if (actions & ACT.MUTE) {
    audio.toggle();
    dom.mute.textContent = `SOUND: ${audio.muted ? 'OFF' : 'ON'}`;
  }
  if (actions & ACT.RESTART) restart();
  if (actions & ACT.PAUSE) {
    if (game.mode === MODE_PAUSED) pause(false);
    else if (game.mode === MODE_PLAY) pause(true);
  }
  if (actions & ACT.KEEP) {
    if (game.mode === MODE_WON) {
      game.mode = MODE_PLAY;
      game.say('FORGE ON — THE SKY KEEPS GROWING', 2.4);
      setScreen(MODE_PLAY);
      input.requestLock();
    }
  }

  if (game.mode === MODE_PLAY) {
    if (!input.state.locked && input.state.started && document.hasFocus()) {
      // Keep playing on mouse look loss only when the player clicked back in; pause instead.
    }
    const look = input.takeLook();
    const intent = input.intent();
    accumulator += dtRaw;
    let guard = 0;
    while (accumulator >= STEP && guard < 6) {
      const place = input.takePlace();
      game.update(STEP, { look: { dx: look.dx / Math.max(1, guard + 1), dy: look.dy / Math.max(1, guard + 1) }, intent, mine: input.state.mine, place });
      checkDamage();
      accumulator -= STEP;
      guard += 1;
    }
    if (guard >= 6) accumulator = 0;
    if (game.mode === MODE_WON) {
      dom.winBreak.innerHTML = breakdownHTML(game, true);
      show(dom.win, true);
      show(dom.title, false);
      show(dom.pause, false);
      dom.hud.classList.add('on');
      input.releaseLock();
    } else if (game.mode === MODE_LOST) {
      dom.loseBreak.innerHTML = breakdownHTML(game, false);
      dom.loseTitle.textContent = game.lossReason === 'dusk' ? 'ISLAND CRUMBLED' : 'THE FORGE FELL';
      dom.loseWhy.textContent = game.lossReason === 'dusk' ? 'DUSK TOOK THE SKY' : game.lossReason === 'lava' ? 'EMBER LAVA BURNED THE LAST HEART' : 'THE VOID TOOK THE LAST HEART';
      show(dom.lose, true);
      input.releaseLock();
    } else if (game.mode === MODE_PAUSED) {
      show(dom.pause, true);
    }
    refreshHud();
  } else if (game.mode === MODE_TITLE) {
    // A slow orbit of the quarry behind the title.
    titleAngle += dtRaw * 0.12;
    const radius = 33;
    game.cam.pos = {
      x: 32 + Math.sin(titleAngle) * radius,
      y: 27 + Math.sin(titleAngle * 0.7) * 2.2,
      z: 32 + Math.cos(titleAngle) * radius,
    };
    game.cam.yaw = titleAngle + Math.PI;
    game.cam.pitch = -0.34;
    renderer.setDaylight(game.timeLeft / DAY_SECONDS);
  } else {
    renderer.setDaylight(game.timeLeft / DAY_SECONDS);
  }

  renderer.syncPickups(game.pickups);
  renderer.update(dtRaw, now / 1000);
  renderer.render(game.cam);
}

function runShot(name) {
  stageShot(name, game, renderer, audio);
  refreshHud();
  setScreen(game.mode);
  if (game.mode === MODE_WON) {
    dom.winBreak.innerHTML = breakdownHTML(game, true);
    show(dom.win, true);
  }
  if (game.mode === MODE_LOST) {
    dom.loseBreak.innerHTML = breakdownHTML(game, false);
    show(dom.lose, true);
  }
  let painted = 0;
  function paint() {
    renderer.render(game.cam);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

if (shot) {
  runShot(shot);
} else {
  setScreen(MODE_TITLE);
  refreshHud();
  requestAnimationFrame(frame);
}
