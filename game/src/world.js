// World state for TUMBLEWORKS: the parts the player builds, the tools,
// the three challenges, the score, and every visual effect (dust, smoke,
// confetti, floating score popups, flash, screen shake). The physics
// engine only sees points and constraints; this file owns what they mean.

import { CFG } from './config.js';
import { makePoint, makeConstraint, explode } from './physics.js';
import { makeRng, rngInt, rngPick } from './random.js';

export function createWorld() {
  return {
    points: [],
    constraints: [],
    parts: [],        // { kind, points[], constraints[], x, y, ... }
    effects: [],      // dust / smoke / confetti / sparks
    popups: [],       // floating "+25" score texts
    flash: 0,         // explosion flash 0..1
    shake: 0,         // screen shake magnitude
    score: 0,
    bestHeight: 0,    // highest structure top reached (px above ground)
    tool: 'beam',
    paused: false,
    challengeId: 'star',
    challengeDone: false,
    challengeProgress: '',
    banner: null,     // { text, sub, until } big center message
    toast: '',
    wind: { x: 0, y: 0 },
    star: { ...CFG.challenges.star.star, touched: false },
    testBall: null,   // the bridge challenge's rolling ball (a part)
    targetsDown: 0,
    rng: makeRng((Date.now() % 2147483647) || 7),
    time: 0,
    demoBuilt: false,
  };
}

// ---- part builders: each one adds points + constraints + a part record --

function registerPart(world, kind, pts, cons, extra = {}) {
  if (world.points.length + pts.length > CFG.sim.maxPoints) return null;
  if (world.constraints.length + cons.length > CFG.sim.maxConstraints) return null;
  for (const p of pts) world.points.push(p);
  for (const c of cons) world.constraints.push(c);
  const part = { kind, points: pts, constraints: cons, ...extra };
  world.parts.push(part);
  return part;
}

export function addBeam(world, x1, y1, x2, y2, mat = 'wood') {
  const a = makePoint(x1, y1, { mass: 1 });
  const b = makePoint(x2, y2, { mass: 1 });
  const c = makeConstraint(a, b, 'rod', mat);
  const part = registerPart(world, mat === 'steel' ? 'girder' : 'beam', [a, b], [c], { mat });
  if (part) addScore(world, CFG.score.placePart, (x1 + x2) / 2, (y1 + y2) / 2, false);
  return part;
}

export function addBlock(world, cx, cy, size = 44) {
  const h = size / 2;
  const tl = makePoint(cx - h, cy - h, { mass: 1.4 });
  const tr = makePoint(cx + h, cy - h, { mass: 1.4 });
  const br = makePoint(cx + h, cy + h, { mass: 1.4 });
  const bl = makePoint(cx - h, cy + h, { mass: 1.4 });
  const pts = [tl, tr, br, bl];
  const cons = [
    makeConstraint(tl, tr, 'rod', 'stone'),
    makeConstraint(tr, br, 'rod', 'stone'),
    makeConstraint(br, bl, 'rod', 'stone'),
    makeConstraint(bl, tl, 'rod', 'stone'),
    makeConstraint(tl, br, 'rod', 'stone'),
    makeConstraint(tr, bl, 'rod', 'stone'),
  ];
  const part = registerPart(world, 'block', pts, cons, { size });
  if (part) addScore(world, CFG.score.placePart, cx, cy, false);
  return part;
}

export function addWheel(world, cx, cy) {
  const R = CFG.parts.wheel.radius;
  // Balanced masses (hub and rim both 1.0): a heavy hub on light rim
  // points yanks the rim around at every relaxation pass and the steel
  // spokes stretch past their 5.5% limit — the wheel falls apart the
  // moment it rests on a shelf. Equal masses keep the wheel rigid.
  const hub = makePoint(cx, cy, { mass: 1.0, r: 6, circle: true });
  const rim = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    rim.push(makePoint(cx + Math.cos(a) * R, cy + Math.sin(a) * R, { mass: 1.0, r: 5, circle: true }));
  }
  const cons = [];
  for (let i = 0; i < 8; i++) {
    cons.push(makeConstraint(hub, rim[i], 'rod', 'steel'));
    cons.push(makeConstraint(rim[i], rim[(i + 1) % 8], 'rod', 'steel'));
  }
  const part = registerPart(world, 'wheel', [hub, ...rim], cons, { radius: R });
  if (part) addScore(world, CFG.score.placePart, cx, cy, false);
  return part;
}

