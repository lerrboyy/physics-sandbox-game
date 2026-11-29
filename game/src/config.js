// Tumbleworks — world size, palette, tools, challenges and tuning.
// One job: every number the rest of the game reads, in one place.
(function () {
  'use strict';

  var CFG = {
    // Canvas / world. The world is 1280x584, drawn below a 44px top bar;
    // the toolbar occupies the bottom 92px of the 1280x720 canvas.
    W: 1280,
    H: 584,
    GROUND_Y: 520,
    CANYON_X0: 560,
    CANYON_X1: 720,
    CANYON_FLOOR_Y: 576,
    BUCKET_X0: 884,
    BUCKET_X1: 936,
    BUCKET_TOP_Y: 456,
    FLAG_X: 1120,

    // Physics tuning.
    GRAVITY: 0.55,
    SOLVER_PASSES: 12,
    DT: 1 / 60,
    AIR_DRAG: 0.999,
    // Strong grip: a point touching the ground keeps almost none of its
    // sideways speed, so a spinning wheel rolls instead of skidding.
    GROUND_FRICTION: 0.12,
    WALL_BOUNCE: 0.25,
    MAX_POINTS: 900,

    // Build tuning.
    GRID: 20,
    MIN_PART_LEN: 24,
    MAX_PART_LEN: 260,
    BEAM_BREAK: 0.28,   // strain past which a steel beam snaps
    PLANK_BREAK: 0.22,  // strain past which a wood plank snaps
    ROPE_BREAK: 0.35,
    ROPE_SEG_LEN: 16,

    // Test tools.
    WRECK_MASS: 9,
    BOMB_RADIUS: 150,
    BOMB_FUSE_MS: 1000,
    WIND_MAX: 0.22,

    // Dusk palette.
    SKY_TOP: '#241b4d',
    SKY_MID: '#5b2f6e',
    SKY_LOW: '#c96f3f',
    SUN: '#ffb347',
    SUN_GLOW: 'rgba(255,179,71,0.35)',
    GROUND_DIRT: '#5d4128',
    GROUND_TOP: '#7a5a35',
    GRASS: '#4d7a3a',
    CLIFF: '#4a3423',
    WOOD: '#b98a4e',
    WOOD_DARK: '#8a6134',
    STEEL: '#9fb4c4',
    STEEL_DARK: '#5f7484',
    ROPE: '#d8c08a',
    TYRE: '#2b2b30',
    CRATE: '#c99a5b',
    UI_BG: '#1d1533',
    UI_PANEL: '#2a2145',
    UI_LINE: '#4a3f73',
    UI_TEXT: '#f2ead8',
    UI_DIM: '#b3a8cf',
    UI_ACCENT: '#ffb347',
    UI_GREEN: '#7fd08a',
    UI_RED: '#ff6b5e',
    UI_BLUE: '#7fb8ff',
  };

  // Toolbar tools in order. key = keyboard shortcut, kind = how it places.
  CFG.TOOLS = [
    { id: 'beam',   name: 'Beam',   key: '1', kind: 'drag',  desc: 'Drag to draw a steel beam. Strong, snaps under strain.' },
    { id: 'plank',  name: 'Plank',  key: '2', kind: 'drag',  desc: 'Drag to draw a wood plank. Light, bends then snaps.' },
    { id: 'wheel',  name: 'Wheel',  key: '3', kind: 'click', desc: 'Click to drop a wheel. It rolls and grips.' },
    { id: 'rope',   name: 'Rope',   key: '4', kind: 'rope',  desc: 'Drag from one part to another to tie a rope.' },
    { id: 'ball',   name: 'Ball',   key: '5', kind: 'click', desc: 'Click to drop a heavy steel ball.' },
    { id: 'crate',  name: 'Crate',  key: '6', kind: 'click', desc: 'Click to drop a wooden crate.' },
    { id: 'erase',  name: 'Eraser', key: '7', kind: 'erase', desc: 'Click a part to remove it. Right-click works too.' },
    { id: 'wreck',  name: 'Wrecking Ball', key: '8', kind: 'click', desc: 'Click to drop a wrecking ball from the sky.' },
    { id: 'bomb',   name: 'Bomb',   key: '9', kind: 'click', desc: 'Click to plant a bomb. It blows after one second.' },
  ];

  // The six challenges: name, one-line goal, star target, hint.
  CFG.CHALLENGES = [
    { id: 'span',   name: 'First Span',   goal: 'Bridge the canyon so the test cart can cross.',
      hint: 'Triangles hold. Brace the middle of the bridge from below.',
      stars: 'Cross fast with few parts for 3 stars.' },
    { id: 'load',   name: 'Hold the Load', goal: 'Build a tower that holds the anvil for 10 seconds.',
      hint: 'Wide base, short spans. The anvil drops from the crane.',
      stars: 'Hold it with under 12 parts for 3 stars.' },
    { id: 'knock',  name: 'Knockdown',   goal: 'Topple the leaning tower with 3 wrecking balls or fewer.',
      hint: 'Aim at the base, not the top. One good hit beats three weak ones.',
      stars: 'One ball for 3 stars.' },
    { id: 'bucket', name: 'Bucket Shot',  goal: 'Land a ball in the far bucket.',
      hint: 'A rope swing or a ramp beats a lucky throw.',
      stars: 'First ball in for 3 stars.' },
    { id: 'roll',   name: 'Roll On',     goal: 'Build a cart (two wheels + a beam) that rolls to the flag.',
      hint: 'Hold D to drive the wheels. Keep the beam level.',
      stars: 'Reach the flag in under 8 seconds for 3 stars.' },
    { id: 'storm',  name: 'Storm Night', goal: 'Keep a shelter standing while the wind gusts for 20 seconds.',
      hint: 'Low and braced beats tall and proud. Rope it to the ground.',
      stars: 'Lose no parts for 3 stars.' },
  ];

  window.TW_CONFIG = CFG;
})();
