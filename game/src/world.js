// The voxel grid and everything spatial about it: generation from a seed (rolling moss ground over
// loam and quarrystone, a terraced pit in the middle with an ember-lava pool at the bottom, blocky
// frond trees and three kinds of buried gem), reads and writes, face-culled chunk meshes for
// flat-shaded rendering, a voxel raycast for mining, and the ordered slot list the sky island grows
// into. Island blocks live in the same grid, so collision, placement and meshing are uniform.
import { B, BLOCKS, GEM_IDS, ISLAND, WORLD } from './config.js';
import { cellNoise, fbm, makeRng } from './random.js';

const THREE = window.THREE;

/** Face directions: normal, and the four corners of the face, in block-local units. */
const FACES = [
  { n: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { n: [0, 1, 0], corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { n: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];

/** Ordered island slots: an outward-growing dome. Each column is filled core, cap, then underside. */
export function islandSlots() {
  const slots = [];
  const layers = [
    { y: ISLAND.cy, r: 7.0 },
    { y: ISLAND.cy + 1, r: 6.0 },
    { y: ISLAND.cy - 1, r: 4.6 },
    { y: ISLAND.cy + 2, r: 3.4 },
  ];
  const span = Math.ceil(Math.max(...layers.map((l) => l.r)));
  const cells = [];
  for (let dx = -span; dx <= span; dx += 1) {
    for (let dz = -span; dz <= span; dz += 1) cells.push({ dx, dz, d: Math.hypot(dx, dz) });
  }
  cells.sort((p, q) => p.d - q.d || Math.atan2(p.dz, p.dx) - Math.atan2(q.dz, q.dx));
  for (const cell of cells) {
    for (const layer of layers) {
      if (cell.d <= layer.r + 0.001) slots.push({ x: ISLAND.cx + cell.dx, y: layer.y, z: ISLAND.cz + cell.dz });
    }
  }
  return slots;
}

export function createWorld(seed) {
  const size = WORLD.size;
  const height = WORLD.height;
  const cells = new Uint8Array(size * size * height);
  const rng = makeRng(seed);
  const dirty = new Set();
  const top = new Int16Array(size * size);

  const index = (x, y, z) => (y * size + z) * size + x;
  const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < size && y < height && z < size;
  const get = (x, y, z) => (inside(x, y, z) ? cells[index(x, y, z)] : B.AIR);
  const set = (x, y, z, id) => {
    if (!inside(x, y, z)) return;
    const i = index(x, y, z);
    if (cells[i] === id) return;
    cells[i] = id;
    dirty.add(chunkOf(x, z));
  };
  const solid = (x, y, z) => BLOCKS[get(x, y, z)].solid;
  const opaque = (x, y, z) => BLOCKS[get(x, y, z)].opaque;
  const chunkOf = (x, z) => `${Math.floor(x / WORLD.chunk)},${Math.floor(z / WORLD.chunk)}`;

  /** How high the ground stands at a column, after the pit is carved. */
  function groundAt(x, z) {
    const h = WORLD.base + Math.round((fbm(x * 0.055, z * 0.055, seed, 3) - 0.5) * 6.5);
    const d = Math.hypot(x - 32, z - 32);
    if (d > WORLD.pitRadius) return h;
    // Terraced pit: a few flat benches, then the bowl with the lava pool.
    const q = 1 - d / WORLD.pitRadius;
    const bench = Math.min(1, Math.floor(q * 4.4) / 3.4);
    return Math.round(h - bench * WORLD.pitDepth);
  }

  function tree(x, z, base) {
    const trunk = 4 + rng.int(0, 1);
    for (let i = 1; i <= trunk; i += 1) set(x, base + i, z, B.BARK);
    const crownY = base + trunk;
    for (let dy = 0; dy <= 2; dy += 1) {
      const r = dy === 2 ? 1 : 2;
      for (let dx = -r; dx <= r; dx += 1) {
        for (let dz = -r; dz <= r; dz += 1) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && dy !== 1) continue;
          if (get(x + dx, crownY + dy, z + dz) === B.AIR) set(x + dx, crownY + dy, z + dz, B.FROND);
        }
      }
    }
    set(x, crownY + 3, z, B.FROND);
  }

  function generate() {
    cells.fill(B.AIR);
    dirty.clear();
    for (let x = 0; x < size; x += 1) {
      for (let z = 0; z < size; z += 1) {
        const h = groundAt(x, z);
        top[z * size + x] = h;
        for (let y = 0; y <= h; y += 1) {
          const depth = h - y;
          let id = B.STONE;
          if (y === 0) id = B.DEEP;
          else if (depth === 0) id = B.GRASS;
          else if (depth < 4) id = B.DIRT;
          else if (depth < 7 && fbm(x * 0.2, z * 0.2, seed + 11, 2) > 0.62) id = B.SAND;
          else if (depth > height - 4) id = B.DEEP;
          cells[index(x, y, z)] = id;
        }
      }
    }

    // The ember pool sits at the very bottom of the bowl, its surface a few blocks up.
    const poolY = WORLD.base - WORLD.pitDepth + 2;
    for (let x = 0; x < size; x += 1) {
      for (let z = 0; z < size; z += 1) {
        const d = Math.hypot(x - 32, z - 32);
        if (d > WORLD.lavaRadius) continue;
        for (let y = 0; y <= poolY; y += 1) cells[index(x, y, z)] = B.LAVA;
        if (d < WORLD.lavaRadius - 1.1) cells[index(x, poolY + 1, z)] = B.LAVA;
        set(x, poolY + 1, z, d < WORLD.lavaRadius - 1.1 ? B.LAVA : B.SAND);
      }
    }

    // Gem veins buried in the stone, each a tight cluster of the same gem.
    let placed = 0;
    for (let attempt = 0; attempt < 300 && placed < 9; attempt += 1) {
      const x = rng.int(8, size - 9);
      const z = rng.int(8, size - 9);
      const h = top[z * size + x];
      const y = rng.int(3, Math.max(4, h - 7));
      if (Math.hypot(x - 32, z - 32) < 6) continue;
      const gem = GEM_IDS[attempt % GEM_IDS.length];
      const count = rng.int(4, 7);
      for (let i = 0; i < count; i += 1) {
        const gx = x + rng.int(-2, 2);
        const gy = y + rng.int(-1, 1);
        const gz = z + rng.int(-2, 2);
        if (get(gx, gy, gz) === B.STONE) set(gx, gy, gz, gem);
      }
      placed += 1;
    }

    // Blocky frond trees out on the moss, clear of the pit and of each other.
    const trees = [];
    for (let attempt = 0; attempt < 240 && trees.length < 16; attempt += 1) {
      const x = rng.int(4, size - 5);
      const z = rng.int(4, size - 5);
      const d = Math.hypot(x - 32, z - 32);
      if (d < WORLD.pitRadius + 3) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 6.5)) continue;
      if (get(x, top[z * size + x], z) !== B.GRASS) continue;
      tree(x, z, top[z * size + x]);
      trees.push({ x, z });
    }
    return { trees };
  }

  /**
   * Build a BufferGeometry for one chunk. Only faces touching a non-opaque neighbour are emitted;
   * each quad is flat tinted per cell so the voxel field reads as chunky facets, not smooth noise.
   */
  function chunkGeometry(cx, cz) {
    const positions = [];
    const colors = [];
    const normals = [];
    const color = new THREE.Color();
    const x0 = cx * WORLD.chunk;
    const z0 = cz * WORLD.chunk;
    for (let x = x0; x < x0 + WORLD.chunk; x += 1) {
      for (let z = z0; z < z0 + WORLD.chunk; z += 1) {
        for (let y = 0; y < height; y += 1) {
          const id = get(x, y, z);
          if (id === B.AIR || id === B.LAVA) continue;
          const def = BLOCKS[id];
          const jitter = 0.92 + cellNoise(x, y, z) * 0.16;
          for (let f = 0; f < 6; f += 1) {
            const face = FACES[f];
            if (opaque(x + face.n[0], y + face.n[1], z + face.n[2])) continue;
            const tint = face.n[1] === 1 ? def.top ?? def.color : def.side ?? def.color;
            color.set(tint).multiplyScalar(jitter);
            const shade = 1 - Math.max(0, face.n[1]) * 0.04 - Math.abs(face.n[0]) * 0.06;
            // Two triangles per quad, wound counter-clockwise from outside.
            const quad = [face.corners[0], face.corners[1], face.corners[2], face.corners[0], face.corners[2], face.corners[3]];
            for (const corner of quad) {
              positions.push(x + corner[0], y + corner[1], z + corner[2]);
              normals.push(face.n[0], face.n[1], face.n[2]);
              colors.push(color.r * shade, color.g * shade, color.b * shade);
            }
          }
        }
      }
    }
    // The ember pool: a glowing, animated-looking sheet just above the lava cells.
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeBoundingSphere();
    return geo;
  }

  /** Voxel DDA: the first solid block along a ray, with the face it was entered through. */
  function raycast(origin, dir, maxDistance, isSolid = solid) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);
    const stepX = dir.x > 0 ? 1 : -1;
    const stepY = dir.y > 0 ? 1 : -1;
    const stepZ = dir.z > 0 ? 1 : -1;
    const tDeltaX = Math.abs(1 / (dir.x || 1e-9));
    const tDeltaY = Math.abs(1 / (dir.y || 1e-9));
    const tDeltaZ = Math.abs(1 / (dir.z || 1e-9));
    const bound = (p, s, d) => (d > 0 ? (p + 1 - origin[s]) / d : (origin[s] - p) / -d);
    let tMaxX = bound(x, 'x', dir.x);
    let tMaxY = bound(y, 'y', dir.y);
    let tMaxZ = bound(z, 'z', dir.z);
    let normal = [0, 0, 0];
    let t = 0;
    for (let guard = 0; guard < 400 && t <= maxDistance; guard += 1) {
      if (isSolid(x, y, z)) return { x, y, z, normal, distance: t, hit: true };
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX; t = tMaxX; tMaxX += tDeltaX; normal = [-stepX, 0, 0];
      } else if (tMaxY < tMaxZ) {
        y += stepY; t = tMaxY; tMaxY += tDeltaY; normal = [0, -stepY, 0];
      } else {
        z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; normal = [0, 0, -stepZ];
      }
    }
    return { hit: false, distance: maxDistance };
  }

  function topAt(x, z) {
    for (let y = height - 1; y >= 0; y -= 1) if (solid(x, y, z)) return y;
    return 0;
  }

  return {
    get, set, solid, opaque, generate, chunkGeometry, raycast, topAt,
    dirty, index, size, height, top,
  };
}
