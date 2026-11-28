// The seeded voxel quarry: terrain, the pit and its lava pool, gem veins, trees,
// plus the sky island that grows from what the player mines.

import {
  AIR, GRASS, DIRT, STONE, SAND, AMBER, AZURE, ROSE, BEDROCK, LAVA, WOOD, LEAF,
  BLOCKS, WORLD, QUARRY, LAVA_LEVEL, ISLAND, SEED,
} from './config.js';
import { createRandom, createNoise2D, fbm, hash3 } from './random.js';

const S = 64;
const H = 48;

export class World {
  constructor(seed = SEED) {
    this.seed = seed;
    this.size = S;
    this.height = H;
    this.data = new Uint8Array(S * S * H);
    this.dirty = true;
    this.buildTerrain();
    this.buildIslandSlots();
    this.island = new Set();
    this.islandOrder = [];
    this.slotCursor = 0;
  }

  index(x, y, z) {
    return (y * S + z) * S + x;
  }

  inside(x, y, z) {
    return x >= 0 && x < S && y >= 0 && y < H && z >= 0 && z < S;
  }

  get(x, y, z) {
    if (!this.inside(x, y, z)) return AIR;
    return this.data[this.index(x, y, z)];
  }

  set(x, y, z, type) {
    if (!this.inside(x, y, z)) return;
    this.data[this.index(x, y, z)] = type;
    this.dirty = true;
  }

  isSolid(x, y, z) {
    const t = this.get(x, y, z);
    if (t !== AIR && BLOCKS[t] && BLOCKS[t].solid) return true;
    return this.islandSolid(x, y, z);
  }

  isLava(x, y, z) {
    return this.get(x, y, z) === LAVA;
  }

  /* ---------------------------------------------------------------- terrain */

  buildTerrain() {
    const random = createRandom(this.seed);
    const noise = createNoise2D(this.seed);
    const noiseB = createNoise2D(this.seed + 91);
    const heights = new Int16Array(S * S);

    for (let z = 0; z < S; z++) {
      for (let x = 0; x < S; x++) {
        const base = WORLD.surface;
        const hills = (fbm(noise, x * 0.055, z * 0.055, 4) - 0.5) * 9;
        const bumps = (fbm(noiseB, x * 0.16, z * 0.16, 2) - 0.5) * 2.5;
        let h = Math.round(base + hills + bumps);
        h = Math.max(10, Math.min(H - 12, h));

        const dx = x - QUARRY.cx;
        const dz = z - QUARRY.cz;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < QUARRY.radius + 0.5) {
          const t = Math.min(1, dist / QUARRY.radius);
          h = Math.min(h, Math.round(QUARRY.floor + t * t * 15));
        }
        heights[z * S + x] = h;

        for (let y = 0; y <= h; y++) {
          let type = STONE;
          if (y === 0) type = BEDROCK;
          else if (y === h) type = h <= 12 ? SAND : GRASS;
          else if (y > h - 4) type = h <= 12 ? SAND : DIRT;
          this.data[this.index(x, y, z)] = type;
        }
      }
    }

    // Lava pool at the pit bottom.
    for (let z = QUARRY.cz - 7; z <= QUARRY.cz + 7; z++) {
      for (let x = QUARRY.cx - 7; x <= QUARRY.cx + 7; x++) {
        const dx = x - QUARRY.cx;
        const dz = z - QUARRY.cz;
        if (dx * dx + dz * dz > 6.4 * 6.4) continue;
        for (let y = 1; y <= LAVA_LEVEL + 1; y++) {
          this.data[this.index(x, y, z)] = AIR;
        }
        this.data[this.index(x, 0, z)] = BEDROCK;
        for (let y = 1; y <= LAVA_LEVEL; y++) {
          this.data[this.index(x, y, z)] = LAVA;
        }
        // Sand lip around the pool.
        const lip = this.surfaceHeight(x, z);
        for (let y = LAVA_LEVEL + 1; y <= lip; y++) {
          if (this.data[this.index(x, y, z)] !== AIR) this.data[this.index(x, y, z)] = STONE;
        }
      }
    }

    // Gem veins: short random walks through the stone.
    const gemTypes = [AMBER, AZURE, ROSE];
    for (let v = 0; v < 14; v++) {
      let x = 6 + Math.floor(random() * (S - 12));
      let z = 6 + Math.floor(random() * (S - 12));
      let y = 5 + Math.floor(random() * 10);
      const type = gemTypes[v % gemTypes.length];
      const steps = 10 + Math.floor(random() * 8);
      for (let i = 0; i < steps; i++) {
        if (this.inside(x, y, z) && this.data[this.index(x, y, z)] === STONE) {
          this.data[this.index(x, y, z)] = type;
        }
        const dir = Math.floor(random() * 3);
        if (dir === 0) x += random() < 0.5 ? 1 : -1;
        else if (dir === 1) z += random() < 0.5 ? 1 : -1;
        else y += random() < 0.5 ? 1 : -1;
        x = Math.max(2, Math.min(S - 3, x));
        z = Math.max(2, Math.min(S - 3, z));
        y = Math.max(2, Math.min(16, y));
      }
    }

    // A few surface gem chips so the palette shows above ground too.
    for (let i = 0; i < 10; i++) {
      const x = 4 + Math.floor(random() * (S - 8));
      const z = 4 + Math.floor(random() * (S - 8));
      const dx = x - QUARRY.cx;
      const dz = z - QUARRY.cz;
      if (dx * dx + dz * dz < (QUARRY.radius + 3) ** 2) continue;
      const h = heights[z * S + x];
      this.data[this.index(x, h, z)] = gemTypes[i % gemTypes.length];
    }