export function addBall(world, cx, cy, colorIdx = -1) {
  const R = CFG.parts.ball.radius;
  const color = colorIdx >= 0
    ? CFG.parts.ball.colors[colorIdx % CFG.parts.ball.colors.length]
    : rngPick(world.rng, CFG.parts.ball.colors);
  const p = makePoint(cx, cy, { mass: CFG.parts.ball.mass, r: R, circle: true });
  const part = registerPart(world, 'ball', [p], [], { radius: R, color });
  if (part) addScore(world, CFG.score.placePart, cx, cy, false);
  return part;
}

export function addBalloon(world, cx, cy) {
  const R = CFG.parts.balloon.radius;
  const colors = ['#e4572e', '#f2b705', '#2e86e4', '#c65df0', '#7bc950'];
  const p = makePoint(cx, cy, {
    mass: CFG.parts.balloon.mass, r: R, circle: true,
    lift: CFG.parts.balloon.lift,
  });
  const part = registerPart(world, 'balloon', [p], [], {
    radius: R, color: rngPick(world.rng, colors),
    born: world.time,
  });
  if (part) addScore(world, CFG.score.placePart, cx, cy, false);
  return part;
}

export function addBomb(world, cx, cy) {
  const R = CFG.parts.bomb.radius;
  const p = makePoint(cx, cy, { mass: CFG.parts.bomb.mass, r: R, circle: true });
  const part = registerPart(world, 'bomb', [p], [], {
    radius: R, fuse: CFG.parts.bomb.fuse, born: world.time,
  });
  if (part) addScore(world, CFG.score.placePart, cx, cy, false);
  return part;
}

export function addCrate(world, cx, cy, target = false) {
  const s = CFG.parts.crate.size;
  const h = s / 2;
  const tl = makePoint(cx - h, cy - h, { mass: 1.2 });
  const tr = makePoint(cx + h, cy - h, { mass: 1.2 });
  const br = makePoint(cx + h, cy + h, { mass: 1.2 });
  const bl = makePoint(cx - h, cy + h, { mass: 1.2 });
  const pts = [tl, tr, br, bl];
  const cons = [
    makeConstraint(tl, tr, 'rod', 'wood'),
    makeConstraint(tr, br, 'rod', 'wood'),
    makeConstraint(br, bl, 'rod', 'wood'),
    makeConstraint(bl, tl, 'rod', 'wood'),
    makeConstraint(tl, br, 'rod', 'wood'),
  ];
  return registerPart(world, 'crate', pts, cons, { size: s, target, down: false });
}

export function addWreckingBall(world, ax, ay) {
  const R = CFG.parts.wrecking.radius;
  const len = CFG.parts.wrecking.ropeLen;
  const anchor = makePoint(ax, ay, { fixed: true });
  const ball = makePoint(ax, ay + len, { mass: CFG.parts.wrecking.mass, r: R, circle: true });
  const rope = makeConstraint(anchor, ball, 'rope', 'rope');
  rope.rest = len;
  const part = registerPart(world, 'wreck', [anchor, ball], [rope], {
    anchor, ball, radius: R, len,
  });
  if (part) addScore(world, CFG.score.placePart, ax, ay, false);
  return part;
}

export function addRope(world, pa, pb) {
  const c = makeConstraint(pa, pb, 'rope', 'rope');
  const part = registerPart(world, 'rope', [], [c], {});
  if (part) addScore(world, CFG.score.placePart, (pa.x + pb.x) / 2, (pa.y + pb.y) / 2, false);
  return part;
}

