// The player: a small AABB body that walks, jumps and falls through the voxel
// quarry, with the camera riding at eye height.

import { PLAYER } from './config.js';

const EPS = 0.001;

export class Player {
  constructor(x, y, z) {
    this.spawn = { x, y, z };
    this.x = x;
    this.y = y;
    this.z = z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.half = PLAYER.width / 2;
    this.height = PLAYER.height;
    this.onGround = false;
    this.yaw = 0;
    this.pitch = 0;
    this.walkTime = 0;
    this.bob = 0;
  }

  reset() {
    this.x = this.spawn.x;
    this.y = this.spawn.y;
    this.z = this.spawn.z;
    this.vx = this.vy = this.vz = 0;
    this.yaw = 0;
    this.pitch = -0.1;
    this.onGround = false;
  }

  teleport(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.vx = this.vy = this.vz = 0;
    this.onGround = false;
  }

  collides(isSolid) {
    const minX = Math.floor(this.x - this.half + EPS);
    const maxX = Math.floor(this.x + this.half - EPS);
    const minY = Math.floor(this.y + EPS);
    const maxY = Math.floor(this.y + this.height - EPS);
    const minZ = Math.floor(this.z - this.half + EPS);
    const maxZ = Math.floor(this.z + this.half - EPS);
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (isSolid(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  /** Move along one axis in small steps so we never tunnel through a block. */
  moveAxis(axis, delta, isSolid) {
    if (delta === 0) return false;
    const steps = Math.max(1, Math.ceil(Math.abs(delta) / 0.08));
    const step = delta / steps;
    for (let i = 0; i < steps; i++) {
      if (axis === 0) this.x += step;
      else if (axis === 1) this.y += step;
      else this.z += step;
      if (this.collides(isSolid)) {
        if (axis === 0) this.x -= step;
        else if (axis === 1) this.y -= step;
        else this.z -= step;
        return true;
      }
    }
    return false;
  }

  update(dt, controls, isSolid) {
    const sprint = controls.sprint;
    const speed = sprint ? PLAYER.sprint : PLAYER.speed;

    let forward = 0;
    let strafe = 0;
    if (controls.forward) forward += 1;
    if (controls.back) forward -= 1;
    if (controls.right) strafe += 1;
    if (controls.left) strafe -= 1;
    const len = Math.hypot(forward, strafe);
    if (len > 0) {
      forward /= len;
      strafe /= len;
      this.walkTime += dt * (sprint ? 12 : 8);
    }

    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    // yaw 0 looks toward -Z (three.js camera default).
    const wishX = (-sin * forward + cos * strafe) * speed;
    const wishZ = (-cos * forward - sin * strafe) * speed;

    const accel = this.onGround ? 18 : 6;
    this.vx += (wishX - this.vx) * Math.min(1, accel * dt);
    this.vz += (wishZ - this.vz) * Math.min(1, accel * dt);

    if (controls.jump && this.onGround) {
      this.vy = PLAYER.jump;
      this.onGround = false;
    }

    this.vy -= PLAYER.gravity * dt;
    if (this.vy < -40) this.vy = -40;

    const hitX = this.moveAxis(0, this.vx * dt, isSolid);
    if (hitX) this.vx = 0;
    const hitZ = this.moveAxis(2, this.vz * dt, isSolid);
    if (hitZ) this.vz = 0;
    const hitY = this.moveAxis(1, this.vy * dt, isSolid);
    if (hitY) {
      if (this.vy < 0) this.onGround = true;
      this.vy = 0;
    } else if (this.vy < -0.5) {
      this.onGround = false;
    }

    // A gentle head bob while walking.
    const targetBob = len > 0 && this.onGround ? Math.sin(this.walkTime) * 0.045 : 0;
    this.bob += (targetBob - this.bob) * Math.min(1, 10 * dt);

    if (this.y < -8) return 'void';
    return null;
  }

  get eyeY() {
    return this.y + PLAYER.eye + this.bob;
  }

  look(dx, dy, sensitivity = 0.0023) {
    this.yaw -= dx * sensitivity;
    this.pitch -= dy * sensitivity;
    const max = Math.PI / 2 - 0.02;
    this.pitch = Math.max(-max, Math.min(max, this.pitch));
  }

  direction() {
    const cosPitch = Math.cos(this.pitch);
    return {
      x: -Math.sin(this.yaw) * cosPitch,
      y: Math.sin(this.pitch),
      z: -Math.cos(this.yaw) * cosPitch,
    };
  }

  /** Is the body inside lava at its feet or waist? */
  touchingLava(isLava, feetAt) {
    const y0 = Math.floor(this.y + 0.1);
    const y1 = Math.floor(this.y + 1.0);
    const fx = Math.floor(this.x);
    const fz = Math.floor(this.z);
    for (let y = y0; y <= y1; y++) {
      if (isLava(fx, y, fz) || isLava(Math.floor(this.x - 0.3), y, fz) || isLava(Math.floor(this.x + 0.3), y, fz)) {
        return true;
      }
      if (isLava(fx, y, Math.floor(this.z - 0.3)) || isLava(fx, y, Math.floor(this.z + 0.3))) return true;
    }
    void feetAt;
    return false;
  }
}
