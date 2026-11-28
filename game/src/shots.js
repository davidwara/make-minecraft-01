// Screenshot scenes for ?shot=start|play|sky|end. Each one resets the real world from the seed,
// fills the sky island to a known count, places the player and camera, and leaves a few blocks in
// flight so the twist is visible in a single still. No scene edits pixels; it stages the live game.
import { B, DAY_SECONDS, ISLAND, SKY, WORLD } from './config.js';
import { MODE_LOST, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

function aimCamera(game) {
  const eye = game.player.eye();
  game.cam.pos = { x: eye.x, y: eye.y, z: eye.z };
  game.cam.yaw = game.player.body.yaw;
  game.cam.pitch = game.player.body.pitch;
}

/** Put a loose arc in the air without changing game counters. */
function showArc(renderer, game, offset, progress, color) {
  const slot = game.slots[game.filled.size + offset] ?? game.slots[0];
  const from = { x: 32.5 + offset * 2, y: 9 + offset * 0.6, z: 26.5 - offset * 1.5 };
  const to = { x: slot.x + 0.5, y: slot.y + 0.5, z: slot.z + 0.5 };
  renderer.launchBlock(from, to, color, 1.4, null);
  renderer.update(progress, 0);
}

export function stageShot(name, game, renderer) {
  game.reset();
  game.audio?.ensure?.();

  if (name === 'start') {
    game.seedIsland(54);
    game.timeLeft = DAY_SECONDS * 0.82;
    game.mode = MODE_TITLE;
    game.cam.pos = { x: 33.5, y: 32.5, z: 68 };
    game.cam.yaw = 0.04;
    game.cam.pitch = -0.04;
    game.gems = 2;
    game.pack = 9;
    game.shards = 1;
    renderer.setDaylight(0.78);
    showArc(renderer, game, 0, 0.55, '#e4f7ee');
    showArc(renderer, game, 1, 0.3, '#83b455');
    renderer.burst({ x: 33, y: 24, z: 32 }, '#a8f0d8', 18, 3);
    return;
  }

  if (name === 'play') {
    game.seedIsland(64);
    game.mode = MODE_PLAY;
    game.player.spawn(32.5, 55.5);
    game.player.body.yaw = 0;
    game.player.body.pitch = 0.2;
    game.timeLeft = DAY_SECONDS * 0.62;
    game.gems = 3;
    game.shards = 2;
    game.wispsDown = 1;
    game.pack = 8;
    game.toast = 'SKY ISLAND 58 / 120';
    game.toastTime = 3;
    aimCamera(game);
    const hit = game.world.raycast(game.player.eye(), game.player.forward(), 5.6);
    game.aim = hit.hit ? hit : null;
    renderer.setHighlight(hit.hit ? hit : null);
    game.crack = 0.58;
    game.mineKey = hit.hit ? `${hit.x},${hit.y},${hit.z}` : '';
    game.wisps = [
      { x: 37.5, y: 26.2, z: 28.4, phase: 1.2, alive: true, pickClock: 5 },
      { x: 25.2, y: 28.4, z: 34.8, phase: 3.4, alive: true, pickClock: 6 },
    ];
    renderer.syncWisps(game.wisps, []);
    game.pickups.push({ x: 34.5, y: 17.9, z: 45.5, bob: 1 });
    game.pickups.push({ x: 28.5, y: 18.05, z: 43.2, bob: 3 });
    renderer.syncPickups(game.pickups);
    renderer.setDaylight(0.62);
    showArc(renderer, game, 0, 0.42, '#e4f7ee');
    showArc(renderer, game, 2, 0.2, '#f2a63a');
    showArc(renderer, game, 4, 0.6, '#83b455');
    return;
  }

  if (name === 'sky') {
    game.seedIsland(104);
    game.mode = MODE_PLAY;
    game.player.body.x = 32.5;
    game.player.body.z = 36.6;
    game.player.body.y = 25.02;
    game.player.body.onGround = true;
    game.player.body.yaw = 0;
    game.player.body.pitch = -0.46;
    game.timeLeft = DAY_SECONDS * 0.44;
    game.gems = 5;
    game.shards = 7;
    game.wispsDown = 2;
    game.pack = 4;
    game.toast = 'SKY SHARDS +15';
    game.toastTime = 3;
    game.wisps = [{ x: 36.6, y: 28.6, z: 30.1, phase: 2.1, alive: true, pickClock: 4 }];
    renderer.syncWisps(game.wisps, []);
    aimCamera(game);
    renderer.setHighlight(null);
    renderer.setDaylight(0.44);
    renderer.burst({ x: 33.2, y: 25.2, z: 31.2 }, '#a8f0d8', 16, 3);
    return;
  }

  if (name === 'end') {
    game.seedIsland(ISLAND.target);
    game.mode = MODE_WON;
    game.timeLeft = DAY_SECONDS * 0.3;
    game.gems = 5;
    game.shards = 4;
    game.wispsDown = 3;
    game.pack = 6;
    game.cam.pos = { x: 43.5, y: 27.5, z: 55.5 };
    game.cam.yaw = 0.4;
    game.cam.pitch = 0.02;
    renderer.setDaylight(0.3);
    renderer.burst({ x: 32, y: 26, z: 32 }, '#ffd27a', 26, 5);
    return;
  }

  // Unknown shot name: a plain title.
  game.mode = MODE_TITLE;
}
