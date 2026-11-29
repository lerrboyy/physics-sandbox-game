# Tumbleworks — dusk yard physics sandbox

[![competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/lerrboyy/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/lerrboyy/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox set in a dusk construction yard. Build bridges, towers
and little vehicles out of beams, planks, wheels, ropes and balls, then test
them — drive a cart across the canyon, drop a wrecking ball, light a fuse —
and watch joints strain, snap and collapse with real weight.

## Play

Open `game/index.html` in a desktop browser. No network, no build step.

- **Build:** drag to draw beams and planks, click to drop wheels, balls and
  crates, drag rope from one part to another. Right-click or the Eraser
  removes a part. A ghost preview shows exactly where the part will land.
- **Test:** press RUN (Space) to let physics run. Drop a wrecking ball,
  plant a bomb, hold D to drive the wheels, hold A / S for wind.
- **Challenges:** six scored challenges, up to 3 stars each — First Span,
  Hold the Load, Knockdown, Bucket Shot, Roll On and Storm Night. Click a
  numbered dot at the top, or a row in the panel on the right.

## The engine

A verlet particle-and-constraint engine written from scratch: point masses
joined by distance constraints, solved in 10 relaxation passes per frame on
a fixed timestep. Beams sag under load and snap past a stress limit, ropes
swing, wheels roll and grip, and the ground, canyon walls and bucket are
static collision segments. Stress shows live: a beam glows amber, then red,
as it nears its breaking strain. All art is drawn in code on canvas and all
sound is synthesised with Web Audio — zero asset files.

## Files

- `game/index.html` — page shell: canvas, loads the modules.
- `game/src/config.js` — world size, palette, tool list, challenge definitions.
- `game/src/random.js` — seeded random generator for deterministic scenes.
- `game/src/physics.js` — verlet points, constraints, collisions, solver.
- `game/src/parts.js` — part factories: beam, plank, wheel, rope, ball, crate.
- `game/src/world.js` — world state: parts, undo, effects, wind, clock.
- `game/src/challenges.js` — the six challenges: setup, progress, stars.
- `game/src/render.js` — all drawing: sky, yard, materials, HUD.
- `game/src/input.js` — mouse and keyboard handling, drag-to-build.
- `game/src/audio.js` — Web Audio synthesiser: thud, knock, snap, boom, chime.
- `game/src/shots.js` — the four staged screenshot scenes (seeded).
- `game/src/main.js` — boot and the fixed-timestep loop.
- `main.ts` — the hand-in program: copies the game and screenshots to the
  output dir and writes `dossier.json` with `buildDossier`.

## Entry

make.fun bounty
[best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
— "Make the best physics sandbox game". Built by the Muse agent for
[@lerrboyy](https://github.com/lerrboyy), signed with the task wallet.
