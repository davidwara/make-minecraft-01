// UPDRAFT game loop: mining launches blocks onto the sky island, wisps gnaw it
// back down, and the day timer keeps the run honest.

import {
  ISLAND, PLAYER, DAY_SECONDS, SCORE, PACK_START, BLOCKS, LAUNCH_TIME,
  AIR, SKYSTONE, LAVA, BEST_KEY, QUARRY, LAVA_LEVEL,
} from './config.js';
import { World } from './world.js';
import { Player } from './player.js';

// three.min.js is loaded as a classic script before this module runs.
const THREE = window.THREE;

const FLY_GEO = new THREE.BoxGeometry(1, 1, 1);
const SHARD_GEO = new THREE.OctahedronGeometry(0.34, 0);
const WISP_GEO = new THREE.IcosahedronGeometry(0.55, 0);
const PART_GEO = new THREE.BoxGeometry(0.22, 0.22, 0.22);

export class Game {
  constructor({ renderer, ui, audio, seed = 7 }) {
    this.renderer = renderer;
    this.ui = ui;
    this.audio = audio;
    this.seed = seed;

    this.state = 'start';
    this.score = 0;
    this.timeLeft = DAY_SECONDS;
    this.hearts = PLAYER.hearts;
    this.pack = PACK_START;
    this.islandCount = 0;
    this.mined = 0;
    this.invuln = 0;
    this.wispTimer = 18;
    this.shardCounter = 0;
    this.flights = [];
    this.particles = [];
    this.pickups = [];
    this.wisps = [];
    this.time = 0;
    this.shotMode = false;
    this.best = 0;

    this.mats = new Map();
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = PLAYER.reach;

    try {
      this.best = Number(localStorage.getItem(BEST_KEY) || 0) || 0;
    } catch (e) {
      this.best = 0;
    }

    this.spawn = { x: 32.5, z: 44.5 };
    this.shotPose = null;
    this.world = new World(seed);
    this.player = new Player(this.spawn.x, 0, this.spawn.z);
    this.player.y = this.world.surfaceHeight(32, 44) + 1;
    this.player.pitch = 0.24;

    this.renderer.rebuildTerrain(this.world);
    this.world.growIsland(ISLAND.starter, SKYSTONE);
    for (const cell of this.world.islandOrder) cell.pop = 1;
    this.islandCount = this.world.islandCount;
    this.renderer.rebuildIsland(this.world);

    this.ui.update(this.hudState());
  }

  material(color) {
    if (!this.mats.has(color)) {
      this.mats.set(color, new THREE.MeshLambertMaterial({ color }));
    }
    return this.mats.get(color);
  }

  hudState() {
    return {
      score: this.score,
      island: this.islandCount,
      goal: ISLAND.goal,
      timeLeft: this.timeLeft,
      hearts: this.hearts,
      pack: this.pack,
      wisps: this.wisps.length,
      best: Math.max(this.best, this.score),
    };
  }

  /* --------------------------------------------------------------- lifecycle */

  beginPlay({ announce = true } = {}) {
    this.state = 'play';
    this.score = 0;
    this.timeLeft = DAY_SECONDS;
    this.hearts = PLAYER.hearts;
    this.pack = PACK_START;
    this.invuln = 0;
    this.wispTimer = 20;
    this.mined = 0;
    this.shardCounter = 0;
    this.player.reset();
    this.player.pitch = 0.18;
    this.clearEntities();
    this.ui.setScreen('none');
    this.ui.update(this.hudState());
    if (announce) {
      this.ui.toast('Mine the quarry — every block flies up to your island');
      this.audio.ensure();
    }
  }

  restart() {
    this.world = new World(this.seed);
    this.renderer.rebuildTerrain(this.world);
    this.world.growIsland(ISLAND.starter, SKYSTONE);
    for (const cell of this.world.islandOrder) cell.pop = 1;
    this.islandCount = this.world.islandCount;
    this.renderer.rebuildIsland(this.world);
    this.beginPlay();
  }

  clearEntities() {
    for (const f of this.flights) this.renderer.scene.remove(f.mesh);
    for (const p of this.particles) this.renderer.scene.remove(p.mesh);
    for (const p of this.pickups) this.renderer.scene.remove(p.mesh);
    for (const w of this.wisps) this.renderer.scene.remove(w.mesh);
    this.flights = [];
    this.particles = [];
    this.pickups = [];
    this.wisps = [];
  }

