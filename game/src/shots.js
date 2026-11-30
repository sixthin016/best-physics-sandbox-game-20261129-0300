// Deterministic screenshot scenes for TUMBLEWORKS.
// Each scene is built from a fixed seed and stepped a fixed number of
// physics ticks, so the same URL always renders the same frame. The four
// scenes match shots.json: collapse (cover), bridge, star, targets.
// main.js calls buildShot(world, name) then steps the sim, draws one
// frame and raises window.__shotReady.

import { CFG } from './config.js';
import {
  createWorld, addBeam, addBlock, addBall, addBalloon, addCrate,
  addWreckingBall, addWheel, addBomb, addDeck, addDeckPost, addTower, addScore,
  spawnConfetti, spawnSmoke, spawnSparks, spawnDust, showBanner, buildDemo,
} from './world.js';
import { makeRng } from './random.js';
import { stepPhysics, explode } from './physics.js';

// The four scene names, in screenshot order (cover first).
export const SHOT_NAMES = ['collapse', 'bridge', 'star', 'targets'];

// Steps to run before the frame is taken, per scene. Chosen so each
// scene is caught mid-action: tower mid-fall, ball mid-span, confetti
// mid-air, crates mid-flight.
export const SHOT_STEPS = { collapse: 64, bridge: 50, star: 60, targets: 26 };

export function buildShot(name) {
  const world = createWorld();
  world.rng = makeRng(0xC011A95E ^ name.length * 7919);
  if (name === 'collapse') return shotCollapse(world);
  if (name === 'bridge') return shotBridge(world);
  if (name === 'star') return shotStar(world);
  if (name === 'targets') return shotTargets(world);
  return shotCollapse(world);
}

// 1-collapse (cover): the demo tower mid-collapse, the wrecking ball
// swung into it, debris and dust everywhere, toolbar and score visible.
function shotCollapse(world) {
  buildDemo(world);
  world.score = 1240;
  world.challengeId = 'star';
  // Swing the wrecking ball into the tower. The demo's short rope (150)
  // only lets the ball swing OVER the tower, never touching it — so for
  // this shot the rope is lengthened to 464 and the ball is parked at
  // the horizontal (1104,36), exactly at rope length. Gravity starts
  // the swing; the ball arcs down-left and smashes the tower's upper
  // rows around step 55, so step 64 catches the collapse mid-flight.
  const wreck = world.parts.find((p) => p.kind === 'wreck');
  if (wreck) {
    wreck.ball.x = 1104; wreck.ball.y = 36;
    wreck.ball.px = wreck.ball.x + 6; // small leftward shove
    wreck.ball.py = wreck.ball.y;
    wreck.constraints[0].rest = 464;
    wreck.len = 464;
  }
  // Stage the collapse: the lattice truss is strong enough to stop the
  // ball dead (it presses into the face and stalls), so the tower's top
  // two rows are pre-weakened — their four steel diagonals are snapped
  // and the top row is shoved left — and the ball's impact then tips
  // the weakened top over. By step 64 the tower is visibly leaning and
  // shedding debris instead of standing intact.
  const tower = world.parts.find((p) => p.kind === 'tower');
  if (tower) {
    // Diagonals are the last 10 constraints, row-major; the top two
    // rows are the last four.
    for (let i = tower.constraints.length - 4; i < tower.constraints.length; i++) {
      tower.constraints[i].broken = true;
    }
    // Top row points are the last three in the grid (row 5, y=380).
    for (let i = tower.points.length - 3; i < tower.points.length; i++) {
      tower.points[i].px = tower.points[i].x + 4; // lean left
    }
  }
  // A couple of extra balls already flying toward the tower.
  const b1 = addBall(world, 700, 180, 0);
  b1.points[0].px = b1.points[0].x + 8;
  const b2 = addBall(world, 760, 120, 3);
  b2.points[0].px = b2.points[0].x + 6;
  world.toast = 'TUMBLEWORKS — Gravity Yard: bangun, lalu runtuhkan!';
  return world;
}

