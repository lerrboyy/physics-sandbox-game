// Tumbleworks — the six challenges.
// One job: setup each challenge's scene, watch its win/lose condition live,
// and award stars. Each challenge keeps its own runtime in ws.challenge.
(function () {
  'use strict';

  var CFG = window.TW_CONFIG;
  var PH = window.TW_PHYSICS;
  var PARTS = window.TW_PARTS;
  var WORLD = window.TW_WORLD;

  function startChallenge(ws, id) {
    WORLD.clearParts(ws);
    ws.mode = 'challenge';
    ws.challengeId = id;
    ws.running = false;
    ws.result = null;
    ws.ballsUsed = 0;
    ws.bombsUsed = 0;
    ws.startTime = 0;
    var rt = { id: id, t: 0, done: false, holdT: 0, progress: 0, note: '' };
    ws.challenge = rt;
    var W = ws.phys;

    if (id === 'span') {
      // Test cart waits on the left cliff; the player bridges the canyon.
      var cart0 = PARTS.makeCart(W, 470, CFG.GROUND_Y - 17);
      WORLD.addPartTracked(ws, cart0.wheels[0]);
      WORLD.addPartTracked(ws, cart0.wheels[1]);
      WORLD.addPartTracked(ws, cart0.beam);
      rt.note = 'Drive the cart across: hold D once your bridge is ready.';
    } else if (id === 'load') {
      // Anvil drops from the crane once the player presses RUN.
      rt.anvil = WORLD.addPartTracked(ws, PARTS.makeAnvil(W, 640, 120));
      rt.anvilDropped = false;
      rt.note = 'Press RUN — the anvil drops. Hold it up high for 10 seconds.';
    } else if (id === 'knock') {
      // Leaning tower of crates on the right cliff.
      var i, x = 1000, y = CFG.GROUND_Y;
      rt.tower = [];
      for (i = 0; i < 5; i++) {
        var c = WORLD.addPartTracked(ws, PARTS.makeCrate(W, x + i * 6, y - 22 - i * 44, 44));
        c.staticPart = true;
        rt.tower.push(c);
      }
      var cap = WORLD.addPartTracked(ws, PARTS.makeCrate(W, x + 24, y - 22 - 5 * 44, 44));
      cap.staticPart = true;
      rt.tower.push(cap);
      rt.note = 'Drop wrecking balls on the tower. 3 balls or fewer.';
    } else if (id === 'bucket') {
      rt.note = 'Land any ball in the bucket. Build a ramp, a swing, anything.';
    } else if (id === 'roll') {
      var cartR = PARTS.makeCart(W, 220, CFG.GROUND_Y - 17);
      WORLD.addPartTracked(ws, cartR.wheels[0]);
      WORLD.addPartTracked(ws, cartR.wheels[1]);
      WORLD.addPartTracked(ws, cartR.beam);
      rt.note = 'Build a cart — or use the one waiting — and drive it to the flag.';
    } else if (id === 'storm') {
      // A small shelter of planks on the left cliff.
      var s = 60;
      var a = WORLD.addPartTracked(ws, PARTS.makeSpan(W, 300, CFG.GROUND_Y, 300, CFG.GROUND_Y - 130, 'plank'));
      var b = WORLD.addPartTracked(ws, PARTS.makeSpan(W, 420, CFG.GROUND_Y, 420, CFG.GROUND_Y - 130, 'plank'));
      var roof = WORLD.addPartTracked(ws, PARTS.makeSpan(W, 290, CFG.GROUND_Y - 130, 430, CFG.GROUND_Y - 130, 'plank'));
      var brace = WORLD.addPartTracked(ws, PARTS.makeSpan(W, 300, CFG.GROUND_Y, 420, CFG.GROUND_Y - 130, 'plank'));
      a.staticPart = b.staticPart = roof.staticPart = brace.staticPart = true;
      rt.shelter = [a, b, roof, brace];
      rt.shelterStart = rt.shelter.length;
      rt.note = 'The storm is coming. Brace the shelter, then press RUN.';
    }
    return rt;
  }

  function backToFree(ws) {
    WORLD.clearParts(ws);
    ws.mode = 'free';
    ws.challengeId = null;
    ws.challenge = null;
    ws.running = false;
    ws.result = null;
  }

  // Stars: 3 = tight, 2 = solid, 1 = done. parts = player parts used.
  function starsFor(id, parts, seconds, extra) {
    if (id === 'span') return parts <= 8 && seconds <= 20 ? 3 : (parts <= 14 ? 2 : 1);
    if (id === 'load') return parts <= 12 ? 3 : (parts <= 20 ? 2 : 1);
    if (id === 'knock') return extra <= 1 ? 3 : (extra <= 2 ? 2 : 1);
    if (id === 'bucket') return extra <= 1 ? 3 : (extra <= 3 ? 2 : 1);
    if (id === 'roll') return seconds <= 8 ? 3 : (seconds <= 15 ? 2 : 1);
    if (id === 'storm') return extra >= 4 ? 3 : (extra >= 3 ? 2 : 1);
    return 1;
  }

  function complete(ws, stars, title, lines) {
    var rt = ws.challenge;
    if (!rt || rt.done) return;
    rt.done = true;
    ws.running = false;
    var def = CFG.CHALLENGES.filter(function (c) { return c.id === rt.id; })[0];
    ws.result = {
      stars: stars,
      title: title || (def.name + ' complete!'),
      lines: lines || [],
      hint: def.stars,
    };
  }

  // Called every frame while RUN is on. dt is real seconds.
  function tick(ws, dt, audio) {
    var rt = ws.challenge;
    if (!rt || rt.done) return;
    rt.t += dt;
    var W = ws.phys;
    var i, p;

    if (rt.id === 'span') {
      // The test cart crossed when any wheel hub passes the far cliff.
      var crossed = false;
      for (i = 0; i < ws.parts.length; i++) {
        p = ws.parts[i];
        if (p.type === 'wheel' && p.points[0].x > CFG.CANYON_X1 + 40 && p.points[0].y > CFG.GROUND_Y - 60) crossed = true;
      }
      if (crossed) {
        var secs = rt.t;
        complete(ws, starsFor('span', ws.partsBuilt, secs, 0), 'First Span complete!',
          ['The cart rolled across your bridge.', 'Parts used: ' + ws.partsBuilt, 'Time: ' + secs.toFixed(1) + 's']);
        if (audio) audio.chime();
      }
    } else if (rt.id === 'load') {
      if (!rt.anvilDropped && ws.running) {
        rt.anvilDropped = true;
        rt.dropT = rt.t;
      }
      if (rt.anvilDropped) {
        var anvil = rt.anvil;
        var cx = 0, cy = 0;
        for (i = 0; i < anvil.points.length; i++) { cx += anvil.points[i].x; cy += anvil.points[i].y; }
        cx /= 4; cy /= 4;
        var speed = 0;
        for (i = 0; i < anvil.points.length; i++) {
          speed += Math.abs(anvil.points[i].x - anvil.points[i].px) + Math.abs(anvil.points[i].y - anvil.points[i].py);
        }
        var held = cy < CFG.GROUND_Y - 60 && speed < 1.2;
        rt.holdT = held ? rt.holdT + dt : 0;
        rt.progress = Math.min(1, rt.holdT / 10);
        if (rt.holdT >= 10) {
          complete(ws, starsFor('load', ws.partsBuilt, 0, 0), 'Hold the Load complete!',
            ['The anvil sat safe for 10 seconds.', 'Parts used: ' + ws.partsBuilt]);
          if (audio) audio.chime();
        } else if (cy > CFG.GROUND_Y + 40) {
          rt.note = 'The anvil hit the dirt. Build stronger and press RUN again.';
          rt.holdT = 0;
        }
      }
    } else if (rt.id === 'knock') {
      var fallen = 0;
      for (i = 0; i < rt.tower.length; i++) {
        var c = rt.tower[i];
        var cy2 = 0;
        for (var j = 0; j < c.points.length; j++) cy2 += c.points[j].y;
        cy2 /= 4;
        if (cy2 > CFG.GROUND_Y - 10 || c.points[0].x < 900 || c.points[0].x > 1150) fallen++;
      }
      rt.progress = fallen / rt.tower.length;
      if (fallen >= rt.tower.length - 1 && ws.ballsUsed > 0) {
        complete(ws, starsFor('knock', 0, 0, ws.ballsUsed), 'Knockdown complete!',
          ['The tower came down in ' + ws.ballsUsed + ' ball' + (ws.ballsUsed > 1 ? 's' : '') + '.']);
        if (audio) audio.chime();
      }
    } else if (rt.id === 'bucket') {
      for (i = 0; i < ws.parts.length; i++) {
        p = ws.parts[i];
        if (p.type !== 'ball' && p.type !== 'wreck') continue;
        var bp = p.points[0];
        if (bp.x > CFG.BUCKET_X0 + 4 && bp.x < CFG.BUCKET_X1 - 4 &&
            bp.y > CFG.BUCKET_TOP_Y + 6 && bp.y < CFG.GROUND_Y - 2) {
          complete(ws, starsFor('bucket', 0, 0, ws.ballsUsed), 'Bucket Shot complete!',
            ['Nothing but net. Balls used: ' + ws.ballsUsed + '.']);
          if (audio) audio.chime();
          break;
        }
      }
    } else if (rt.id === 'roll') {
      var best = 0;
      for (i = 0; i < ws.parts.length; i++) {
        p = ws.parts[i];
        if (p.type === 'wheel') best = Math.max(best, p.points[0].x);
      }
      rt.progress = Math.max(0, Math.min(1, (best - 200) / (CFG.FLAG_X - 200)));
      if (best > CFG.FLAG_X) {
        complete(ws, starsFor('roll', 0, rt.t, 0), 'Roll On complete!',
          ['The cart reached the flag in ' + rt.t.toFixed(1) + 's.']);
        if (audio) audio.chime();
      }
    } else if (rt.id === 'storm') {
      // Gusts build and fade on a slow sine so the shelter is tested in waves.
      ws.windGust = Math.sin(rt.t * 0.9) * CFG.WIND_MAX * 1.6 * Math.min(1, rt.t / 4);
      var standing = 0;
      for (i = 0; i < rt.shelter.length; i++) {
        var sp = rt.shelter[i];
        var sy = 0;
        for (var k = 0; k < sp.points.length; k++) sy += sp.points[k].y;
        sy /= sp.points.length;
        if (sy < CFG.GROUND_Y - 40) standing++;
      }
      rt.progress = Math.min(1, rt.t / 20);
      if (rt.t >= 20) {
        if (standing >= 3) {
          complete(ws, starsFor('storm', 0, 0, standing), 'Storm Night complete!',
            ['The shelter held through the storm.', standing + ' of 4 shelter parts still standing.']);
          if (audio) audio.chime();
        } else {
          ws.running = false;
          rt.note = 'The shelter blew apart. Brace it lower and try again.';
        }
        ws.windGust = 0;
      }
    }
  }

  window.TW_CHALLENGES = {
    startChallenge: startChallenge,
    backToFree: backToFree,
    tick: tick,
  };
})();
