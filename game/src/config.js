// UPDRAFT — Skyforge Quarry: every tuning number in one place.
// The world is a seeded voxel quarry; every block mined launches up and builds a sky island.

export const STEP = 1 / 60;

/** Voxel world: 64 x 48 x 64 (x, y, z). Surface heightmap sits around WORLD.surface. */
export const WORLD = { size: 64, height: 48, surface: 20 };

/** Fixed seed for the screenshots; ?seed= overrides it. */
export const SEED = 7;

/** Quarry pit: centre and radius, dug from the surface down to the lava pool. */
export const QUARRY = { cx: 32, cz: 32, radius: 9, floor: 7 };
export const LAVA_LEVEL = 6;

/** The sky island hovers here above the quarry and grows to ISLAND.goal blocks. */
export const ISLAND = {
  cx: 32,
  cy: 32,
  cz: 32,
  goal: 120,
  starter: 8,
  maxSlots: 220,
  shardEvery: 5,
};

/** Pack the player starts with (sky-stone blocks they can place). */
export const PACK_START = 12;

export const PLAYER = {
  width: 0.72,
  height: 1.7,
  speed: 5.6,
  sprint: 8.4,
  jump: 9.0,
  gravity: 26,
  reach: 6.0,
  eye: 1.58,
  hearts: 3,
};

/** Day timer: 4 minutes of daylight before dusk. */
export const DAY_SECONDS = 240;

export const SCORE = { island: 10, gem: 25, shard: 15, wisp: 5 };

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const SAND = 4;
export const AMBER = 5;
export const AZURE = 6;
export const ROSE = 7;
export const BEDROCK = 8;
export const SKYSTONE = 9;
export const LAVA = 10;
export const WOOD = 11;
export const LEAF = 12;

/** Each block kind: palette colour, solidity, whether it can be mined, and its score kind. */
export const BLOCKS = [
  { name: 'air', color: null, solid: false, mineable: false },
  { name: 'moss', color: '#5f8f3e', solid: true, mineable: true, top: '#6fa548' },
  { name: 'loam', color: '#8a5a36', solid: true, mineable: true },
  { name: 'stone', color: '#7c7a72', solid: true, mineable: true },
  { name: 'sand', color: '#d8c27a', solid: true, mineable: true },
  { name: 'amber', color: '#e8a13c', solid: true, mineable: true, gem: true },
  { name: 'azure', color: '#3fa8d8', solid: true, mineable: true, gem: true },
  { name: 'rose', color: '#dd607a', solid: true, mineable: true, gem: true },
  { name: 'bedrock', color: '#2f3138', solid: true, mineable: false },
  { name: 'skystone', color: '#c3d4e6', solid: true, mineable: true, top: '#dbe7f4' },
  { name: 'lava', color: '#e2541c', solid: false, mineable: false, glow: true },
  { name: 'wood', color: '#6b4a2a', solid: true, mineable: true },
  { name: 'leaf', color: '#3f7346', solid: true, mineable: true },
];

/** Pack types the player can place with right-click / F. */
export const PLACEABLE = [SKYSTONE];
export const PACK_LABEL = { [SKYSTONE]: 'sky-stone' };

/** Flat palette used by the UI so the CSS and the game agree. */
export const PALETTE = {
  sky: '#7fc8d8',
  skyDeep: '#4a9bb5',
  dusk: '#f2a35c',
  night: '#2a3550',
  ink: '#15212b',
  paper: '#f5efe2',
  amber: '#f0b24a',
  azure: '#59c3e8',
  rose: '#e7708a',
  moss: '#7fb457',
};

export const BEST_KEY = 'updraft-best';

/** How long a launched block takes to arc onto the island, in seconds. */
export const LAUNCH_TIME = 0.72;
