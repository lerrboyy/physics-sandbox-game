// Tumbleworks — the world state.
// One job: hold the parts, the mode, the effects and the clock; step them.
(function () {
  'use strict';

  var CFG = window.TW_CONFIG;
  var PH = window.TW_PHYSICS;
  var PARTS = window.TW_PARTS;

  function makeWorldState() {
    var phys = PH.makeWorld();
    PH.buildYardStatics(phys);
    return {
      phys: phys,
      parts: [],
      history: [],        // undo stack of {part} entries
      effects: [],        // {type,x,y,life,max,seed} dust, splinters, smoke, flash
      floaters: [],       // {x,y,text,life} floating messages
      mode: 'free',       // 'free' | 'challenge'
      challengeId: null,
      challenge: null,    // live challenge runtime (see challenges.js)
      running: false,     // RUN phase: physics live. EDIT phase: frozen.
      slowmo: false,
      driving: false,     // D held / DRIVE button: spin the wheels
      muted: false,
      windHold: 0,        // -1 / 0 / 1 while a wind key/button is held
      windGust: 0,        // storm challenge gusts
      partsBuilt: 0,
      ballsUsed: 0,
      bombsUsed: 0,
      startTime: 0,
      result: null,       // {stars, title, lines[]} shown by the results banner
      grid: true,
      shakeX: 0, shakeY: 0,
    };
  }

  function addPartTracked(ws, part) {
    part.bornAt = ws.phys.time;
    ws.parts.push(part);
    ws.history.push({ part: part });
    if (ws.history.length > 200) ws.history.shift();
    ws.partsBuilt++;
    return part;
  }

  function undo(ws) {
    var entry = ws.history.pop();
    if (!entry) return false;
    PARTS.removePart(ws.phys, ws.parts, entry.part);
    return true;
  }

  function clearParts(ws, keepStatic) {
    // Remove every player part; challenge scaffolding is rebuilt by setup.
    var i, part;
    for (i = ws.parts.length - 1; i >= 0; i--) {
      part = ws.parts[i];
      if (keepStatic && part.staticPart) continue;
      PARTS.removePart(ws.phys, ws.parts, part);
    }
    ws.history.length = 0;
    ws.effects.length = 0;
    ws.floaters.length = 0;
    ws.result = null;
  }

  function spawnEffect(ws, type, x, y, n) {
    var i;
    for (i = 0; i < (n || 1); i++) {
      ws.effects.push({
        type: type, x: x, y: y,
        life: 0, max: type === 'smoke' ? 1.4 : 0.7,
        seed: Math.random() * 1000,
        vx: (Math.random() - 0.5) * 60,
        vy: -Math.random() * 40 - 10,
      });
    }
    if (ws.effects.length > 240) ws.effects.splice(0, ws.effects.length - 240);
  }

  function floater(ws, x, y, text) {
    ws.floaters.push({ x: x, y: y, text: text, life: 0, max: 1.6 });
    if (ws.floaters.length > 12) ws.floaters.shift();
  }

  // Step the world one frame. dt is real seconds; the physics uses a fixed step.
  function stepWorld(ws, dt, audio) {
    var phys = ws.phys;
    var scale = ws.slowmo ? 0.35 : 1;

    // Wind: player hold + storm gusts, eased toward the target.
    var target = ws.windHold * CFG.WIND_MAX + ws.windGust;
    phys.wind += (target - phys.wind) * 0.08;

    if (ws.running) {
      // Rebuild the list of solid part edges for part-on-part collision.
      var solids = [];
      var si, sp, sj;
      for (si = 0; si < ws.parts.length; si++) {
        sp = ws.parts[si];
        if (sp.solid === false || sp.dead) continue;
        if (sp.type === 'beam' || sp.type === 'plank') {
          solids.push({ a: sp.points[0], b: sp.points[1], part: sp });
        } else if (sp.type === 'crate' || sp.type === 'anvil') {
          for (sj = 0; sj < 4; sj++) {
            solids.push({ a: sp.points[sj], b: sp.points[(sj + 1) % 4], part: sp });
          }
        }
      }
      phys.solids = solids;
      PH.step(phys, scale);
      if (ws.driving) PH.driveWheels(phys, ws.parts, 2.0 * scale);
      // Bombs: tick fuses, detonate.
      var i, part;
      for (i = ws.parts.length - 1; i >= 0; i--) {
        part = ws.parts[i];
        if (part.type !== 'bomb' || part.dead) continue;
        part.fuse -= dt * 1000 * scale;
        if (part.fuse <= 0) {
          var p = part.points[0];
          PH.blast(phys, p.x, p.y, CFG.BOMB_RADIUS, 26);
          spawnEffect(ws, 'flash', p.x, p.y, 1);
          spawnEffect(ws, 'smoke', p.x, p.y, 10);
          if (audio) audio.boom();
          PARTS.removePart(phys, ws.parts, part);
        }
      }
      // Snap + impact feedback.
      if (phys.brokenThisStep.length) {
        for (i = 0; i < phys.brokenThisStep.length; i++) {
          var c = phys.brokenThisStep[i];
          spawnEffect(ws, 'splinter', (c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2, 6);
        }
        if (audio) audio.snap();
      }
      for (i = 0; i < phys.impacts.length; i++) {
        var im = phys.impacts[i];
        spawnEffect(ws, 'dust', im.x, im.y, im.hard ? 6 : 3);
        if (im.hard && audio) audio.thud();
      }
      // Challenge progress.
      if (ws.challenge) window.TW_CHALLENGES.tick(ws, dt, audio);
    }

    // Effects + floaters always animate.
    var k;
    for (k = ws.effects.length - 1; k >= 0; k--) {
      var e = ws.effects[k];
      e.life += dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.life >= e.max) ws.effects.splice(k, 1);
    }
    for (k = ws.floaters.length - 1; k >= 0; k--) {
      var f = ws.floaters[k];
      f.life += dt;
      f.y -= 22 * dt;
      if (f.life >= f.max) ws.floaters.splice(k, 1);
    }
    // Screen shake offsets.
    if (phys.shake > 0.2) {
      ws.shakeX = (Math.random() - 0.5) * phys.shake;
      ws.shakeY = (Math.random() - 0.5) * phys.shake;
    } else {
      ws.shakeX = 0; ws.shakeY = 0;
    }
  }

  // Live telemetry for the HUD strip.
  function telemetry(ws) {
    var strain = 0, i, c;
    for (i = 0; i < ws.phys.constraints.length; i++) {
      c = ws.phys.constraints[i];
      // Only breakable structural members count: wheel spokes and rims sit
      // compressed whenever a wheel rests on the ground, which is not strain.
      if (!c.broken && c.rest >= 1 && (c.kind === 'beam' || c.kind === 'plank' || c.kind === 'crate' || c.kind === 'brace') && c.strain > strain) strain = c.strain;
    }
    return {
      bodies: ws.phys.points.length,
      joints: ws.phys.constraints.length,
      parts: ws.parts.length,
      maxStrain: Math.round(strain * 100),
      wind: ws.phys.wind,
    };
  }

  window.TW_WORLD = {
    makeWorldState: makeWorldState,
    addPartTracked: addPartTracked,
    undo: undo,
    clearParts: clearParts,
    spawnEffect: spawnEffect,
    floater: floater,
    stepWorld: stepWorld,
    telemetry: telemetry,
  };
})();
