# Agent instructions

These notes are for any coding agent working on Graybox Barrage. GitHub is the source of truth for the project.

## Purpose

Graybox Barrage is a 3D grey-box shoot-em-up lab: 36 classic layouts, 13 gun modes, a 40-stage campaign wrapper, and an Experiment builder. Read [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) before changing gameplay, controls, or presentation. Keep that design doc and [roadmap.md](roadmap.md) updated when behaviour changes.

This prototype is not listed on FaceForGames.com. Do not describe it as a site title, and do not invent an accessibility purpose for it.

## Setup and verification

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
```

The dev server listens on port 8080. After a gameplay change, load the hangar, start a layout, and confirm movement, fire, and return to the hangar. `scripts/qa-*.mjs` are Playwright checks against a running server. `npm test` covers script tests, not the simulation.

Do not change game code unless the task asks for it.

## Architecture

The playable game is a client-only React Three Fiber scene. The home route turns SSR off and mounts `ShmupApp`.

| Path | Role |
| --- | --- |
| `src/routes/index.tsx` | Home route. Renders the game |
| `src/routes/__root.tsx` | Document shell, title, fonts |
| `src/routes/login.tsx` | Optional sign-in page |
| `src/components/game/ShmupApp.tsx` | Canvas, boot, input install, physics init |
| `src/components/game/BootPanel.tsx` | Skippable boot log |
| `src/components/game/Overlay.tsx` | Hangar, HUD, touch pads, clear and fail panels |
| `src/components/game/Scene.tsx` | Meshes, instanced shots, camera, playfield rails |
| `src/game/world.ts` | Shared `world` state, pools, reset, scoring helpers |
| `src/game/sim.ts` | Fixed-step simulation |
| `src/game/input.ts` | Keyboard, pointer, touch, twin-stick aim |
| `src/game/catalog.ts` | Modes, classics, bullet forms, Scrabble words |
| `src/game/patterns.ts` | Player fire and enemy patterns |
| `src/game/formation.ts` | Invaders and Galaxian formations |
| `src/game/campaign.ts` | Difficulties, 40 stages, local unlocks |
| `src/game/experiment.ts` | Experiment knobs and mapping onto modes |
| `src/game/physics.ts` | Box3D wreckage |
| `src/game/audio.ts` | Procedural music and sound |

`src/lib/` holds auth, database, and peer-to-peer helpers from the app shell. The shoot-em-up does not read the database or start a multiplayer session. Sign-in is optional and does not gate play. Local scores and unlocks use `localStorage` keys `barrage-high`, `barrage-progress`, and `barrage-music`.

Simulation state lives on the module-level `world` object. React re-renders from the frame loop. Do not move gameplay into React state without a clear reason.

## Conventions

- Add a classic by extending `CLASSICS` and, if needed, a fire override in `patterns.ts`. Keep the hangar list, demo cycle, and in-run dropdown in sync through that catalogue.
- Add a gun mode by extending `ModeId`, `MODES`, fire, and any option, Force, bit, or blade rules in `world.ts` and `sim.ts`.
- Enemy patterns are the `PatternKind` routines in `patterns.ts`. They are BulletML-like, not a BulletML interpreter. Do not claim otherwise.
- Keep pools and caps in `world.ts` (`MAX_PBULLETS`, `MAX_EBULLETS`, `MAX_ENEMIES`, `MAX_PARTICLES`).
- Classic names are homages. Do not add licensed art or imply official affiliation.
- Prefer small, local changes. Match the existing TypeScript style.

## Accessibility and privacy

Current inputs are keyboard, mouse, and on-screen touch controls. Keep those fallbacks if you add another input.

This build does not use the camera or microphone. If tracking or voice is added, process it in the browser. Camera and microphone data must stay on the device. Do not upload video or audio.

Do not add a camera or microphone requirement to play.

## Hosting

Keep the app a static-friendly browser game that can be hosted in more than one place. Do not assume a particular cloud store or host. Lovable hosting and Lovable Cloud storage are not set up for this repository.

## Documentation

When you change rules, controls, layouts, or known gaps, update `docs/GAME_DESIGN.md` and `roadmap.md` in the same change. Separate stated intent from suggestions. Put unconfirmed ideas under a heading such as "Proposed ideas (not confirmed by Mal)".
