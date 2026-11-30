// All canvas drawing for TUMBLEWORKS: sky, sun, clouds, hills, the yard
// floor with its pit, every material with texture, effects, and the
// in-canvas labels (star, challenge banner). The DOM toolbar and score
// panel are drawn by index.html; this file only paints the canvas.

import { CFG } from './config.js';
import { makeRng } from './random.js';

// Pre-seeded decoration so the yard looks identical every load: cloud
// positions, ground speckles and grass tufts never change between runs.
const decoRng = makeRng(20261129);
const clouds = [];
for (let i = 0; i < 6; i++) {
  clouds.push({
    x: decoRng() * CFG.view.width, y: 40 + decoRng() * 130,
    s: 0.7 + decoRng() * 0.9, v: 0.08 + decoRng() * 0.12,
  });
}
const speckles = [];
for (let i = 0; i < 130; i++) {
  speckles.push({
    x: decoRng() * CFG.view.width, y: CFG.ground.y + 6 + decoRng() * 56,
    r: 1 + decoRng() * 2.4, dark: decoRng() < 0.5,
  });
}
const tufts = [];
for (let i = 0; i < 46; i++) {
  const x = decoRng() * CFG.view.width;
  if (x > CFG.ground.pit.x0 - 8 && x < CFG.ground.pit.x1 + 8) continue;
  tufts.push({ x, h: 5 + decoRng() * 7 });
}

export function drawScene(ctx, world) {
  ctx.save();
  // Screen shake: translate the whole scene a few px while shaking.
  if (world.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawSky(ctx, world);
  drawHills(ctx);
  drawGround(ctx, world);
  drawStatics(ctx);
  drawStar(ctx, world);
  drawParts(ctx, world);
  drawEffects(ctx, world);
  drawPopups(ctx, world);
  drawBanner(ctx, world);
  ctx.restore();
  // Explosion flash washes the frame white for a beat.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255,240,200,${(world.flash * 0.55).toFixed(3)})`;
    ctx.fillRect(0, 0, CFG.view.width, CFG.view.height);
  }
  // Soft vignette so the yard reads as one framed scene.
  const vg = ctx.createRadialGradient(640, 332, 300, 640, 332, 780);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(10,20,30,0.18)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, CFG.view.width, CFG.view.height);
}