// A deck: a chain of beams that SHARE their joint points, so the whole
// span holds together and sags as one piece (separate beams with
// coincident endpoints would just fall apart). Returns the part; its
// points array is the joint list, useful for posts and ropes.
export function addDeck(world, pts, mat = 'wood') {
  const points = pts.map(([x, y]) => makePoint(x, y, { mass: 1 }));
  const cons = [];
  for (let i = 0; i < points.length - 1; i++) {
    cons.push(makeConstraint(points[i], points[i + 1], 'rod', mat));
  }
  // Diagonal truss members: a chain of rods folds like a rope under
  // its own weight, but with a diagonal across every bay the chain
  // becomes a rigid truss and the deck stays level.
  for (let i = 0; i < points.length - 2; i++) {
    cons.push(makeConstraint(points[i], points[i + 2], 'rod', mat));
  }
  return registerPart(world, 'deck', points, cons, { mat, jointCount: points.length });
}

// A tower as one shared lattice: grid points owned jointly by every
// cell, so the structure is a proper truss. Stacking separate blocks
// does NOT work — their coincident corners squeeze each other's edges
// past the breaking strain in the very first step. A lattice stands
// until something smashes it, then its joints snap progressively.
export function addTower(world, x0, baseY, cols, rows, cell = 44) {
  const grid = [];
  for (let r = 0; r <= rows; r++) {
    const rowPts = [];
    for (let c = 0; c <= cols; c++) {
      rowPts.push(makePoint(x0 + c * cell, baseY - r * cell, { mass: 1 }));
    }
    grid.push(rowPts);
  }
  const cons = [];
  // Horizontal and vertical members, shared between neighbouring cells.
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      cons.push(makeConstraint(grid[r][c], grid[r][c + 1], 'rod', 'wood'));
    }
  }
  for (let c = 0; c <= cols; c++) {
    for (let r = 0; r < rows; r++) {
      cons.push(makeConstraint(grid[r][c], grid[r + 1][c], 'rod', 'wood'));
    }
  }
  // One steel diagonal per cell, alternating direction, for shear strength.
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const bl = grid[r][c], br = grid[r][c + 1];
      const tl = grid[r + 1][c], tr = grid[r + 1][c + 1];
      if ((r + c) % 2 === 0) cons.push(makeConstraint(bl, tr, 'rod', 'steel'));
      else cons.push(makeConstraint(tl, br, 'rod', 'steel'));
      cells.push({ tl, tr, br, bl });
    }
  }
  const points = grid.flat();
  const part = registerPart(world, 'tower', points, cons, { cells, cols, rows, cell });
  if (part) addScore(world, CFG.score.placePart * cells.length, x0 + (cols * cell) / 2, baseY - (rows * cell) / 2, false);
  return part;
}

// A post that holds a deck up: the post's top endpoint IS the deck
// joint point itself (shared), so the post beam carries the deck's
// weight through a real constraint. A separate post point placed at
// the same coordinates does not work — the two points never touch,
// the joint has nothing to rest on, and the deck falls into the pit.
export function addDeckPost(world, deck, jointIdx, baseX, baseY, mat = 'wood') {
  if (!deck || !deck.points[jointIdx]) return null;
  const top = deck.points[jointIdx];
  // The foot is planted: a post's base is fixed to the ground, so the
  // deck's sideways pull cannot drag it along and topple the post.
  const base = makePoint(baseX, baseY, { mass: 1, fixed: true });
  const c = makeConstraint(base, top, 'rod', mat);
  deck.points.push(base);
  deck.constraints.push(c);
  world.points.push(base);
  world.constraints.push(c);
  // A single rod from a fixed foot is a pendulum: the deck would swing
  // down and hang from it. A diagonal brace from the foot to the
  // neighbouring joint closes the triangle and locks the deck level.
  const neighbourIdx = jointIdx + 1 < (deck.jointCount ?? 0) ? jointIdx + 1 : jointIdx - 1;
  if (neighbourIdx >= 0 && deck.points[neighbourIdx]) {
    const brace = makeConstraint(base, deck.points[neighbourIdx], 'rod', mat);
    deck.constraints.push(brace);
    world.constraints.push(brace);
  }
  return c;
}

// ---- removal ----

