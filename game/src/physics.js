// Verlet physics engine, written from scratch for TUMBLEWORKS.
// A point stores its current and previous position; velocity is the
// difference between them, so gravity and damping act directly on the
// delta. Constraints pull pairs of points back toward their rest length,
// and break when stretched past their material's limit. Circles (balls,
// wheels, balloons, bombs) collide with each other; every point collides
// with the ground, the pit, and the static segments.

import { CFG } from './config.js';

export function makePoint(x, y, opts = {}) {
  return {
    x, y, px: x, py: y,
    r: opts.r ?? 3,
    invMass: opts.fixed ? 0 : 1 / (opts.mass ?? 1),
    fixed: !!opts.fixed,
    // circle flag: participates in circle-vs-circle collision
    circle: !!opts.circle,
    // tag the owner part so the world can group points (e.g. a block's
    // four corners move and break together)
    part: opts.part ?? null,
    // balloon lift, applied as extra upward acceleration
    lift: opts.lift ?? 0,
    // age in steps; balloons pop when they get too old
    age: 0,
    // last impact speed, used for dust puffs and pop sounds
    impact: 0,
  };
}

// A distance constraint. kind 'rod' holds both ways (beam, girder, block
// edge); kind 'rope' only pulls when stretched, never pushes. mat picks
// the material table in CFG; strain 0..1 is recomputed every relaxation.
export function makeConstraint(a, b, kind, mat) {
  const dx = b.x - a.x, dy = b.y - a.y;
  return {
    a, b, kind, mat,
    rest: Math.hypot(dx, dy),
    broken: false,
    strain: 0,
    // visual width when drawn as a beam
    width: kind === 'rope' ? 2 : (mat === 'steel' ? 7 : 9),
  };
}

// One fixed-timestep pass: integrate, relax constraints, collide.
// onBreak is called with a broken constraint so the world can score,
// play a crack sound and spawn dust at the snap point.
export function stepPhysics(world, onBreak) {
  const sim = CFG.sim;
  const pts = world.points;
  const cons = world.constraints;

  for (let s = 0; s < sim.substeps; s++) {
    integrate(pts, world.wind);
    for (let i = 0; i < sim.relaxIterations; i++) {
      relaxConstraints(cons, onBreak);
    }
    collidePoints(pts, world);
    collideCircles(pts);
  }
  // Age every point once per tick (not per substep) for balloon timers.
  for (const p of pts) p.age++;
}

function integrate(pts, wind) {
  const g = CFG.sim.gravity, d = CFG.sim.damping;
  for (const p of pts) {
    if (p.fixed) continue;
    const vx = (p.x - p.px) * d;
    const vy = (p.y - p.py) * d;
    p.px = p.x; p.py = p.y;
    p.x += vx + wind.x;
    p.y += vy + g - p.lift + wind.y;
  }
}

function relaxConstraints(cons, onBreak) {
  for (const c of cons) {
    if (c.broken) continue;
    const a = c.a, b = c.b;
    let dx = b.x - a.x, dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const mat = CFG.materials[c.mat];
    // A rod snaps only when STRETCHED past its material limit.
    // Compression must never snap one: resting weight and the 3px sink
    // of the ground collision squeeze members by a few percent, and
    // counting that as damage makes every standing structure eat itself.
    const strain = Math.max(0, (dist - c.rest) / c.rest);
    c.strain = strain;
    // A stretched rod past its material limit snaps.
    if (c.kind === 'rod' && strain > mat.breakStrain) {
      c.broken = true;
      if (onBreak) onBreak(c);
      continue;
    }
    // Ropes go slack instead of pushing points apart.
    if (c.kind === 'rope' && dist < c.rest) continue;
    const diff = (dist - c.rest) / dist;
    const stiff = mat ? mat.stiff : 1;
    const wSum = a.invMass + b.invMass;
    if (wSum === 0) continue;
    const offX = dx * diff * stiff, offY = dy * diff * stiff;
    a.x += offX * (a.invMass / wSum);
    a.y += offY * (a.invMass / wSum);
    b.x -= offX * (b.invMass / wSum);
    b.y -= offY * (b.invMass / wSum);
  }
}

