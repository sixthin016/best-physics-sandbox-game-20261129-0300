// TUMBLEWORKS — Gravity Yard: all tuning numbers, materials, palette and
// challenge definitions live here so the rest of the game never hard-codes
// a magic number. Canvas is 1280x664 under a 56px toolbar (page 1280x720).

export const CFG = {
  view: { width: 1280, height: 664, toolbarHeight: 56 },
  sim: {
    gravity: 0.34,        // px per step^2 added to every free point
    damping: 0.999,       // air drag on velocity (Verlet: applied to delta)
    groundFriction: 0.86, // horizontal slowdown while touching ground
    restitution: 0.32,    // bounce kept on circle collisions
    substeps: 2,          // fixed substeps per 60Hz tick
    relaxIterations: 10,  // constraint relaxation passes per substep
    maxPoints: 900,       // safety cap so a wild build cannot freeze the tab
    maxConstraints: 1400,
  },
  ground: {
    y: 600,               // top of the yard floor
    pit: { x0: 560, x1: 760, floorY: 664 }, // the gap a bridge must cross
    color: '#8a5a2e',
    grass: '#5da24a',
  },
  // Static ramps / platforms the player builds against. Each is a solid
  // segment; points collide with it and circles rest on it.
  statics: [
    // flat launch shelf on the left bank: the bridge test ball starts
    // here and rolls right, onto the deck over the pit
    { x1: 420, y1: 540, x2: 520, y2: 540, name: 'launch' },
    // right landing shelf
    { x1: 800, y1: 540, x2: 940, y2: 540, name: 'shelf-right' },
    // pedestal table the target crates sit on (right side)
    { x1: 1000, y1: 560, x2: 1220, y2: 560, name: 'pedestal-top' },
    { x1: 1000, y1: 560, x2: 1000, y2: 600, name: 'pedestal-leg-l' },
    { x1: 1220, y1: 560, x2: 1220, y2: 600, name: 'pedestal-leg-r' },
    // high ledge on the far left, a perch for the star tower base
    { x1: 40, y1: 500, x2: 180, y2: 500, name: 'ledge-left' },
  ],
  materials: {
    wood: {
      label: 'Beam kayu', breakStrain: 0.16, stiff: 0.9,
      color: '#b07a3e', dark: '#7d5525', light: '#d9a35f', score: 10,
    },
    steel: {
      label: 'Girder baja', breakStrain: 0.055, stiff: 1.0,
      color: '#7e93a8', dark: '#4c5e70', light: '#aebfd0', score: 15,
    },
    stone: {
      label: 'Blok batu', breakStrain: 0.10, stiff: 1.0,
      color: '#9a9a92', dark: '#6e6e66', light: '#c4c4ba', score: 12,
    },
    rope: {
      label: 'Tali', breakStrain: 0.30, stiff: 0.6,
      color: '#c9b078', dark: '#9a8348', light: '#e8d5a0', score: 5,
    },
  },
  parts: {
    ball: { radius: 16, mass: 1.0, score: 8, colors: ['#e4572e', '#2e86e4', '#f2b705', '#7bc950'] },
    wheel: { radius: 26, mass: 1.6, score: 20 },
    balloon: { radius: 20, mass: 0.2, lift: 0.5, maxAge: 60 * 45, score: 12 },
    bomb: { radius: 15, mass: 0.8, fuse: 75, blast: 190, score: 10 },
    crate: { size: 34, mass: 1.2, score: 25 },
    wrecking: { radius: 30, mass: 6.0, ropeLen: 150, score: 30 },
  },
  tools: [
    { id: 'beam', key: '1', label: 'Beam', hint: 'seret untuk menarik balok' },
    { id: 'girder', key: '2', label: 'Girder', hint: 'seret untuk menarik girder' },
    { id: 'block', key: '3', label: 'Blok', hint: 'klik untuk menaruh blok batu' },
    { id: 'wheel', key: '4', label: 'Roda', hint: 'klik untuk menaruh roda' },
    { id: 'ball', key: '5', label: 'Bola', hint: 'klik untuk menaruh bola' },
    { id: 'balloon', key: '6', label: 'Balon', hint: 'klik untuk menaruh balon' },
    { id: 'bomb', key: '7', label: 'Bom', hint: 'klik untuk menaruh bom' },
    { id: 'wreck', key: '8', label: 'Bola Penghancur', hint: 'klik untuk memasang crane' },
    { id: 'rope', key: '9', label: 'Tali', hint: 'seret dari satu bagian ke bagian lain' },
    { id: 'erase', key: '0', label: 'Hapus', hint: 'klik bagian untuk menghapus' },
    { id: 'wind', key: 'w', label: 'Angin', hint: 'seret untuk meniup' },
  ],
  challenges: {
    star: {
      id: 'star', name: 'REACH THE STAR', goal: 'Bangun menara sampai menyentuh bintang',
      star: { x: 640, y: 118, r: 30 },
    },
    bridge: {
      id: 'bridge', name: 'BRIDGE THE GAP', goal: 'Rentangkan jembatan, luncurkan bola uji ke kanan',
      testBall: { x: 470, y: 515, r: 16 }, winX: 800,
    },
    targets: {
      id: 'targets', name: "KNOCK 'EM DOWN", goal: 'Jatuhkan kelima peti target dari meja',
      crates: 5,
    },
  },
  wind: { strength: 1.6, radius: 70 }, // wind tool push per stroke
  score: {
    placePart: 10, breakBeam: 25, targetDown: 100, challenge: 500, starTouch: 50,
  },
  palette: {
    skyTop: '#7ec3ee', skyMid: '#bfe3f7', skyBottom: '#eaf6fd',
    sun: '#ffd94d', sunCore: '#fff3b0',
    hillFar: '#9cc184', hillNear: '#7aa864',
    cloud: 'rgba(255,255,255,0.9)',
    pit: '#2b1d12', pitEdge: '#4a2f1c',
    crane: '#e8a13a', craneDark: '#9c6a1e',
    star: '#ffd94d', starGlow: 'rgba(255,217,77,0.55)',
  },
};