    // Blocky trees, kept well clear of the pit rim and the spawn ledge.
    for (let i = 0; i < 46; i++) {
      const x = 4 + Math.floor(random() * (S - 8));
      const z = 4 + Math.floor(random() * (S - 8));
      const dx = x - QUARRY.cx;
      const dz = z - QUARRY.cz;
      if (dx * dx + dz * dz < (QUARRY.radius + 11) ** 2) continue;
      const h = heights[z * S + x];
      if (this.data[this.index(x, h, z)] !== GRASS) continue;
      this.growTree(x, h + 1, z, random);
    }
  }

  growTree(x, y, z, random) {
    const trunk = 3 + Math.floor(random() * 3);
    for (let i = 0; i < trunk; i++) this.set(x, y + i, z, WOOD);
    const top = y + trunk;
    for (let dy = -1; dy <= 2; dy++) {
      const r = dy >= 1 ? 1 : 2;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx === 0 && dz === 0 && dy < 2) continue;
          if (Math.abs(dx) === r && Math.abs(dz) === r && random() < 0.7) continue;
          if (this.get(x + dx, top + dy, z + dz) === AIR) {
            this.set(x + dx, top + dy, z + dz, LEAF);
          }
        }
      }
    }
  }

  surfaceHeight(x, z) {
    for (let y = H - 1; y >= 0; y--) {
      const t = this.get(x, y, z);
      if (t !== AIR && t !== LAVA && BLOCKS[t] && BLOCKS[t].solid) return y;
    }
    return 0;
  }

  /* ----------------------------------------------------------------- island */

  buildIslandSlots() {
    const slots = [];
    for (let dy = 1; dy >= -3; dy--) {
      const radius = dy > 0 ? 2.6 - dy * 0.9 : 6.4 + dy * 1.25;
      for (let dz = -7; dz <= 7; dz++) {
        for (let dx = -7; dx <= 7; dx++) {
          if (dx * dx + dz * dz > radius * radius) continue;
          if (dx === 0 && dz === 0 && dy === 0) continue;
          slots.push({ dx, dy, dz, order: dx * dx + dz * dz + (dy < 0 ? 14 : dy > 0 ? 4 : 0) });
        }
      }
    }
    slots.sort((a, b) => a.order - b.order || a.dy - b.dy);
    this.slots = slots.slice(0, ISLAND.maxSlots).map((s) => ({
      x: ISLAND.cx + s.dx,
      y: ISLAND.cy + s.dy,
      z: ISLAND.cz + s.dz,
    }));
  }

  islandKey(x, y, z) {
    return this.index(x, y, z);
  }

  islandSolid(x, y, z) {
    if (!this.inside(x, y, z)) return false;
    return this.island.has(this.index(x, y, z));
  }

  /** Grow the island by one block (or several) and return the new cells. */
  growIsland(count = 1, type = 9) {
    const added = [];
    for (let i = 0; i < count; i++) {
      if (this.slotCursor >= this.slots.length) break;
      const slot = this.slots[this.slotCursor++];
      const key = this.index(slot.x, slot.y, slot.z);
      if (this.island.has(key)) continue;
      this.island.add(key);
      this.islandOrder.push({ ...slot, type });
      added.push(slot);
    }
    this.dirty = true;
    return added;
  }

  /** A wisp knocks a block loose: take the newest one off the island. */
  knockIslandBlock() {
    while (this.islandOrder.length) {
      const cell = this.islandOrder.pop();
      const key = this.index(cell.x, cell.y, cell.z);
      this.island.delete(key);
      this.dirty = true;
      return cell;
    }
    return null;
  }

  get islandCount() {
    return this.islandOrder.length;
  }

  islandCells() {
    return this.islandOrder;
  }

  /** Top-most island cell near the centre, used to stand on and drop shards. */
  islandTopPoint() {
    const cells = this.islandOrder;
    if (!cells.length) return { x: ISLAND.cx, y: ISLAND.cy, z: ISLAND.cz };
    let best = cells[0];
    for (const c of cells) if (c.y > best.y) best = c;
    return best;
  }

  /** True if the player stands on island blocks at their feet. */
  islandUnder(x, z, feetY) {
    const y = Math.floor(feetY - 0.06);
    const bx = Math.floor(x);
    const bz = Math.floor(z);
    for (let dx = -1; dx <= 0; dx++) {
      for (let dz = -1; dz <= 0; dz++) {
        if (this.islandSolid(bx + dx, y, bz + dz)) return true;
      }
    }
    return false;
  }

  /* -------------------------------------------------------------- rendering */

  /** Every solid block with at least one open face, as {x,y,z,type}. */
  exposedBlocks() {
    const out = [];
    const d = this.data;
    for (let y = 0; y < H; y++) {
      for (let z = 0; z < S; z++) {
        const row = (y * S + z) * S;
        for (let x = 0; x < S; x++) {
          const t = d[row + x];
          if (t === AIR) continue;
          const block = BLOCKS[t];
          if (!block || (block.solid === false && t !== LAVA)) continue;
          const open =
            this.get(x + 1, y, z) === AIR || this.get(x - 1, y, z) === AIR ||
            this.get(x, y + 1, z) === AIR || this.get(x, y - 1, z) === AIR ||
            this.get(x, y, z + 1) === AIR || this.get(x, y, z - 1) === AIR;
          if (open) out.push({ x, y, z, t });
        }
      }
    }
    return out;
  }

  hashAt(x, y, z) {
    return hash3(x, y, z);
  }
}