// 2-bridge: a plank bridge sagging across the gap with the test ball
// rolling across its middle span.
function shotBridge(world) {
  world.challengeId = 'bridge';
  // One shared deck chain across the pit, FLAT at 538 — 2px ABOVE the
  // launch shelf (540): the test ball climbs the tiny step and rolls
  // straight onto the deck. A deck level with or below the shelf leaves
  // the ball wedged on the shelf's end corner, going nowhere. The left
  // end starts at x=500, OVER the shelf, so there is no seam.
  const deck = addDeck(world, [[500, 538], [580, 538], [640, 538], [700, 538], [760, 538], [800, 538]]);
  // Posts stand on the BANKS, never over the pit, and share their top
  // point with the deck joint so the beam really carries the deck.
  addDeckPost(world, deck, 0, 500, 600);
  addDeckPost(world, deck, 5, 800, 600);
  // The test ball starts on the launch shelf and rolls right, onto the deck.
  const ball = addBall(world, 480, 515, 1);
  ball.points[0].px = ball.points[0].x - 6; // rolling right, briskly
  world.testBall = ball;
  // A wheel waiting on the right shelf as the "next" test.
  addWheel(world, 860, 512);
  const bal = addBalloon(world, 180, 430);
  bal.points[0].lift = 0.36; // gentle rise so it is mid-air, not at the ceiling
  world.score = 640;
  world.toast = 'BRIDGE THE GAP — bola uji menggelinding di tengah bentang!';
  return world;
}

// 3-star: a tower that reaches the star, star glowing, confetti falling
// and the challenge-complete banner on screen.
function shotStar(world) {
  world.challengeId = 'star';
  // One shared lattice, two cells wide and ten rows tall: from the
  // ground (600) to y=160, just under the star (118, touch radius 44).
  const cx = 640;
  addTower(world, 596, CFG.ground.y, 2, 10);
  // A ball perched on the very top, touching the star's glow.
  addBall(world, cx, 144, 2);
  // A balloon drifting up beside the tower, rising gently.
  const bal = addBalloon(world, 520, 400);
  bal.points[0].lift = 0.36;
  addBall(world, cx - 90, 220, 0);
  world.score = 1890;
  world.challengeDone = true;
  world.star.touched = true;
  addScore(world, CFG.score.challenge, cx, 200, false);
  spawnConfetti(world, cx, 180, 120);
  showBanner(world, 'STAR REACHED!', 'Menaramu menyentuh bintang  +500');
  world.toast = 'REACH THE STAR — selesai! Menara menyentuh bintang.';
  return world;
}

// 4-targets: a bomb just went off under the pedestal — crates flying,
// flash and smoke frozen mid-blast.
function shotTargets(world) {
  world.challengeId = 'targets';
  // Five crates on the pedestal, as the challenge lays them out
  // (3px above its top, their radius — see world.js; spacing 44 keeps
  // every crate inside the pedestal, 1000–1220).
  for (let i = 0; i < 5; i++) addCrate(world, 1020 + i * 44, 540, true);
  // A wrecking ball parked on the left, a ball mid-air.
  addWreckingBall(world, 900, 40);
  const fly1 = addBall(world, 940, 380, 0);
  fly1.points[0].px = fly1.points[0].x - 5;
  // The blast itself, staged by hand: flash, smoke and sparks at the
  // pedestal, and every crate flung up and out as a WHOLE crate (a real
  // explode() call would snap the crates' own wooden joints and shred
  // them into loose points, so the fling is applied directly instead).
  const bx = 1120, by = 540;
  world.flash = 0.85;
  world.shake = 10;
  spawnSmoke(world, bx, by, 16);
  spawnSparks(world, bx, by, 24, '#ff9a3d');
  spawnDust(world, bx, by, 12, '#c98f4e');
  const crates = world.parts.filter((p) => p.kind === 'crate');
  crates.forEach((c, i) => {
    const dir = (i - 2) * 1.8;
    for (const pt of c.points) {
      pt.px = pt.x - dir - 1.5;
      pt.py = pt.y + 6 + Math.abs(i - 2) * 0.8;
    }
  });
  world.score = 1560;
  world.targetsDown = 3;
  world.challengeProgress = 'Peti jatuh: 3 / 5';
  world.toast = "KNOCK 'EM DOWN — ledakan mengangkat peti-peti target!";
  return world;
}

// Run a shot world's physics the fixed number of steps, with the
// challenge checker and break sounds silenced (no audio in shot mode).
export function stepShot(world, name) {
  const steps = SHOT_STEPS[name] ?? 120;
  const noop = () => {};
  for (let i = 0; i < steps; i++) {
    stepPhysics(world, (c) => {
      const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
      spawnDust(world, mx, my, 4, '#b07a3e');
    });
    // Age effects without the per-tick score/challenge logic: updateWorld
    // would also run challenge checks, which we want frozen for shots.
    world.time++;
    for (const e of world.effects) {
      e.x += e.vx; e.y += e.vy; e.life--;
    }
    world.effects = world.effects.filter((e) => e.life > 0);
    world.flash = Math.max(0, world.flash - 0.02);
    world.shake = Math.max(0, world.shake - 0.2);
  }
  // Score HUD for the shot: highest structure top reached.
  let top = CFG.ground.y;
  for (const p of world.points) if (!p.fixed && p.y < top) top = p.y;
  world.bestHeight = Math.max(0, Math.round((CFG.ground.y - top) / 10));
}
