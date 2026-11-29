// Tumbleworks — verlet physics engine.
// One job: points, constraints, collisions and the solver. No game logic here.
(function () {
  'use strict';

  var CFG = window.TW_CONFIG;

  // A point mass: current + previous position, radius, mass, pinned flag.
  function makePoint(x, y, mass, radius) {
    return {
      x: x, y: y, px: x, py: y,
      mass: mass || 1, inv: mass ? 1 / mass : 1,
      r: radius || 3, pinned: false, part: null,
    };
  }

  // A distance constraint between two points. stiff 1 = rigid, 0 = loose.
  // breakAt: strain past which it snaps (null = never breaks).
  function makeConstraint(a, b, stiff, breakAt, kind) {
    var dx = b.x - a.x, dy = b.y - a.y;
    return {
      a: a, b: b, rest: Math.hypot(dx, dy),
      stiff: stiff === undefined ? 1 : stiff,
      breakAt: breakAt === undefined ? null : breakAt,
      kind: kind || 'link', broken: false, strain: 0,
    };
  }

  function makeWorld() {
    return {
      points: [],
      constraints: [],
      // Static collision segments: {x1,y1,x2,y2,tag}. Ground, canyon, bucket.
      segs: [],
      wind: 0,            // current horizontal wind accel
      windTarget: 0,
      shake: 0,           // screen-shake magnitude, decays
      time: 0,
      brokenThisStep: [], // constraints that snapped this step (for fx + sound)
      impacts: [],        // {x,y,hard} hard landings this step (for fx + sound)
    };
  }

  function addPoint(w, p) {
    w.points.push(p);
    return p;
  }

  function addConstraint(w, c) {
    w.constraints.push(c);
    return c;
  }

  function addSeg(w, x1, y1, x2, y2, tag) {
    w.segs.push({ x1: x1, y1: y1, x2: x2, y2: y2, tag: tag || 'ground' });
    return w.segs[w.segs.length - 1];
  }

  // Build the yard's static collision: ground, canyon walls + floor, bucket.
  function buildYardStatics(w) {
    addSeg(w, 0, CFG.GROUND_Y, CFG.CANYON_X0, CFG.GROUND_Y, 'ground');
    addSeg(w, CFG.CANYON_X1, CFG.GROUND_Y, CFG.W, CFG.GROUND_Y, 'ground');
    addSeg(w, CFG.CANYON_X0, CFG.GROUND_Y, CFG.CANYON_X0, CFG.CANYON_FLOOR_Y, 'wall');
    addSeg(w, CFG.CANYON_X1, CFG.GROUND_Y, CFG.CANYON_X1, CFG.CANYON_FLOOR_Y, 'wall');
    addSeg(w, CFG.CANYON_X0, CFG.CANYON_FLOOR_Y, CFG.CANYON_X1, CFG.CANYON_FLOOR_Y, 'floor');
    // Bucket walls (the floor is the ground itself).
    addSeg(w, CFG.BUCKET_X0, CFG.BUCKET_TOP_Y, CFG.BUCKET_X0, CFG.GROUND_Y, 'bucket');
    addSeg(w, CFG.BUCKET_X1, CFG.BUCKET_TOP_Y, CFG.BUCKET_X1, CFG.GROUND_Y, 'bucket');
    // World side walls.
    addSeg(w, 0, 0, 0, CFG.H, 'wall');
    addSeg(w, CFG.W, 0, CFG.W, CFG.H, 'wall');
  }

  // Integrate one fixed step: gravity, wind, verlet, solve, collide.
  function step(w, dtScale) {
    var g = CFG.GRAVITY * dtScale;
    var wind = w.wind * dtScale;
    var i, p;
    w.brokenThisStep.length = 0;
    w.impacts.length = 0;

    for (i = 0; i < w.points.length; i++) {
      p = w.points[i];
      if (p.pinned) { p.px = p.x; p.py = p.y; continue; }
      var vx = (p.x - p.px) * CFG.AIR_DRAG;
      var vy = (p.y - p.py) * CFG.AIR_DRAG;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + wind;
      // Gravity is the same for every point (mass affects inertia and blast
      // response, never the fall rate) so structures don't tear themselves
      // apart under their own weight.
      p.y += vy + g;
    }

    // Relaxation passes: pull constraints toward their rest length.
    var pass, c, j;
    for (pass = 0; pass < CFG.SOLVER_PASSES; pass++) {
      for (j = 0; j < w.constraints.length; j++) {
        c = w.constraints[j];
        if (c.broken) continue;
        var dx = c.b.x - c.a.x, dy = c.b.y - c.a.y;
        var d = Math.hypot(dx, dy) || 0.0001;
        var diff = (d - c.rest) / d;
        c.strain = Math.abs(diff);
        if (pass === 0 && c.breakAt !== null && c.strain > c.breakAt) {
          c.broken = true;
          w.brokenThisStep.push(c);
          continue;
        }
        var k = c.stiff * diff;
        var wa = c.a.inv / (c.a.inv + c.b.inv);
        var wb = 1 - wa;
        if (!c.a.pinned) { c.a.x += dx * k * wa; c.a.y += dy * k * wa; }
        if (!c.b.pinned) { c.b.x -= dx * k * wb; c.b.y -= dy * k * wb; }
      }
    }

    collide(w);
    w.time += CFG.DT * dtScale;
    if (w.shake > 0) w.shake = Math.max(0, w.shake - 0.6 * dtScale);
  }

  // Circle-vs-segment collision for every point, plus floor/ceiling clamps.
  function collide(w) {
    var i, s, p;
    for (i = 0; i < w.points.length; i++) {
      p = w.points[i];
      if (p.pinned) continue;
      for (s = 0; s < w.segs.length; s++) {
        collideSeg(p, w.segs[s], w);
      }
      // Solid part edges (beams, planks, crate sides): parts rest on parts.
      if (w.solids) {
        for (s = 0; s < w.solids.length; s++) {
          collideSolid(p, w.solids[s], w);
        }
      }
      // Ceiling + canvas floor safety net.
      if (p.y - p.r < 0) { p.y = p.r; }
      if (p.y + p.r > CFG.H) {
        var vy = p.y - p.py;
        p.y = CFG.H - p.r;
        p.py = p.y + vy * CFG.WALL_BOUNCE;
      }
      if (p.x - p.r < 0) p.x = p.r;
      if (p.x + p.r > CFG.W) p.x = CFG.W - p.r;
    }
  }

  // Circle vs a moving part edge: a point resting on a beam, plank or crate.
  // Two-way: the point is pushed out and the edge is pressed down a little,
  // so a cart loads the bridge it drives over. Only the middle of an edge
  // counts, so welded ends (which sit on the edge's tip) never fight.
  function collideSolid(p, solid, w) {
    if (p.part === solid.part) return;
    var a = solid.a, b = solid.b;
    if (p === a || p === b) return;
    var dx = b.x - a.x, dy = b.y - a.y;
    var len2 = dx * dx + dy * dy || 1;
    var t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    if (t < 0.1 || t > 0.9) return;
    var cx = a.x + dx * t, cy = a.y + dy * t;
    var ox = p.x - cx, oy = p.y - cy;
    var d = Math.hypot(ox, oy);
    var R = p.r + 5;
    if (d >= R || d === 0) return;
    var push = R - d;
    var nx = ox / d, ny = oy / d;
    var pvx = p.x - p.px, pvy = p.y - p.py;
    p.x += nx * push * 0.85;
    p.y += ny * push * 0.85;
    // Press the edge down a little (weighted toward the nearer end).
    var sa = push * 0.15 * (1 - t), sb = push * 0.15 * t;
    if (!a.pinned) { a.x -= nx * sa; a.y -= ny * sa; }
    if (!b.pinned) { b.x -= nx * sb; b.y -= ny * sb; }
    // Grip: kill most of the sideways speed so wheels roll on decks.
    // (Same rule as the static ground: grip on contact, not only on impact.)
    var vn = pvx * nx + pvy * ny;
    var tx = -ny, ty = nx;
    var vt = pvx * tx + pvy * ty;
    var newVn = vn < 0 ? -vn * CFG.WALL_BOUNCE : vn;
    var newVt = vt * CFG.GROUND_FRICTION;
    p.px = p.x - (nx * newVn + tx * newVt);
    p.py = p.y - (ny * newVn + ty * newVt);
    if (vn < -6) w.impacts.push({ x: p.x, y: p.y, hard: vn < -10 });
  }

  function collideSeg(p, seg, w) {
    var dx = seg.x2 - seg.x1, dy = seg.y2 - seg.y1;
    var len2 = dx * dx + dy * dy || 1;
    var t = ((p.x - seg.x1) * dx + (p.y - seg.y1) * dy) / len2;
    t = t < 0 ? 0 : (t > 1 ? 1 : t);
    var cx = seg.x1 + dx * t, cy = seg.y1 + dy * t;
    var ox = p.x - cx, oy = p.y - cy;
    var d = Math.hypot(ox, oy);
    if (d >= p.r || d === 0) return;
    var push = (p.r - d) / d;
    var pvx = p.x - p.px, pvy = p.y - p.py;
    p.x += ox * push;
    p.y += oy * push;
    // Contact response, every frame the point touches: a small bounce off
    // the surface plus strong grip along it, so a spinning wheel rolls
    // instead of skidding. (Grip must run on contact, not only on impact:
    // a rolling wheel's contact point slides sideways, it never impacts.)
    var nx = ox / d, ny = oy / d;
    var tx = -ny, ty = nx;
    var vn = pvx * nx + pvy * ny;
    var vt = pvx * tx + pvy * ty;
    var newVn = vn < 0 ? -vn * CFG.WALL_BOUNCE : vn;
    var newVt = vt * CFG.GROUND_FRICTION;
    var nvx = nx * newVn + tx * newVt;
    var nvy = ny * newVn + ty * newVt;
    p.px = p.x - nvx;
    p.py = p.y - nvy;
    if (vn < -6) w.impacts.push({ x: p.x, y: p.y, hard: vn < -10 });
  }

  // Radial blast: push points away from (x,y) inside radius.
  function blast(w, x, y, radius, power) {
    var i, p, dx, dy, d, f;
    for (i = 0; i < w.points.length; i++) {
      p = w.points[i];
      if (p.pinned) continue;
      dx = p.x - x; dy = p.y - y;
      d = Math.hypot(dx, dy) || 1;
      if (d > radius) continue;
      f = (1 - d / radius) * power / p.mass;
      p.x += (dx / d) * f;
      p.y += (dy / d) * f - f * 0.4;
    }
    w.shake = Math.max(w.shake, 9);
  }

  // Spin every wheel hub: tangential push on rim points (drive).
  function driveWheels(w, parts, power) {
    var i, j, part, hub, rim, dx, dy, d;
    for (i = 0; i < parts.length; i++) {
      part = parts[i];
      if (part.type !== 'wheel' || part.dead) continue;
      hub = part.points[0];
      for (j = 1; j < part.points.length; j++) {
        rim = part.points[j];
        dx = rim.x - hub.x; dy = rim.y - hub.y;
        d = Math.hypot(dx, dy) || 1;
        // Tangential direction (clockwise = rolling right).
        rim.x += (-dy / d) * power;
        rim.y += (dx / d) * power;
      }
    }
  }

  window.TW_PHYSICS = {
    makePoint: makePoint,
    makeConstraint: makeConstraint,
    makeWorld: makeWorld,
    addPoint: addPoint,
    addConstraint: addConstraint,
    addSeg: addSeg,
    buildYardStatics: buildYardStatics,
    step: step,
    blast: blast,
    driveWheels: driveWheels,
  };
})();
