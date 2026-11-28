// UPDRAFT — Skyforge Quarry: all tuning numbers in one place.
// Units are blocks; times are seconds. The palette is our own:
// teal sky, moss grass, warm sand, pale sky-stone and amber/azure/rose gems.

/** Fixed world seed. Screenshots use ?seed=7, the same world. */
export const SEED = 7;
/** Fixed simulation step, so physics and mining progress never depend on frame rate. */
export const STEP = 1 / 60;

export const WORLD = {
  size: 64,
  height: 34,
  base: 17,
  pitRadius: 21,
  pitDepth: 13,
  lavaRadius: 4.6,
  chunk: 16,
};

/** The sky island: a floating disc of sky-stone. Slot 0 is the first block ever mined. */
export const ISLAND = {
  cx: 32,
  cy: 23,
  cz: 32,
  target: 120,
  /** Blocks per second the launch arc takes. */
  launchSeconds: 0.9,
};

/** One day from first light to dusk: four minutes. */
export const DAY_SECONDS = 240;

export const PLAYER = {
  width: 0.6,
  height: 1.75,
  eye: 1.6,
  speed: 5.6,
  sprint: 8.4,
  jump: 9.2,
  gravity: 26,
  reach: 5.6,
  spawn: { x: 32.5, z: 47.5 },
};

/** Block ids. `solid` collides; `opaque` hides neighbouring faces. */
export const B = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  SAND: 4,
  BARK: 5,
  FROND: 6,
  AMBER: 7,
  AZURE: 8,
  ROSE: 9,
  LAVA: 10,
  DEEP: 11,
  SKY: 12,
};

/** Index-aligned block table. Top/side tints give flat-shaded voxels a little variety. */
export const BLOCKS = [
  { name: 'Air', color: '#000000', solid: false, opaque: false },
  { name: 'Moss', color: '#5f8c3c', top: '#6fa348', side: '#527a36', solid: true, opaque: true },
  { name: 'Loam', color: '#8a6242', solid: true, opaque: true },
  { name: 'Quarrystone', color: '#7b838d', solid: true, opaque: true },
  { name: 'Warm Sand', color: '#dfc48d', solid: true, opaque: true },
  { name: 'Bark', color: '#6b4a33', solid: true, opaque: true },
  { name: 'Frond', color: '#3f7d47', top: '#4d9153', side: '#3a7042', solid: true, opaque: true },
  { name: 'Amber Gem', color: '#f2a63a', solid: true, opaque: true, gem: true, glow: '#ffd27a' },
  { name: 'Azure Gem', color: '#3fb8cc', solid: true, opaque: true, gem: true, glow: '#8fe9f5' },
  { name: 'Rose Gem', color: '#e2687f', solid: true, opaque: true, gem: true, glow: '#ffb2c2' },
  { name: 'Ember Lava', color: '#ff6b2c', solid: false, opaque: false, liquid: true },
  { name: 'Deepshelf', color: '#31373f', solid: true, opaque: true },
  { name: 'Sky-Stone', color: '#cfe9df', top: '#e4f7ee', side: '#b3d6cb', solid: true, opaque: true },
];

export const GEM_IDS = [B.AMBER, B.AZURE, B.ROSE];

export const SKY = {
  top: '#3f9fb0',
  mid: '#86d6c8',
  low: '#ddf4e6',
  fog: '#b7e6d8',
  sun: '#ffe9ae',
  cloud: '#f4fbf7',
  dusk: '#f09a63',
  night: '#1b3348',
};

export const SCORE = { block: 10, gem: 25, shard: 15, wisp: 5 };
export const START_PACK = 12;
export const HEARTS = 3;
export const HUD_REFRESH = 0.08;

/** Wisp behaviour. */
export const WISP = {
  firstAt: 18,
  every: 22,
  max: 4,
  speed: 2.2,
  pickSeconds: 7.5,
  radius: 0.55,
  disperseRadius: 0.9,
};

/** How long the mining crack takes on one block. */
export const MINE_SECONDS = 0.38;
