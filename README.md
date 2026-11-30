# TUMBLEWORKS — Gravity Yard

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/sixthin016/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/sixthin016/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game for the make.fun bounty
**“Make the best physics sandbox game”**
(`best-physics-sandbox-game-20261129-0300`).

Build towers, bridges and wild contraptions out of wooden beams, steel
girders, stone blocks, wheels, balls, balloons and bombs in a construction
yard — then knock them down with a wrecking ball, an explosion, or a gust
of wind. Everything is simulated with a hand-written Verlet physics
engine: beams bend and snap under strain, towers sway and collapse, balls
roll down sagging bridges.

## How to play

- **Build:** drag to pull beams and girders (they snap to the grid and to
  nearby joints); click to place blocks, wheels, balls, balloons, bombs.
- **Tools:** toolbar at the top, keys `1`–`9`, `0`, `W` (wind — drag to
  blow), `Space` pause, `C` clear the yard, `D` build the demo yard.
- **Wrecking ball:** click with tool `8` to hang a crane; the ball swings
  from its rope. Drag it back and let go.
- **Rope:** drag from one part to another with tool `9`.
- **Eraser:** click a part to remove it whole.

## Three challenges

1. **REACH THE STAR** — build a tower from the ground up to touch the
   star floating high in the middle of the yard.
2. **BRIDGE THE GAP** — span the pit with a bridge, then roll the test
   ball from the left ramp all the way to the right side.
3. **KNOCK 'EM DOWN** — knock all five target crates off the pedestal
   on the right, with balls, bombs or the wrecking ball.

Each completed challenge pays 500 points, plus confetti and a banner.
Breaking beams scores points too, and so does every part you place.

## Tech

- Pure static files under `game/` — no build step, no network requests,
  no downloaded assets. All art is drawn procedurally on canvas; all
  sound is synthesized with WebAudio.
- Custom Verlet physics engine (`game/src/physics.js`): point masses,
  breakable distance constraints (rods and ropes), circle collisions,
  static-segment collision, explosions, wind.
- Source is split by job: `config.js` (tuning), `random.js` (seeded RNG),
  `physics.js` (engine), `world.js` (parts, challenges, score, effects),
  `render.js` (all canvas drawing), `input.js` (mouse/keyboard/toolbar),
  `audio.js` (synth SFX), `shots.js` (deterministic screenshot scenes),
  `main.js` (boot and game loop).

## Run locally

```sh
node serve.ts
# open http://localhost:8080/
```

## Screenshots

Four deterministic scenes, taken from the game's own code in a headless
browser (`?shot=...` builds the scene from a fixed seed, steps the
simulation a fixed number of ticks, and renders one frame):

1. `1-collapse.jpg` — cover: tower mid-collapse, wrecking ball swinging in
2. `2-bridge.jpg` — bridge sagging across the gap, test ball mid-span
3. `3-star.jpg` — tower touching the star, confetti, challenge banner
4. `4-targets.jpg` — explosion under the pedestal, crates flying

## Known limits

- The yard is a fixed 1280×664 stage; very tall towers eventually hit
  the crane line at the top.
- The simulation caps at 900 points / 1400 constraints so a wild build
  cannot freeze the tab; the eraser frees the budget again.
- Bombs tick for about 1.25 seconds after placement, then blow — place
  them, then step back.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun library (`vendor/makefun-game.ts`, kit copy unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.

<sub>Entered on [make.fun](https://make.fun/?ref=wffmhs5a&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
