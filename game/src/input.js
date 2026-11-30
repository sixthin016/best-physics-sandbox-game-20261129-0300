// Mouse, keyboard and toolbar wiring for TUMBLEWORKS.
// Building is drag-based for beams/girders/ropes (snap to grid and to
// nearby existing points) and click-based for parts. Wind is a drag that
// pushes everything it passes over. Every toolbar button mirrors a key.

import { CFG } from './config.js';
import {
  addBeam, addBlock, addWheel, addBall, addBalloon, addBomb,
  addWreckingBall, addRope, removePart, clearYard, setupChallenge,
  buildDemo, spawnDust,
} from './world.js';

const GRID = 20; // snap step for beam endpoints

export function attachInput(game, canvas, ui) {
  const state = {
    down: false, startX: 0, startY: 0, lastX: 0, lastY: 0,
    dragPart: null, // part being placed by drag (beam preview)
  };
  game.input = state;

  function toWorld(ev) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - r.left) * (canvas.width / r.width),
      y: (ev.clientY - r.top) * (canvas.height / r.height),
    };
  }

  function snap(p) {
    return { x: Math.round(p.x / GRID) * GRID, y: Math.round(p.y / GRID) * GRID };
  }

  // Snap to a nearby existing point so beams join towers cleanly.
  function snapToPoint(p) {
    let best = null, bestD = 22;
    for (const pt of game.world.points) {
      const d = Math.hypot(pt.x - p.x, pt.y - p.y);
      if (d < bestD) { best = pt; bestD = d; }
    }
    return best ? { x: best.x, y: best.y } : snap(p);
  }

  function nearestPart(x, y, maxD = 26) {
    let best = null, bestD = maxD;
    for (const part of game.world.parts) {
      for (const p of part.points) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { best = part; bestD = d; }
      }
    }
    return best;
  }

  canvas.addEventListener('mousedown', (ev) => {
    const w = game.world;
    const p = toWorld(ev);
    state.down = true;
    state.startX = p.x; state.startY = p.y;
    state.lastX = p.x; state.lastY = p.y;
    // Grab a wrecking ball first, whatever the tool is: the heavy ball
    // is the one part the player throws by hand. Drag it back and let
    // go to smash things; the release velocity is kept as the throw.
    const wreck = w.parts.find((part) => part.kind === 'wreck');
    if (wreck) {
      const b = wreck.ball;
      if (Math.hypot(b.x - p.x, b.y - p.y) < wreck.radius + 10) {
        state.grabbed = b;
        return;
      }
    }
    const tool = w.tool;
    if (tool === 'beam' || tool === 'girder') {
      state.dragPart = snapToPoint(p);
    } else if (tool === 'rope') {
      const a = nearestPart(p.x, p.y, 30);
      state.dragPart = a ? a.points[0] : null;
      state.ropeFrom = a ? a.points[0] : null;
    } else if (tool === 'erase') {
      const part = nearestPart(p.x, p.y, 30);
      if (part) { removePart(w, part); game.sfx('erase'); }
    } else if (tool === 'wind') {
      // wind drag starts here; the move handler applies the push
    } else {
      placeAt(w, tool, p, game);
    }
  });

  canvas.addEventListener('mousemove', (ev) => {
    const w = game.world;
    const p = toWorld(ev);
    game.hover = p;
    if (!state.down) return;
    if (state.grabbed) {
      // Drag the wrecking ball with the mouse; velocity is the mouse
      // delta, so flicking it throws it.
      const g = state.grabbed;
      const dx = p.x - state.lastX, dy = p.y - state.lastY;
      g.px = g.x - dx; g.py = g.y - dy;
      g.x = p.x; g.y = p.y;
      state.lastX = p.x; state.lastY = p.y;
      return;
    }
    if (w.tool === 'wind') {
      // Blow everything near the stroke in the drag direction.
      const dx = p.x - state.lastX, dy = p.y - state.lastY;
      const mag = Math.hypot(dx, dy);
      if (mag > 2) {
        for (const pt of w.points) {
          const d = Math.hypot(pt.x - p.x, pt.y - p.y);
          if (d < CFG.wind.radius && !pt.fixed) {
            pt.px -= (dx / mag) * CFG.wind.strength * (1 - d / CFG.wind.radius);
            pt.py -= (dy / mag) * CFG.wind.strength * (1 - d / CFG.wind.radius);
          }
        }
        if (Math.random() < 0.3) game.sfx('wind');
      }
    }
    state.lastX = p.x; state.lastY = p.y;
  });

  canvas.addEventListener('mouseup', (ev) => {
    const w = game.world;
    const p = toWorld(ev);
    if (!state.down) return;
    state.down = false;
    if (state.grabbed) { state.grabbed = null; return; }
    const tool = w.tool;
    if ((tool === 'beam' || tool === 'girder') && state.dragPart) {
      const a = state.dragPart;
      const b = snapToPoint(p);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len >= 24) {
        addBeam(w, a.x, a.y, b.x, b.y, tool === 'girder' ? 'steel' : 'wood');
        game.sfx('place');
      }
      state.dragPart = null;
    } else if (tool === 'rope' && state.ropeFrom) {
      const target = nearestPart(p.x, p.y, 30);
      if (target && target.points[0] !== state.ropeFrom) {
        addRope(w, state.ropeFrom, target.points[0]);
        game.sfx('place');
      }
      state.ropeFrom = null;
    }
  });

  canvas.addEventListener('mouseleave', () => { state.down = false; state.dragPart = null; state.grabbed = null; });

  window.addEventListener('keydown', (ev) => {
    const w = game.world;
    if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) return;
    const key = ev.key.toLowerCase();
    for (const t of CFG.tools) {
      if (t.key === key) { setTool(game, t.id, ui); return; }
    }
    if (key === ' ') { ev.preventDefault(); w.paused = !w.paused; ui.setPaused(w.paused); }
    else if (key === 'c') { clearYard(w); game.sfx('clear'); }
    else if (key === 'd') { buildDemo(w); game.sfx('place'); }
    else if (key === '1' || key === '2' || key === '3') { /* handled above */ }
  });

  // Toolbar buttons.
  ui.toolbar.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.addEventListener('click', () => setTool(game, btn.dataset.tool, ui));
  });
  ui.demoBtn.addEventListener('click', () => { buildDemo(game.world); game.sfx('place'); });
  ui.clearBtn.addEventListener('click', () => { clearYard(game.world); game.sfx('clear'); });
  ui.pauseBtn.addEventListener('click', () => {
    game.world.paused = !game.world.paused;
    ui.setPaused(game.world.paused);
  });
  ui.challengeSel.addEventListener('change', () => {
    setupChallenge(game.world, ui.challengeSel.value);
    game.sfx('place');
  });
}

function placeAt(world, tool, p, game) {
  if (tool === 'block') addBlock(world, p.x, p.y);
  else if (tool === 'wheel') addWheel(world, p.x, p.y);
  else if (tool === 'ball') addBall(world, p.x, p.y);
  else if (tool === 'balloon') addBalloon(world, p.x, p.y);
  else if (tool === 'bomb') addBomb(world, p.x, p.y);
  else if (tool === 'wreck') addWreckingBall(world, p.x, Math.max(30, p.y - 120));
  else return;
  spawnDust(world, p.x, p.y, 5, '#d9c9a0');
  game.sfx('place');
}

export function setTool(game, id, ui) {
  game.world.tool = id;
  const t = CFG.tools.find((x) => x.id === id);
  ui.setTool(id, t ? t.hint : '');
  game.sfx('click');
}