export function removePart(world, part) {
  for (const c of part.constraints) c.broken = true;
  world.points = world.points.filter((p) => !part.points.includes(p));
  world.constraints = world.constraints.filter((c) => !part.constraints.includes(c));
  world.parts = world.parts.filter((p) => p !== part);
  spawnDust(world, part.points[0]?.x ?? 0, part.points[0]?.y ?? 0, 8, '#9a9a92');
}

export function clearYard(world) {
  world.points = [];
  world.constraints = [];
  world.parts = [];
  world.effects = [];
  world.popups = [];
  world.testBall = null;
  world.targetsDown = 0;
  world.challengeDone = false;
  world.star.touched = false;
  world.flash = 0; world.shake = 0;
}

// ---- score, effects ----

export function addScore(world, n, x, y, popup = true) {
  world.score += n;
  if (popup && x !== undefined) {
    world.popups.push({ x, y, text: `+${n}`, life: 70, max: 70 });
  }
}

export function spawnDust(world, x, y, n, color) {
  for (let i = 0; i < n; i++) {
    world.effects.push({
      kind: 'dust', x, y,
      vx: (world.rng() - 0.5) * 3, vy: -world.rng() * 2.4,
      life: rngInt(world.rng, 25, 50), max: 50,
      size: rngInt(world.rng, 3, 7), color,
    });
  }
}

export function spawnSmoke(world, x, y, n) {
  for (let i = 0; i < n; i++) {
    world.effects.push({
      kind: 'smoke', x: x + (world.rng() - 0.5) * 40, y: y + (world.rng() - 0.5) * 30,
      vx: (world.rng() - 0.5) * 1.2, vy: -0.6 - world.rng() * 1.2,
      life: rngInt(world.rng, 50, 100), max: 100,
      size: rngInt(world.rng, 10, 22), color: '#5c5c5c',
    });
  }
}

export function spawnConfetti(world, x, y, n = 80) {
  const colors = ['#e4572e', '#f2b705', '#2e86e4', '#7bc950', '#c65df0'];
  for (let i = 0; i < n; i++) {
    world.effects.push({
      kind: 'confetti',
      x: x + (world.rng() - 0.5) * 260, y: y - world.rng() * 60,
      vx: (world.rng() - 0.5) * 2.4, vy: 1 + world.rng() * 1.6,
      life: rngInt(world.rng, 90, 160), max: 160,
      size: rngInt(world.rng, 4, 8), color: rngPick(world.rng, colors),
      spin: world.rng() * 0.3,
    });
  }
}

export function spawnSparks(world, x, y, n, color = '#ffd94d') {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const sp = 2 + world.rng() * 6;
    world.effects.push({
      kind: 'spark', x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
      life: rngInt(world.rng, 15, 35), max: 35,
      size: rngInt(world.rng, 2, 4), color,
    });
  }
}

export function showBanner(world, text, sub) {
  world.banner = { text, sub, until: world.time + 60 * 3 };
}

// Called when a constraint snaps: dust at the break, points, sound hook.
export function onConstraintBreak(world, c, sfx) {
  const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
  spawnDust(world, mx, my, 10, '#b07a3e');
  addScore(world, CFG.score.breakBeam, mx, my);
  world.shake = Math.max(world.shake, 3);
  if (sfx) sfx('crack');
}

// ---- bombs, balloons, challenges: per-tick updates ----

