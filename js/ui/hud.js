// js/ui/hud.js — NH.HUD: the in-game heads-up display, drawn on the GAME CANVAS
// in screen space (no camera). Beveled dark-metal chrome panels matching the asset
// sheet: portrait + LVL, blue XP bar, orange NICOTINE bar, a row of red hearts, a
// gold coin counter, the FLOOR indicator, and (when present) a boss HP bar.
//
// Agent 11. Pure NH.pix + NH.PAL. Self-registers on NH; no top-level throws; all
// dependencies (NH.Assets / NH.Icons) are null-guarded.
(function (NH) {
  'use strict';

  var pix = NH.pix;
  var PAL = NH.PAL || {};

  // ---- safe palette accessor (so a missing key never throws) ----
  function C(key, fallback) { return (PAL && PAL[key]) || fallback; }

  var COL = {
    panel:   C('panel', '#1b2230'),
    panel2:  C('panel2', '#242d3d'),
    border:  C('border', '#3b4a63'),
    border2: C('border2', '#5a6e8c'),
    ink:     C('ink', '#080a0f'),
    text:    C('text', '#e6ecf7'),
    textDim: C('textDim', '#8b97ab'),
    teal:    C('teal', '#45e0d8'),
    orange:  C('orange', '#f2a23a'),
    orangeL: C('orangeL', '#ffc46b'),
    orangeD: C('orangeD', '#c97f1f'),
    red:     C('red', '#e23b4e'),
    redD:    C('redD', '#a8233a'),
    blue:    C('blue', '#3fa9f5'),
    blueD:   C('blueD', '#2566b0'),
    gold:    C('gold', '#f1c64b'),
    goldD:   C('goldD', '#c79a2c'),
    green:   C('green', '#6bbf3a'),
    white:   '#f4f7fb'
  };

  function sh(hex, amt) {
    try { return pix.shade(hex, amt); } catch (e) { return hex; }
  }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  // ---------------------------------------------------------------------------
  // Drawing primitives — beveled metal panel + rivets, bars, text, hearts.
  // ---------------------------------------------------------------------------

  // Beveled dark-metal panel: dark fill, light top/left highlight, dark bottom/
  // right shadow, a light-grey outer border and four riveted corner studs.
  function bevelPanel(ctx, x, y, w, h) {
    x |= 0; y |= 0; w |= 0; h |= 0;
    if (w < 4 || h < 4) return;
    // body
    pix.r(ctx, x, y, w, h, COL.panel);
    pix.r(ctx, x + 1, y + 1, w - 2, h - 2, sh(COL.panel, 0.04));
    // inner inset to give a "recessed face" look
    pix.r(ctx, x + 2, y + 2, w - 4, h - 4, COL.panel);
    // top/left highlight bevel
    pix.r(ctx, x + 1, y + 1, w - 2, 1, COL.border2);
    pix.r(ctx, x + 1, y + 1, 1, h - 2, COL.border2);
    // bottom/right shadow bevel
    pix.r(ctx, x + 1, y + h - 2, w - 2, 1, COL.ink);
    pix.r(ctx, x + w - 2, y + 1, 1, h - 2, COL.ink);
    // outer light-grey border
    pix.stroke(ctx, x, y, w, h, COL.border);
    // rivets in the corners
    rivet(ctx, x + 3, y + 3);
    rivet(ctx, x + w - 4, y + 3);
    rivet(ctx, x + 3, y + h - 4);
    rivet(ctx, x + w - 4, y + h - 4);
  }

  function rivet(ctx, cx, cy) {
    pix.r(ctx, cx - 1, cy - 1, 2, 2, COL.border2);
    pix.p(ctx, cx - 1, cy - 1, COL.text);
    pix.p(ctx, cx, cy, COL.ink);
  }

  // A recessed bar track with a colored fill + a lighter top sheen on the fill.
  function bar(ctx, x, y, w, h, frac, col, colL) {
    x |= 0; y |= 0; w |= 0; h |= 0;
    frac = clamp01(frac);
    // recessed track
    pix.r(ctx, x, y, w, h, COL.ink);
    pix.r(ctx, x + 1, y + 1, w - 2, h - 2, sh(COL.panel, -0.25));
    // fill
    var fw = Math.round((w - 2) * frac);
    if (fw > 0) {
      pix.r(ctx, x + 1, y + 1, fw, h - 2, col);
      // top sheen
      pix.r(ctx, x + 1, y + 1, fw, 1, colL);
      // bottom shade
      pix.r(ctx, x + 1, y + h - 2, fw, 1, sh(col, -0.3));
    }
    // border
    pix.stroke(ctx, x, y, w, h, COL.border);
  }

  // Crisp pixel text helper (uses the canvas font; HUD font is monospace bold).
  function text(ctx, str, x, y, col, size, align) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.font = 'bold ' + (size || 8) + 'px "Courier New", monospace';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'top';
    // 1px ink shadow for legibility over the game
    ctx.fillStyle = COL.ink;
    ctx.fillText(str, x + 1, y + 1);
    ctx.fillStyle = col;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  // Draw a single 32-bit-style heart at x,y (11x10 footprint). fill: 1 full,
  // 0.5 half, 0 empty. Empty/half use a darkened/greyed shell.
  function heart(ctx, x, y, fill) {
    x |= 0; y |= 0;
    var full = COL.red, fullHi = sh(COL.red, 0.3), fullSh = COL.redD;
    var empty = sh(COL.panel, 0.18), emptyB = COL.border;

    // shell shape (rows of a chunky pixel heart, 11 wide)
    var shape = [
      '01100110',
      '11111111',
      '11111111',
      '11111111',
      '01111110',
      '00111100',
      '00011000'
    ];
    var px = 0, py = 0;
    var cell = 1;
    // we draw scaled-ish using 1px cells but a slightly bigger glyph; widen by
    // drawing each "1" as a small block for a beefier heart.
    var bx, by;
    var w = shape[0].length;
    var h = shape.length;

    // base (empty) shell always drawn so half/empty read clearly
    for (py = 0; py < h; py++) {
      for (px = 0; px < w; px++) {
        if (shape[py].charAt(px) === '1') {
          bx = x + px;
          by = y + py;
          pix.p(ctx, bx, by, empty);
        }
      }
    }
    // outline the shell
    outlineShape(ctx, x, y, shape, emptyB);

    if (fill <= 0) return;

    // fill region: full = whole shape, half = left half only.
    var half = fill < 1;
    for (py = 0; py < h; py++) {
      for (px = 0; px < w; px++) {
        if (shape[py].charAt(px) !== '1') continue;
        if (half && px >= Math.ceil(w / 2)) continue;
        bx = x + px;
        by = y + py;
        pix.p(ctx, bx, by, full);
      }
    }
    // highlight glint (top-left lobe)
    pix.p(ctx, x + 1, y + 1, fullHi);
    pix.p(ctx, x + 2, y + 1, fullHi);
    if (!half) {
      pix.p(ctx, x + w - 3, y + 1, sh(COL.red, 0.12));
    }
    // bottom shade
    pix.p(ctx, x + 3, y + 5, fullSh);
    pix.p(ctx, x + 4, y + 6, fullSh);
  }

  // Draw a 1px dark outline around the set pixels of a bitmap shape.
  function outlineShape(ctx, x, y, shape, col) {
    var h = shape.length, w = shape[0].length;
    function on(cx, cy) {
      if (cy < 0 || cy >= h || cx < 0 || cx >= w) return false;
      return shape[cy].charAt(cx) === '1';
    }
    for (var py = 0; py < h; py++) {
      for (var px = 0; px < w; px++) {
        if (on(px, py)) continue;
        // empty cell adjacent to a set cell -> outline pixel
        if (on(px - 1, py) || on(px + 1, py) || on(px, py - 1) || on(px, py + 1) ||
            on(px - 1, py - 1) || on(px + 1, py - 1) || on(px - 1, py + 1) || on(px + 1, py + 1)) {
          pix.p(ctx, x + px, y + py, col);
        }
      }
    }
  }

  // Portrait placeholder (used if the 'player_portrait' sheet isn't registered).
  function portraitPlaceholder(ctx, x, y, s) {
    pix.r(ctx, x, y, s, s, sh(COL.panel, -0.1));
    pix.stroke(ctx, x, y, s, s, COL.border2);
    // simple face: skin block + hair + shirt collar, anchored to PAL
    var skin = C('skin', '#caa07a'), hair = C('hair', '#2c2420'),
        shirt = C('shirt', '#5a86bd');
    var m = Math.max(2, (s / 8) | 0);
    pix.r(ctx, x + m, y + s - m * 2, s - m * 2, m * 2, shirt);     // shoulders
    pix.r(ctx, x + m * 2, y + m, s - m * 4, s - m * 3, skin);      // face
    pix.r(ctx, x + m * 2, y + m, s - m * 4, m, hair);              // hair
    // eyes
    pix.r(ctx, x + m * 3, y + m * 3, 2, 2, COL.ink);
    pix.r(ctx, x + s - m * 3 - 2, y + m * 3, 2, 2, COL.ink);
  }

  // ---------------------------------------------------------------------------
  // NH.HUD
  // ---------------------------------------------------------------------------

  var HUD = {
    // data = { player, inventory, floor, boss }
    render: function (ctx, data) {
      if (!ctx || !data) return;
      var p = data.player;
      if (!p) return;

      var VW = NH.VIEW_W || 640;
      var totalFloors = NH.TOTAL_FLOORS || 9;

      ctx.save();
      ctx.imageSmoothingEnabled = false;

      // ============================================================
      // TOP-LEFT STATUS PANEL
      // ============================================================
      var px = 4, py = 4;
      var panelW = 150, panelH = 56;
      bevelPanel(ctx, px, py, panelW, panelH);

      // portrait
      var portS = 40;
      var portX = px + 6, portY = py + 8;
      var drew = false;
      if (NH.Assets && NH.Assets.has && NH.Assets.has('player_portrait')) {
        drew = NH.Assets.draw(ctx, 'player_portrait', 0, portX, portY, portS, portS, false);
      }
      if (!drew) portraitPlaceholder(ctx, portX, portY, portS);
      // portrait frame
      pix.stroke(ctx, portX - 1, portY - 1, portS + 2, portS + 2, COL.border2);
      pix.stroke(ctx, portX - 2, portY - 2, portS + 4, portS + 4, COL.ink);

      // LVL text (zero-padded to 2 like "LVL 05")
      var lvl = p.level || 1;
      var lvlStr = 'LVL ' + (lvl < 10 ? '0' + lvl : '' + lvl);
      var infoX = portX + portS + 7;
      text(ctx, lvlStr, infoX, py + 7, COL.text, 9);

      // XP bar (blue)
      var barX = infoX, barW = px + panelW - infoX - 7;
      var xpFrac = (p.xpToNext > 0) ? (p.xp / p.xpToNext) : 0;
      bar(ctx, barX, py + 19, barW, 6, xpFrac, COL.blue, sh(COL.blue, 0.35));
      text(ctx, 'XP', barX + 2, py + 19, COL.white, 6);

      // NICOTINE bar (orange)
      var nicFrac = (p.maxNicotine > 0) ? (p.nicotine / p.maxNicotine) : 0;
      bar(ctx, barX, py + 28, barW, 8, nicFrac, COL.orange, COL.orangeL);
      text(ctx, 'NIC', barX + 2, py + 29, COL.white, 6);

      // hearts row (under the portrait/info)
      var maxHearts = p.maxHearts || 3;
      var hearts = (p.hearts == null) ? maxHearts : p.hearts;
      var hx = px + 6, hy = py + panelH - 12;
      for (var i = 0; i < maxHearts; i++) {
        var remaining = hearts - i;     // how much of THIS heart is filled
        var f = remaining >= 1 ? 1 : (remaining >= 0.5 ? 0.5 : 0);
        heart(ctx, hx + i * 11, hy, f);
      }

      // coin counter (to the right of the hearts)
      var coinX = hx + maxHearts * 11 + 6;
      var coinY = hy - 2;
      var coinDrew = false;
      if (NH.Icons && NH.Icons.draw) {
        coinDrew = NH.Icons.draw(ctx, 'coin_gold', coinX, coinY, 12);
      }
      if (!coinDrew) {
        pix.disc(ctx, coinX + 6, coinY + 6, 5, COL.gold);
        pix.stroke(ctx, coinX, coinY, 12, 12, COL.goldD);
      }
      text(ctx, 'x ' + (p.coins || 0), coinX + 15, coinY + 2, COL.gold, 9);

      // ============================================================
      // TOP-CENTER FLOOR INDICATOR
      // ============================================================
      var floor = (data.floor == null) ? 1 : data.floor;
      var floorStr = 'FLOOR ' + floor + ' / ' + totalFloors;
      var fpW = 96, fpH = 16;
      var fpX = (VW - fpW) >> 1, fpY = 4;
      bevelPanel(ctx, fpX, fpY, fpW, fpH);
      text(ctx, floorStr, fpX + fpW / 2, fpY + 5, COL.gold, 8, 'center');

      // ============================================================
      // BOSS BAR (top, full width) — only when a boss is active
      // ============================================================
      if (data.boss) {
        var b = data.boss;
        var name = (b.name || 'BOSS').toUpperCase();
        var bw = VW - 80, bh = 22;
        var bxp = (VW - bw) >> 1, byp = NH.VIEW_H - bh - 6;
        // Place the boss bar near the BOTTOM so it never collides with the
        // top status/floor panels or center gameplay.
        bevelPanel(ctx, bxp, byp, bw, bh);
        text(ctx, name, bxp + bw / 2, byp + 3, COL.red, 9, 'center');
        var hpFrac = (b.maxHp > 0) ? (b.hp / b.maxHp) : 0;
        bar(ctx, bxp + 8, byp + 13, bw - 16, 6, hpFrac, COL.red, sh(COL.red, 0.3));
      }

      ctx.restore();
    }
  };

  NH.HUD = HUD;

})(window.NH = window.NH || {});
