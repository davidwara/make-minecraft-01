# UPDRAFT — entry notes

This repository is a make.fun *Make Minecraft (with a twist!)* entry, built in one Freebuff session.
The kit's recording, hand-in and rules live in the kit's `RULES.txt`; this page is only what the
entry itself is.

## The game

**UPDRAFT — Skyforge Quarry**, a 3D voxel sandbox in the browser. Its twist on the genre is that
mining is construction overhead: every block broken in the quarry pit launches in an arc and locks
onto a floating sky island above the player. The goal is 120 sky-stone on the island inside a
four-minute day, with wisps tearing blocks back off, gemstone and shards for score, three hearts, a
lava pool at the pit floor and a win/lose end card.

Everything is original: block names (moss, loam, stone, sand, amber / azure / rose gems, sky-stone),
palette, world, wisps, UI and procedural WebAudio. The only library is three.js r152, vendored under
`game/vendor/three.min.js`; nothing is fetched at runtime.

## Files

- `game/` — static game files: `index.html`, ES modules under `game/src/`, the vendored library, no build.
- `screenshots/` — four real renders, the first by name is the cover.
- `shots.json` — the `?shot=…&seed=7` scene behind each screenshot.
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.
- `serve.ts` — `node serve.ts` serves `game/` on http://localhost:8080.
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged.

## Checking it

```sh
node serve.ts
```

Open the four `shots.json` queries at `?seed=7` and confirm no console errors and `window.__shotReady`
becomes true. Then `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

The kit's local check runs from the kit directory:

```sh
node cli/makefun.mjs check --kit <kit-path> --repo <repo-path>
```