export function updateWorld(world, sfx) {
  world.time++;
  world.flash = Math.max(0, world.flash - 0.06);
  world.shake = Math.max(0, world.shake - 0.35);
  // Effects age out.
  for (const e of world.effects) {
    e.x += e.vx; e.y += e.vy;
    if (e.kind === 'dust' || e.kind === 'smoke') e.vy -= 0.02;
    if (e.kind === 'confetti') { e.vy += 0.03; e.x += Math.sin((e.life + e.size) * 0.1) * 0.6; }
    if (e.kind === 'spark') e.vy += 0.15;
    e.life--;
  }
  world.effects = world.effects.filter((e) => e.life > 0);
  for (const p of world.popups) { p.y -= 0.7; p.life--; }
  world.popups = world.popups.filter((p) => p.life > 0);

  // Bombs tick down, then blow.
  for (const part of [...world.parts]) {
    if (part.kind !== 'bomb') continue;
    const p = part.points[0];
    const age = world.time - part.born;
    if (age >= part.fuse || p.impact > 9) {
      detonate(world, part, sfx);
    }
    p.impact = 0;
  }
  // Balloons pop when old or slammed.
  for (const part of [...world.parts]) {
    if (part.kind !== 'balloon') continue;
    const p = part.points[0];
    if (world.time - part.born > CFG.parts.balloon.maxAge || p.impact > 8) {
      spawnSparks(world, p.x, p.y, 12, part.color);
      world.points = world.points.filter((q) => q !== p);
      world.parts = world.parts.filter((q) => q !== part);
      if (sfx) sfx('pop');
    }
    p.impact = 0;
  }
  // Track the highest point any player part has reached.
  let top = CFG.ground.y;
  for (const p of world.points) if (!p.fixed && p.y < top) top = p.y;
  const height = Math.max(0, Math.round((CFG.ground.y - top) / 10));
  if (height > world.bestHeight) world.bestHeight = height;

  checkChallenges(world, sfx);
}

export function detonate(world, bombPart, sfx) {
  const p = bombPart.points[0];
  const x = p.x, y = p.y;
  world.points = world.points.filter((q) => q !== p);
  world.parts = world.parts.filter((q) => q !== bombPart);
  explode(world, x, y, CFG.parts.bomb.blast, (c) => onConstraintBreak(world, c, sfx));
  world.flash = 1;
  world.shake = 12;
  spawnSmoke(world, x, y, 14);
  spawnSparks(world, x, y, 20, '#ff9a3d');
  spawnDust(world, x, y, 10, '#3a3a3a');
  if (sfx) sfx('boom');
}

function checkChallenges(world, sfx) {
  if (world.challengeDone) return;
  if (world.challengeId === 'star') {
    // Any player point touching the star's glow radius wins.
    for (const p of world.points) {
      if (p.fixed) continue;
      const d = Math.hypot(p.x - world.star.x, p.y - world.star.y);
      if (d < world.star.r + 14) {
        completeChallenge(world, sfx, 'STAR REACHED!', 'Menaramu menyentuh bintang');
        return;
      }
    }
    const top = Math.min(...world.points.filter((p) => !p.fixed).map((p) => p.y), CFG.ground.y);
    world.challengeProgress = `Tinggi menara: ${Math.max(0, Math.round((CFG.ground.y - top) / 10))} m / ${Math.round((CFG.ground.y - world.star.y) / 10)} m`;
  } else if (world.challengeId === 'bridge') {
    const ball = world.testBall;
    if (ball) {
      const bp = ball.points[0];
      world.challengeProgress = `Bola uji di x=${Math.round(bp.x)} — sampai ke ${CFG.challenges.bridge.winX} untuk menang`;
      if (bp.x > CFG.challenges.bridge.winX && bp.y < CFG.ground.y - 4) {
        completeChallenge(world, sfx, 'BRIDGE CROSSED!', 'Bola uji sampai di seberang');
        return;
      }
      if (bp.y > CFG.ground.y + 30) {
        world.challengeProgress = 'Bola jatuh ke lubang! Bangun lagi jembatannya';
      }
    } else {
      world.challengeProgress = 'Luncurkan bola uji dari tanjakan kiri';
    }
  } else if (world.challengeId === 'targets') {
    let down = 0;
    for (const part of world.parts) {
      if (part.kind !== 'crate' || !part.target || part.down) continue;
      const cy = part.points.reduce((s, p) => s + p.y, 0) / part.points.length;
      const cx = part.points.reduce((s, p) => s + p.x, 0) / part.points.length;
      if (cy > CFG.statics[2].y1 + 26 || cx < 980 || cx > 1240) {
        part.down = true;
        addScore(world, CFG.score.targetDown, cx, cy);
        spawnDust(world, cx, cy, 8, '#c98f4e');
      }
    }
    down = world.parts.filter((p) => p.kind === 'crate' && p.target && p.down).length;
    world.targetsDown = down;
    world.challengeProgress = `Peti jatuh: ${down} / 5`;
    if (down >= 5) {
      completeChallenge(world, sfx, 'ALL TARGETS DOWN!', 'Kelima peti berhasil dijatuhkan');
    }
  }
}

