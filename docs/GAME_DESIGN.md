# Graybox Barrage: game design

This document describes the prototype as it exists in the repository, and separates that from anything Mal Duffin has stated. Where nothing was stated, the gap is listed as an open question.

Graybox Barrage is **not** listed on [FaceForGames.com](https://FaceForGames.com). It is documented here so agents can work on it alongside the Face For Games titles. Do not describe it as a site game, and do not invent an accessibility purpose for it.

## Concept

The repository README calls this "a 3D gray-box shoot-em-up lab. Thirty-six classic shmup layouts (Space Invaders, Galaxian, Gradius, R-Type, Xenon 2, and more) plus an Experiment builder." The same README says it is built with React Three Fiber, Box3D WASM debris, and BulletML-style patterns, with keyboard and twin-stick controls.

The hangar heading in the running app is "Graybox museum", with the title BARRAGE. The root document title is Barrage. The page description is "Graybox shmup museum: play classic archetypes on a rotatable 3D plane."

Mal posted a clip of this work as a "BulletML arcade proto" and later said the patterns "are based on BulletML patterns". He also referred to the clip as "Bullet Barrage". Those names are public labels for the same prototype family. The repository and README use Graybox Barrage.

The idea behind the prototype, as far as the code and those statements go, is a playable lab: grey-box ships and enemies, classic shoot-em-up layouts, and enemy fire built from a small set of pattern types rather than a full BulletML interpreter.

## Who it is for

Mal has not stated a target audience for this prototype.

The current build is playable with keyboard, mouse, and on-screen touch controls. It does not use face tracking, hand tracking, a single switch, or voice. Face For Games as a studio makes accessible browser games with those novel inputs, but that studio description is not a stated brief for this repository.

## Core loop

1. After a skippable boot panel, the hangar lets the player pick a difficulty, a stage, optional run modifiers, a classic layout, or an Experiment stage.
2. The ship moves on a bounded 3D playfield, fires, and uses a secondary action and a bomb where the current layout allows them.
3. Enemies arrive as a formation, a stream, or both, depending on the layout. Most stages end when a kill quota is met and a boss is destroyed. Formation stages end when the formation is cleared.
4. Clearing a stage unlocks the next stage on that difficulty, up to stage 10. Running out of lives ends the run. Score and stage unlocks are stored in the browser.

Demo mode can chain layouts automatically. The in-run dropdown can switch classic layouts without leaving the run.

## Controls and accessibility

### What the code implements

| Input | Action |
| --- | --- |
| WASD | Move |
| Arrow keys | Move, except in Twin Stick, where they aim |
| Space, Z, or J | Fire. In Twin Stick, holding an arrow key also fires |
| X or K | Secondary: Force launch or recall, submit a Scrabble word, or fire missiles, depending on the layout |
| C | Bomb. Clears enemy shots and destroys living enemies |
| P | Pause |
| Escape | Return to the hangar |
| R | Reset camera tilt and zoom |
| Mouse drag on the playfield | Tilt the 3D view |
| Mouse wheel, pinch, or the on-screen + / - / 1:1 buttons | Zoom |
| Drag the playfield rails | Resize the playfield. The field button restores the default bounds |
| Touch stick and Fire / X / Bomb pads | Shown on small screens during a run |

Charge Beam holds fire to charge, then releases a piercing shot when fire is released. Invader-style layouts allow only one player shot on screen at a time.

The README lists the main keyboard controls. The extra keys above are in `src/game/input.ts` and the overlay.

### What is not implemented

- Face tracking, hand tracking, single-switch play, and voice
- Gamepad support
- A settings screen for shake, flash, or volume, beyond the music on/off toggle
- Remappable keys

Keyboard, mouse, and touch are the fallback inputs today. If novel inputs are added later, keep those fallbacks.

### Privacy

This prototype does not open the camera or the microphone. If those inputs are added, tracking must stay on the device and video or audio must not leave it. That is the Face For Games studio rule. It is not a feature of the current Graybox Barrage build.

High score, stage unlocks, and the music toggle are stored in `localStorage` on the device. Sign-in is present in the shell, but the game does not require it, and the local high score is not tied to the signed-in account. The login page text says sign-in saves a name on a local high-score board. The score code does not do that.

## Mechanics

### Scroll axes

Each classic layout has an axis:

| Axis | Enemy motion in the simulation |
| --- | --- |
| `vertical` | Enemies move down the field |
| `horizontal` | Enemies move left across the field |
| `fixed` | Enemies hold a slot and sway in place, unless a formation controller is active |
| `depth` | Used by the Scrabble layout. Movement uses the same downward path as `vertical` |

Twin Stick and some Experiment settings use an arena: the ship starts in the middle and enemies enter from the edges.

### Gun modes

`MODES` in `src/game/catalog.ts` defines 13 gun modes. Seven are marked classic and six are marked new.

| Mode | Hangar title | Behaviour in code |
| --- | --- | --- |
| `powerline` | Gradius | Trailing option pods. Max loadout adds more pods and seekers |
| `forcecore` | R-Type | Detachable Force pod that damages on contact and fires. Max loadout adds bits |
| `megablast` | Xenon 2 | Side guns. Max loadout adds a centre laser |
| `danmaku` | DoDonPachi | Wider player spreads. Player hit radius is smaller than in other modes |
| `invader` | Space Invaders | Single shot on screen. Formation waves |
| `letters` | Scrabble | Letter pickups fill a rack. Secondary submits the best word |
| `tilt` | Geometry Wars | Options, and Force plus bits at max loadout |
| `homing` | Homing Swarm | Seeking missiles |
| `orbit` | Orbit Blades | Orbiting blades that damage on contact and fire |
| `charge` | Charge Beam | Hold to charge, release a piercer |
| `ricochet` | Ricochet | Shots bounce on the playfield edges |
| `laser` | Laser Grid | Piercing beam lanes |
| `twin` | Twin Stick | WASD moves, arrows aim, enemies enter from every edge |

Classic layouts pick one of these modes. Several layouts share a mode and then override fire in `src/game/patterns.ts` by classic id. Examples: Xevious-style grenades, Raiden-style twin shots, and Gradius-like option trails on Thunder Force, Gate of Thunder, and Progear.

Max loadout is a hangar toggle. It starts the run with the stronger version of the current genre's guns.

### Enemy fire

Enemy patterns in code are `aimed`, `fan`, `spiral`, `circle`, `formation`, and `letters`. They are hand-written spawn routines. The project does not load BulletML XML.

Mal stated that the patterns are based on BulletML. The implementation is a small set of BulletML-like shapes, not a BulletML player.

On formation layouts, spiral and circle fire collapse to a single aimed or downward shot. Bosses cycle spiral, fan, circle, aimed, and fan. Elites add extra aimed shots in some cases.

### Formations

- Space Invaders: an 11 by 5 grid that marches sideways, drops a row at the edge, and speeds up as the count falls. Only the lowest ship in a column fires. A saucer crosses the top on a timer.
- Galaxian: a flagship row plus escorts. Ships dive at the player and return from the top. Flagships can pull nearby escorts with them.

Other layouts spawn a stream of enemies until the kill quota is met, then a boss.

### Scoring, lives, and bombs

Difficulty sets lives, bombs, starting rank, spawn rate, enemy health, and score multiplier:

| Difficulty | Lives | Bombs | Starting rank |
| --- | --- | --- | --- |
| Easy | 5 | 4 | 0.16 |
| Medium | 3 | 3 | 0.30 |
| Hard | 2 | 2 | 0.48 |
| Expert | 1 | 1 | 0.66 |

Kills raise rank, which raises shot speed, spawn pressure, and player move speed. Combo multiplies score. A hit costs a life, grants brief invulnerability, and resets combo. Zero lives ends the run.

The bomb key always detonates. The bomb count drops only while it is above zero, so a wipe is still available at zero bombs.

### Campaign

There are four difficulties and 10 stages each, 40 stages in total. Stage names cycle through the 36 classic layout names. The kill quota rises with stage number and difficulty.

Unlocks are stored per difficulty. Each difficulty starts with stage 1 open. Clearing stage N unlocks stage N+1 on that same difficulty. The hangar lets the player select any difficulty without clearing the previous one.

Clearing stage 10 shows a crown label for that difficulty. There is no separate ending sequence.

### Experiment builder

Experiment is a custom stage, not one of the 36 classics. The hangar exposes:

- Axis: vertical, horizontal, fixed, arena
- Ship: fighter, wide, needle, core
- Loadout: single, twin, spread, laser, trail options, Force pod, missiles, side guns, grenade, full mix
- Pre-placed enemies: none, Invaders grid, Galaxian, cluster
- Stream: none, drip, swarm, all sides
- Enemy fire: none, down or back, aimed, fan, spiral, circle
- Random, which fills those knobs at random

An Experiment run does not use the normal kill quota or boss clear. It continues until the player leaves or loses all lives.

### Demo mode

Demo mode chains classic layouts. With the auto timer on, the layout swaps after a chosen number of seconds, from 1 to 120, default 5. A boss is spawned shortly before the timer ends. Clearing a stage also advances the chain. Score carries across the chain.

## Levels and content

The 36 hangar layouts, in catalogue order:

| Year | Name | Axis | Pattern | Mode |
| --- | --- | --- | --- | --- |
| 1978 | Space Invaders | fixed | formation | invader |
| 1979 | Galaxian | fixed | formation | invader |
| 1983 | Xevious | vertical | aimed | megablast |
| 1984 | 1942 | vertical | fan | megablast |
| 1985 | Gradius | horizontal | fan | powerline |
| 1987 | R-Type | horizontal | aimed | forcecore |
| 1987 | Darius | horizontal | fan | forcecore |
| 1985 | TwinBee | vertical | circle | megablast |
| 1983 | Thunder Force | horizontal | aimed | powerline |
| 1989 | Xenon 2 | vertical | fan | megablast |
| 1990 | Raiden | vertical | aimed | megablast |
| 1986 | Star Soldier | vertical | fan | megablast |
| 1989 | Blazing Lazers | vertical | spiral | danmaku |
| 1991 | Metal Black | vertical | spiral | danmaku |
| 1988 | Image Fight | vertical | aimed | megablast |
| 1989 | R-Type II | horizontal | circle | forcecore |
| 1992 | Gate of Thunder | horizontal | fan | powerline |
| 1994 | RayForce | vertical | aimed | megablast |
| 1998 | Radiant Silvergun | vertical | spiral | danmaku |
| 2001 | Ikaruga | vertical | circle | danmaku |
| 1997 | DoDonPachi | vertical | spiral | danmaku |
| 2004 | Mushihimesama | vertical | spiral | danmaku |
| 1996 | Battle Garegga | vertical | fan | danmaku |
| 1998 | Batrider | vertical | circle | danmaku |
| 2003 | Ketsui | vertical | aimed | danmaku |
| 2001 | Progear | horizontal | fan | powerline |
| 1992 | Recca | vertical | spiral | danmaku |
| 1991 | Cotton | horizontal | circle | forcecore |
| 2003 | Geometry Wars | fixed | circle | tilt |
| 1938 | Scrabble | depth | letters | letters |
| 2026 | Homing Swarm | vertical | aimed | homing |
| 2026 | Orbit Blades | vertical | circle | orbit |
| 2026 | Charge Beam | horizontal | aimed | charge |
| 2026 | Ricochet | vertical | fan | ricochet |
| 2026 | Laser Grid | vertical | fan | laser |
| 2026 | Twin Stick | vertical | aimed | twin |

These are homages. The boot panel states that no licensed titles are aboard. Layouts reuse axes, formations, and gun ideas. They do not reproduce original art, stages, or enemy scripts.

The six 2026 entries are original modes in the same hangar list, not historical arcade titles.

Scrabble uses a built-in word list. Destroyed letter enemies fill a rack of up to seven letters. Secondary play scores the highest-scoring valid word and clears the rack. There is no tile bag or board.

Bullet appearance can be switched in code among pellet, rice, kunai, amulet, orb, star, ring, missile, arrow, and laser. The default is pellet. The hangar does not currently expose that switch.

## Look and feel

The playfield is a dark 3D scene: grey boxes for the ship, enemies, and most shots, a ground grid, stars, fog, bloom, vignette, and slight chromatic aberration. The camera sits back from the field and tilts with the layout axis. The player can drag to tilt further.

Player shots use green tints by gun type. Enemy shots take a hue from the firing enemy. Bosses read orange, elites magenta. Formation roles use distinct colours.

Hits spawn sparks. With debris pile on, Box3D wreckage tumbles, can be shoved by player shots, and stacks along the bottom of the field. Debris pile is on by default and can be turned off in the hangar.

Music is procedural chiptune from the Web Audio API, with a hangar theme, a theme per mode family, and a boss variant. Sound effects cover shoot, hit, boom, hurt, word, and bomb. Music can be muted. The preference is stored locally.

The interface uses Barlow Condensed, IBM Plex Sans, and IBM Plex Mono.

## What the prototype implements today

Implemented in this repository:

- Hangar with 36 layouts, four difficulties, 10 stages each, max loadout, debris pile, demo mode, and Experiment
- Fixed-step simulation, pooled bullets, enemies, and particles
- Formation logic for Space Invaders and Galaxian
- Thirteen gun modes and per-layout fire overrides
- Force launch and recall, charge shots, homing, ricochet, lasers, orbit blades, and the Scrabble rack
- Box3D wreckage, with a sparks-only fallback if physics fails to load
- Keyboard, mouse, and small-screen touch controls
- Local high score and per-difficulty stage unlocks
- Procedural music and sound
- Optional sign-in chrome from the app shell

Not implemented:

- Face, hand, switch, or voice input
- Multiplayer
- A BulletML file format or interpreter
- Online leaderboards, or high scores bound to an account
- Textured ships, original stage maps, or licensed assets
- Gamepad support
- A hangar control for bullet appearance

The app shell also contains auth, database, and peer-to-peer helpers. The shoot-em-up does not use the database or the multiplayer helpers.

## Prototype versus intended design

The current intended design, from the README and Mal's public comments, is a grey-box shoot-em-up lab with classic layouts, an Experiment builder, and enemy patterns based on BulletML.

The prototype matches that lab description in broad terms. The gaps that matter for future work:

- Patterns are inspired by BulletML. They are not BulletML data.
- Classic names describe homage layouts, not faithful recreations.
- Campaign stages reuse those layouts rather than authored stages for each classic.
- Experiment is a sandbox run, not a saved or shareable stage format.

Mal has not published a fuller design for a finished Graybox Barrage.

## Known differences between versions

The public Git history is a single commit: "Add gray-box shmup lab with classic layouts and Experiment builder". There is no second gameplay version in the repository to compare.

Name differences that do exist:

- Repository and README: Graybox Barrage
- In-app hangar: BARRAGE, under "Graybox museum"
- Document title: Barrage
- Public clip labels: "BulletML arcade proto" and "Bullet Barrage"

The README control list is shorter than the controls in code. The login page describes a named high-score board that the score code does not implement.

## Where the game is aiming

Mal has not stated a destination for this prototype beyond the lab described above. It is not on FaceForGames.com. No brief in the repository says it will be added to the site, given novel inputs, or turned into a campaign game.

Face For Games site copy says listed prototypes will be developed further over time, and that multiplayer will be added where it fits. That copy describes titles on the site. It should not be treated as a confirmed plan for Graybox Barrage.

## Proposed ideas (not confirmed by Mal)

These are possible extensions suggested by the current code. They are not Mal's stated plans.

- Add a real BulletML loader if the lab should play authored pattern files
- Expose the existing bullet-form list in the hangar
- Save and reload Experiment configurations
- Bind the optional sign-in to a real score board, or change the login copy
- Add gamepad support beside the existing keyboard and touch fallbacks
- Author distinct stages per classic, instead of cycling layout names through the 40-stage list

## Open questions for Mal

1. Should Graybox Barrage stay an unlisted lab, or is it meant to become a public Face For Games title later?
2. What is the intended name: Graybox Barrage, Barrage, Bullet Barrage, or something else?
3. Should enemy patterns stay as the current BulletML-like routines, or should the lab load BulletML files?
4. Is the grey-box look the intended lasting style?
5. Should this prototype gain face, hand, switch, or voice input, or remain keyboard, mouse, and touch?
6. Is multiplayer wanted here, and if so co-op, head-to-head, or neither?
7. Should the 40-stage campaign remain a wrapper around the 36 layouts, or become authored stages?
8. Should Experiment configurations be saveable or shareable?
9. Should sign-in affect scores, or should the login page stop claiming that it does?
10. Are there accessibility requirements for this prototype beyond the controls already in the build?