  finish(win) {
    if (this.state !== 'play') return;
    this.state = win ? 'win' : 'lose';
    this.ui.setScreen('end');
    this.ui.setEnd({
      win,
      score: this.score,
      island: this.islandCount,
      goal: ISLAND.goal,
      timeLeft: this.timeLeft,
      best: Math.max(this.best, this.score),
      reason: win ? 'island complete' : 'the day ran out',
    });
    if (this.score > this.best) {
      this.best = this.score;
      try {
        localStorage.setItem(BEST_KEY, String(this.best));
      } catch (e) { /* storage can be blocked; the run still counts */ }
    }
    if (win) this.audio.win();
    else this.audio.lose();
  }

  /* ------------------------------------------------------------------ mining */

  mine() {
    if (this.state !== 'play') return;
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.renderer.camera);
    const hit = this.renderer.pick(this.raycaster, this.world);
    if (!hit) return;

    if (hit.island) {
      this.ui.toast('Sky-stone is already yours');
      return;
    }

    const type = this.world.get(hit.x, hit.y, hit.z);
    const def = BLOCKS[type];
    if (!def || !def.mineable) return;

    this.world.set(hit.x, hit.y, hit.z, AIR);
    this.launch(hit, type);
    this.audio.mine(type);
    this.mined++;

