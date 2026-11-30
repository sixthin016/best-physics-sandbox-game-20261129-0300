// Boot and main loop for TUMBLEWORKS.
// Two modes: interactive play (requestAnimationFrame with a fixed 60Hz
// accumulator) and deterministic screenshot mode (?shot=name&seed=N),
// which builds one scene, steps it a fixed number of ticks, draws one
// frame and raises window.__shotReady for the shoot script.

import { CFG } from './config.js';
import { createWorld, updateWorld, onConstraintBreak, buildDemo, setupChallenge } from './world.js';
import { stepPhysics } from './physics.js';
import { drawScene } from './render.js';
import { attachInput } from './input.js';
import { playSound, setMuted } from './audio.js';
import { buildShot, stepShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CFG.view.width;
canvas.height = CFG.view.height;

const ui = {
  toolbar: document.getElementById('toolbar'),
  scoreEl: document.getElementById('score'),
  bestEl: document.getElementById('best'),
  challengeEl: document.getElementById('challenge-name'),
  progressEl: document.getElementById('challenge-progress'),
  toastEl: document.getElementById('toast'),
  hintEl: document.getElementById('hint'),
  demoBtn: document.getElementById('btn-demo'),
  clearBtn: document.getElementById('btn-clear'),
  pauseBtn: document.getElementById('btn-pause'),
  muteBtn: document.getElementById('btn-mute'),
  challengeSel: document.getElementById('challenge-select'),
  setTool(id, hint) {
    this.toolbar.querySelectorAll('[data-tool]').forEach((b) => {
      b.classList.toggle('active', b.dataset.tool === id);
    });
    this.hintEl.textContent = hint || '';
  },
  setPaused(paused) {
    this.pauseBtn.textContent = paused ? '▶ Lanjut' : '⏸ Jeda';
    this.pauseBtn.classList.toggle('active', paused);
  },
};

const game = {
  world: createWorld(),
  hover: null,
  sfx: (name) => playSound(name),
};

function syncHud() {
  const w = game.world;
  ui.scoreEl.textContent = `Skor ${w.score}`;
  ui.bestEl.textContent = `Tertinggi ${w.bestHeight} m`;
  const ch = CFG.challenges[w.challengeId];
  ui.challengeEl.textContent = ch.name;
  ui.progressEl.textContent = w.challengeDone ? 'SELESAI ✓ +500' : (w.challengeProgress || ch.goal);
  ui.toastEl.textContent = w.toast || '';
  if (ui.challengeSel.value !== w.challengeId) ui.challengeSel.value = w.challengeId;
}

// ---- screenshot mode ----

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

if (shotName) {
  document.body.classList.add('shot');
  const world = buildShot(shotName);
  game.world = world;
  stepShot(world, shotName);
  drawScene(ctx, world);
  syncHud();
  // The toolbar and HUD are DOM, so they are already painted; the canvas
  // holds the single rendered frame. Signal the shoot script.
  window.__shotReady = true;
} else {
  // ---- interactive mode ----
  attachInput(game, canvas, ui);
  buildDemo(game.world);
  game.world.toast = 'Selamat datang di TUMBLEWORKS — bangun menara, lalu runtuhkan!';
  ui.setTool('beam', 'seret untuk menarik balok');
  let muted = false;
  ui.muteBtn.addEventListener('click', () => {
    muted = !muted;
    setMuted(muted);
    ui.muteBtn.textContent = muted ? '🔇' : '🔊';
  });

  let last = performance.now();
  let acc = 0;
  const STEP_MS = 1000 / 60;
  let hudTick = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(100, now - last);
    last = now;
    if (!game.world.paused) {
      acc += dt;
      while (acc >= STEP_MS) {
        acc -= STEP_MS;
        stepPhysics(game.world, (c) => onConstraintBreak(game.world, c, game.sfx));
        updateWorld(game.world, game.sfx);
      }
    }
    drawScene(ctx, game.world);
    // Draw the beam drag preview on top of the scene.
    if (game.input && game.input.dragPart && game.input.down) {
      const a = game.input.dragPart;
      const h = game.hover || a;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(h.x, h.y); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (++hudTick % 6 === 0) syncHud();
  }
  requestAnimationFrame(frame);
}

// Expose the game for debugging and for the shoot script's sanity checks.
window.__tumbleworks = game;
window.__gameErrors = [];
window.addEventListener('error', (ev) => window.__gameErrors.push(String(ev.message)));
window.addEventListener('unhandledrejection', (ev) => {
  window.__gameErrors.push('rejection: ' + String(ev.reason));
});
