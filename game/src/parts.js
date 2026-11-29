// Tumbleworks — part factories.
// One job: turn a tool action into points + constraints. Each part knows
// how to describe itself for rendering (type, points, constraints, seed).
(function () {
  'use strict';

  var CFG = window.TW_CONFIG;
  var PH = window.TW_PHYSICS;

  var nextId = 1;

  function basePart(type, points, constraints, extra) {
    var part = {
      id: nextId++,
      type: type,
      points: points,
      constraints: constraints,
      dead: false,
      seed: Math.floor(Math.random() * 100000),
      bornAt: 0,
    };
    var i;
    for (i = 0; i < points.length; i++) points[i].part = part;
    if (extra) for (var k in extra) part[k] = extra[k];
    return part;
  }

  function addPart(w, part) {
    var i;
    for (i = 0; i < part.points.length; i++) PH.addPoint(w, part.points[i]);
    for (i = 0; i < part.constraints.length; i++) PH.addConstraint(w, part.constraints[i]);
    return part;
  }

  // Two points joined by one constraint. material: 'beam' (steel) or 'plank' (wood).
  // Endpoints weld to nearby span endpoints with a joint constraint, so a
  // bridge built from many small spans holds together as one structure.
  // Points stay per-part (never shared) so erasing one part cannot orphan
  // another part's joints.
  function weldEndpoint(w, p, kind) {
    var best = null, bestD = 16, i, q;
    for (i = 0; i < w.points.length; i++) {
      q = w.points[i];
      if (q === p || !q.part || (q.part.type !== 'beam' && q.part.type !== 'plank')) continue;
      var d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bestD) { bestD = d; best = q; }
    }
    if (!best) return null;
    var joint = PH.makeConstraint(p, best, 1, null, 'joint');
    PH.addConstraint(w, joint);
    return joint;
  }

  function makeSpan(w, x1, y1, x2, y2, material) {
    var isBeam = material === 'beam';
    var a = PH.makePoint(x1, y1, isBeam ? 1.6 : 1.0, 4);
    var b = PH.makePoint(x2, y2, isBeam ? 1.6 : 1.0, 4);
    var c = PH.makeConstraint(a, b, isBeam ? 1 : 0.92,
      isBeam ? CFG.BEAM_BREAK : CFG.PLANK_BREAK, material);
    var part = basePart(material, [a, b], [c], {
      angle: Math.atan2(y2 - y1, x2 - x1),
      len: Math.hypot(x2 - x1, y2 - y1),
    });
    addPart(w, part);
    // Weld each end to a nearby span end, if one is already there.
    var j1 = weldEndpoint(w, a, material);
    var j2 = weldEndpoint(w, b, material);
    if (j1) part.constraints.push(j1);
    if (j2) part.constraints.push(j2);
    return part;
  }

  // A wheel: hub + 6 rim points, spoke constraints, rim ring constraints.
  function makeWheel(w, x, y) {
    var R = 17;
    var hub = PH.makePoint(x, y, 2.2, 5);
    var rim = [], cons = [], i, a;
    for (i = 0; i < 6; i++) {
      a = (i / 6) * Math.PI * 2;
      rim.push(PH.makePoint(x + Math.cos(a) * R, y + Math.sin(a) * R, 0.9, 4));
    }
    for (i = 0; i < 6; i++) {
      cons.push(PH.makeConstraint(hub, rim[i], 1, null, 'spoke'));
      cons.push(PH.makeConstraint(rim[i], rim[(i + 1) % 6], 1, null, 'rim'));
    }
    return addPart(w, basePart('wheel', [hub].concat(rim), cons, { radius: R }));
  }

  // A rope: chain of points from (x1,y1) to (x2,y2), loose constraints.
  // If a0/a1 points are given, the ends attach to those points instead.
  function makeRope(w, x1, y1, x2, y2, endA, endB) {
    var dist = Math.hypot(x2 - x1, y2 - y1);
    var n = Math.max(2, Math.round(dist / CFG.ROPE_SEG_LEN));
    var pts = [], cons = [], i, t;
    for (i = 0; i <= n; i++) {
      t = i / n;
      pts.push(PH.makePoint(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * 6, 0.5, 2.5));
    }
    for (i = 0; i < n; i++) {
      cons.push(PH.makeConstraint(pts[i], pts[i + 1], 0.9, CFG.ROPE_BREAK, 'rope'));
    }
    if (endA) {
      pts[0].x = endA.x; pts[0].y = endA.y; pts[0].px = endA.x; pts[0].py = endA.y;
      cons.push(PH.makeConstraint(pts[0], endA, 1, null, 'tie'));
    }
    if (endB) {
      pts[n].x = endB.x; pts[n].y = endB.y; pts[n].px = endB.x; pts[n].py = endB.y;
      cons.push(PH.makeConstraint(pts[n], endB, 1, null, 'tie'));
    }
    return addPart(w, basePart('rope', pts, cons, {}));
  }

  // A heavy steel ball: one point with a big radius.
  function makeBall(w, x, y, heavy) {
    var p = PH.makePoint(x, y, heavy ? CFG.WRECK_MASS : 3.2, heavy ? 26 : 14);
    return addPart(w, basePart(heavy ? 'wreck' : 'ball', [p], [], { radius: p.r }));
  }

  // A wooden crate: 4 corners, edge constraints + one diagonal brace.
  function makeCrate(w, x, y, size) {
    var s = (size || 44) / 2;
    var tl = PH.makePoint(x - s, y - s, 1.1, 4);
    var tr = PH.makePoint(x + s, y - s, 1.1, 4);
    var br = PH.makePoint(x + s, y + s, 1.1, 4);
    var bl = PH.makePoint(x - s, y + s, 1.1, 4);
    var cons = [
      PH.makeConstraint(tl, tr, 1, CFG.PLANK_BREAK, 'crate'),
      PH.makeConstraint(tr, br, 1, CFG.PLANK_BREAK, 'crate'),
      PH.makeConstraint(br, bl, 1, CFG.PLANK_BREAK, 'crate'),
      PH.makeConstraint(bl, tl, 1, CFG.PLANK_BREAK, 'crate'),
      PH.makeConstraint(tl, br, 1, CFG.PLANK_BREAK, 'brace'),
    ];
    return addPart(w, basePart('crate', [tl, tr, br, bl], cons, { size: size || 44 }));
  }

  // A bomb: one point with a fuse. The world ticks it and detonates it.
  function makeBomb(w, x, y) {
    var p = PH.makePoint(x, y, 1.4, 11);
    return addPart(w, basePart('bomb', [p], [], { fuse: CFG.BOMB_FUSE_MS, radius: p.r }));
  }

  // The anvil: a very heavy crate used by the Hold the Load challenge.
  function makeAnvil(w, x, y) {
    var part = makeCrate(w, x, y, 40);
    part.type = 'anvil';
    var i;
    for (i = 0; i < part.points.length; i++) {
      part.points[i].mass = 6;
      part.points[i].inv = 1 / 6;
    }
    return part;
  }

  // A test cart: two wheels joined by a beam (used by First Span + Roll On).
  function makeCart(w, x, y) {
    var w1 = makeWheel(w, x - 26, y);
    var w2 = makeWheel(w, x + 26, y);
    var beam = makeSpan(w, x - 26, y, x + 26, y, 'beam');
    // The cart's own beam is not a solid edge: its line runs through the
    // wheel hubs, and the rim points would fight it.
    beam.solid = false;
    // Pin the beam ends to the wheel hubs so the cart holds together.
    var c1 = PH.makeConstraint(beam.points[0], w1.points[0], 1, null, 'tie');
    var c2 = PH.makeConstraint(beam.points[1], w2.points[0], 1, null, 'tie');
    PH.addConstraint(w, c1);
    PH.addConstraint(w, c2);
    beam.constraints.push(c1, c2);
    return { wheels: [w1, w2], beam: beam };
  }

  // Remove a part: mark dead, drop its points and constraints from the world.
  function removePart(w, parts, part) {
    var i;
    part.dead = true;
    for (i = 0; i < part.points.length; i++) {
      var idx = w.points.indexOf(part.points[i]);
      if (idx >= 0) w.points.splice(idx, 1);
    }
    for (i = 0; i < part.constraints.length; i++) {
      var ci = w.constraints.indexOf(part.constraints[i]);
      if (ci >= 0) w.constraints.splice(ci, 1);
    }
    var pi = parts.indexOf(part);
    if (pi >= 0) parts.splice(pi, 1);
  }

  window.TW_PARTS = {
    addPart: addPart,
    makeSpan: makeSpan,
    makeWheel: makeWheel,
    makeRope: makeRope,
    makeBall: makeBall,
    makeCrate: makeCrate,
    makeBomb: makeBomb,
    makeAnvil: makeAnvil,
    makeCart: makeCart,
    removePart: removePart,
  };
})();