function completeChallenge(world, sfx, text, sub) {
  world.challengeDone = true;
  addScore(world, CFG.score.challenge, CFG.view.width / 2, 200);
  spawnConfetti(world, CFG.view.width / 2, 180, 110);
  showBanner(world, text, sub);
  if (sfx) sfx('fanfare');
}

// Give the bridge test ball a rolling start to the right.
export function launchTestBall(world) {
  const ball = world.testBall;
  if (!ball) return;
  const p = ball.points[0];
  p.px = p.x - 2.5;
}

// How many parts of one kind the yard currently holds.
export function countParts(world, kind) {
  return world.parts.filter((p) => p.kind === kind).length;
}

// ---- challenge setups: clear the yard and lay out each challenge ----

export function setupChallenge(world, id) {
  clearYard(world);
  world.challengeId = id;
  world.demoBuilt = false;
  if (id === 'star') {
    // A starter base so the player is not starting from bare dirt.
    addBlock(world, 640, CFG.ground.y - 22, 44);
    addBlock(world, 596, CFG.ground.y - 22, 44);
    addBlock(world, 684, CFG.ground.y - 22, 44);
    world.toast = 'Bangun menara dari balok dan beam sampai ke bintang!';
  } else if (id === 'bridge') {
    const ball = addBall(world, CFG.challenges.bridge.testBall.x, CFG.challenges.bridge.testBall.y, 1);
    world.testBall = ball;
    launchTestBall(world);
    world.toast = 'Rentangkan jembatan di atas lubang, lalu dorong bola uji ke kanan.';
  } else if (id === 'targets') {
    // Crates rest 3px above the pedestal top (their radius): a point
    // placed exactly ON the surface is pushed to the wrong side by the
    // first gravity step and sinks straight through the pedestal.
    // Spacing 44 keeps every crate inside the pedestal (1000–1220).
    for (let i = 0; i < 5; i++) {
      addCrate(world, 1020 + i * 44, 540, true);
    }
    addWreckingBall(world, 900, 40);
    world.toast = 'Jatuhkan kelima peti dari meja — pakai bola penghancur atau bom!';
  }
}

// The demo yard: a showcase scene and the base of the cover screenshot.
export function buildDemo(world) {
  clearYard(world);
  world.demoBuilt = true;
  // Tower as one shared lattice, two cells wide and five rows high.
  // It stands on its own until the wrecking ball smashes it.
  addTower(world, 398, CFG.ground.y, 2, 5);
  // Plank deck over the pit, held up by two posts on the banks (never
  // over the pit itself — a post over the gap falls into it).
  const deck = addDeck(world, [[540, 556], [620, 556], [700, 556], [780, 556]]);
  addDeckPost(world, deck, 0, 540, 600);
  addDeckPost(world, deck, 3, 780, 600);
  // Five target crates on the pedestal, right side (3px above its top,
  // their radius — see the note above about resting on a surface).
  // Spacing 44 keeps every crate inside the pedestal (1000–1220).
  for (let i = 0; i < 5; i++) addCrate(world, 1020 + i * 44, 540, true);
  // Wrecking ball hanging from a crane anchor above the pit, pre-swung
  // so it rocks back and forth and smacks the tower on its own.
  const wreck = addWreckingBall(world, 640, 36);
  if (wreck) {
    wreck.ball.px = wreck.ball.x + 9; // leftward swing
  }
  // Two balls in the air and one balloon drifting.
  addBall(world, 820, 300, 0);
  addBall(world, 880, 220, 2);
  addBalloon(world, 240, 260);
  world.toast = 'Demo yard — tekan D untuk demo, 1-9 untuk perkakas, Space jeda.';
}
