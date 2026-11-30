// Synthesized sound effects for TUMBLEWORKS (WebAudio, no audio files).
// Every effect is built from oscillators and filtered noise at play time,
// so the game ships zero audio assets and works fully offline. The
// AudioContext is created lazily on the first user gesture; in screenshot
// mode there is no gesture and the synth stays silent by design.

let ctx = null;
let master = null;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  } catch {
    return null;
  }
  return ctx;
}

// A short burst of filtered noise — the raw material for thuds and cracks.
function noiseBurst(c, dur, filterFreq, gainVal, type = 'lowpass') {
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const g = c.createGain();
  g.gain.value = gainVal;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start();
}

// A sine blip that slides from f0 to f1 — thumps, pops and booms.
function tone(c, f0, f1, dur, gainVal, type = 'sine') {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, c.currentTime);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), c.currentTime + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(gainVal, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  o.connect(g); g.connect(master);
  o.start();
  o.stop(c.currentTime + dur + 0.02);
}

export function playSound(name) {
  const c = ensureCtx();
  if (!c || c.state === 'suspended') {
    // Resume on gesture; if the context cannot start, stay silent.
    if (c) c.resume().catch(() => {});
    if (!c || c.state !== 'running') return;
  }
  try {
    switch (name) {
      case 'place': // soft wooden tap when a part lands
        tone(c, 220, 140, 0.08, 0.25, 'triangle');
        noiseBurst(c, 0.05, 900, 0.15);
        break;
      case 'click': // tiny UI tick
        tone(c, 660, 520, 0.04, 0.12, 'square');
        break;
      case 'crack': { // beam snapping: sharp noise + low knock
        noiseBurst(c, 0.09, 2400, 0.5, 'bandpass');
        tone(c, 160, 60, 0.12, 0.4);
        break;
      }
      case 'boom': // explosion: deep drop plus a long noise tail
        tone(c, 120, 28, 0.5, 0.9);
        noiseBurst(c, 0.45, 500, 0.7);
        break;
      case 'thud': // heavy impact: low thump plus grit
        tone(c, 90, 45, 0.14, 0.5);
        noiseBurst(c, 0.08, 400, 0.3);
        break;
      case 'pop': // balloon pop
        noiseBurst(c, 0.06, 3200, 0.5, 'highpass');
        tone(c, 500, 180, 0.07, 0.2, 'square');
        break;
      case 'erase': // soft scrape
        noiseBurst(c, 0.12, 1400, 0.25, 'bandpass');
        break;
      case 'clear': // descending sweep
        tone(c, 400, 90, 0.25, 0.2, 'sawtooth');
        break;
      case 'wind': // airy hiss while dragging the wind tool
        noiseBurst(c, 0.15, 700, 0.08, 'bandpass');
        break;
      case 'fanfare': { // challenge complete: little rising arpeggio
        const notes = [523, 659, 784, 1047];
        notes.forEach((f, i) => {
          setTimeout(() => tone(c, f, f, 0.22, 0.3, 'triangle'), i * 95);
        });
        break;
      }
      default:
        break;
    }
  } catch {
    // Audio must never break the game loop.
  }
}

// Mute toggle for the toolbar (stored on the module so main.js can wire it).
export function setMuted(muted) {
  if (master) master.gain.value = muted ? 0 : 0.35;
}