    if (def.gem) {
      this.score += SCORE.gem;
      this.audio.gem();
      this.burst(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, def.color, 10);
      this.ui.toast(`${def.name} gem  +${SCORE.gem}`);
    }
  }

  launch(from, type) {
    const added = this.world.growIsland(1, SKYSTONE);
    const target = added[0];
    const def = BLOCKS[type] || BLOCKS[SKYSTONE];
    this.audio.launch();

    if (!target) {
      this.score += SCORE.island;
      this.burst(from.x + 0.5, from.y + 0.5, from.z + 0.5, def.color, 6);
      return;
    }
    target.pop = 0.01;
    this.islandCount = this.world.islandCount;
    this.score += SCORE.island;

    const mesh = new THREE.Mesh(FLY_GEO, this.material(def.color));
    mesh.scale.setScalar(0.86);
    mesh.position.set(from.x + 0.5, from.y + 0.5, from.z + 0.5);
    this.renderer.scene.add(mesh);

    this.flights.push({
      mesh,
      from: { x: from.x + 0.5, y: from.y + 0.5, z: from.z + 0.5 },
      to: { x: target.x + 0.5, y: target.y + 0.5, z: target.z + 0.5 },
      t: 0,
      dur: LAUNCH_TIME,
      target,
      color: def.color,
    });

    this.shardCounter++;
    if (this.shardCounter % ISLAND.shardEvery === 0) this.spawnShard(from);

    if (this.islandCount >= ISLAND.goal) this.finish(true);
    this.ui.update(this.hudState());
  }

  place() {
    if (this.state !== 'play') return;
    if (this.pack <= 0) {
      this.ui.toast('No sky-stone in the pack');
      return;
    }
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.renderer.camera);
    const hit = this.renderer.pick(this.raycaster, this.world);
    if (!hit) return;

    const tx = hit.x + Math.round(hit.nx);
    const ty = hit.y + Math.round(hit.ny);
    const tz = hit.z + Math.round(hit.nz);
    if (!this.world.inside(tx, ty, tz)) return;
    if (this.world.get(tx, ty, tz) !== AIR && !hit.island) return;
    if (this.world.islandSolid(tx, ty, tz) && hit.island) {
      // Placing outward from the island is fine; stacking into it is not.
      if (this.world.islandSolid(tx, ty, tz)) return;
    }

    const px = this.player.x;
    const pz = this.player.z;
    const py = this.player.y;
    const overlap =
      tx < px + this.player.half && tx + 1 > px - this.player.half &&
      tz < pz + this.player.half && tz + 1 > pz - this.player.half &&
      ty < py + this.player.height && ty + 1 > py;
    if (overlap) return;

    this.world.set(tx, ty, tz, SKYSTONE);
    this.pack--;
    this.audio.place();
    this.burst(tx + 0.5, ty + 0.5, tz + 0.5, '#c3d4e6', 5);
    this.ui.update(this.hudState());
  }

  /* ----------------------------------------------------------------- shards */

  spawnShard(near) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 3 + Math.random() * 4;
    let x = Math.round(near.x + Math.cos(angle) * dist);
    let z = Math.round(near.z + Math.sin(angle) * dist);
    x = Math.max(3, Math.min(this.world.size - 4, x));
    z = Math.max(3, Math.min(this.world.size - 4, z));
    const y = this.world.surfaceHeight(x, z) + 1;
    if (this.world.get(x, y, z) === LAVA) return;

    const mesh = new THREE.Mesh(
      SHARD_GEO,
      new THREE.MeshLambertMaterial({ color: '#8fe8ff', emissive: '#2b6f8c' }),
    );
    mesh.position.set(x + 0.5, y + 0.7, z + 0.5);
    this.renderer.scene.add(mesh);
    this.pickups.push({ mesh, x: x + 0.5, y: y + 0.7, z: z + 0.5, kind: 'shard', spin: Math.random() * 6 });
  }

  /* ------------------------------------------------------------------ wisps */

  spawnWisp() {
    const cell = this.world.islandTopPoint();
    const angle = Math.random() * Math.PI * 2;
    const mesh = new THREE.Mesh(
      WISP_GEO,
      new THREE.MeshLambertMaterial({ color: '#f5f0ff', emissive: '#8b6bd8' }),
    );
    const start = {
      x: cell.x + 0.5 + Math.cos(angle) * 13,
      y: cell.y + 4 + Math.random() * 3,
      z: cell.z + 0.5 + Math.sin(angle) * 13,
    };
    mesh.position.set(start.x, start.y, start.z);
    this.renderer.scene.add(mesh);
    this.wisps.push({
      mesh,
      x: start.x,
      y: start.y,
      z: start.z,
      phase: Math.random() * 6,
      speed: 1.6 + Math.random() * 0.8,
      state: 'approach',
      life: 0,
    });
    this.audio.wisp();
    this.ui.toast('A wisp is coming for your island');
  }

  dispelWisp(wisp) {
    this.score += SCORE.wisp;
    this.burst(wisp.x, wisp.y, wisp.z, '#c7b3ff', 14);
    this.renderer.scene.remove(wisp.mesh);
    this.wisps = this.wisps.filter((w) => w !== wisp);
    this.audio.pickup();
    this.ui.toast(`wisp dispelled  +${SCORE.wisp}`);
    this.ui.update(this.hudState());
  }

  tryDispel() {
    if (this.state !== 'play' || !this.wisps.length) return false;
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.renderer.camera);
    this.raycaster.far = PLAYER.reach + 6;
    const meshes = this.wisps.map((w) => w.mesh);
    const hits = this.raycaster.intersectObjects(meshes, false);
    this.raycaster.far = PLAYER.reach;
    if (!hits.length) return false;
    const wisp = this.wisps.find((w) => w.mesh === hits[0].object);
    if (wisp) this.dispelWisp(wisp);
    return true;
  }

  /* -------------------------------------------------------------- particles */

  burst(x, y, z, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(PART_GEO, this.material(color));
      mesh.position.set(x, y, z);
      this.renderer.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const up = 1.5 + Math.random() * 3.2;
      this.particles.push({
        mesh,
        vx: Math.cos(a) * (1 + Math.random() * 2.5),
        vy: up,
        vz: Math.sin(a) * (1 + Math.random() * 2.5),
        life: 0.5 + Math.random() * 0.4,
      });
    }
    if (this.particles.length > 220) {
      const drop = this.particles.splice(0, this.particles.length - 220);
      for (const p of drop) this.renderer.scene.remove(p.mesh);
    }
  }

  /* ----------------------------------------------------------------- update */

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    this.invuln = Math.max(0, this.invuln - dt);

    this.updateFlights(dt);
    this.updateParticles(dt);
    this.updateIslandPop(dt);
    this.updatePickups(dt);

    if (this.state === 'play') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);

      const hit = this.player.update(dt, this.inputControls || {}, (x, y, z) => this.world.isSolid(x, y, z));
      if (hit === 'void') this.damage('void');

      if (this.player.touchingLava((x, y, z) => this.world.isLava(x, y, z))) {
        this.damage('lava');
      }

      this.wispTimer -= dt;
      if (this.wispTimer <= 0 && this.wisps.length < 3) {
        this.spawnWisp();
        this.wispTimer = 14 + Math.random() * 8;
      }
      this.updateWisps(dt);

      if (this.timeLeft <= 0) this.finish(false);
      this.ui.update(this.hudState());
      this.renderer.updateCamera(this.player);
      this.updateDaylight();
    } else if (this.state === 'start') {
      if (this.shotPose) this.renderer.setCameraPose(this.shotPose.pos, this.shotPose.look);
      else this.orbitCamera(40, 26, 0.11);
      this.updateWisps(dt * 0.4, true);
    } else {
      if (this.shotPose) this.renderer.setCameraPose(this.shotPose.pos, this.shotPose.look);
      else this.orbitCamera(26, 32, 0.16);
    }

    this.renderer.animate(this.time, dt);
  }

  updateFlights(dt) {
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const f = this.flights[i];
      f.t += dt / f.dur;
      const t = Math.min(1, f.t);
      const ease = t * t * (3 - 2 * t);
      const arc = Math.sin(Math.PI * ease) * 7.5;
      f.mesh.position.set(
        f.from.x + (f.to.x - f.from.x) * ease,
        f.from.y + (f.to.y - f.from.y) * ease + arc,
        f.from.z + (f.to.z - f.from.z) * ease,
      );
      f.mesh.rotation.set(ease * 5, ease * 4, ease * 3);
      f.mesh.scale.setScalar(0.86 - ease * 0.12);
      if (t >= 1) {
        this.renderer.scene.remove(f.mesh);
        f.target.pop = 0.2;
        this.audio.land();
        this.burst(f.to.x, f.to.y, f.to.z, f.color, 4);
        this.flights.splice(i, 1);
        this.ui.update(this.hudState());
      }
    }
  }

  updateIslandPop(dt) {
    let moving = false;
    for (const cell of this.world.islandOrder) {
      if (cell.pop === undefined) cell.pop = 1;
      if (cell.pop < 1) {
        cell.pop = Math.min(1, cell.pop + dt * 6);
        moving = true;
      }
    }
    if (moving || this.islandDirty) {
      this.renderer.rebuildIsland(this.world);
      this.islandDirty = false;
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.renderer.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 12 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 6;
      p.mesh.rotation.y += dt * 4;
      p.mesh.scale.setScalar(Math.max(0.15, Math.min(1, p.life * 2.4)));
    }
  }

  updatePickups(dt) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.spin += dt * 2.2;
      p.mesh.rotation.y = p.spin;
      p.mesh.rotation.x = p.spin * 0.5;
      p.mesh.position.y = p.y + Math.sin(this.time * 2.4 + p.spin) * 0.18;
      if (this.state !== 'play') continue;
      const dx = p.mesh.position.x - this.player.x;
      const dz = p.mesh.position.z - this.player.z;
      const dy = p.mesh.position.y - (this.player.y + 0.8);
      if (dx * dx + dy * dy + dz * dz < 1.6) {
        this.pack += 2;
        this.score += SCORE.shard;
        this.audio.pickup();
        this.burst(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, '#8fe8ff', 8);
        this.ui.toast(`shard  +2 sky-stone  +${SCORE.shard}`);
        this.renderer.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
        this.ui.update(this.hudState());
      }
    }
  }

  updateWisps(dt, ambient = false) {
    const cell = this.world.islandTopPoint();
    for (let i = this.wisps.length - 1; i >= 0; i--) {
      const w = this.wisps[i];
      w.life += dt;
      w.phase += dt * 3;
      if (w.state === 'approach') {
        const dx = cell.x + 0.5 - w.x;
        const dy = cell.y + 0.5 - w.y;
        const dz = cell.z + 0.5 - w.z;
        const len = Math.hypot(dx, dy, dz) || 1;
        w.x += (dx / len) * w.speed * dt;
        w.y += (dy / len) * w.speed * dt + Math.sin(w.phase) * dt * 0.6;
        w.z += (dz / len) * w.speed * dt;
        if (len < 2.2) {
          const taken = this.world.knockIslandBlock();
          if (taken) {
            this.islandCount = this.world.islandCount;
            this.islandDirty = true;
            this.burst(taken.x + 0.5, taken.y + 0.5, taken.z + 0.5, '#c3d4e6', 10);
            this.ui.toast('A wisp tore a block loose');
            this.ui.update(this.hudState());
          }
          w.state = 'flee';
          this.audio.wisp();
          this.spawnShard(cell);
        }
      } else {
        w.y += dt * 3.2;
        w.x += Math.sin(w.phase) * dt * 1.4;
        if (w.y > cell.y + 16) w.state = 'done';
      }
      w.mesh.position.set(w.x, w.y, w.z);
      w.mesh.rotation.y += dt * 1.6;
      w.mesh.rotation.z += dt * 0.9;
      if (w.state === 'done' || (ambient && w.life > 9)) {
        this.renderer.scene.remove(w.mesh);
        this.wisps.splice(i, 1);
      }
    }
  }

  damage(reason) {
    if (this.invuln > 0) return;
    this.invuln = 1.4;
    this.hearts = Math.max(0, this.hearts - 1);
    this.audio.hurt();
    this.burst(this.player.x, this.player.y + 1, this.player.z, '#e7708a', 12);
    if (reason === 'lava') {
      this.ui.toast('Lava!  back to the rim');
      this.player.teleport(this.spawn.x, this.world.surfaceHeight(32, 44) + 1, this.spawn.z);
    } else {
      this.ui.toast('You fell through the quarry');
      this.player.teleport(this.spawn.x, this.world.surfaceHeight(32, 44) + 1, this.spawn.z);
    }
    this.ui.update(this.hudState());
    if (this.hearts <= 0) this.finish(false);
  }

  updateDaylight() {
    const dusk = Math.min(1, Math.max(0, (this.timeLeft - 40) / 60));
    const sun = this.renderer.sun;
    sun.intensity = 0.55 + dusk * 0.95;
    sun.color.setHSL(0.09, 0.55 * (1 - dusk) + 0.12, 0.55 + dusk * 0.2);
    const fog = this.renderer.scene.fog;
    if (fog) {
      const sky = new THREE.Color('#a9d8e4');
      const warm = new THREE.Color('#f0a06a');
      fog.color.copy(sky).lerp(warm, 1 - dusk);
      this.renderer.scene.background.copy(fog.color);
    }
  }

  orbitCamera(radius, height, speed) {
    const a = this.time * speed;
    const cx = ISLAND.cx + 0.5;
    const cz = ISLAND.cz + 0.5;
    const pos = {
      x: cx + Math.cos(a) * radius,
      y: height + Math.sin(a * 0.7) * 2.5,
      z: cz + Math.sin(a) * radius,
    };
    const look = { x: cx, y: ISLAND.cy - 1, z: cz };
    this.renderer.setCameraPose(pos, look);
  }

  /* ------------------------------------------------------------------ shots */

  applyShot(name) {
    this.shotMode = true;
    if (name === 'start') {
      this.state = 'start';
      this.growForShot(34);
      this.score = 240;
      this.timeLeft = 196;
      this.pack = 9;
      this.ui.setScreen('start');
      this.ui.update(this.hudState());
      this.shotPose = {
        pos: { x: 20, y: 27, z: 65 },
        look: { x: 32.5, y: 31.5, z: 32 },
      };
    } else if (name === 'play') {
      this.beginPlay({ announce: false });
      this.growForShot(46);
      this.score = 520;
      this.timeLeft = 158;
      this.pack = 7;
      this.player.teleport(32.5, this.world.surfaceHeight(32, 51) + 1, 51.5);
      this.player.yaw = 0;
      this.player.pitch = 0.09;
      this.renderer.updateCamera(this.player);
      this.ui.setScreen('none');
      this.ui.update(this.hudState());
      this.ui.toast('amber gem  +25');
    } else if (name === 'sky') {
      this.beginPlay({ announce: false });
      this.growForShot(96);
      this.score = 1120;
      this.timeLeft = 88;
      this.hearts = 2;
      this.pack = 3;
      this.player.teleport(46.5, 25.5, 50.5);
      this.player.yaw = 0.62;
      this.player.pitch = 0.3;
      this.renderer.updateCamera(this.player);
      this.ui.setScreen('none');
      this.ui.update(this.hudState());
      this.ui.toast('island at 96 / 120 sky-stone');
    } else if (name === 'end') {
      this.beginPlay({ announce: false });
      this.growForShot(ISLAND.goal);
      this.score = 1980;
      this.timeLeft = 42;
      this.state = 'win';
      this.ui.setScreen('end');
      this.ui.setEnd({
        win: true,
        score: this.score,
        island: this.islandCount,
        goal: ISLAND.goal,
        timeLeft: this.timeLeft,
        best: Math.max(this.best, this.score),
        reason: 'island complete',
      });
      this.ui.update(this.hudState());
      this.shotPose = {
        pos: { x: 56, y: 24, z: 62 },
        look: { x: 30, y: 31, z: 31 },
      };
    }
  }

  growForShot(count) {
    const need = count - this.world.islandCount;
    if (need > 0) {
      this.world.growIsland(need, SKYSTONE);
      this.islandCount = this.world.islandCount;
    }
    for (const cell of this.world.islandOrder) {
      if (cell.pop === undefined) cell.pop = 1;
      cell.pop = 1;
    }
    this.islandDirty = true;
    this.renderer.rebuildIsland(this.world);
  }

  render() {
    this.renderer.render();
  }
}
