// The player body: a 3D box that walks, sprints and jumps through the voxel grid. Collision is
// resolved per axis against the solid cells the box overlaps, with a small step-up so one-block
// sky-stone stairs are walkable. The camera rides at eye height.
import { PLAYER } from './config.js';

const EPS = 1e-4;

export function createPlayer(world) {
  const body = {
    x: PLAYER.spawn.x,
    y: 0,
    z: PLAYER.spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    onGround: false,
    yaw: 0,
    pitch: 0,
  };

  function spawn(x = PLAYER.spawn.x, z = PLAYER.spawn.z) {
    const top = world.topAt(Math.floor(x), Math.floor(z));
    body.x = x;
    body.z = z;
    body.y = top + 1.02;
    body.vx = 0;
    body.vy = 0;
    body.vz = 0;
    body.onGround = true;
    body.yaw = Math.PI;
    body.pitch = -0.12;
  }

  function overlaps(x, y, z) {
    const hw = PLAYER.width / 2;
    const x0 = Math.floor(x - hw + EPS);
    const x1 = Math.floor(x + hw - EPS);
    const y0 = Math.floor(y + EPS);
    const y1 = Math.floor(y + PLAYER.height - EPS);
    const z0 = Math.floor(z - hw + EPS);
    const z1 = Math.floor(z + hw - EPS);
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cz = z0; cz <= z1; cz += 1) {
        for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy, cz)) return true;
      }
    }
    return false;
  }

  /** Walk with an intent vector in world space plus a jump flag; returns nothing. */
  function update(dt, intent) {
    const speed = intent.sprint ? PLAYER.sprint : PLAYER.speed;
    const len = Math.hypot(intent.fx, intent.fz) || 1;
    const tx = (intent.fx / len) * speed * (intent.fx || intent.fz ? 1 : 0);
    const tz = (intent.fz / len) * speed * (intent.fx || intent.fz ? 1 : 0);
    const accel = body.onGround ? 16 : 6;
    body.vx += (tx - body.vx) * Math.min(1, accel * dt);
    body.vz += (tz - body.vz) * Math.min(1, accel * dt);

    if (intent.jump && body.onGround) {
      body.vy = PLAYER.jump;
      body.onGround = false;
    }
    body.vy = Math.max(body.vy - PLAYER.gravity * dt, -34);

    // Horizontal, one axis at a time, with a single-block step-up.
    const tryAxis = (axis, amount) => {
      if (!amount) return;
      const nx = body.x + (axis === 'x' ? amount : 0);
      const nz = body.z + (axis === 'z' ? amount : 0);
      if (!overlaps(nx, body.y, nz)) {
        body[axis] = axis === 'x' ? nx : body[axis];
        body.z = axis === 'z' ? nz : body.z;
        return;
      }
      if (body.onGround && !overlaps(nx, body.y + 1.02, nz)) {
        body[axis] = nx;
        body.z = axis === 'z' ? nz : body.z;
        body.y += 1.02;
        return;
      }
      body[axis === 'x' ? 'vx' : 'vz'] = 0;
    };
    tryAxis('x', body.vx * dt);
    tryAxis('z', body.vz * dt);

    // Vertical.
    body.onGround = false;
    const ny = body.y + body.vy * dt;
    if (!overlaps(body.x, ny, body.z)) {
      body.y = ny;
    } else {
      if (body.vy < 0) {
        body.y = Math.floor(ny) + 1;
        body.onGround = true;
      } else {
        body.y = Math.floor(ny + PLAYER.height) - PLAYER.height - EPS;
      }
      body.vy = 0;
    }
    if (body.y < -6) body.y = -6;
  }

  /** Eye position and forward ray for mining/aiming. */
  function eye() {
    return { x: body.x, y: body.y + PLAYER.eye, z: body.z };
  }

  function forward() {
    const cp = Math.cos(body.pitch);
    return {
      x: -Math.sin(body.yaw) * cp,
      y: Math.sin(body.pitch),
      z: -Math.cos(body.yaw) * cp,
    };
  }

  return { body, spawn, update, overlaps, eye, forward };
}
