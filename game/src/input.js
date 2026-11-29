// Tumbleworks — mouse + keyboard input.
// One job: turn clicks, drags and keys into tool actions on the world.
(function () {
  'use strict';

  var CFG = window.TW_CONFIG;
  var PH = window.TW_PHYSICS;
  var PARTS = window.TW_PARTS;
  var WORLD = window.TW_WORLD;
  var RENDER = window.TW_RENDER;
  var CH = window.TW_CHALLENGES;

  function makeInput(ws, audio) {
    var state = {
      tool: 'beam',
      mouse: { sx: 0, sy: 0, wx: 0, wy: 0, inPlay: false, down: false },
      drag: null,       // {x0,y0,active} for span/rope drags
      ropeFrom: null,   // point a rope drag started on
      keys: {},
    };

    function toWorld(sx, sy) {
      return { x: sx, y: sy - RENDER.TOP_BAR };
    }

    // Mouse position in canvas pixels, whatever size the canvas is shown at.
    function canvasPos(e) {
      var rect = e.currentTarget.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (1280 / rect.width),
        y: (e.clientY - rect.top) * (720 / rect.height),
      };
    }

    function nearestPoint(wx, wy, maxD) {
      var best = null, bestD = maxD || 26, i, p;
      for (i = 0; i < ws.phys.points.length; i++) {
        p = ws.phys.points[i];
        var d = Math.hypot(p.x - wx, p.y - wy);
        if (d < bestD) { bestD = d; best = p; }
      }
      return best;
    }

    function partAt(wx, wy) {
      var best = null, bestD = 30, i, j, part, p;
      for (i = 0; i < ws.parts.length; i++) {
        part = ws.parts[i];
        for (j = 0; j < part.points.length; j++) {
          p = part.points[j];
          var d = Math.hypot(p.x - wx, p.y - wy);
          if (d < bestD) { bestD = d; best = part; }
        }
      }
      return best;
    }

    function snap(v) {
      return Math.round(v / CFG.GRID) * CFG.GRID;
    }

    function placeAt(wx, wy) {
      var tool = state.tool;
      var x = snap(wx), y = snap(wy);
      if (tool === 'wheel') {
        WORLD.addPartTracked(ws, PARTS.makeWheel(ws.phys, x, y));
        if (audio) audio.knock();
      } else if (tool === 'ball') {
        WORLD.addPartTracked(ws, PARTS.makeBall(ws.phys, x, y, false));
        ws.ballsUsed++;
        if (audio) audio.knock();
      } else if (tool === 'crate') {
        WORLD.addPartTracked(ws, PARTS.makeCrate(ws.phys, x, y, 44));
        if (audio) audio.knock();
      } else if (tool === 'wreck') {
        WORLD.addPartTracked(ws, PARTS.makeBall(ws.phys, x, 30, true));
        ws.ballsUsed++;
        if (audio) audio.thud();
      } else if (tool === 'bomb') {
        WORLD.addPartTracked(ws, PARTS.makeBomb(ws.phys, x, y));
        ws.bombsUsed++;
        if (audio) audio.click();
      }
    }

    function finishSpan(wx, wy) {
      var d = state.drag;
      if (!d) return;
      var x1 = snap(d.x0), y1 = snap(d.y0);
      var x2 = snap(wx), y2 = snap(wy);
      var len = Math.hypot(x2 - x1, y2 - y1);
      if (len >= CFG.MIN_PART_LEN) {
        if (len > CFG.MAX_PART_LEN) {
          var s = CFG.MAX_PART_LEN / len;
          x2 = x1 + (x2 - x1) * s;
          y2 = y1 + (y2 - y1) * s;
        }
        WORLD.addPartTracked(ws, PARTS.makeSpan(ws.phys, x1, y1, x2, y2, state.tool));
        if (audio) audio.knock();
      }
      state.drag = null;
    }

    function finishRope(wx, wy) {
      var d = state.drag;
      if (!d) return;
      var endB = nearestPoint(wx, wy, 30);
      var endA = d.fromPoint;
      if (endA && endB && endA !== endB) {
        WORLD.addPartTracked(ws, PARTS.makeRope(ws.phys, endA.x, endA.y, endB.x, endB.y, endA, endB));
        if (audio) audio.click();
      } else if (endA) {
        WORLD.addPartTracked(ws, PARTS.makeRope(ws.phys, endA.x, endA.y, wx, wy, endA, null));
        if (audio) audio.click();
      }
      state.drag = null;
    }

    function eraseAt(wx, wy) {
      var part = partAt(wx, wy);
      if (part) {
        PARTS.removePart(ws.phys, ws.parts, part);
        if (audio) audio.click();
        return true;
      }
      return false;
    }

    function handleAction(id) {
      if (id === 'run') {
        ws.running = !ws.running;
        if (ws.running) {
          if (audio) audio.unlock();
          if (ws.mode === 'challenge' && ws.challenge && ws.challenge.id === 'load') {
            // The anvil is already in the world; RUN starts its drop timer.
          }
          if (ws.challenge) ws.challenge.t = 0;
        }
      } else if (id === 'slowmo') {
        ws.slowmo = !ws.slowmo;
      } else if (id === 'drive') {
        ws.driving = !ws.driving;
      } else if (id === 'windL') {
        ws.windHold = ws.windHold === -1 ? 0 : -1;
      } else if (id === 'windR') {
        ws.windHold = ws.windHold === 1 ? 0 : 1;
      } else if (id === 'undo') {
        WORLD.undo(ws);
      } else if (id === 'clear') {
        if (ws.mode === 'challenge' && ws.challengeId) {
          CH.startChallenge(ws, ws.challengeId);
        } else {
          WORLD.clearParts(ws);
        }
      } else if (id === 'mute') {
        ws.muted = !ws.muted;
        if (audio) audio.setMuted(ws.muted);
      } else if (id === 'help') {
        ws.helpOpen = !ws.helpOpen;
      } else if (id === 'free') {
        CH.backToFree(ws);
      }
      if (audio) audio.click();
    }

    function onMouseDown(e, ui) {
      var pos = canvasPos(e);
      var sx = pos.x, sy = pos.y;
      var m = state.mouse;
      m.sx = sx; m.sy = sy;
      var wpos = toWorld(sx, sy);
      m.wx = wpos.x; m.wy = wpos.y;
      if (audio) audio.unlock();
      // Results banner: Continue button dismisses.
      if (ws.result) {
        if (RENDER.inRect(sx, sy, ui.bannerBtn)) {
          var stars = ws.result.stars;
          if (ws.challengeId) {
            ws.stars = ws.stars || {};
            ws.stars[ws.challengeId] = Math.max(ws.stars[ws.challengeId] || 0, stars);
          }
          ws.result = null;
          CH.backToFree(ws);
        }
        return;
      }
      if (ws.helpOpen) { ws.helpOpen = false; return; }
      // Challenge dots.
      for (var i = 0; i < ui.dots.length; i++) {
        var d = ui.dots[i];
        if (Math.hypot(sx - (d.x + 14), sy - (d.y + 14)) < 16) {
          CH.startChallenge(ws, d.id);
          if (audio) audio.click();
          return;
        }
      }
      // Challenge panel rows (free mode): click a row to start it.
      if (ws.mode === 'free') {
        var p = ui.panel;
        for (var r = 0; r < 6; r++) {
          var row = { x: p.x + 12, y: p.y + 58 + r * 32, w: p.w - 24, h: 28 };
          if (RENDER.inRect(sx, sy, row)) {
            CH.startChallenge(ws, CFG.CHALLENGES[r].id);
            if (audio) audio.click();
            return;
          }
        }
      }
      // Toolbar tools.
      for (i = 0; i < ui.tools.length; i++) {
        if (RENDER.inRect(sx, sy, ui.tools[i])) {
          state.tool = ui.tools[i].id;
          if (audio) audio.click();
          return;
        }
      }
      // Action buttons.
      for (i = 0; i < ui.actions.length; i++) {
        if (RENDER.inRect(sx, sy, ui.actions[i])) {
          handleAction(ui.actions[i].id);
          return;
        }
      }
      // Play area.
      if (RENDER.inRect(sx, sy, ui.play)) {
        m.inPlay = true;
        m.down = true;
        if (e.button === 2) { eraseAt(m.wx, m.wy); return; }
        var tool = state.tool;
        if (tool === 'beam' || tool === 'plank') {
          state.drag = { x0: m.wx, y0: m.wy, active: true };
        } else if (tool === 'rope') {
          var from = nearestPoint(m.wx, m.wy, 30);
          state.drag = { x0: m.wx, y0: m.wy, active: true, fromPoint: from };
        } else if (tool === 'erase') {
          eraseAt(m.wx, m.wy);
        } else {
          placeAt(m.wx, m.wy);
        }
      }
    }

    function onMouseMove(e) {
      var pos = canvasPos(e);
      var sx = pos.x, sy = pos.y;
      var m = state.mouse;
      m.sx = sx; m.sy = sy;
      var wpos = toWorld(sx, sy);
      m.wx = wpos.x; m.wy = wpos.y;
      var ui = RENDER.uiRects();
      m.inPlay = RENDER.inRect(sx, sy, ui.play);
    }

    function onMouseUp(e) {
      var m = state.mouse;
      m.down = false;
      if (!state.drag) return;
      if (state.tool === 'beam' || state.tool === 'plank') finishSpan(m.wx, m.wy);
      else if (state.tool === 'rope') finishRope(m.wx, m.wy);
      state.drag = null;
    }

    function onKey(e) {
      var k = e.key.toLowerCase();
      if (k === ' ') {
        e.preventDefault();
        handleAction('run');
        return;
      }
      if (k === 'enter' && ws.result) {
        var stars = ws.result.stars;
        if (ws.challengeId) {
          ws.stars = ws.stars || {};
          ws.stars[ws.challengeId] = Math.max(ws.stars[ws.challengeId] || 0, stars);
        }
        ws.result = null;
        CH.backToFree(ws);
        return;
      }
      if (k === 'escape') { ws.helpOpen = false; state.tool = 'beam'; return; }
      if (k === 't') { handleAction('slowmo'); return; }
      if (k === 'z') { handleAction('undo'); return; }
      if (k === 'c') { handleAction('clear'); return; }
      if (k === 'g') { ws.grid = !ws.grid; return; }
      if (k === 'm') { handleAction('mute'); return; }
      if (k === 'h') { handleAction('help'); return; }
      if (k === 'd') { ws.driving = true; return; }
      if (k === 'a') { ws.windHold = -1; return; }
      if (k === 's') { ws.windHold = 1; return; }
      var tool = CFG.TOOLS.filter(function (t) { return t.key === k; })[0];
      if (tool) { state.tool = tool.id; if (audio) audio.click(); }
    }

    function onKeyUp(e) {
      var k = e.key.toLowerCase();
      if (k === 'd') ws.driving = false;
      if (k === 'a' && ws.windHold === -1) ws.windHold = 0;
      if (k === 's' && ws.windHold === 1) ws.windHold = 0;
    }

    function attach(canvas, ui) {
      canvas.addEventListener('mousedown', function (e) { onMouseDown(e, ui); });
      canvas.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
      canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      window.addEventListener('keydown', onKey);
      window.addEventListener('keyup', onKeyUp);
    }

    return {
      state: state,
      attach: attach,
      setTool: function (id) { state.tool = id; },
      getTool: function () { return state.tool; },
    };
  }

  window.TW_INPUT = { makeInput: makeInput };
})();
