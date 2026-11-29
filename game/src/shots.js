// Tumbleworks — staged screenshot scenes.
// One job: build a deterministic scene per ?shot=N, step it, and freeze it
// so a screenshot is a real render of the game's own code.
(function () {
  'use strict';

  var CFG = window.TW_CONFIG;
  var PH = window.TW_PHYSICS;
  var PARTS = window.TW_PARTS;
  var WORLD = window.TW_WORLD;
  var CH = window.TW_CHALLENGES;

  // Step the physics N times without sound, then stop.
  function settle(ws, frames) {
    var i;
    ws.running = true;
    for (i = 0; i < frames; i++) WORLD.stepWorld(ws, 1 / 60, null);
    ws.running = false;
  }

  // A bridge across the canyon, built from beams with triangular bracing.
  // The deck sits at ground level so its ends rest on the cliff tops; only
  // the span over the canyon is carried by the truss.
  function buildBridge(ws) {
    var W = ws.phys;
    var x0 = 480, x1 = 800, y = CFG.GROUND_Y - 4, step = 40, i;
    // Deck.
    for (i = 0; i < (x1 - x0) / step; i++) {
      WORLD.addPartTracked(ws, PARTS.makeSpan(W, x0 + i * step, y, x0 + (i + 1) * step, y, 'beam'));
    }
    // Triangular bracing underneath.
    for (i = 0; i < (x1 - x0) / step; i++) {
      var bx = x0 + i * step;
      WORLD.addPartTracked(ws, PARTS.makeSpan(W, bx, y, bx + step / 2, y + 34, 'plank'));
      WORLD.addPartTracked(ws, PARTS.makeSpan(W, bx + step, y, bx + step / 2, y + 34, 'plank'));
    }
    // Bottom chord: join the brace apexes so the triangles form one rigid
    // truss instead of a chain of loose diamonds that can fold.
    for (i = 0; i < (x1 - x0) / step - 1; i++) {
      WORLD.addPartTracked(ws, PARTS.makeSpan(W, x0 + i * step + step / 2, y + 34, x0 + (i + 1) * step + step / 2, y + 34, 'plank'));
    }
    // No posts: the deck ends rest on the cliff tops by themselves.
    return { x0: x0, x1: x1, y: y };
  }

  // A straight tower of crates + planks on the ground (stable stack).
  function buildTower(ws, x, baseY) {
    var W = ws.phys;
    var i;
    for (i = 0; i < 4; i++) {
      WORLD.addPartTracked(ws, PARTS.makeCrate(W, x, baseY - 22 - i * 44, 44));
    }
    WORLD.addPartTracked(ws, PARTS.makeSpan(W, x - 40, baseY - 4 * 44, x + 40, baseY - 4 * 44 - 10, 'plank'));
    WORLD.addPartTracked(ws, PARTS.makeBall(W, x + 10, baseY - 4 * 44 - 34, false));
  }

  // A little cart: two wheels + a beam, registered in the world so it renders.
  function buildCart(ws, x, y) {
    var cart = PARTS.makeCart(ws.phys, x, y);
    WORLD.addPartTracked(ws, cart.wheels[0]);
    WORLD.addPartTracked(ws, cart.wheels[1]);
    WORLD.addPartTracked(ws, cart.beam);
    return cart;
  }

  var SHOTS = {
    // 1-cover: bridge mid-sag, cart halfway over, tower swaying behind.
    1: function (ws) {
      var bridge = buildBridge(ws);
      buildTower(ws, 950, CFG.GROUND_Y);
      var cart = buildCart(ws, 620, bridge.y - 17);
      ws.phys.wind = 0;
      settle(ws, 55);
      // Nudge the cart onto the bridge and let it sag.
      ws.running = true;
      ws.driving = true;
      var i;
      for (i = 0; i < 40; i++) WORLD.stepWorld(ws, 1 / 60, null);
      ws.driving = false;
      ws.running = false;
      ws.mode = 'challenge';
      ws.challengeId = 'span';
      ws.challenge = { id: 'span', t: 4.2, done: false, progress: 0.55, note: '' };
    },
    // 2-collapse: tower mid-collapse after a wrecking-ball hit.
    2: function (ws) {
      buildTower(ws, 950, CFG.GROUND_Y);
      buildTower(ws, 830, CFG.GROUND_Y);
      // The ball swings in from the left and is still mid-flight at the shot.
      var wreck = PARTS.makeBall(ws.phys, 700, 60, true);
      WORLD.addPartTracked(ws, wreck);
      wreck.points[0].px = wreck.points[0].x - 6;
      settle(ws, 42);
      ws.mode = 'free';
    },
    // 3-build: build mode, ghost beam being drawn, half-built vehicle, palette open.
    3: function (ws) {
      var W = ws.phys;
      // Half-built vehicle: two wheels + one beam, waiting for its second beam.
      var w1 = PARTS.makeWheel(W, 300, CFG.GROUND_Y - 17);
      WORLD.addPartTracked(ws, w1);
      var w2 = PARTS.makeWheel(W, 380, CFG.GROUND_Y - 17);
      WORLD.addPartTracked(ws, w2);
      var beam = PARTS.makeSpan(W, 300, CFG.GROUND_Y - 17, 380, CFG.GROUND_Y - 17, 'beam');
      WORLD.addPartTracked(ws, beam);
      WORLD.addPartTracked(ws, PARTS.makeCrate(W, 200, CFG.GROUND_Y - 22, 44));
      WORLD.addPartTracked(ws, PARTS.makeBall(W, 480, CFG.GROUND_Y - 14, false));
      settle(ws, 25);
      ws.mode = 'free';
      // The ghost preview is drawn by the renderer from the input state;
      // the shot harness sets a fake drag (see main.js).
      ws.shotDrag = { x0: 420, y0: CFG.GROUND_Y - 17, active: true };
      ws.shotTool = 'beam';
    },
    // 4-result: challenge complete banner, finished bridge, cart on far side.
    4: function (ws) {
      var bridge = buildBridge(ws);
      buildTower(ws, 950, CFG.GROUND_Y);
      var cart = buildCart(ws, 780, bridge.y - 17);
      settle(ws, 90);
      ws.mode = 'challenge';
      ws.challengeId = 'span';
      ws.challenge = { id: 'span', t: 12.4, done: true, progress: 1, note: '' };
      ws.result = {
        stars: 3,
        title: 'First Span complete!',
        lines: ['The cart rolled across your bridge.', 'Parts used: ' + ws.partsBuilt, 'Time: 12.4s'],
        hint: 'Cross fast with few parts for 3 stars.',
      };
      ws.stars = { span: 3 };
    },
  };

  function applyShot(ws, n) {
    var fn = SHOTS[n];
    if (!fn) return false;
    WORLD.clearParts(ws);
    ws.partsBuilt = 0;
    ws.ballsUsed = 0;
    fn(ws);
    return true;
  }

  window.TW_SHOTS = { applyShot: applyShot };
})();
