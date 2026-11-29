// Tumbleworks — all drawing.
// One job: sky, yard, materials, stress, effects, ghost preview and HUD.
// Everything is drawn in code on one canvas; no image assets.
(function () {
  'use strict';

  var CFG = window.TW_CONFIG;
  var TOP_BAR = 44;      // screen y where the play area starts
  var TOOLBAR_Y = 628;   // screen y where the toolbar starts

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  // ---- layout shared with input.js -------------------------------------
  // Tool cards: 9 across the left of the toolbar. Action buttons: 2 rows x 4
  // on the right. All rects are screen coordinates.
  function uiRects() {
    var tools = [], i;
    for (i = 0; i < CFG.TOOLS.length; i++) {
      tools.push({ id: CFG.TOOLS[i].id, x: 12 + i * 80, y: TOOLBAR_Y + 6, w: 74, h: 80 });
    }
    var acts = [
      { id: 'run',    label: 'RUN',    x: 752, y: TOOLBAR_Y + 6,  w: 96, h: 38 },
      { id: 'slowmo', label: 'SLOW-MO', x: 856, y: TOOLBAR_Y + 6,  w: 96, h: 38 },
      { id: 'drive',  label: 'DRIVE',  x: 960, y: TOOLBAR_Y + 6,  w: 96, h: 38 },
      { id: 'windL',  label: 'WIND ◀', x: 1064, y: TOOLBAR_Y + 6,  w: 96, h: 38 },
      { id: 'windR',  label: 'WIND ▶', x: 1168, y: TOOLBAR_Y + 6,  w: 96, h: 38 },
      { id: 'undo',   label: 'UNDO',   x: 752, y: TOOLBAR_Y + 48, w: 96, h: 38 },
      { id: 'clear',  label: 'CLEAR',  x: 856, y: TOOLBAR_Y + 48, w: 96, h: 38 },
      { id: 'mute',   label: 'MUTE',   x: 960, y: TOOLBAR_Y + 48, w: 96, h: 38 },
      { id: 'help',   label: 'HELP',   x: 1064, y: TOOLBAR_Y + 48, w: 96, h: 38 },
      { id: 'free',   label: 'FREE BUILD', x: 1168, y: TOOLBAR_Y + 48, w: 96, h: 38 },
    ];
    var dots = [];
    for (i = 0; i < 6; i++) dots.push({ id: CFG.CHALLENGES[i].id, x: 560 + i * 34, y: 8, w: 28, h: 28 });
    return {
      tools: tools, actions: acts, dots: dots,
      topBar: { x: 0, y: 0, w: 1280, h: TOP_BAR },
      play: { x: 0, y: TOP_BAR, w: 1280, h: TOOLBAR_Y - TOP_BAR },
      toolbar: { x: 0, y: TOOLBAR_Y, w: 1280, h: 92 },
      panel: { x: 1004, y: TOP_BAR + 12, w: 264, h: 250 },
      banner: { x: 440, y: 220, w: 400, h: 250 },
      bannerBtn: { x: 560, y: 420, w: 160, h: 36 },
      helpPanel: { x: 340, y: 120, w: 600, h: 420 },
    };
  }

  function inRect(x, y, r) { return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; }

  // ---- scenery ----------------------------------------------------------
  function drawSky(ctx, t) {
    var g = ctx.createLinearGradient(0, TOP_BAR, 0, TOOLBAR_Y);
    g.addColorStop(0, CFG.SKY_TOP);
    g.addColorStop(0.55, CFG.SKY_MID);
    g.addColorStop(1, CFG.SKY_LOW);
    ctx.fillStyle = g;
    ctx.fillRect(0, TOP_BAR, 1280, TOOLBAR_Y - TOP_BAR);
    // Low sun + glow.
    var sx = 1060, sy = 150;
    var glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 150);
    glow.addColorStop(0, CFG.SUN_GLOW);
    glow.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 160, sy - 160, 320, 320);
    ctx.fillStyle = CFG.SUN;
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fill();
    // Crane + scaffold silhouettes.
    ctx.fillStyle = 'rgba(20,14,40,0.55)';
    ctx.fillRect(60, 300, 10, 264);
    ctx.fillRect(60, 300, 180, 10);
    ctx.fillRect(210, 300, 8, 60);
    ctx.fillRect(210, 340, 26, 10);
    ctx.fillRect(1150, 330, 8, 234);
    ctx.fillRect(1040, 330, 118, 8);
    ctx.fillRect(1040, 330, 8, 44);
    // Distant skyline.
    ctx.fillStyle = 'rgba(30,22,58,0.6)';
    var bx = 300, bw;
    while (bx < 1000) {
      bw = 40 + ((bx * 7) % 50);
      ctx.fillRect(bx, 470 - ((bx * 13) % 90), bw, 94 + ((bx * 13) % 90));
      bx += bw + 14;
    }
    // String lights across the yard.
    ctx.strokeStyle = 'rgba(20,14,40,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 84);
    ctx.quadraticCurveTo(640, 132, 1280, 84);
    ctx.stroke();
    var colors = ['#ffb347', '#ff6b5e', '#7fd08a', '#7fb8ff', '#ffd94d'];
    for (var i = 0; i < 26; i++) {
      var lx = (i / 25) * 1280;
      var ly = 84 + Math.sin((i / 25) * Math.PI) * 44;
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.moveTo(lx - 5, ly);
      ctx.lineTo(lx + 5, ly);
      ctx.lineTo(lx, ly + 11);
      ctx.closePath();
      ctx.fill();
    }
    // A few drifting clouds.
    ctx.fillStyle = 'rgba(242,234,216,0.10)';
    for (var c = 0; c < 4; c++) {
      var cx = ((c * 330 + t * 6) % 1400) - 60;
      var cy = 110 + c * 46;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 40, cy + 6, 50, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGround(ctx) {
    // Dirt below the ground line, cliffs at the canyon.
    ctx.fillStyle = CFG.GROUND_DIRT;
    ctx.fillRect(0, TOP_BAR + CFG.GROUND_Y, CFG.CANYON_X0, TOOLBAR_Y - TOP_BAR - CFG.GROUND_Y);
    ctx.fillRect(CFG.CANYON_X1, TOP_BAR + CFG.GROUND_Y, 1280 - CFG.CANYON_X1, TOOLBAR_Y - TOP_BAR - CFG.GROUND_Y);
    ctx.fillStyle = CFG.GROUND_TOP;
    ctx.fillRect(0, TOP_BAR + CFG.GROUND_Y, CFG.CANYON_X0, 8);
    ctx.fillRect(CFG.CANYON_X1, TOP_BAR + CFG.GROUND_Y, 1280 - CFG.CANYON_X1, 8);
    // Canyon walls + floor.
    ctx.fillStyle = CFG.CLIFF;
    ctx.fillRect(CFG.CANYON_X0, TOP_BAR + CFG.GROUND_Y, 14, CFG.CANYON_FLOOR_Y - CFG.GROUND_Y);
    ctx.fillRect(CFG.CANYON_X1 - 14, TOP_BAR + CFG.GROUND_Y, 14, CFG.CANYON_FLOOR_Y - CFG.GROUND_Y);
    ctx.fillStyle = '#3d2c1c';
    ctx.fillRect(CFG.CANYON_X0, TOP_BAR + CFG.CANYON_FLOOR_Y - 6, CFG.CANYON_X1 - CFG.CANYON_X0, 6);
    // Stones + grass tufts (seeded positions, stable per frame).
    var rng = window.TW_RNG.makeRng(99);
    var i;
    for (i = 0; i < 26; i++) {
      var gx = rng.range(10, 1270);
      if (gx > CFG.CANYON_X0 - 20 && gx < CFG.CANYON_X1 + 20) continue;
      var gy = TOP_BAR + CFG.GROUND_Y + rng.range(12, 52);
      ctx.fillStyle = i % 3 ? '#6b4a2c' : '#54401f';
      ctx.beginPath(); ctx.arc(gx, gy, 3 + rng.range(0, 4), 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = CFG.GRASS;
    ctx.lineWidth = 2;
    for (i = 0; i < 30; i++) {
      var tx = rng.range(10, 1270);
      if (tx > CFG.CANYON_X0 - 14 && tx < CFG.CANYON_X1 + 14) continue;
      var ty = TOP_BAR + CFG.GROUND_Y + 2;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - 3, ty - 9);
      ctx.moveTo(tx + 2, ty);
      ctx.lineTo(tx + 4, ty - 8);
      ctx.stroke();
    }
    // Chalk grid on the build area.
    ctx.strokeStyle = 'rgba(242,234,216,0.07)';
    ctx.lineWidth = 1;
    for (var gx2 = 0; gx2 <= 1280; gx2 += CFG.GRID) {
      ctx.beginPath(); ctx.moveTo(gx2, TOP_BAR); ctx.lineTo(gx2, TOP_BAR + CFG.GROUND_Y); ctx.stroke();
    }
    for (var gy2 = TOP_BAR; gy2 <= TOP_BAR + CFG.GROUND_Y; gy2 += CFG.GRID) {
      ctx.beginPath(); ctx.moveTo(0, gy2); ctx.lineTo(1280, gy2); ctx.stroke();
    }
    // Bucket on the far side + flag.
    ctx.strokeStyle = '#8a6134';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(CFG.BUCKET_X0, TOP_BAR + CFG.BUCKET_TOP_Y);
    ctx.lineTo(CFG.BUCKET_X0, TOP_BAR + CFG.GROUND_Y);
    ctx.moveTo(CFG.BUCKET_X1, TOP_BAR + CFG.BUCKET_TOP_Y);
    ctx.lineTo(CFG.BUCKET_X1, TOP_BAR + CFG.GROUND_Y);
    ctx.stroke();
    ctx.fillStyle = '#c96f3f';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BUCKET', (CFG.BUCKET_X0 + CFG.BUCKET_X1) / 2, TOP_BAR + CFG.BUCKET_TOP_Y - 8);
    ctx.strokeStyle = '#f2ead8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(CFG.FLAG_X, TOP_BAR + CFG.GROUND_Y);
    ctx.lineTo(CFG.FLAG_X, TOP_BAR + CFG.GROUND_Y - 74);
    ctx.stroke();
    ctx.fillStyle = CFG.UI_GREEN;
    ctx.beginPath();
    ctx.moveTo(CFG.FLAG_X, TOP_BAR + CFG.GROUND_Y - 74);
    ctx.lineTo(CFG.FLAG_X + 34, TOP_BAR + CFG.GROUND_Y - 64);
    ctx.lineTo(CFG.FLAG_X, TOP_BAR + CFG.GROUND_Y - 54);
    ctx.closePath();
    ctx.fill();
  }

  // ---- materials --------------------------------------------------------
  function drawSpan(ctx, part) {
    var a = part.points[0], b = part.points[1];
    var x1 = a.x, y1 = TOP_BAR + a.y, x2 = b.x, y2 = TOP_BAR + b.y;
    var beam = part.type === 'beam';
    var ang = Math.atan2(y2 - y1, x2 - x1);
    var len = Math.hypot(x2 - x1, y2 - y1);
    var w = beam ? 9 : 12;
    ctx.save();
    ctx.translate((x1 + x2) / 2, (y1 + y2) / 2);
    ctx.rotate(ang);
    if (beam) {
      ctx.fillStyle = CFG.STEEL;
      ctx.fillRect(-len / 2, -w / 2, len, w);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-len / 2, -w / 2, len, 2.5);
      ctx.fillStyle = CFG.STEEL_DARK;
      ctx.fillRect(-len / 2, w / 2 - 2, len, 2);
      // Rivets.
      ctx.fillStyle = '#3d4c5a';
      var rx;
      for (rx = -len / 2 + 8; rx < len / 2 - 4; rx += 18) {
        ctx.beginPath(); ctx.arc(rx, 0, 2, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = CFG.WOOD;
      ctx.fillRect(-len / 2, -w / 2, len, w);
      ctx.strokeStyle = CFG.WOOD_DARK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-len / 2 + 4, -2);
      ctx.bezierCurveTo(-len / 6, -4, len / 6, 2, len / 2 - 4, -1);
      ctx.moveTo(-len / 2 + 4, 3);
      ctx.bezierCurveTo(0, 1, len / 4, 5, len / 2 - 4, 3);
      ctx.stroke();
      ctx.fillStyle = CFG.WOOD_DARK;
      ctx.fillRect(-len / 2, -w / 2, 3, w);
      ctx.fillRect(len / 2 - 3, -w / 2, 3, w);
    }
    ctx.restore();
    // Stress glow: amber -> red as the constraint nears its break strain.
    var c = part.constraints[0];
    if (c && !c.broken && c.strain > 0.02) {
      var s = clamp(c.strain / (c.breakAt || 0.16), 0, 1);
      ctx.strokeStyle = s < 0.5 ? 'rgba(255,179,71,' + (0.25 + s) + ')' : 'rgba(255,80,60,' + (0.3 + s * 0.6) + ')';
      ctx.lineWidth = 3 + s * 3;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
  }

  function drawWheel(ctx, part) {
    var hub = part.points[0];
    var hx = hub.x, hy = TOP_BAR + hub.y;
    var rim = part.points[1];
    var R = Math.hypot(rim.x - hub.x, rim.y - hub.y);
    ctx.fillStyle = CFG.TYRE;
    ctx.beginPath(); ctx.arc(hx, hy, R, 0, Math.PI * 2); ctx.fill();
    // Tread marks.
    ctx.strokeStyle = '#4a4a52';
    ctx.lineWidth = 3;
    var i, a;
    for (i = 0; i < 8; i++) {
      a = (i / 8) * Math.PI * 2 + part.seed;
      ctx.beginPath();
      ctx.moveTo(hx + Math.cos(a) * (R - 2), hy + Math.sin(a) * (R - 2));
      ctx.lineTo(hx + Math.cos(a) * R, hy + Math.sin(a) * R);
      ctx.stroke();
    }
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath(); ctx.arc(hx, hy, R * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7a828c';
    ctx.lineWidth = 2;
    for (i = 1; i < part.points.length; i++) {
      var rp = part.points[i];
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(rp.x, TOP_BAR + rp.y); ctx.stroke();
    }
    ctx.fillStyle = '#3d4c5a';
    ctx.beginPath(); ctx.arc(hx, hy, 4, 0, Math.PI * 2); ctx.fill();
  }

  function drawRope(ctx, part) {
    ctx.strokeStyle = CFG.ROPE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    var i, p;
    for (i = 0; i < part.points.length; i++) {
      p = part.points[i];
      if (i === 0) ctx.moveTo(p.x, TOP_BAR + p.y);
      else ctx.lineTo(p.x, TOP_BAR + p.y);
    }
    ctx.stroke();
    // Twisted strand ticks.
    ctx.strokeStyle = '#a8874f';
    ctx.lineWidth = 1;
    for (i = 0; i < part.points.length - 1; i++) {
      var a = part.points[i], b = part.points[i + 1];
      var mx = (a.x + b.x) / 2, my = TOP_BAR + (a.y + b.y) / 2;
      ctx.beginPath(); ctx.moveTo(mx - 2, my - 2); ctx.lineTo(mx + 2, my + 2); ctx.stroke();
    }
  }

  function drawBall(ctx, part) {
    var p = part.points[0];
    var x = p.x, y = TOP_BAR + p.y, r = p.r;
    var g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    if (part.type === 'wreck') {
      g.addColorStop(0, '#6a6a72');
      g.addColorStop(1, '#232328');
    } else {
      g.addColorStop(0, '#dfe6ec');
      g.addColorStop(1, '#7a828c');
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.4, r * 0.22, 0, Math.PI * 2); ctx.fill();
    if (part.type === 'wreck') {
      ctx.fillStyle = '#ffb347';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WRECK', x, y + 4);
    }
  }

  function drawCrate(ctx, part, anvil) {
    var pts = part.points;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, TOP_BAR + pts[0].y);
    for (var i = 1; i < 4; i++) ctx.lineTo(pts[i].x, TOP_BAR + pts[i].y);
    ctx.closePath();
    ctx.fillStyle = anvil ? '#4a4a52' : CFG.CRATE;
    ctx.fill();
    ctx.strokeStyle = anvil ? '#232328' : CFG.WOOD_DARK;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Plank seams + nails.
    ctx.beginPath();
    ctx.moveTo(pts[0].x, TOP_BAR + pts[0].y);
    ctx.lineTo(pts[2].x, TOP_BAR + pts[2].y);
    ctx.moveTo(pts[1].x, TOP_BAR + pts[1].y);
    ctx.lineTo(pts[3].x, TOP_BAR + pts[3].y);
    ctx.stroke();
    ctx.fillStyle = '#2b2b30';
    for (i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(pts[i].x, TOP_BAR + pts[i].y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    if (anvil) {
      var cx = (pts[0].x + pts[2].x) / 2, cy = TOP_BAR + (pts[0].y + pts[2].y) / 2;
      ctx.fillStyle = '#f2ead8';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ANVIL', cx, cy + 4);
    }
  }

  function drawBomb(ctx, part, t) {
    var p = part.points[0];
    var x = p.x, y = TOP_BAR + p.y;
    var blink = part.fuse < 400 ? (Math.sin(t * 30) > 0 ? 1 : 0.4) : 1;
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#1d1d22';
    ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff6b5e';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d8c08a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y - 11); ctx.quadraticCurveTo(x + 8, y - 20, x + 4, y - 24); ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(x + 4, y - 24, 3 + Math.random() * 2, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f2ead8';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(Math.max(0, Math.ceil(part.fuse / 1000)) + 's', x, y + 24);
  }

  // ---- effects ----------------------------------------------------------
  function drawEffects(ctx, ws) {
    var i, e;
    for (i = 0; i < ws.effects.length; i++) {
      e = ws.effects[i];
      var a = 1 - e.life / e.max;
      var x = e.x, y = TOP_BAR + e.y;
      if (e.type === 'dust') {
        ctx.fillStyle = 'rgba(190,160,120,' + (a * 0.7) + ')';
        ctx.beginPath(); ctx.arc(x, y, 4 + e.life * 14, 0, Math.PI * 2); ctx.fill();
      } else if (e.type === 'splinter') {
        ctx.strokeStyle = 'rgba(185,138,78,' + a + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(e.seed) * 14, y + Math.sin(e.seed) * 14);
        ctx.stroke();
      } else if (e.type === 'smoke') {
        ctx.fillStyle = 'rgba(160,160,170,' + (a * 0.55) + ')';
        ctx.beginPath(); ctx.arc(x, y - e.life * 30, 8 + e.life * 22, 0, Math.PI * 2); ctx.fill();
      } else if (e.type === 'flash') {
        ctx.fillStyle = 'rgba(255,220,120,' + a + ')';
        ctx.beginPath(); ctx.arc(x, y, 10 + (1 - a) * 60, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (i = 0; i < ws.floaters.length; i++) {
      var f = ws.floaters[i];
      ctx.globalAlpha = 1 - f.life / f.max;
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, TOP_BAR + f.y);
      ctx.globalAlpha = 1;
    }
  }

  // ---- HUD --------------------------------------------------------------
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawTopBar(ctx, ws, ui, tool) {
    ctx.fillStyle = CFG.UI_BG;
    ctx.fillRect(0, 0, 1280, TOP_BAR);
    ctx.fillStyle = CFG.UI_ACCENT;
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TUMBLEWORKS', 14, 29);
    ctx.fillStyle = CFG.UI_DIM;
    ctx.font = '11px sans-serif';
    ctx.fillText('dusk yard physics', 178, 29);
    // Challenge dots.
    var i;
    for (i = 0; i < 6; i++) {
      var d = ui.dots[i];
      var active = ws.challengeId === CFG.CHALLENGES[i].id;
      var stars = (ws.stars || {})[CFG.CHALLENGES[i].id] || 0;
      ctx.fillStyle = active ? CFG.UI_ACCENT : CFG.UI_PANEL;
      ctx.beginPath(); ctx.arc(d.x + 14, d.y + 14, 14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = CFG.UI_LINE;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = active ? '#241b4d' : CFG.UI_TEXT;
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), d.x + 14, d.y + 18);
      if (stars > 0) {
        ctx.fillStyle = '#ffd94d';
        ctx.font = '10px sans-serif';
        ctx.fillText('★'.repeat(stars), d.x + 14, d.y - 2);
      }
    }
    // Phase + clock + totals, right side.
    ctx.textAlign = 'right';
    ctx.fillStyle = ws.running ? CFG.UI_GREEN : CFG.UI_ACCENT;
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(ws.running ? '● RUN' : '❚❚ EDIT', 1266, 20);
    ctx.fillStyle = CFG.UI_DIM;
    ctx.font = '12px sans-serif';
    var totalStars = 0;
    for (var k in (ws.stars || {})) totalStars += ws.stars[k];
    ctx.fillText('★ ' + totalStars + ' / 18    PARTS ' + ws.parts.length + '    ' +
      (ws.slowmo ? 'SLOW-MO  ' : '') + (ws.muted ? 'MUTED' : ''), 1266, 36);
    ctx.textAlign = 'left';
  }

  function drawPanel(ctx, ws, ui) {
    var p = ui.panel;
    ctx.fillStyle = 'rgba(29,21,51,0.92)';
    roundRect(ctx, p.x, p.y, p.w, p.h, 10);
    ctx.fill();
    ctx.strokeStyle = CFG.UI_LINE;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = CFG.UI_TEXT;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    if (ws.mode === 'challenge' && ws.challenge) {
      var def = CFG.CHALLENGES.filter(function (c) { return c.id === ws.challengeId; })[0];
      var rt = ws.challenge;
      ctx.fillText(def.name.toUpperCase(), p.x + 12, p.y + 22);
      ctx.fillStyle = CFG.UI_DIM;
      ctx.font = '12px sans-serif';
      wrapText(ctx, def.goal, p.x + 12, p.y + 40, p.w - 24, 16);
      var y = p.y + 92;
      // Progress bar.
      ctx.fillStyle = '#1d1533';
      roundRect(ctx, p.x + 12, y, p.w - 24, 12, 6); ctx.fill();
      ctx.fillStyle = CFG.UI_GREEN;
      var pw = (p.w - 24) * clamp(rt.progress || 0, 0, 1);
      if (pw > 2) { roundRect(ctx, p.x + 12, y, pw, 12, 6); ctx.fill(); }
      ctx.fillStyle = CFG.UI_DIM;
      ctx.font = '11px sans-serif';
      ctx.fillText('PROGRESS ' + Math.round((rt.progress || 0) * 100) + '%', p.x + 12, y + 28);
      ctx.fillText('PARTS ' + ws.partsBuilt + '    BALLS ' + ws.ballsUsed, p.x + 12, y + 46);
      ctx.fillStyle = CFG.UI_ACCENT;
      ctx.font = '12px sans-serif';
      wrapText(ctx, 'TIP: ' + def.hint, p.x + 12, y + 66, p.w - 24, 16);
      ctx.fillStyle = CFG.UI_DIM;
      ctx.font = '11px sans-serif';
      ctx.fillText('Click FREE BUILD (toolbar) to leave.', p.x + 12, p.y + p.h - 12);
    } else {
      ctx.fillText('CHALLENGES', p.x + 12, p.y + 22);
      ctx.fillStyle = CFG.UI_DIM;
      ctx.font = '12px sans-serif';
      ctx.fillText('Pick one — or just build freely.', p.x + 12, p.y + 40);
      var y2 = p.y + 58;
      for (var i = 0; i < 6; i++) {
        var c = CFG.CHALLENGES[i];
        var st = (ws.stars || {})[c.id] || 0;
        ctx.fillStyle = '#3a2f63';
        roundRect(ctx, p.x + 12, y2, p.w - 24, 28, 6); ctx.fill();
        ctx.fillStyle = CFG.UI_TEXT;
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText((i + 1) + '. ' + c.name, p.x + 20, y2 + 18);
        ctx.fillStyle = st ? '#ffd94d' : CFG.UI_DIM;
        ctx.textAlign = 'right';
        ctx.fillText(st ? '★'.repeat(st) : '—', p.x + p.w - 20, y2 + 18);
        ctx.textAlign = 'left';
        y2 += 32;
      }
    }
  }

  function wrapText(ctx, text, x, y, maxW, lh) {
    var words = text.split(' ');
    var line = '', yy = y;
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, yy);
        line = words[i];
        yy += lh;
      } else line = test;
    }
    if (line) ctx.fillText(line, x, yy);
    return yy;
  }

  function drawToolbar(ctx, ws, ui, tool, drag) {
    ctx.fillStyle = CFG.UI_BG;
    ctx.fillRect(0, TOOLBAR_Y, 1280, 92);
    ctx.fillStyle = CFG.UI_LINE;
    ctx.fillRect(0, TOOLBAR_Y, 1280, 1);
    // Tool cards.
    for (var i = 0; i < CFG.TOOLS.length; i++) {
      var t = CFG.TOOLS[i], r = ui.tools[i];
      var sel = tool === t.id;
      ctx.fillStyle = sel ? '#4a3f73' : CFG.UI_PANEL;
      roundRect(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
      ctx.strokeStyle = sel ? CFG.UI_ACCENT : CFG.UI_LINE;
      ctx.lineWidth = sel ? 2 : 1;
      ctx.stroke();
      ctx.fillStyle = sel ? CFG.UI_ACCENT : CFG.UI_TEXT;
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      var label = t.name;
      if (label.length > 10) { // two-line names for long tools
        var parts = label.split(' ');
        ctx.fillText(parts[0], r.x + r.w / 2, r.y + 34);
        ctx.fillText(parts.slice(1).join(' '), r.x + r.w / 2, r.y + 50);
      } else {
        ctx.fillText(label, r.x + r.w / 2, r.y + 42);
      }
      ctx.fillStyle = CFG.UI_DIM;
      ctx.font = '10px sans-serif';
      ctx.fillText('[' + t.key + ']', r.x + r.w / 2, r.y + 66);
    }
    // Action buttons.
    for (i = 0; i < ui.actions.length; i++) {
      var a = ui.actions[i];
      var on = (a.id === 'run' && ws.running) || (a.id === 'slowmo' && ws.slowmo) ||
        (a.id === 'drive' && ws.driving) || (a.id === 'mute' && ws.muted);
      ctx.fillStyle = on ? CFG.UI_ACCENT : CFG.UI_PANEL;
      roundRect(ctx, a.x, a.y, a.w, a.h, 7); ctx.fill();
      ctx.strokeStyle = CFG.UI_LINE;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = on ? '#241b4d' : CFG.UI_TEXT;
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      var lbl = a.label;
      if (a.id === 'run') lbl = ws.running ? '❚❚ PAUSE' : '▶ RUN';
      ctx.fillText(lbl, a.x + a.w / 2, a.y + 24);
    }
    // Hint pill: current tool description, top of the play area.
    var cur = CFG.TOOLS.filter(function (t) { return t.id === tool; })[0];
    if (cur) {
      ctx.font = '12px sans-serif';
      var hw = ctx.measureText(cur.desc).width + 24;
      ctx.fillStyle = 'rgba(29,21,51,0.85)';
      roundRect(ctx, (1280 - hw) / 2, TOP_BAR + 6, hw, 24, 12); ctx.fill();
      ctx.fillStyle = CFG.UI_DIM;
      ctx.textAlign = 'center';
      ctx.fillText(cur.desc, 640, TOP_BAR + 22);
      ctx.textAlign = 'left';
    }
    // Wind meter.
    if (Math.abs(ws.phys.wind) > 0.01) {
      ctx.fillStyle = 'rgba(127,184,255,0.9)';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      var dir = ws.phys.wind > 0 ? '▶▶' : '◀◀';
      ctx.fillText('WIND ' + dir + ' ' + Math.abs(ws.phys.wind).toFixed(2), 16, TOOLBAR_Y - 10);
    }
  }

  function drawTelemetry(ctx, ws) {
    var tel = window.TW_WORLD.telemetry(ws);
    ctx.fillStyle = 'rgba(29,21,51,0.85)';
    roundRect(ctx, 12, TOP_BAR + 40, 168, 66, 8); ctx.fill();
    ctx.strokeStyle = CFG.UI_LINE;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = CFG.UI_DIM;
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SIM  ' + (ws.running ? 'ACTIVE' : 'PAUSED'), 22, TOP_BAR + 58);
    ctx.fillText('BODIES ' + tel.bodies + '   JOINTS ' + tel.joints, 22, TOP_BAR + 74);
    var strainCol = tel.maxStrain < 40 ? CFG.UI_GREEN : (tel.maxStrain < 75 ? CFG.UI_ACCENT : CFG.UI_RED);
    ctx.fillStyle = strainCol;
    ctx.fillText('MAX STRAIN ' + tel.maxStrain + '%', 22, TOP_BAR + 92);
    // Strain gradient legend.
    var g = ctx.createLinearGradient(22, 0, 150, 0);
    g.addColorStop(0, CFG.UI_GREEN);
    g.addColorStop(0.5, CFG.UI_ACCENT);
    g.addColorStop(1, CFG.UI_RED);
    ctx.fillStyle = g;
    ctx.fillRect(22, TOP_BAR + 98, 128, 5);
  }

  function drawBanner(ctx, ws, ui) {
    var b = ui.banner;
    ctx.fillStyle = 'rgba(10,6,26,0.55)';
    ctx.fillRect(0, TOP_BAR, 1280, TOOLBAR_Y - TOP_BAR);
    ctx.fillStyle = CFG.UI_PANEL;
    roundRect(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = CFG.UI_ACCENT;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('★'.repeat(ws.result.stars) + '☆'.repeat(3 - ws.result.stars), 640, b.y + 52);
    ctx.fillStyle = CFG.UI_TEXT;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(ws.result.title, 640, b.y + 88);
    ctx.fillStyle = CFG.UI_DIM;
    ctx.font = '13px sans-serif';
    for (var i = 0; i < ws.result.lines.length; i++) {
      ctx.fillText(ws.result.lines[i], 640, b.y + 118 + i * 20);
    }
    ctx.fillStyle = CFG.UI_ACCENT;
    ctx.font = '12px sans-serif';
    ctx.fillText(ws.result.hint, 640, b.y + 118 + ws.result.lines.length * 20 + 8);
    var btn = ui.bannerBtn;
    ctx.fillStyle = CFG.UI_ACCENT;
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8); ctx.fill();
    ctx.fillStyle = '#241b4d';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('CONTINUE  ⏎', 640, btn.y + 24);
    ctx.textAlign = 'left';
  }

  function drawHelp(ctx, ui) {
    var p = ui.helpPanel;
    ctx.fillStyle = 'rgba(10,6,26,0.6)';
    ctx.fillRect(0, TOP_BAR, 1280, TOOLBAR_Y - TOP_BAR);
    ctx.fillStyle = CFG.UI_PANEL;
    roundRect(ctx, p.x, p.y, p.w, p.h, 12); ctx.fill();
    ctx.strokeStyle = CFG.UI_LINE;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = CFG.UI_TEXT;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('HOW TO PLAY', p.x + 20, p.y + 32);
    ctx.fillStyle = CFG.UI_DIM;
    ctx.font = '13px sans-serif';
    var lines = [
      'Build with the toolbar: drag beams and planks,',
      'click to drop wheels, balls and crates, drag',
      'rope from one part to another.',
      '',
      'Press RUN (Space) to let physics run. Drop a',
      'wrecking ball or a bomb to test your build.',
      'Hold D to drive wheels. Hold A / S for wind.',
      '',
      'Keys: 1-9 tools · Space run/pause · T slow-mo',
      'Z undo · C clear · G grid · M mute · H help',
      '',
      'Challenges: click a numbered dot up top, or',
      'a row in the panel on the right. Each one',
      'awards up to 3 stars.',
      '',
      'Right-click (or the Eraser) removes a part.',
    ];
    for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i], p.x + 20, p.y + 60 + i * 20);
  }

  // Ghost preview while dragging / hovering a build tool.
  function drawGhost(ctx, ws, ui, tool, drag, mouse) {
    if (!mouse || !mouse.inPlay) return;
    var x = mouse.wx, y = mouse.wy;
    ctx.save();
    ctx.globalAlpha = 0.6;
    if (tool === 'beam' || tool === 'plank') {
      if (drag && drag.active) {
        ctx.strokeStyle = tool === 'beam' ? CFG.STEEL : CFG.WOOD;
        ctx.lineWidth = tool === 'beam' ? 9 : 12;
        ctx.beginPath(); ctx.moveTo(drag.x0, TOP_BAR + drag.y0); ctx.lineTo(x, TOP_BAR + y); ctx.stroke();
        ctx.fillStyle = CFG.UI_TEXT;
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'left';
        var len = Math.hypot(x - drag.x0, y - drag.y0);
        ctx.fillText(Math.round(len) + ' px', x + 10, TOP_BAR + y - 10);
      } else {
        ctx.strokeStyle = 'rgba(242,234,216,0.5)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, TOP_BAR + y, 6, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (tool === 'wheel' || tool === 'ball' || tool === 'crate') {
      var r = tool === 'wheel' ? 17 : (tool === 'ball' ? 14 : 22);
      ctx.strokeStyle = 'rgba(242,234,216,0.7)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, TOP_BAR + y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    } else if (tool === 'wreck') {
      ctx.strokeStyle = 'rgba(255,107,94,0.8)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, TOP_BAR + y, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,107,94,0.9)';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DROP HERE', x, TOP_BAR + y - 34);
    } else if (tool === 'bomb') {
      ctx.strokeStyle = 'rgba(255,217,77,0.8)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, TOP_BAR + y, CFG.BOMB_RADIUS, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
    ctx.textAlign = 'left';
  }

  // ---- main render ------------------------------------------------------
  function render(ctx, ws, ui, tool, drag, mouse, t) {
    ctx.clearRect(0, 0, 1280, 720);
    ctx.fillStyle = CFG.UI_BG;
    ctx.fillRect(0, 0, 1280, 720);
    ctx.save();
    ctx.translate(ws.shakeX, ws.shakeY);
    drawSky(ctx, t);
    drawGround(ctx);
    // Parts, in creation order.
    var i, part;
    for (i = 0; i < ws.parts.length; i++) {
      part = ws.parts[i];
      if (part.dead) continue;
      if (part.type === 'beam' || part.type === 'plank') drawSpan(ctx, part);
      else if (part.type === 'wheel') drawWheel(ctx, part);
      else if (part.type === 'rope') drawRope(ctx, part);
      else if (part.type === 'ball' || part.type === 'wreck') drawBall(ctx, part);
      else if (part.type === 'crate') drawCrate(ctx, part, false);
      else if (part.type === 'anvil') drawCrate(ctx, part, true);
      else if (part.type === 'bomb') drawBomb(ctx, part, t);
    }
    drawEffects(ctx, ws);
    ctx.restore();
    drawTelemetry(ctx, ws);
    drawPanel(ctx, ws, ui);
    drawGhost(ctx, ws, ui, tool, drag, mouse);
    drawToolbar(ctx, ws, ui, tool, drag);
    drawTopBar(ctx, ws, ui, tool);
    if (ws.helpOpen) drawHelp(ctx, ui);
    if (ws.result) drawBanner(ctx, ws, ui);
  }

  window.TW_RENDER = {
    TOP_BAR: TOP_BAR,
    TOOLBAR_Y: TOOLBAR_Y,
    uiRects: uiRects,
    inRect: inRect,
    render: render,
  };
})();