function collidePoints(pts, world) {
  const groundY = CFG.ground.y;
  const pit = CFG.ground.pit;
  const fr = CFG.sim.groundFriction;
  for (const p of pts) {
    if (p.fixed) continue;
    // Ground: two slabs with the pit between them. Inside the pit the
    // point falls to the pit floor instead.
    const overPit = p.x > pit.x0 && p.x < pit.x1;
    const floorY = overPit ? pit.floorY : groundY;
    if (p.y + p.r >= floorY) {
      const vy = p.y - p.py;
      p.y = floorY - p.r;
      p.py = p.y + vy * 0.2; // small bounce kept, most energy lost
      p.px = p.x - (p.x - p.px) * fr; // ground friction (also at rest:
      // with > the clamp leaves y+r == floorY, so a resting point never
      // got any friction and a post foot could slide sideways freely)
      if (Math.abs(vy) > 4) p.impact = Math.abs(vy);
    }
    // Side walls keep everything inside the yard.
    if (p.x - p.r < 0) { p.x = p.r; }
    if (p.x + p.r > CFG.view.width) { p.x = CFG.view.width - p.r; }
    if (p.y - p.r < 0) { p.y = p.r; p.py = p.y; }
    // Static segments (ramps, shelves, pedestal).
    for (const s of CFG.statics) collideSegment(p, s);
    // Beam and block edges are solid too: a point rests on any unbroken
    // rod constraint that is not its own. This is what lets blocks stack
    // on beams, balls roll on bridges, and wrecking balls smash towers.
    for (const c of world.constraints) collideConstraintSegment(p, c);
  }
}

// A point against one rod constraint, treated as a solid bar of the
// point's radius. Endpoints of the bar itself are skipped (a beam's own
// joints never collide with the beam), as are ropes and broken rods.
function collideConstraintSegment(p, c) {
  if (c.broken || c.kind !== 'rod') return;
  if (p === c.a || p === c.b) return;
  const dx = c.b.x - c.a.x, dy = c.b.y - c.a.y;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - c.a.x) * dx + (p.y - c.a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = c.a.x + dx * t, cy = c.a.y + dy * t;
  let nx = p.x - cx, ny = p.y - cy;
  const dist = Math.hypot(nx, ny);
  // The +0.6 catch margin: a resting point gains 0.34px of gravity per
  // step, so without it a point sitting exactly at distance r slips
  // past the surface in one step and then falls straight through it
  // (crates sliding off the pedestal, balls through the bridge deck).
  if (dist >= p.r + 0.6 || dist === 0) return;
  // Side from the previous position: the point stays on the side it
  // came from. Using the current position alone gets the side wrong on
  // first contact — gravity moves a point exactly on the line 0.34px to
  // the wrong side, and the push then shoves it to r BELOW the beam,
  // inside the solid (that is how wheels snapped their steel spokes).
  let pt = ((p.px - c.a.x) * dx + (p.py - c.a.y) * dy) / len2;
  pt = Math.max(0, Math.min(1, pt));
  const pcx = c.a.x + dx * pt, pcy = c.a.y + dy * pt;
  const sdx = p.px - pcx, sdy = p.py - pcy;
  const sdist = Math.hypot(sdx, sdy);
  if (sdist > 0.001) { nx = sdx / sdist; ny = sdy / sdist; }
  else { nx /= dist; ny /= dist; }
  // Place the point exactly r from the beam, on the chosen side.
  p.x = cx + nx * p.r; p.y = cy + ny * p.r;
  const vx = p.x - p.px, vy = p.y - p.py;
  const into = vx * nx + vy * ny;
  if (into < 0) {
    p.px = p.x - (vx - into * nx) * 0.98;
    p.py = p.y - (vy - into * ny) * 0.98;
    if (Math.abs(into) > 4) p.impact = Math.abs(into);
  }
}

