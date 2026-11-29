// Tumbleworks — boot + fixed-timestep loop.
// One job: wire input, world, render and audio together and run the loop.
(function () {
  'use strict';

  var CFG = window.TW_CONFIG;

  function boot() {
    var canvas = document.getElementById('game');
    var ctx = canvas.getContext('2d');
    var ws = window.TW_WORLD.makeWorldState();
    var audio = window.TW_AUDIO.makeAudio();
    var input = window.TW_INPUT.makeInput(ws, audio);
    var ui = window.TW_RENDER.uiRects();
    input.attach(canvas, ui);

    ws.stars = {};
    ws.helpOpen = false;

    // Staged screenshot mode: ?shot=1..4 builds a deterministic scene and
    // freezes it, so the screenshot is a real render of the game's code.
    var params = new URLSearchParams(window.location.search);
    var shot = parseInt(params.get('shot') || '0', 10);
    if (shot >= 1 && shot <= 4) {
      window.TW_SHOTS.applyShot(ws, shot);
      if (ws.shotTool) input.setTool(ws.shotTool);
      // One render, then stay frozen.
      window.TW_RENDER.render(ctx, ws, ui, input.getTool(),
        ws.shotDrag || null,
        { sx: 560, sy: 560, wx: 560, wy: 560 - window.TW_RENDER.TOP_BAR, inPlay: true },
        1.5);
      document.title = 'Tumbleworks — shot ' + shot;
      window.__shotReady = true;
      window.__tw = { ws: ws, input: input, ui: ui };
      return;
    }

    // A welcoming starter scene in free build: a small tower + a ball.
    (function starterScene() {
      var W = window.TW_WORLD;
      var P = window.TW_PARTS;
      W.addPartTracked(ws, P.makeCrate(ws.phys, 950, CFG.GROUND_Y - 22, 44));
      W.addPartTracked(ws, P.makeCrate(ws.phys, 950, CFG.GROUND_Y - 66, 44));
      W.addPartTracked(ws, P.makeCrate(ws.phys, 1000, CFG.GROUND_Y - 22, 44));
    })();

    var last = performance.now();
    var acc = 0;
    var STEP = 1000 / 60;

    function frame(now) {
      var dt = Math.min(100, now - last);
      last = now;
      acc += dt;
      var steps = 0;
      while (acc >= STEP && steps < 4) {
        window.TW_WORLD.stepWorld(ws, STEP / 1000, audio);
        acc -= STEP;
        steps++;
      }
      if (steps === 4) acc = 0;
      var mouse = input.state.mouse;
      window.TW_RENDER.render(ctx, ws, ui, input.getTool(), input.state.drag, mouse, now / 1000);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    // Test hooks for the Playwright play-through (not part of the game UI).
    window.__tw = { ws: ws, input: input, ui: ui };
    window.__shotReady = true;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
