// The run: the quarry and the player, the sky island's ordered slots, the pack of sky-stone, gems,
// shards, wisps, hearts and the dusk clock. Mining never fills the pack: the block is cut from the
// ground and sent arcing up to the next free island slot, where it locks in and rebuilds that slice
// of the world. The island is the scoreboard and the clock is the pressure.
import {
  B, BLOCKS, DAY_SECONDS, HEARTS, ISLAND, MINE_SECONDS, SCORE, START_PACK, WISP, WORLD,
} from './config.js';
import { createPlayer } from './player.js';
import { createWorld, islandSlots } from './world.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

export function createGame(seed, renderer, audio) {
  const world = createWorld(seed);
  const player = createPlayer(world);
  const slots = islandSlots();
  const cam = { pos: { x: 0, y: 0, z: 0 }, yaw: Math.PI, pitch: -0.12 };

  const game = {
    world, player, slots, cam,
    mode: MODE_TITLE,
    timeLeft: DAY_SECONDS,
    elapsed: 0,
    filled: new Set(),
    pack: START_PACK,
    gems: 0,
    shards: 0,
    wispsDown: 0,
    hearts: HEARTS,
    invuln: 0,
    shardClock: 0,
    toast: '',
    toastTime: 0,
    aim: null,
    crack: 0,
    wisps: [],
    pickups: [],
    reserved: new Set(),
    launchesInFlight: 0,
    spawnedWisps: 0,
    wispClock: 0,
    mineKey: '',
    lossReason: 'dusk',
    stats: { mined: 0, placed: 0, launches: 0 },
  };

  function score() {
    return game.filled.size * SCORE.block + game.gems * SCORE.gem + game.shards * SCORE.shard + game.wispsDown * SCORE.wisp;
  }

  function say(text, seconds = 2.6) {
    game.toast = text;
    game.toastTime = seconds;
  }

  function rebuildAround(x, z) {
    renderer.flushDirty(world);
    void x; void z;
  }

  function setSlot(index, on) {
    const slot = slots[index];
    if (!slot) return false;
    if (on) {
      game.filled.add(index);
      world.set(slot.x, slot.y, slot.z, B.SKY);
    } else {
      game.filled.delete(index);
      world.set(slot.x, slot.y, slot.z, B.AIR);
    }
    return true;
  }

  /** The island grows one block: called when a launched block reaches its slot. */
  function lockBlock(index, color) {
    if (game.filled.has(index)) return;
    setSlot(index, true);
    game.launchesInFlight = Math.max(0, game.launchesInFlight - 1);
    if (renderer) {
      const slot = slots[index];
      renderer.burst({ x: slot.x + 0.5, y: slot.y + 0.5, z: slot.z + 0.5 }, color, 8, 2.6);
      rebuildAround(slot.x, slot.z);
    }
    if (audio) audio.arrive();
    if (game.filled.size >= ISLAND.target && game.mode === MODE_PLAY) {
      game.mode = MODE_WON;
      if (audio) audio.win();
    } else if (game.filled.size === ISLAND.target - 10) {
      say('TEN BLOCKS TO GO');
    }
  }

  /** Fill island slots immediately, for the screenshot scenes. */
  function seedIsland(count) {
    for (let i = 0; i < Math.min(count, slots.length); i += 1) setSlot(i, true);
    game.pack = START_PACK;
    renderer.flushDirty(world);
  }

  function reset() {
    world.generate();
    renderer.buildWorld(world);
    player.spawn();
    game.mode = MODE_TITLE;
    game.timeLeft = DAY_SECONDS;
    game.elapsed = 0;
    game.filled.clear();
    game.pack = START_PACK;
    game.gems = 0;
    game.shards = 0;
    game.wispsDown = 0;
    game.hearts = HEARTS;
    game.invuln = 0;
    game.shardClock = 0;
    game.toast = '';
    game.toastTime = 0;
    game.aim = null;
    game.crack = 0;
    game.wisps.length = 0;
    game.pickups.length = 0;
    game.reserved.clear();
    game.launchesInFlight = 0;
    game.lossReason = 'dusk';
    game.spawnedWisps = 0;
    game.wispClock = 0;
    game.mineKey = '';
    game.stats = { mined: 0, placed: 0, launches: 0 };
    cam.pos = { ...player.eye() };
    cam.yaw = player.body.yaw;
    cam.pitch = player.body.pitch;
    if (renderer) renderer.setHighlight(null);
  }

  function isIslandCell(x, y, z) {
    return y >= ISLAND.cy - 2 && Math.hypot(x - ISLAND.cx, z - ISLAND.cz) <= 8;
  }

  /** Send one cut block to the island: next free slot, reserved so two arcs never share it. */
  function launchToIsland(cell, id) {
    let slotIndex = 0;
    while (slotIndex < slots.length && (game.filled.has(slotIndex) || game.reserved.has(slotIndex))) slotIndex += 1;
    if (slotIndex >= slots.length) {
      game.pack += 1;
      say('ISLAND FULL — BLOCK TO PACK');
      return;
    }
    game.reserved.add(slotIndex);
    const slot = slots[slotIndex];
    game.launchesInFlight += 1;
    game.stats.launches += 1;
    const from = { x: cell.x + 0.5, y: cell.y + 0.5, z: cell.z + 0.5 };
    const to = { x: slot.x + 0.5, y: slot.y + 0.5, z: slot.z + 0.5 };
    const color = BLOCKS[id].glow ?? BLOCKS[id].top ?? BLOCKS[id].color;
    if (audio) audio.launch();
    renderer.launchBlock(from, to, color, ISLAND.launchSeconds, () => {
      game.reserved.delete(slotIndex);
      lockBlock(slotIndex, color);
    });
  }

  /** Cut a block: gems score and sparkle, everything else simply arches up to the island. */
  function mineBlock(cell) {
    const id = world.get(cell.x, cell.y, cell.z);
    if (id === B.AIR || id === B.LAVA || id === B.DEEP) return false;
    if (isIslandCell(cell.x, cell.y, cell.z)) {
      say('THE SKY HOLDS ITS OWN');
      if (audio) audio.crack();
      return false;
    }
    world.set(cell.x, cell.y, cell.z, B.AIR);
    const def = BLOCKS[id];
    if (def.gem) {
      game.gems += 1;
      say(`${def.name.toUpperCase()} +${SCORE.gem}`);
    }
    game.stats.mined += 1;
    if (audio) audio.mine(!!def.gem);
    renderer.burst({ x: cell.x + 0.5, y: cell.y + 0.5, z: cell.z + 0.5 }, def.glow ?? def.color, 12, 3.6);
    launchToIsland(cell, id);
    return true;
  }

  /** Place a sky-stone from the pack on the face we are looking at. */
  function placeBlock() {
    if (game.pack <= 0) {
      say('PACK EMPTY — MINE TO REFILL');
      return false;
    }
    if (!game.aim) return false;
    const { x, y, z, normal } = game.aim;
    const px = x + normal[0];
    const py = y + normal[1];
    const pz = z + normal[2];
    if (px < 0 || py < 0 || pz < 0 || px >= world.size || py >= world.height || pz >= world.size) return false;
    if (world.get(px, py, pz) !== B.AIR) return false;
    if (player.overlaps(px + 0.5, py + 0.5, pz + 0.5)) return false;
    world.set(px, py, pz, B.SKY);
    game.pack -= 1;
    game.stats.placed += 1;
    if (audio) audio.place();
    renderer.burst({ x: px + 0.5, y: py + 0.5, z: pz + 0.5 }, '#cfe9df', 7, 2);
    return true;
  }

  function hurt(reason) {
    if (game.invuln > 0) return;
    game.hearts -= 1;
    game.invuln = 1.8;
    if (audio) audio.hurt();
    if (game.hearts <= 0) {
      game.mode = MODE_LOST;
      game.lossReason = reason;
      if (audio) audio.lose();
      return;
    }
    player.spawn();
    say(reason === 'void' ? 'THE VOID TOOK A HEART' : 'EMBER LAVA — A HEART LOST', 2.2);
  }

  function spawnWisp() {
    const angle = Math.random() * Math.PI * 2;
    const radius = 17 + Math.random() * 6;
    game.wisps.push({
      x: ISLAND.cx + Math.cos(angle) * radius,
      y: ISLAND.cy + 3 + Math.random() * 4,
      z: ISLAND.cz + Math.sin(angle) * radius,
      phase: Math.random() * 6.28,
      alive: true,
      pickClock: 2.5 + Math.random() * 3,
      target: null,
    });
    game.spawnedWisps += 1;
  }

  /** A wisp pries a block off the island; it drops toward the ground as a pickup. */
  function wispKnocks(wisp) {
    if (!game.filled.size) return;
    const indices = [...game.filled];
    const index = indices[Math.floor(Math.random() * indices.length)];
    const slot = slots[index];
    if (!slot) return;
    setSlot(index, false);
    renderer.flushDirty(world);
    const from = { x: slot.x + 0.5, y: slot.y + 0.5, z: slot.z + 0.5 };
    const groundY = world.topAt(slot.x, slot.z) + 1.05;
    const to = { x: from.x, y: Math.max(groundY, 1), z: from.z };
    renderer.fallBlock(from, to, '#cfe9df', 1.35, () => {
      game.pickups.push({ x: to.x, y: to.y, z: to.z, bob: Math.random() * 6 });
    });
    renderer.burst(from, '#ff9a55', 10, 2.8);
    if (audio) audio.wisp();
    say('A WISP PRIED A BLOCK LOOSE', 2);
    wisp.pickClock = WISP.pickSeconds;
  }

  /** Left click while a wisp is under the crosshair disperses it. */
  function tryDisperse() {
    const eye = player.eye();
    const dir = player.forward();
    let best = null;
    for (const wisp of game.wisps) {
      if (!wisp.alive) continue;
      const ox = wisp.x - eye.x;
      const oy = wisp.y - eye.y;
      const oz = wisp.z - eye.z;
      const t = ox * dir.x + oy * dir.y + oz * dir.z;
      if (t < 0.5 || t > 34) continue;
      const cx = ox - dir.x * t;
      const cy = oy - dir.y * t;
      const cz = oz - dir.z * t;
      if (Math.hypot(cx, cy, cz) < 1.1 && (!best || t < best.t)) best = { wisp, t };
    }
    if (!best) return false;
    best.wisp.alive = false;
    game.wisps = game.wisps.filter((w) => w !== best.wisp);
    game.wispsDown += 1;
    if (audio) audio.wisp();
    renderer.burst({ x: best.wisp.x, y: best.wisp.y, z: best.wisp.z }, '#ffb347', 16, 4);
    say(`WISP DISPERSED +${SCORE.wisp}`);
    return true;
  }

  function updateWisps(dt) {
    if (game.mode !== MODE_PLAY) return;
    game.wispClock += dt;
    if (game.wispClock > WISP.firstAt && game.wisps.length < WISP.max && game.spawnedWisps < 8) {
      game.wispClock = 0;
      if (game.elapsed > WISP.firstAt && Math.random() < 0.7) spawnWisp();
    }
    for (const wisp of game.wisps) {
      wisp.phase += dt * 2.1;
      wisp.pickClock -= dt;
      const angle = Math.atan2(wisp.z - ISLAND.cz, wisp.x - ISLAND.cx);
      const orbit = 8.5 + Math.sin(wisp.phase * 0.7) * 1.6;
      const tx = ISLAND.cx + Math.cos(angle + dt * 0.35) * orbit;
      const tz = ISLAND.cz + Math.sin(angle + dt * 0.35) * orbit;
      const ty = ISLAND.cy + 2.6 + Math.sin(wisp.phase * 1.1) * 1.1;
      wisp.x += (tx - wisp.x) * Math.min(1, WISP.speed * dt * 0.45);
      wisp.y += (ty - wisp.y) * Math.min(1, WISP.speed * dt * 0.4);
      wisp.z += (tz - wisp.z) * Math.min(1, WISP.speed * dt * 0.45);
      if (wisp.pickClock <= 0 && game.filled.size > 0) wispKnocks(wisp);
    }
  }

  function updatePickups(dt) {
    for (let i = game.pickups.length - 1; i >= 0; i -= 1) {
      const p = game.pickups[i];
      p.bob += dt * 2.4;
      if (Math.hypot(p.x - player.body.x, p.z - player.body.z) < 1.6 && Math.abs(p.y - player.body.y) < 2.4) {
        game.pack += 1;
        game.pickups.splice(i, 1);
        if (audio) audio.pick();
        renderer.burst(p, '#e4f7ee', 8, 2);
        say('SKY-STONE IN PACK');
      }
    }
  }

  /** Advances a frame of play. `controls` carries intent, look, mine and place. */
  function update(dt, controls) {
    if (game.mode !== MODE_PLAY) return;
    game.elapsed += dt;
    game.timeLeft -= dt;
    game.invuln = Math.max(0, game.invuln - dt);
    game.toastTime = Math.max(0, game.toastTime - dt);

    // Look and move.
    const look = controls.look ?? { dx: 0, dy: 0 };
    player.body.yaw -= look.dx * 0.0022;
    player.body.pitch = Math.max(-1.35, Math.min(1.35, player.body.pitch - look.dy * 0.0022));
    const yaw = player.body.yaw;
    const intent = controls.intent ?? { forward: 0, strafe: 0, jump: false, sprint: false };
    const fx = -Math.sin(yaw) * intent.forward + Math.cos(yaw) * intent.strafe;
    const fz = -Math.cos(yaw) * intent.forward - Math.sin(yaw) * intent.strafe;
    player.update(dt, { fx, fz, jump: intent.jump, sprint: intent.sprint });

    // Aim.
    const eye = player.eye();
    const dir = player.forward();
    const hit = world.raycast(eye, dir, 5.6);
    game.aim = hit.hit ? hit : null;
    renderer.setHighlight(hit.hit ? hit : null);

    // Mining holds a crack on one block; click a wisp first if one is in the way.
    const mining = controls.mine;
    if (mining) {
      if (tryDisperse()) {
        game.crack = 0;
        game.mineKey = '';
      } else if (hit.hit) {
        const key = `${hit.x},${hit.y},${hit.z}`;
        if (key !== game.mineKey) {
          game.mineKey = key;
          game.crack = 0;
        }
        game.crack += dt / MINE_SECONDS;
        if (Math.random() < 0.4) {
          const def = BLOCKS[world.get(hit.x, hit.y, hit.z)];
          renderer.burst({ x: hit.x + 0.5, y: hit.y + 0.5, z: hit.z + 0.5 }, def.glow ?? def.color ?? '#cccccc', 1, 1.4);
        }
        if (Math.random() < 0.22 && audio) audio.crack();
        if (game.crack >= 1) {
          if (mineBlock(hit)) {
            game.crack = 0;
            game.mineKey = '';
            renderer.flushDirty(world);
          } else {
            game.crack = 0;
          }
        }
      }
    } else {
      game.crack = 0;
      game.mineKey = '';
    }

    if (controls.place) placeBlock();

    // Standing on the island harvests sky shards.
    const onIsland = player.body.onGround && player.body.y > ISLAND.cy - 2.2
      && Math.hypot(player.body.x - ISLAND.cx, player.body.z - ISLAND.cz) < 8;
    if (onIsland) {
      game.shardClock += dt;
      if (game.shardClock > 1.5) {
        game.shardClock = 0;
        game.shards += 1;
        if (audio) audio.shard();
        renderer.burst({ x: player.body.x, y: player.body.y + 1.8, z: player.body.z }, '#a8f0d8', 10, 2.4);
        say(`SKY SHARD +${SCORE.shard}`);
      }
    } else {
      game.shardClock = 0;
    }

    // Hazards.
    const feet = world.get(Math.floor(player.body.x), Math.floor(player.body.y + 0.2), Math.floor(player.body.z));
    if (feet === B.LAVA) hurt('lava');
    if (player.body.y < 0.2) hurt('void');

    updateWisps(dt);
    updatePickups(dt);
    renderer.syncWisps(game.wisps, []);
    renderer.update(dt, game.elapsed);

    if (game.timeLeft <= 0 && game.filled.size < ISLAND.target) {
      game.timeLeft = 0;
      game.mode = MODE_LOST;
      game.lossReason = 'dusk';
      renderer.syncWisps(game.wisps, []);
      if (audio) audio.lose();
      return;
    }
    if (game.timeLeft < 0) game.timeLeft = 0;

    cam.pos = eye;
    cam.yaw = player.body.yaw;
    cam.pitch = player.body.pitch;
  }

  function startPlaying() {
    game.mode = MODE_PLAY;
    game.timeLeft = DAY_SECONDS;
    game.elapsed = 0;
  }

  Object.assign(game, {
    score, reset, update, startPlaying, seedIsland, mineBlock, placeBlock, hurt, say,
    get filledCount() { return game.filled.size; },
  });
  reset();
  return game;
}