function collideSegment(p, s) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = s.x1 + dx * t, cy = s.y1 + dy * t;
  let nx = p.x - cx, ny = p.y - cy;
  const dist = Math.hypot(nx, ny);
  // Same +0.6 catch margin as the rod segments: without it a point
  // resting on a static bar slips past in one gravity step and falls through.
  if (dist >= p.r + 0.6 || dist === 0) return;
  // Side from the previous position (see collideConstraintSegment):
  // the point stays on the side it came from, so it rests ON the bar
  // instead of being shoved to r below it, inside the solid.
  let pt = ((p.px - s.x1) * dx + (p.py - s.y1) * dy) / len2;
  pt = Math.max(0, Math.min(1, pt));
  const pcx = s.x1 + dx * pt, pcy = s.y1 + dy * pt;
  const sdx = p.px - pcx, sdy = p.py - pcy;
  const sdist = Math.hypot(sdx, sdy);
  if (sdist > 0.001) { nx = sdx / sdist; ny = sdy / sdist; }
  else { nx /= dist; ny /= dist; }
  // Place the point exactly r from the bar, on the chosen side.
  p.x = cx + nx * p.r; p.y = cy + ny * p.r;
  // Kill the velocity component into the surface, keep the slide.
  const vx = p.x - p.px, vy = p.y - p.py;
  const into = vx * nx + vy * ny;
  if (into < 0) {
    p.px = p.x - (vx - into * nx) * 0.98;
    p.py = p.y - (vy - into * ny) * 0.98;
    if (Math.abs(into) > 4) p.impact = Math.abs(into);
  }
}

// Circle-vs-circle: balls, wheels, balloons and bombs push each other
// apart with a little bounce. Points flagged circle carry their radius.
function collideCircles(pts) {
  const rest = CFG.sim.restitution;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    if (!a.circle) continue;
    for (let j = i + 1; j < pts.length; j++) {
      const b = pts[j];
      if (!b.circle) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const dist = Math.sqrt(d2);
      const nx = dx / dist, ny = dy / dist;
      const overlap = (min - dist) / 2;
      const wSum = a.invMass + b.invMass;
      if (wSum === 0) continue;
      a.x -= nx * overlap * (a.invMass / wSum) * 2;
      a.y -= ny * overlap * (a.invMass / wSum) * 2;
      b.x += nx * overlap * (b.invMass / wSum) * 2;
      b.y += ny * overlap * (b.invMass / wSum) * 2;
      // A touch of bounce so balls feel lively instead of sticky.
      const rvx = (b.x - b.px) - (a.x - a.px);
      const rvy = (b.y - b.py) - (a.y - a.py);
      const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        const imp = -vn * rest * 0.5;
        a.px += nx * imp * (a.invMass / wSum);
        a.py += ny * imp * (a.invMass / wSum);
        b.px -= nx * imp * (b.invMass / wSum);
        b.py -= ny * imp * (b.invMass / wSum);
      }
    }
  }
}

// Add an impulse to a point: velocity is (pos - prev), so pushing the
// previous position backwards speeds the point forwards.
export function applyImpulse(p, ix, iy) {
  p.px -= ix;
  p.py -= iy;
}

// Radial blast: push every point away from (x, y) with force falling off
// with distance, and snap weak constraints near the core. Returns the
// number of constraints broken so the world can score the blast.
export function explode(world, x, y, power, onBreak) {
  let broken = 0;
  for (const p of world.points) {
    if (p.fixed) continue;
    const dx = p.x - x, dy = p.y - y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > power) continue;
    const fall = 1 - dist / power;
    const push = 14 * fall + 3;
    applyImpulse(p, (dx / dist) * push, (dy / dist) * push - 2 * fall);
  }
  for (const c of world.constraints) {
    if (c.broken) continue;
    const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
    const dist = Math.hypot(mx - x, my - y);
    const mat = CFG.materials[c.mat];
    if (dist < power * 0.55 && mat.breakStrain < 0.2) {
      c.broken = true;
      broken++;
      if (onBreak) onBreak(c);
    }
  }
  return broken;
}
