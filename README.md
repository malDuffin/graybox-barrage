# Graybox Barrage

A 3D gray-box shoot-em-up lab. Thirty-six classic shmup layouts (Space Invaders, Galaxian, Gradius, R-Type, Xenon 2, and more) plus an Experiment builder.

Built with React Three Fiber, Box3D WASM debris, and BulletML-style patterns.

## Play

```bash
npm install
npm run dev
```

Open the hangar, pick a game, or launch an **Experiment** stage.

## Controls

- **WASD / arrows** — move (twin-stick: WASD move, arrows aim)
- **Space / Z** — fire
- **X** — secondary (R-Type Force launch/recall, missiles, Scrabble word)
- **C** — bomb / wipe
- **P** — pause
- **Esc** — hangar

## Stack

- Vite + React + TanStack Router
- React Three Fiber / drei
- Box3D (`box3d.js`) for physical wreckage
- Web Audio chiptune
