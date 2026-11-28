# UPDRAFT — Skyforge Quarry

A 3D voxel sandbox for desktop Chrome, built in one Freebuff session for make.fun's
make-minecraft-01 bounty. Play: `node serve.ts`, then http://localhost:8080.

## The twist

Every block you mine does not go into the pack. It is cut from the ground, launches on a bright
arc across the quarry and locks onto a floating sky island that grows block by block in real time.
Digging down literally builds upward. Grow the island to 120 blocks before the four-minute dusk,
place sky-stone stairs to climb up, harvest shards while standing on the island, and click the
ember wisps before they pry blocks loose.

## Files

- `game/index.html` — the page: canvas, HUD (island bar, dusk sun-dial, hearts, pack, stats, mute),
  title, pause, win and lost screens.
- `game/src/config.js` — every tuning number, block ids and the palette.
- `game/src/random.js` — seeded xorshift and value noise.
- `game/src/world.js` — 64×64×34 voxel world: terraced quarry pit, lava pool, gem veins, frond
  trees, face-culled chunk meshes, voxel raycast, and the ordered island slot list.
- `game/src/player.js` — box physics, collision per axis, step-up, eye ray.
- `game/src/render.js` — Three.js scene: teal gradient sky, sun, clouds, chunk meshes, launch arcs,
  spark particles, wisps, block highlight, ember pool glow, dusk colour shift.
- `game/src/audio.js` — procedural WebAudio: mine thunk, place click, launch whoosh, shard chime,
  wisp shimmer, damage thud, win arpeggio, mute.
- `game/src/game.js` — the run: mining → launch → island lock, placement, shards, hearts, wisps,
  dusk timer, scoring and win/loss.
- `game/src/input.js` — pointer lock, WASD, mouse look, mining/placement, action keys.
- `game/src/shots.js` — deterministic `?shot=start|play|sky|end&seed=7` scenes.
- `game/src/main.js` — boot, fixed-step loop, HUD binding, screens, shot entry.
- `game/vendor/three.min.js` — the single vendored library (Three.js UMD build).
- `serve.ts` — local static server for `game/`.
- `main.ts` — hands in: copies `game/` and `screenshots/` to `/output`, writes `dossier.json`.

## Controls

WASD move, mouse look (pointer lock), hold left-click to mine, right-click or F to place a
sky-stone, Space jump, Shift sprint, R restart, P pause, M mute. Click a wisp to disperse it.

## Scoring

Island block ×10, gem ×25, sky shard ×15, wisp ×5. Lose at dusk below 120 blocks, or when three
hearts are gone to lava or the void.