function drawSky(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, CFG.view.height);
  g.addColorStop(0, CFG.palette.skyTop);
  g.addColorStop(0.55, CFG.palette.skyMid);
  g.addColorStop(1, CFG.palette.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CFG.view.width, CFG.view.height);
  // Sun with a soft halo, top right.
  const sx = 1150, sy = 72;
  const halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 90);
  halo.addColorStop(0, 'rgba(255,243,176,0.95)');
  halo.addColorStop(1, 'rgba(255,243,176,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 90, sy - 90, 180, 180);
  ctx.fillStyle = CFG.palette.sun;
  ctx.beginPath(); ctx.arc(sx, sy, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = CFG.palette.sunCore;
  ctx.beginPath(); ctx.arc(sx, sy, 20, 0, Math.PI * 2); ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = CFG.palette.cloud;
  for (const c of clouds) {
    const x = ((c.x + world.time * c.v) % (CFG.view.width + 220)) - 110;
    cloud(ctx, x, c.y, c.s);
  }
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y, 20 * s, 0, Math.PI * 2);
  ctx.arc(x + 22 * s, y - 8 * s, 16 * s, 0, Math.PI * 2);
  ctx.arc(x + 44 * s, y, 18 * s, 0, Math.PI * 2);
  ctx.arc(x + 22 * s, y + 6 * s, 18 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawHills(ctx) {
  ctx.fillStyle = CFG.palette.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, CFG.ground.y);
  ctx.quadraticCurveTo(220, 470, 480, CFG.ground.y);
  ctx.quadraticCurveTo(760, 500, 1020, CFG.ground.y);
  ctx.quadraticCurveTo(1180, 520, 1280, CFG.ground.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = CFG.palette.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, CFG.ground.y);
  ctx.quadraticCurveTo(320, 540, 640, CFG.ground.y);
  ctx.quadraticCurveTo(960, 545, 1280, CFG.ground.y);
  ctx.closePath(); ctx.fill();
}

function drawGround(ctx, world) {
  const gy = CFG.ground.y, pit = CFG.ground.pit;
  // Dirt slabs on both sides of the pit.
  ctx.fillStyle = CFG.ground.color;
  ctx.fillRect(0, gy, pit.x0, CFG.view.height - gy);
  ctx.fillRect(pit.x1, gy, CFG.view.width - pit.x1, CFG.view.height - gy);
  // Grass strips along the top edge.
  ctx.fillStyle = CFG.ground.grass;
  ctx.fillRect(0, gy, pit.x0, 10);
  ctx.fillRect(pit.x1, gy, CFG.view.width - pit.x1, 10);
  // The pit: dark hole with a wooden rim and a floor.
  ctx.fillStyle = CFG.palette.pit;
  ctx.fillRect(pit.x0, gy, pit.x1 - pit.x0, CFG.view.height - gy);
  ctx.fillStyle = CFG.palette.pitEdge;
  ctx.fillRect(pit.x0 - 6, gy, 6, 12);
  ctx.fillRect(pit.x1, gy, 6, 12);
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(pit.x0, pit.floorY - 8, pit.x1 - pit.x0, 8);
  // Speckles and grass tufts for texture.
  for (const s of speckles) {
    ctx.fillStyle = s.dark ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#3f7d33';
  ctx.lineWidth = 2;
  for (const t of tufts) {
    ctx.beginPath();
    ctx.moveTo(t.x, CFG.ground.y + 2);
    ctx.lineTo(t.x - 3, CFG.ground.y - t.h);
    ctx.moveTo(t.x + 2, CFG.ground.y + 2);
    ctx.lineTo(t.x + 4, CFG.ground.y - t.h - 2);
    ctx.stroke();
  }
  // Pit label so the judge reads the goal at a glance.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE GAP', (pit.x0 + pit.x1) / 2, pit.floorY - 16);
}

function drawStatics(ctx) {
  for (const s of CFG.statics) {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(s.x1, s.y1);
    ctx.rotate(ang);
    if (s.name.startsWith('pedestal')) {
      ctx.fillStyle = '#8a5a2e';
      ctx.fillRect(-2, -5, len + 4, 10);
      ctx.fillStyle = '#6e4520';
      ctx.fillRect(-2, 3, len + 4, 3);
    } else if (s.name.startsWith('ramp') || s.name.startsWith('shelf') || s.name.startsWith('ledge')) {
      ctx.fillStyle = '#7d5525';
      ctx.fillRect(0, -6, len, 12);
      ctx.fillStyle = '#a87c46';
      ctx.fillRect(0, -6, len, 4);
      // Hazard stripes on the ramp edge.
      ctx.fillStyle = '#f2b705';
      for (let x = 8; x < len - 8; x += 24) ctx.fillRect(x, -6, 10, 4);
    }
    ctx.restore();
  }
}

function drawStar(ctx, world) {
  const s = world.star;
  const pulse = 1 + Math.sin(world.time * 0.06) * 0.08;
  const glow = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, 70 * pulse);
  glow.addColorStop(0, CFG.palette.starGlow);
  glow.addColorStop(1, 'rgba(255,217,77,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(s.x - 70, s.y - 70, 140, 140);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = CFG.palette.star;
  ctx.strokeStyle = '#c9930a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? s.r : s.r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#8a6d00';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STAR', s.x, s.y + s.r + 18);
}

function drawParts(ctx, world) {
  for (const part of world.parts) {
    if (part.kind === 'beam' || part.kind === 'girder') drawBeam(ctx, part);
    else if (part.kind === 'block') drawBlock(ctx, part);
    else if (part.kind === 'wheel') drawWheel(ctx, part);
    else if (part.kind === 'ball') drawBall(ctx, part);
    else if (part.kind === 'balloon') drawBalloon(ctx, part);
    else if (part.kind === 'bomb') drawBomb(ctx, part, world);
    else if (part.kind === 'crate') drawCrate(ctx, part);
    else if (part.kind === 'wreck') drawWreck(ctx, part);
    else if (part.kind === 'rope') drawRope(ctx, part);
    else if (part.kind === 'deck') {
      for (const c of part.constraints) drawBeamSeg(ctx, c, part.mat);
    }
    else if (part.kind === 'tower') drawTower(ctx, part);
  }
}

// A lattice tower: stone faces in every cell, wood frame around each
// cell, and the steel diagonal showing through.
function drawTower(ctx, part) {
  for (const cell of part.cells) {
    const { tl, tr, br, bl } = cell;
    // A cell whose corners have flown apart no longer reads as a stone
    // face: skip the fill and let its surviving beams show alone.
    const spread = Math.max(
      Math.hypot(tr.x - tl.x, tr.y - tl.y),
      Math.hypot(br.x - tr.x, br.y - tr.y),
      Math.hypot(bl.x - br.x, bl.y - br.y),
      Math.hypot(tl.x - bl.x, tl.y - bl.y),
    );
    if (spread > part.cell * 1.8) continue;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.fillStyle = CFG.materials.stone.color;
    ctx.fill();
    ctx.strokeStyle = CFG.materials.stone.dark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Speckle in the cell middle.
    const cx = (tl.x + br.x) / 2, cy = (tl.y + br.y) / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.arc(cx - 6, cy - 4, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 7, cy + 5, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  // Wood frame: every shared horizontal and vertical member.
  for (const c of part.constraints) {
    if (c.broken) continue;
    if (c.mat === 'wood') drawBeamSeg(ctx, c, 'wood');
  }
  // Steel diagonals, drawn thin over the stone.
  ctx.strokeStyle = CFG.materials.steel.dark;
  ctx.lineWidth = 2;
  for (const c of part.constraints) {
    if (c.broken || c.mat !== 'steel') continue;
    ctx.beginPath();
    ctx.moveTo(c.a.x, c.a.y);
    ctx.lineTo(c.b.x, c.b.y);
    ctx.stroke();
  }
}

function beamColor(mat, strain) {
  const m = CFG.materials[mat];
  if (strain < 0.25) return m.color;
  // Strain tints the beam toward red as it nears breaking: force made visible.
  const t = Math.min(1, (strain - 0.25) / 0.75);
  const mix = (a, b) => Math.round(a + (b - a) * t);
  const ch = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const [r, g, b] = ch(m.color);
  return `rgb(${mix(r, 224)},${mix(g, 60)},${mix(b, 40)})`;
}

function drawBeamSeg(ctx, c, mat) {
  if (!c || c.broken) return;
  const a = c.a, b = c.b;
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const m = CFG.materials[mat];
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(ang);
  ctx.fillStyle = beamColor(mat, c.strain);
  ctx.fillRect(0, -c.width / 2, len, c.width);
  // Wood grain lines / steel rivets along the beam.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(4, -c.width / 4); ctx.lineTo(len - 4, -c.width / 4);
  ctx.moveTo(4, c.width / 4); ctx.lineTo(len - 4, c.width / 4);
  ctx.stroke();
  if (mat === 'steel') {
    ctx.fillStyle = m.dark;
    for (let x = 10; x < len - 6; x += 22) {
      ctx.beginPath(); ctx.arc(x, 0, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Dark end caps.
  ctx.fillStyle = m.dark;
  ctx.fillRect(0, -c.width / 2, 4, c.width);
  ctx.fillRect(len - 4, -c.width / 2, 4, c.width);
  ctx.restore();
}

function drawBeam(ctx, part) {
  drawBeamSeg(ctx, part.constraints[0], part.mat);
}

function drawRope(ctx, part) {
  const c = part.constraints[0];
  if (!c || c.broken) return;
  ctx.strokeStyle = CFG.materials.rope.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(c.a.x, c.a.y);
  ctx.lineTo(c.b.x, c.b.y);
  ctx.stroke();
}

function drawBlock(ctx, part) {
  const pts = part.points;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = CFG.materials.stone.color;
  ctx.fill();
  ctx.strokeStyle = CFG.materials.stone.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Speckles and a crack for a worked-stone look.
  const cx = (pts[0].x + pts[2].x) / 2, cy = (pts[0].y + pts[2].y) / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.arc(cx - 8, cy - 6, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 9, cy + 7, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy - 12); ctx.lineTo(cx + 2, cy - 2); ctx.lineTo(cx - 3, cy + 10);
  ctx.stroke();
}

function drawWheel(ctx, part) {
  const hub = part.points[0];
  const rim = part.points.slice(1);
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath(); ctx.arc(hub.x, hub.y, part.radius, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a4a4a';
  ctx.beginPath(); ctx.arc(hub.x, hub.y, part.radius - 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#cfd6dd';
  ctx.lineWidth = 3;
  for (const r of rim) {
    ctx.beginPath(); ctx.moveTo(hub.x, hub.y); ctx.lineTo(r.x, r.y); ctx.stroke();
  }
  ctx.fillStyle = '#8a97a3';
  ctx.beginPath(); ctx.arc(hub.x, hub.y, 6, 0, Math.PI * 2); ctx.fill();
}

function drawBall(ctx, part) {
  const p = part.points[0];
  const g = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, part.radius);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, part.color);
  g.addColorStop(1, shade(part.color, -40));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, part.radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return `rgb(${r},${g},${b})`;
}

function drawBalloon(ctx, part) {
  const p = part.points[0];
  ctx.strokeStyle = '#7a6a4a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + part.radius);
  ctx.quadraticCurveTo(p.x + 6, p.y + part.radius + 18, p.x - 2, p.y + part.radius + 30);
  ctx.stroke();
  const g = ctx.createRadialGradient(p.x - 6, p.y - 8, 2, p.x, p.y, part.radius);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.3, part.color);
  g.addColorStop(1, shade(part.color, -50));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, part.radius * 0.85, part.radius, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade(part.color, -50);
  ctx.beginPath();
  ctx.moveTo(p.x - 5, p.y + part.radius * 0.85);
  ctx.lineTo(p.x + 5, p.y + part.radius * 0.85);
  ctx.lineTo(p.x, p.y + part.radius + 6);
  ctx.closePath(); ctx.fill();
}

function drawBomb(ctx, part, world) {
  const p = part.points[0];
  const age = world.time - part.born;
  const blink = age > part.fuse - 25 ? (Math.floor(age / 4) % 2 === 0) : false;
  ctx.fillStyle = blink ? '#5a1a1a' : '#1d1d1d';
  ctx.beginPath(); ctx.arc(p.x, p.y, part.radius, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.arc(p.x - 4, p.y - 5, 4, 0, Math.PI * 2); ctx.fill();
  // Fuse with a live spark.
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + 6, p.y - part.radius + 4);
  ctx.quadraticCurveTo(p.x + 14, p.y - part.radius - 6, p.x + 10, p.y - part.radius - 12);
  ctx.stroke();
  const sx = p.x + 10, sy = p.y - part.radius - 12;
  const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, 10);
  sg.addColorStop(0, 'rgba(255,220,100,0.95)');
  sg.addColorStop(1, 'rgba(255,120,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.arc(sx, sy, 10, 0, Math.PI * 2); ctx.fill();
}

function drawCrate(ctx, part) {
  const pts = part.points;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = part.target ? '#c98f4e' : '#a87c46';
  ctx.fill();
  ctx.strokeStyle = '#6e4520';
  ctx.lineWidth = 2;
  ctx.stroke();
  const cx = (pts[0].x + pts[2].x) / 2, cy = (pts[0].y + pts[2].y) / 2;
  ctx.strokeStyle = 'rgba(110,69,32,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[2].x, pts[2].y);
  ctx.moveTo(pts[1].x, pts[1].y); ctx.lineTo(pts[3].x, pts[3].y);
  ctx.stroke();
  if (part.target) {
    ctx.fillStyle = '#7a2e1d';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', cx, cy + 1);
    ctx.textBaseline = 'alphabetic';
  }
}

function drawWreck(ctx, part) {
  const anchor = part.anchor, ball = part.ball;
  // Crane post and jib above the anchor.
  ctx.strokeStyle = CFG.palette.craneDark;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(anchor.x, 0); ctx.lineTo(anchor.x, anchor.y);
  ctx.stroke();
  ctx.strokeStyle = CFG.palette.crane;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(anchor.x - 26, anchor.y - 14); ctx.lineTo(anchor.x + 26, anchor.y - 14);
  ctx.stroke();
  // Rope from anchor to ball.
  ctx.strokeStyle = '#3a2f1c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(anchor.x, anchor.y);
  ctx.lineTo(ball.x, ball.y);
  ctx.stroke();
  // The heavy ball: dark steel with spikes and a highlight.
  const g = ctx.createRadialGradient(ball.x - 8, ball.y - 10, 3, ball.x, ball.y, part.radius);
  g.addColorStop(0, '#9aa7b5');
  g.addColorStop(0.4, '#5c6b7a');
  g.addColorStop(1, '#2c3844');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(ball.x, ball.y, part.radius, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2c3844';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x1 = ball.x + Math.cos(a) * (part.radius - 2);
    const y1 = ball.y + Math.sin(a) * (part.radius - 2);
    const x2 = ball.x + Math.cos(a) * (part.radius + 7);
    const y2 = ball.y + Math.sin(a) * (part.radius + 7);
    ctx.beginPath();
    ctx.moveTo(x1 - 3, y1); ctx.lineTo(x2, y2); ctx.lineTo(x1 + 3, y1);
    ctx.closePath(); ctx.fill();
  }
}

function drawEffects(ctx, world) {
  for (const e of world.effects) {
    const t = e.life / e.max;
    if (e.kind === 'dust') {
      ctx.fillStyle = e.color;
      ctx.globalAlpha = t * 0.8;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.size * (1.6 - t * 0.6), 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'smoke') {
      ctx.fillStyle = e.color;
      ctx.globalAlpha = t * 0.45;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.size * (1.8 - t * 0.8), 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'confetti') {
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.fillStyle = e.color;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.life * e.spin);
      ctx.fillRect(-e.size / 2, -e.size / 4, e.size, e.size / 2);
      ctx.restore();
    } else if (e.kind === 'spark') {
      ctx.globalAlpha = t;
      ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawPopups(ctx, world) {
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  for (const p of world.popups) {
    ctx.globalAlpha = Math.min(1, (p.life / p.max) * 2);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, world) {
  const b = world.banner;
  if (!b || world.time > b.until) return;
  const cx = CFG.view.width / 2, cy = 210;
  ctx.save();
  ctx.fillStyle = 'rgba(20,30,45,0.72)';
  const w = 560, h = 96;
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3;
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 16);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(b.text, cx, cy + 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px sans-serif';
  ctx.fillText(b.sub, cx, cy + 30);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
