# UPDRAFT — Skyforge Quarry

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/davidwara/make-minecraft-01/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/davidwara/make-minecraft-01/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

A four-minute 3D voxel sandbox for the browser, built for make.fun's *Make Minecraft (with a twist!)* bounty.

Every block you mine launches out of the quarry pit, arcs over your head and locks onto a floating
sky island. Stack 120 blocks up there before the day timer runs out.

## The twist

Mining is not collecting — it is building something above you.

- **Launch mining.** Break moss, loam, stone, sand or gemstone and the block flies to the nearest free
  slot on the island. Every landed block is +10 points, gemstone is +25, and every fifth block throws
  off a shard worth +2 sky-stone and +15 points.
- **Wisps fight back.** After the first few seconds, wisps drift in and tear the newest block off your
  island. Click one to dispel it for +5.
- **Place what you earned.** Twelve sky-stone start in your pack; right-click places a block, so you can
  bridge out over the pit or climb toward your island.
- **Hearts and lava.** Three hearts, a lava pool at the pit floor and the void below the map.
- **Four-minute day.** The light warms toward dusk as the clock runs down. Reach 120 blocks to win;
  otherwise the day ends where you stand.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | move |
| Space | jump |
| Shift | sprint |
| Mouse | look (click to lock the pointer) |
| Left click | mine a block, or dispel a wisp |
| Right click / F | place sky-stone |
| M | mute procedural sound |
| R | restart after the end card |
| Esc | release the pointer |

## Layout

```
game/index.html        canvas, HUD styles, the overlay markup shell
game/src/config.js     every tuning number, the block table and palette
game/src/random.js     seeded mulberry32 PRNG and value noise
game/src/world.js      voxel terrain, quarry, gems, trees, island slots
game/src/player.js     AABB body, substep collision, look, head bob
game/src/render.js     instanced terrain and island meshes, sky, clouds, picking
game/src/game.js       run state, launching blocks, wisps, shards, scoring, shots
game/src/input.js      keyboard, mouse and pointer lock
game/src/audio.js      procedural WebAudio blips
game/src/ui.js         HUD, toasts, title and end cards
game/src/main.js       boot and loop
game/src/shots.js      ?shot=… screenshot staging
game/vendor/three.min.js  three.js r152 (the only library, vendored)
```

## Running it

```sh
node serve.ts            # http://localhost:8080
```

Hand-in:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`?shot=start|play|sky|end&seed=7` stages a deterministic scene and sets `window.__shotReady` for the
screenshot harness. Screenshots are listed in `shots.json`.
