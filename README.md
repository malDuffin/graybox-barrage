# Graybox Barrage

A 3D gray-box shoot-em-up lab. Thirty-six classic shmup layouts (Space Invaders, Galaxian, Gradius, R-Type, Xenon 2, and more) plus an Experiment builder.

First prototype video (28 August 2026): [watch on X](https://x.com/FaceForGames/status/2093117653774664070)

Built with React Three Fiber, Box3D WASM debris, and BulletML-style patterns.

This prototype is not listed on [FaceForGames.com](https://FaceForGames.com). It is a keyboard, mouse, and touch lab. It does not use face tracking, hand tracking, a single switch, or voice.

## Play

```bash
npm install
npm run dev
```

The dev server listens on port 8080. Open the hangar, pick a game, or launch an **Experiment** stage.

## Build and test

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

`npm test` runs the Node tests under `scripts/`. Gameplay checks live in `scripts/qa-*.mjs` and expect a running dev server. There is no automated unit suite for the simulation itself.

## Controls

- **WASD / arrows**: move (twin-stick: WASD move, arrows aim)
- **Space / Z**: fire
- **X**: secondary (R-Type Force launch/recall, missiles, Scrabble word)
- **C**: bomb / wipe
- **P**: pause
- **Esc**: hangar

Also in the build: **J** fires, **K** is secondary, **R** resets the camera, the mouse wheel zooms, dragging the field tilts the view, and small screens show a touch stick with Fire, X, and Bomb pads.

## Stack

- Vite + React + TanStack Router
- React Three Fiber / drei
- Box3D (`box3d.js`) for physical wreckage
- Web Audio chiptune

## Documentation

- [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md): design, current build, and open questions
- [roadmap.md](roadmap.md): done, next, and later
- [AGENTS.md](AGENTS.md): instructions for coding agents
