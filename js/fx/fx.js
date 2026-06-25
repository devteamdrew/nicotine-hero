// js/fx/fx.js — NH.FX: lightweight particle / FX system (world space).
// The play scene calls NH.FX.update(dt) then NH.FX.render(ctx, NH.Camera) each
// frame. render() subtracts camera.x/.y to convert world -> screen. Pure canvas
// drawing (no sprites), colors anchored to NH.PAL.
(function (NH) {
  'use strict';

  var PAL = (NH && NH.PAL) || {};
  // Local color fallbacks so the module is safe even if PAL is incomplete.
  var C = {
    white:   '#ffffff',
    smoke:   PAL.smoke   || '#cfd6df',
    smokeD:  PAL.smokeD  || '#9aa3b0',
    teal:    PAL.teal    || '#45e0d8',
    tealL:   PAL.tealL   || '#8ff4ee',
    tealD:   PAL.tealD   || '#26b6c9',
    cyan:    PAL.cyanGhost|| '#8ff0ff',
    orange:  PAL.orange  || '#f2a23a',
    orangeL: PAL.orangeL || '#ffc46b',
    orangeD: PAL.orangeD || '#c97f1f',
    gold:    PAL.gold    || '#f1c64b',
    goldL:   '#fff0a8',
    ink:     PAL.ink     || '#080a0f'
  };

  var clamp = (NH && NH.clamp) || function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; };
  var TAU = Math.PI * 2;

  // ---- particle kinds ----
  var K_PUFF  = 0; // soft round expanding cloud puff (vape)
  var K_WISP  = 1; // thin grey rising/curling smoke
  var K_SHARD = 2; // radial line shard (nic-salt burst / hit spark)
  var K_GLOW  = 3; // soft additive glow disc (burst cores, coin pop)
  var K_DOT   = 4; // tiny twinkle dot (coin sparkle)
  var K_TEXT  = 5; // rising float text

  var MAX = 400;

  // Object pool of particle records. We pre-allocate and reuse.
  var pool = new Array(MAX);
  for (var i = 0; i < MAX; i++) pool[i] = newParticle();
  // Indices of live particles, oldest first (FIFO ring for "drop oldest").
  var live = [];          // holds references to pool entries currently active
  var freeStack = [];     // free pool entries
  for (var j = 0; j < MAX; j++) freeStack.push(pool[j]);

  function newParticle() {
    return {
      kind: K_PUFF,
      x: 0, y: 0, vx: 0, vy: 0,
      ax: 0, ay: 0,           // accel / drift bias
      life: 0, maxLife: 1,
      r0: 0, r1: 0,           // start/end radius (interpolated by life for puffs/glow)
      ang: 0, angVel: 0,      // rotation for shards/wisps
      len: 0,                 // shard length
      col: '#ffffff', col2: null,
      alpha: 1,
      grow: 0,                // generic growth rate
      add: false,             // additive blending
      text: null,             // for K_TEXT
      drag: 0,                // velocity damping per second (0 = none)
      wob: 0, wobF: 0         // wobble amplitude / frequency (wisps)
    };
  }

  // Acquire a free particle. If the pool is exhausted, recycle the OLDEST live one.
  function acquire() {
    var p;
    if (freeStack.length) {
      p = freeStack.pop();
    } else {
      // drop oldest
      p = live.shift();
      if (!p) p = newParticle();
    }
    live.push(p);
    // reset transient fields
    p.ax = 0; p.ay = 0; p.ang = 0; p.angVel = 0; p.len = 0;
    p.col2 = null; p.alpha = 1; p.grow = 0; p.add = false;
    p.text = null; p.drag = 0; p.wob = 0; p.wobF = 0; p.r0 = 0; p.r1 = 0;
    return p;
  }

  function rnd(a, b) { return a + Math.random() * (b - a); }

  // ----------------------------------------------------------------------
  // PUBLIC SPAWNERS
  // ----------------------------------------------------------------------

  // Big puffy WHITE / teal-tinted expanding cloud — the player's signature
  // vape attack visual + ambient. Several soft round puffs that grow & fade,
  // drifting by vx,vy. Juicy: layered cores, slight teal tint, varied sizes.
  function vapeCloud(x, y, vx, vy) {
    vx = vx || 0; vy = vy || 0;
    var n = 6 + (Math.random() * 4 | 0);   // 6..9 puffs per cloud
    for (var k = 0; k < n; k++) {
      var p = acquire();
      p.kind = K_PUFF;
      // spread the puffs out a touch around the origin
      var sp = rnd(0, 7);
      var sa = rnd(0, TAU);
      p.x = x + Math.cos(sa) * sp;
      p.y = y + Math.sin(sa) * sp;
      // inherit drift + a little outward jitter
      p.vx = vx * rnd(0.55, 1.05) + rnd(-14, 14);
      p.vy = vy * rnd(0.55, 1.05) + rnd(-14, 14) - 6; // slight upward bias
      p.drag = 1.8;                          // puffs slow down (billowing)
      p.life = p.maxLife = rnd(0.55, 0.95);
      p.r0 = rnd(3, 6);
      p.r1 = rnd(13, 22);                    // grows large -> billowy
      // mostly white core, some teal-tinted edges
      p.col  = (k % 3 === 0) ? C.tealL : C.white;
      p.col2 = C.teal;
      p.alpha = rnd(0.65, 0.9);
      p.add = false;                         // soft, not glowing (it's a cloud)
    }
    // a couple of bright additive cores for "pop" at the start
    var cores = 2;
    for (var c = 0; c < cores; c++) {
      var g = acquire();
      g.kind = K_GLOW;
      g.x = x + rnd(-3, 3); g.y = y + rnd(-3, 3);
      g.vx = vx * 0.4; g.vy = vy * 0.4 - 4;
      g.drag = 2.2;
      g.life = g.maxLife = rnd(0.22, 0.36);
      g.r0 = rnd(6, 9); g.r1 = rnd(16, 24);
      g.col = C.tealL; g.alpha = 0.5; g.add = true;
    }
  }

  // Thin wispy grey smoke rising and curling.
  function cigSmoke(x, y) {
    var n = 1 + (Math.random() * 2 | 0); // 1..2
    for (var k = 0; k < n; k++) {
      var p = acquire();
      p.kind = K_WISP;
      p.x = x + rnd(-2, 2);
      p.y = y + rnd(-2, 2);
      p.vx = rnd(-5, 5);
      p.vy = rnd(-22, -34);              // rises
      p.drag = 0.4;
      p.life = p.maxLife = rnd(1.0, 1.7);
      p.r0 = rnd(1.5, 2.5);
      p.r1 = rnd(4, 7);                  // thickens as it rises & dissipates
      p.col = (k % 2) ? C.smoke : C.smokeD;
      p.alpha = rnd(0.35, 0.6);
      p.wob = rnd(6, 12);                // curl amplitude
      p.wobF = rnd(2.5, 4.5);            // curl frequency
      p.ang = rnd(0, TAU);               // phase
      p.add = false;
    }
  }

  // Bright CYAN star / sparkle burst (enemy death pop): radial shards + glow.
  function nicSaltBurst(x, y) {
    // central glow flash
    var g = acquire();
    g.kind = K_GLOW;
    g.x = x; g.y = y; g.vx = 0; g.vy = 0;
    g.life = g.maxLife = 0.34;
    g.r0 = 4; g.r1 = 26;
    g.col = C.cyan; g.alpha = 0.85; g.add = true;

    var shards = 10 + (Math.random() * 4 | 0); // 10..13
    for (var k = 0; k < shards; k++) {
      var a = (k / shards) * TAU + rnd(-0.12, 0.12);
      var spd = rnd(70, 140);
      var p = acquire();
      p.kind = K_SHARD;
      p.x = x; p.y = y;
      p.vx = Math.cos(a) * spd;
      p.vy = Math.sin(a) * spd;
      p.drag = 4.5;
      p.life = p.maxLife = rnd(0.3, 0.55);
      p.ang = a;
      p.len = rnd(5, 11);
      p.col = (k % 3 === 0) ? C.tealL : C.cyan;
      p.col2 = C.teal;
      p.alpha = 1;
      p.add = true;
    }
    // a few drifting twinkle dots
    for (var d = 0; d < 6; d++) {
      var t = acquire();
      var ta = rnd(0, TAU), ts = rnd(20, 80);
      t.kind = K_DOT;
      t.x = x; t.y = y;
      t.vx = Math.cos(ta) * ts; t.vy = Math.sin(ta) * ts - 10;
      t.drag = 2;
      t.life = t.maxLife = rnd(0.4, 0.8);
      t.r0 = rnd(1, 2); t.r1 = 0.5;
      t.col = C.cyan; t.alpha = 1; t.add = true;
    }
  }

  // Short orange / yellow impact starburst on hit.
  function hitSpark(x, y) {
    var g = acquire();
    g.kind = K_GLOW;
    g.x = x; g.y = y;
    g.life = g.maxLife = 0.18;
    g.r0 = 3; g.r1 = 14;
    g.col = C.orangeL; g.alpha = 0.8; g.add = true;

    var shards = 6 + (Math.random() * 3 | 0); // 6..8
    for (var k = 0; k < shards; k++) {
      var a = (k / shards) * TAU + rnd(-0.2, 0.2);
      var spd = rnd(60, 120);
      var p = acquire();
      p.kind = K_SHARD;
      p.x = x; p.y = y;
      p.vx = Math.cos(a) * spd;
      p.vy = Math.sin(a) * spd;
      p.drag = 6;
      p.life = p.maxLife = rnd(0.16, 0.3);
      p.ang = a;
      p.len = rnd(4, 8);
      p.col = (k % 2) ? C.orangeL : C.orange;
      p.col2 = C.orangeD;
      p.alpha = 1;
      p.add = true;
    }
  }

  // Small gold sparkle when collecting a coin.
  function coinPop(x, y) {
    var g = acquire();
    g.kind = K_GLOW;
    g.x = x; g.y = y; g.vy = -8;
    g.drag = 2;
    g.life = g.maxLife = 0.3;
    g.r0 = 3; g.r1 = 12;
    g.col = C.goldL; g.alpha = 0.8; g.add = true;

    var dots = 5 + (Math.random() * 3 | 0); // 5..7
    for (var k = 0; k < dots; k++) {
      var a = rnd(0, TAU);
      var spd = rnd(28, 70);
      var p = acquire();
      p.kind = K_DOT;
      p.x = x; p.y = y;
      p.vx = Math.cos(a) * spd;
      p.vy = Math.sin(a) * spd - 24;     // pop upward
      p.ay = 160;                        // gravity
      p.drag = 0.6;
      p.life = p.maxLife = rnd(0.35, 0.6);
      p.r0 = rnd(1.5, 2.5); p.r1 = 0.5;
      p.col = (k % 2) ? C.goldL : C.gold;
      p.alpha = 1; p.add = true;
    }
  }

  // Rising text (damage / heal numbers, "+25 NIC"); fades upward.
  function floatText(x, y, text, color) {
    var p = acquire();
    p.kind = K_TEXT;
    p.x = x + rnd(-3, 3);
    p.y = y;
    p.vx = rnd(-6, 6);
    p.vy = -38;                          // floats up
    p.ay = 26;                           // decelerates slightly
    p.drag = 0;
    p.life = p.maxLife = 0.95;
    p.text = (text == null) ? '' : ('' + text);
    p.col = color || C.white;
    p.alpha = 1;
  }

  // ----------------------------------------------------------------------
  // UPDATE
  // ----------------------------------------------------------------------
  function update(dt) {
    if (!(dt > 0)) dt = 0;
    if (dt > 0.1) dt = 0.1; // clamp huge frame gaps so FX don't teleport
    // iterate backwards so we can swap-remove dead entries from `live`
    for (var i = live.length - 1; i >= 0; i--) {
      var p = live[i];
      p.life -= dt;
      if (p.life <= 0) {
        // dead -> return to free stack, swap-remove from live
        freeStack.push(p);
        // swap-remove: but we must preserve approximate age order for "drop
        // oldest" recycling. Splice keeps order; live arrays are small (<=400).
        live.splice(i, 1);
        continue;
      }
      // integrate motion
      if (p.ax) p.vx += p.ax * dt;
      if (p.ay) p.vy += p.ay * dt;
      if (p.drag) {
        var f = 1 - p.drag * dt;
        if (f < 0) f = 0;
        p.vx *= f; p.vy *= f;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.angVel) p.ang += p.angVel * dt;
      // wisps curl: nudge x by a sine of their life phase
      if (p.kind === K_WISP) {
        p.ang += p.wobF * dt;
        p.x += Math.sin(p.ang) * p.wob * dt;
      }
    }
  }

  // ----------------------------------------------------------------------
  // RENDER  (world -> screen by subtracting camera)
  // ----------------------------------------------------------------------
  function render(ctx, camera) {
    if (!ctx || !live.length) return;
    var camX = (camera && camera.x) || 0;
    var camY = (camera && camera.y) || 0;
    var camW = (camera && camera.w) || (NH.VIEW_W || 640);
    var camH = (camera && camera.h) || (NH.VIEW_H || 360);
    var margin = 48; // cull buffer (largest radius/text)

    var prevAlpha = ctx.globalAlpha;
    var prevOp = ctx.globalCompositeOperation;
    var prevFont = ctx.font;
    var prevAlign = ctx.textAlign;
    var prevBaseline = ctx.textBaseline;

    // We batch: draw all non-additive first, then additive with 'lighter'.
    // Two passes keep composite-op switches to a minimum.
    drawPass(ctx, false, camX, camY, camW, camH, margin);
    ctx.globalCompositeOperation = 'lighter';
    drawPass(ctx, true, camX, camY, camW, camH, margin);

    // restore
    ctx.globalCompositeOperation = prevOp;
    ctx.globalAlpha = prevAlpha;
    ctx.font = prevFont;
    ctx.textAlign = prevAlign;
    ctx.textBaseline = prevBaseline;
  }

  function drawPass(ctx, additive, camX, camY, camW, camH, margin) {
    for (var i = 0; i < live.length; i++) {
      var p = live[i];
      if (!!p.add !== additive) continue;
      var t = p.life / p.maxLife;            // 1 -> 0 as it dies
      if (t < 0) t = 0; else if (t > 1) t = 1;
      var sx = p.x - camX;
      var sy = p.y - camY;

      // cull off-camera
      if (sx < -margin || sy < -margin || sx > camW + margin || sy > camH + margin) {
        // text can be wide; allow a generous horizontal margin already in margin
        continue;
      }

      switch (p.kind) {
        case K_PUFF:   drawPuff(ctx, p, sx, sy, t); break;
        case K_WISP:   drawWisp(ctx, p, sx, sy, t); break;
        case K_SHARD:  drawShard(ctx, p, sx, sy, t); break;
        case K_GLOW:   drawGlow(ctx, p, sx, sy, t); break;
        case K_DOT:    drawDot(ctx, p, sx, sy, t); break;
        case K_TEXT:   drawText(ctx, p, sx, sy, t); break;
      }
    }
  }

  // soft round vape puff: radius grows as it ages, alpha fades; layered fill
  function drawPuff(ctx, p, sx, sy, t) {
    var grow = 1 - t;                        // 0 at birth -> 1 at death
    var rad = p.r0 + (p.r1 - p.r0) * grow;
    var a = p.alpha * t * t;                 // fade out (quadratic for soft tail)
    if (a <= 0.01) return;
    // outer teal-tinted halo
    ctx.globalAlpha = a * 0.5;
    ctx.fillStyle = p.col2 || p.col;
    circle(ctx, sx, sy, rad);
    // inner bright body
    ctx.globalAlpha = a;
    ctx.fillStyle = p.col;
    circle(ctx, sx, sy, rad * 0.7);
    // tiny hot center for the first half of life (juicy core)
    if (t > 0.5) {
      ctx.globalAlpha = a * (t - 0.5) * 1.6;
      ctx.fillStyle = '#ffffff';
      circle(ctx, sx, sy, rad * 0.32);
    }
  }

  // thin grey wisp: small disc that thickens & fades, with a faint tail
  function drawWisp(ctx, p, sx, sy, t) {
    var grow = 1 - t;
    var rad = p.r0 + (p.r1 - p.r0) * grow;
    var a = p.alpha * t;
    if (a <= 0.01) return;
    ctx.globalAlpha = a;
    ctx.fillStyle = p.col;
    circle(ctx, sx, sy, rad);
    // soft inner
    ctx.globalAlpha = a * 0.6;
    ctx.fillStyle = C.smokeD;
    circle(ctx, sx, sy, rad * 0.55);
  }

  // radial shard line (burst / spark)
  function drawShard(ctx, p, sx, sy, t) {
    var a = p.alpha * t;
    if (a <= 0.01) return;
    var len = p.len * (0.5 + t * 0.8);
    var dx = Math.cos(p.ang), dy = Math.sin(p.ang);
    var x2 = sx + dx * len, y2 = sy + dy * len;
    ctx.globalAlpha = a;
    ctx.strokeStyle = p.col;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    // bright tip dot
    ctx.fillStyle = p.col2 || p.col;
    ctx.globalAlpha = a * 0.9;
    circle(ctx, x2, y2, 1.4);
  }

  // soft additive glow disc (layered radial-ish using stacked circles)
  function drawGlow(ctx, p, sx, sy, t) {
    var grow = 1 - t;
    var rad = p.r0 + (p.r1 - p.r0) * grow;
    var a = p.alpha * t;
    if (a <= 0.01) return;
    // three stacked translucent discs to fake a radial falloff
    ctx.fillStyle = p.col;
    ctx.globalAlpha = a * 0.22; circle(ctx, sx, sy, rad);
    ctx.globalAlpha = a * 0.30; circle(ctx, sx, sy, rad * 0.62);
    ctx.globalAlpha = a * 0.45; circle(ctx, sx, sy, rad * 0.32);
  }

  // tiny twinkle dot
  function drawDot(ctx, p, sx, sy, t) {
    var rad = p.r0 + (p.r1 - p.r0) * (1 - t);
    if (rad < 0.3) rad = 0.3;
    var a = p.alpha * t;
    if (a <= 0.01) return;
    ctx.globalAlpha = a;
    ctx.fillStyle = p.col;
    circle(ctx, sx, sy, rad);
  }

  // rising float text, outlined for readability
  function drawText(ctx, p, sx, sy, t) {
    var a = p.alpha;
    // hold full opacity then fade in last 45% of life
    if (t < 0.45) a *= t / 0.45;
    if (a <= 0.01) return;
    // slight pop-in scale at the very start
    var grow = 1 - t;
    var size = 9 + Math.min(grow, 0.15) * 12; // ~9..11px, quick pop then steady
    ctx.font = (size | 0) + 'px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = a;
    // dark outline
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = C.ink;
    ctx.strokeText(p.text, sx, sy);
    // fill
    ctx.fillStyle = p.col;
    ctx.fillText(p.text, sx, sy);
  }

  // filled circle helper
  function circle(ctx, cx, cy, r) {
    if (r <= 0) return;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
  }

  // ----------------------------------------------------------------------
  function reset() {
    // return everything to the free stack
    while (live.length) freeStack.push(live.pop());
    // (freeStack now holds all MAX entries again)
  }

  // ---- self-register on NH ----
  NH.FX = {
    reset: reset,
    update: update,
    render: render,
    vapeCloud: vapeCloud,
    cigSmoke: cigSmoke,
    nicSaltBurst: nicSaltBurst,
    hitSpark: hitSpark,
    coinPop: coinPop,
    floatText: floatText,
    // diagnostics (handy for the orchestrator / debugging; not in the contract)
    count: function () { return live.length; },
    MAX: MAX
  };

})(window.NH = window.NH || {});
