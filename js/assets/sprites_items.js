// js/assets/sprites_items.js — crisp pixel ICONS for inventory / HUD / map.
// Agent 4. Pre-renders every icon to its own offscreen canvas (cached at boot via
// NH.Assets.register), then exposes NH.Icons.{draw,IDS,has}. Pure NH.pix + NH.PAL.
// Self-registers on NH; no top-level throws.
(function (NH) {
  'use strict';

  var pix = NH.pix;
  var PAL = NH.PAL || {};

  // Local fallbacks so this module never throws if a palette key is missing.
  function C(key, fallback) { return (PAL && PAL[key]) || fallback; }

  var COL = {
    ink:      C('ink', '#080a0f'),
    dark:     '#11151d',
    white:    '#f4f7fb',
    smoke:    C('smoke', '#cfd6df'),
    smokeD:   C('smokeD', '#9aa3b0'),
    text:     C('text', '#e6ecf7'),
    textDim:  C('textDim', '#8b97ab'),
    panel:    C('panel', '#1b2230'),
    panel2:   C('panel2', '#242d3d'),
    border:   C('border', '#3b4a63'),
    border2:  C('border2', '#5a6e8c'),
    teal:     C('teal', '#45e0d8'),
    tealD:    C('tealD', '#26b6c9'),
    tealL:    C('tealL', '#8ff4ee'),
    orange:   C('orange', '#f2a23a'),
    orangeL:  C('orangeL', '#ffc46b'),
    orangeD:  C('orangeD', '#c97f1f'),
    red:      C('red', '#e23b4e'),
    redD:     C('redD', '#a8233a'),
    blue:     C('blue', '#3fa9f5'),
    blueD:    C('blueD', '#2566b0'),
    gold:     C('gold', '#f1c64b'),
    goldD:    C('goldD', '#c79a2c'),
    green:    C('green', '#6bbf3a'),
    greenD:   C('greenD', '#3c7a2a'),
    purple:   C('purple', '#a35cd8'),
    skin:     C('skin', '#caa07a'),
    skinD:    C('skinD', '#9c7350'),
    silver:   '#c7ced8',
    silverD:  '#8a93a1',
    steel:    '#5c6573',
    steelD:   '#3a414c',
    wood:     '#8a5a32',
    woodD:    '#5e3c20',
    woodL:    '#a9743f',
    glass:    '#bfe6ff',
    leadG:    '#2b3038' // lead/charcoal grey
  };

  // shade helper (safe wrapper).
  function sh(hex, amt) {
    try { return pix.shade(hex, amt); } catch (e) { return hex; }
  }

  // ---- low-level convenience drawing (all anchored to NH.pix) ----
  function r(ctx, x, y, w, h, col) { pix.r(ctx, x, y, w, h, col); }
  function p(ctx, x, y, col) { pix.p(ctx, x, y, col); }
  function disc(ctx, cx, cy, rad, col) { pix.disc(ctx, cx, cy, rad, col); }

  // Filled circle with a 1px darker ring (outlined disc).
  function odisc(ctx, cx, cy, rad, fill, ring) {
    disc(ctx, cx, cy, rad, ring);
    disc(ctx, cx, cy, rad - 1, fill);
  }

  // Tiny pixel text drawn from a 3x5 font (used for $, !, +, S, P labels).
  // Only a handful of glyphs are needed.
  var FONT = {
    '$': ['010', '111', '110', '011', '111', '010'], // 3x6 special
    '!': ['1', '1', '1', '1', '0', '1'],
    '+': ['000', '010', '111', '010', '000'],
    'S': ['111', '100', '111', '001', '111'],
    'N': ['101', '111', '111', '111', '101'],
    'U': ['101', '101', '101', '101', '111'],
    'P': ['111', '101', '111', '100', '100']
  };
  function glyph(ctx, ch, x, y, col, scale) {
    var rows = FONT[ch];
    if (!rows) return;
    scale = scale || 1;
    for (var gy = 0; gy < rows.length; gy++) {
      var row = rows[gy];
      for (var gx = 0; gx < row.length; gx++) {
        if (row.charAt(gx) === '1') {
          r(ctx, x + gx * scale, y + gy * scale, scale, scale, col);
        }
      }
    }
  }

  // =====================================================================
  //  ITEM ICONS — native 24x24
  // =====================================================================

  function drawCigarette(ctx) {
    // white cig laid diagonally, orange ember at one tip, thin smoke rising.
    // body
    r(ctx, 4, 14, 14, 4, COL.white);
    r(ctx, 4, 14, 14, 1, sh(COL.white, 0.0)); // top hi
    r(ctx, 4, 17, 14, 1, sh(COL.smokeD, -0.1)); // bottom shade
    // filter (tan/orange) at left end
    r(ctx, 4, 14, 4, 4, COL.orangeD);
    r(ctx, 4, 14, 1, 4, sh(COL.orangeD, -0.2));
    // ember at right tip
    r(ctx, 18, 14, 2, 4, COL.orange);
    r(ctx, 19, 15, 1, 2, COL.orangeL);
    // outline
    pix.stroke(ctx, 4, 14, 16, 4, COL.ink);
    // smoke wisps
    p(ctx, 20, 12, COL.smoke);
    p(ctx, 20, 10, COL.smokeD);
    p(ctx, 19, 8, COL.smoke);
    p(ctx, 20, 6, COL.smokeD);
    p(ctx, 19, 4, COL.smoke);
  }

  function drawVape(ctx) {
    // black/silver box-mod device, upright, mouthpiece on top, fire button & screen.
    // body
    r(ctx, 7, 5, 10, 16, COL.leadG);
    pix.stroke(ctx, 7, 5, 10, 16, COL.ink);
    // silver edge highlight
    r(ctx, 8, 6, 1, 14, sh(COL.silver, -0.1));
    r(ctx, 15, 6, 1, 14, COL.steelD);
    // screen panel (teal)
    r(ctx, 9, 9, 6, 4, COL.dark);
    r(ctx, 10, 10, 4, 2, COL.teal);
    p(ctx, 10, 10, COL.tealL);
    // fire button (orange circle)
    disc(ctx, 12, 16, 2, COL.orangeD);
    disc(ctx, 12, 16, 1, COL.orange);
    // mouthpiece / tank atop
    r(ctx, 9, 2, 6, 4, COL.steel);
    pix.stroke(ctx, 9, 2, 6, 4, COL.ink);
    r(ctx, 10, 1, 4, 2, COL.silver);
    pix.stroke(ctx, 10, 1, 4, 2, COL.ink);
    // little juice window
    r(ctx, 9, 6, 6, 2, COL.tealD);
  }

  function drawSnus(ctx) {
    // round tin, blue "SNUS" label band across the lid.
    // tin body (top view + slight side)
    odisc(ctx, 12, 13, 9, COL.silver, COL.ink);
    odisc(ctx, 12, 13, 8, sh(COL.silver, -0.15), COL.steelD);
    // lid top face
    odisc(ctx, 12, 11, 8, COL.silver, COL.steelD);
    // blue label band
    r(ctx, 4, 9, 16, 5, COL.blue);
    r(ctx, 4, 9, 16, 1, sh(COL.blue, 0.25));
    r(ctx, 4, 13, 16, 1, COL.blueD);
    // side curvature outline
    pix.stroke(ctx, 4, 9, 16, 5, COL.ink);
    // "SNUS" text (tiny)
    glyph(ctx, 'S', 6, 10, COL.white, 1);
    glyph(ctx, 'N', 9, 10, COL.white, 1);
    glyph(ctx, 'U', 13, 10, COL.white, 1);
    glyph(ctx, 'S', 17, 10, COL.white, 1);
    // bottom rim
    odisc(ctx, 12, 15, 8, sh(COL.silverD, -0.1), COL.ink);
  }

  function drawNicSalts(ctx) {
    // small dropper bottle: amber/dark bottle, black dropper cap & rubber bulb.
    // bulb (rubber teat) at top
    r(ctx, 10, 2, 4, 3, COL.dark);
    pix.stroke(ctx, 10, 2, 4, 3, COL.ink);
    // cap
    r(ctx, 9, 5, 6, 3, COL.steelD);
    pix.stroke(ctx, 9, 5, 6, 3, COL.ink);
    // neck
    r(ctx, 10, 8, 4, 2, COL.steel);
    // bottle body (dark amber glass)
    r(ctx, 7, 10, 10, 11, sh(COL.orangeD, -0.35));
    pix.stroke(ctx, 7, 10, 10, 11, COL.ink);
    // liquid line / label
    r(ctx, 8, 14, 8, 5, sh(COL.tealD, -0.05));
    r(ctx, 8, 14, 8, 1, COL.tealL);
    // glass highlight
    r(ctx, 8, 11, 1, 9, sh(COL.glass, -0.2));
  }

  function drawJuice(ctx) {
    // e-liquid bottle with blue liquid, white cap, small label.
    // cap
    r(ctx, 9, 2, 6, 3, COL.white);
    pix.stroke(ctx, 9, 2, 6, 3, COL.ink);
    // neck
    r(ctx, 10, 5, 4, 2, COL.silver);
    // body
    r(ctx, 6, 7, 12, 14, sh(COL.glass, -0.05));
    pix.stroke(ctx, 6, 7, 12, 14, COL.ink);
    // blue liquid filling lower 2/3
    r(ctx, 7, 12, 10, 8, COL.blue);
    r(ctx, 7, 12, 10, 1, sh(COL.blue, 0.3));
    r(ctx, 7, 19, 10, 1, COL.blueD);
    // label
    r(ctx, 8, 13, 8, 4, COL.white);
    r(ctx, 9, 14, 6, 1, COL.blueD);
    r(ctx, 9, 16, 6, 1, COL.blueD);
    // glass highlight
    r(ctx, 7, 8, 1, 3, COL.white);
  }

  function drawNicPouch(ctx) {
    // small open box of white pouches (nicotine pouches).
    // box base
    r(ctx, 4, 11, 16, 9, COL.wood);
    pix.stroke(ctx, 4, 11, 16, 9, COL.ink);
    r(ctx, 4, 11, 16, 1, COL.woodL);
    r(ctx, 4, 19, 16, 1, COL.woodD);
    // open lid flap behind
    r(ctx, 4, 6, 16, 5, sh(COL.wood, 0.12));
    pix.stroke(ctx, 4, 6, 16, 5, COL.ink);
    r(ctx, 6, 8, 12, 2, COL.blue); // small brand band on lid
    // white pouches poking out
    r(ctx, 6, 9, 5, 5, COL.white);
    pix.stroke(ctx, 6, 9, 5, 5, COL.smokeD);
    r(ctx, 12, 10, 5, 4, sh(COL.white, -0.05));
    pix.stroke(ctx, 12, 10, 5, 4, COL.smokeD);
    p(ctx, 8, 11, COL.smoke);
  }

  function drawLighter(ctx) {
    // red BIC-style lighter: red body, metal hood, little spark wheel + flame.
    // body
    r(ctx, 8, 8, 8, 13, COL.red);
    pix.stroke(ctx, 8, 8, 8, 13, COL.ink);
    r(ctx, 9, 9, 1, 11, sh(COL.red, 0.25)); // hi
    r(ctx, 14, 9, 1, 11, COL.redD);        // shade
    // metal hood
    r(ctx, 8, 5, 8, 3, COL.silver);
    pix.stroke(ctx, 8, 5, 8, 3, COL.ink);
    r(ctx, 8, 5, 8, 1, sh(COL.silver, 0.2));
    // spark wheel
    disc(ctx, 14, 4, 2, COL.steelD);
    disc(ctx, 14, 4, 1, COL.silver);
    // flame
    r(ctx, 11, 2, 2, 2, COL.orange);
    p(ctx, 11, 1, COL.orangeL);
    p(ctx, 12, 0, COL.white);
    p(ctx, 11, 3, COL.red);
  }

  function drawBattery(ctx) {
    // grey/black 18650 cell, upright, with + and - markings.
    // body
    r(ctx, 7, 4, 10, 17, COL.steel);
    pix.stroke(ctx, 7, 4, 10, 17, COL.ink);
    r(ctx, 8, 5, 1, 15, sh(COL.silver, -0.1)); // hi
    r(ctx, 15, 5, 1, 15, COL.steelD);
    // positive nub on top
    r(ctx, 10, 2, 4, 2, COL.silver);
    pix.stroke(ctx, 10, 2, 4, 2, COL.ink);
    // wrap label (dark band)
    r(ctx, 7, 9, 10, 7, COL.leadG);
    // + at top
    glyph(ctx, '+', 10, 5, COL.orange, 1);
    // - at bottom
    r(ctx, 10, 18, 4, 1, COL.silver);
  }

  function drawCoil(ctx) {
    // metal coil/screw — vertical threaded post wound with wire.
    // central post
    r(ctx, 10, 4, 4, 16, COL.silverD);
    pix.stroke(ctx, 10, 4, 4, 16, COL.ink);
    // coil windings (alternating light/dark rungs)
    for (var i = 0; i < 6; i++) {
      var yy = 5 + i * 2;
      r(ctx, 8, yy, 8, 1, COL.silver);
      r(ctx, 8, yy + 1, 8, 1, COL.steelD);
    }
    // outline of the coil bounds
    pix.stroke(ctx, 8, 5, 8, 13, COL.ink);
    // top loop / lead wire
    r(ctx, 7, 3, 3, 2, COL.silver);
    pix.stroke(ctx, 7, 3, 3, 2, COL.ink);
    p(ctx, 16, 18, COL.silver);
  }

  function drawHealthPack(ctx) {
    // red box with white cross (medkit).
    r(ctx, 4, 6, 16, 13, COL.red);
    pix.stroke(ctx, 4, 6, 16, 13, COL.ink);
    r(ctx, 4, 6, 16, 1, sh(COL.red, 0.25));
    r(ctx, 4, 18, 16, 1, COL.redD);
    // lid seam + handle
    r(ctx, 4, 9, 16, 1, COL.redD);
    r(ctx, 10, 4, 4, 2, COL.redD);
    pix.stroke(ctx, 10, 4, 4, 2, COL.ink);
    // white cross
    r(ctx, 10, 11, 4, 6, COL.white);
    r(ctx, 8, 13, 8, 2, COL.white);
  }

  function drawChest(ctx) {
    // closed wooden treasure chest with iron bands & a gold lock.
    // lid (curved top)
    r(ctx, 4, 7, 16, 5, COL.wood);
    r(ctx, 5, 6, 14, 1, COL.woodL);
    pix.stroke(ctx, 4, 7, 16, 5, COL.ink);
    // base
    r(ctx, 4, 12, 16, 8, sh(COL.wood, -0.1));
    pix.stroke(ctx, 4, 12, 16, 8, COL.ink);
    // wood plank highlights
    r(ctx, 4, 13, 16, 1, COL.woodL);
    r(ctx, 4, 18, 16, 1, COL.woodD);
    // iron bands
    r(ctx, 7, 7, 2, 13, COL.steelD);
    r(ctx, 15, 7, 2, 13, COL.steelD);
    r(ctx, 4, 11, 16, 1, COL.steel);
    // gold lock plate
    r(ctx, 10, 12, 4, 4, COL.gold);
    pix.stroke(ctx, 10, 12, 4, 4, COL.ink);
    p(ctx, 11, 14, COL.goldD);
  }

  function drawKey(ctx) {
    // ornate gold key: round bow, shaft, teeth.
    // bow (ring head)
    odisc(ctx, 7, 7, 5, COL.gold, COL.ink);
    disc(ctx, 7, 7, 2, COL.dark); // hole
    p(ctx, 5, 5, COL.goldD); // shading
    p(ctx, 9, 5, sh(COL.gold, 0.3)); // highlight
    // shaft
    r(ctx, 10, 11, 9, 3, COL.gold);
    pix.stroke(ctx, 10, 11, 9, 3, COL.ink);
    r(ctx, 10, 11, 9, 1, sh(COL.gold, 0.25));
    // teeth
    r(ctx, 15, 14, 2, 3, COL.gold);
    r(ctx, 18, 14, 1, 2, COL.gold);
    pix.stroke(ctx, 15, 14, 2, 3, COL.ink);
    p(ctx, 18, 14, COL.ink);
  }

  // =====================================================================
  //  POWER-UP ICONS — native 24x24, circular badge style
  // =====================================================================

  // Draw the shared circular badge (colored disc, dark ring, top highlight).
  function badge(ctx, fill, ring) {
    odisc(ctx, 12, 12, 11, fill, ring || COL.ink);
    // inner darker rim
    odisc(ctx, 12, 12, 10, fill, sh(fill, -0.25));
    disc(ctx, 12, 12, 9, fill);
    // top-left gloss
    disc(ctx, 9, 8, 3, sh(fill, 0.28));
    p(ctx, 8, 7, sh(fill, 0.5));
  }

  function drawPuStrength(ctx) {
    // flexed bicep on orange/red badge.
    badge(ctx, COL.orange, COL.redD);
    var arm = COL.skin, armD = COL.skinD, armL = sh(COL.skin, 0.2);
    // upper arm (horizontal)
    r(ctx, 5, 13, 7, 4, arm);
    r(ctx, 5, 13, 7, 1, armL);
    // bulging bicep
    disc(ctx, 12, 12, 4, arm);
    disc(ctx, 12, 11, 3, armL);
    // forearm (vertical, raised fist)
    r(ctx, 13, 6, 4, 8, arm);
    r(ctx, 13, 6, 1, 8, armL);
    r(ctx, 16, 6, 1, 8, armD);
    // fist
    r(ctx, 13, 5, 4, 3, arm);
    pix.stroke(ctx, 13, 5, 4, 3, armD);
    // shading under bicep
    r(ctx, 6, 16, 6, 1, armD);
    pix.stroke(ctx, 5, 13, 7, 4, armD);
  }

  function drawPuStealth(ctx) {
    // black hooded silhouette / shadow on a dark badge.
    badge(ctx, COL.panel2, COL.border);
    // hood + head silhouette
    var s = COL.ink;
    disc(ctx, 12, 11, 5, s);          // hood/head
    r(ctx, 8, 11, 8, 8, s);           // shoulders/cloak
    r(ctx, 7, 17, 10, 2, s);          // wider base
    // face void (faceless dark) with two faint eyes
    disc(ctx, 12, 11, 3, sh(COL.panel, -0.4));
    p(ctx, 10, 11, COL.tealD);
    p(ctx, 14, 11, COL.tealD);
    // hood point
    r(ctx, 11, 6, 2, 2, s);
  }

  function drawPuFocus(ctx) {
    // a blue eye on a badge.
    badge(ctx, COL.blue, COL.blueD);
    // eye white (almond)
    disc(ctx, 12, 12, 6, COL.white);
    r(ctx, 6, 11, 12, 3, COL.white);
    // lash corners taper
    p(ctx, 6, 12, COL.blueD);
    p(ctx, 18, 12, COL.blueD);
    // iris
    disc(ctx, 12, 12, 4, COL.blueD);
    disc(ctx, 12, 12, 3, COL.blue);
    // pupil + glint
    disc(ctx, 12, 12, 2, COL.ink);
    p(ctx, 11, 11, COL.white);
    // lid outline
    pix.stroke(ctx, 6, 9, 12, 6, sh(COL.blueD, -0.2));
  }

  function drawPuRecovery(ctx) {
    // green plus / cross on a badge.
    badge(ctx, COL.green, COL.greenD);
    // white cross with shadow
    r(ctx, 10, 6, 4, 12, sh(COL.white, -0.08));
    r(ctx, 6, 10, 12, 4, sh(COL.white, -0.08));
    r(ctx, 10, 6, 4, 12, COL.white);
    r(ctx, 6, 10, 12, 4, COL.white);
    // soft inner shade
    r(ctx, 12, 8, 1, 8, sh(COL.green, 0.4));
    r(ctx, 8, 12, 8, 1, sh(COL.green, 0.4));
  }

  function drawPuSpeed(ctx) {
    // winged boot on a teal/green badge.
    badge(ctx, COL.teal, COL.tealD);
    // boot
    var bt = COL.steelD, btL = COL.steel;
    r(ctx, 9, 9, 5, 7, bt);     // leg/shaft
    r(ctx, 7, 14, 9, 4, bt);    // foot
    r(ctx, 9, 9, 1, 7, btL);    // hi
    r(ctx, 7, 14, 9, 1, btL);
    pix.stroke(ctx, 9, 9, 5, 7, COL.ink);
    pix.stroke(ctx, 7, 14, 9, 4, COL.ink);
    // sole
    r(ctx, 7, 18, 9, 1, COL.ink);
    // wing at heel
    r(ctx, 13, 8, 6, 2, COL.white);
    r(ctx, 14, 10, 5, 2, sh(COL.white, -0.1));
    r(ctx, 16, 12, 3, 1, COL.smoke);
    p(ctx, 19, 8, COL.white);
    pix.stroke(ctx, 13, 8, 6, 2, COL.tealD);
  }

  // =====================================================================
  //  COIN ICONS — native 16x16, round token with shine
  // =====================================================================

  function coin(ctx, face, edge) {
    // outer edge
    odisc(ctx, 8, 8, 7, edge, COL.ink);
    // face
    odisc(ctx, 8, 8, 6, face, sh(face, -0.3));
    disc(ctx, 8, 8, 5, face);
    // inner ridge ring
    odisc(ctx, 8, 8, 4, face, sh(face, -0.2));
    disc(ctx, 8, 8, 3, sh(face, 0.12));
    // shine (top-left)
    p(ctx, 6, 5, COL.white);
    p(ctx, 5, 6, sh(face, 0.5));
    p(ctx, 7, 5, sh(face, 0.5));
    // bottom-right shadow speck
    p(ctx, 11, 11, sh(face, -0.35));
  }

  function drawCoinGold(ctx)   { coin(ctx, COL.gold, COL.goldD); }
  function drawCoinSilver(ctx) { coin(ctx, COL.silver, COL.silverD); }
  function drawCoinBronze(ctx) { coin(ctx, COL.woodL, COL.woodD); }
  function drawCoinRed(ctx)    { coin(ctx, COL.red, COL.redD); }
  function drawCoinPurple(ctx) { coin(ctx, COL.purple, sh(COL.purple, -0.3)); }
  function drawCoinGreen(ctx)  { coin(ctx, COL.green, COL.greenD); }

  // =====================================================================
  //  MAP ICONS — native 16x16, bold / flat
  // =====================================================================

  function drawMapPlayer(ctx) {
    // teal arrow / cursor pointing up-right.
    var t = COL.teal, tD = COL.tealD;
    // arrow body
    r(ctx, 4, 2, 2, 2, t);
    r(ctx, 4, 4, 3, 2, t);
    r(ctx, 4, 6, 4, 2, t);
    r(ctx, 4, 8, 5, 2, t);
    r(ctx, 4, 10, 6, 2, t);
    r(ctx, 4, 12, 3, 2, t);
    // tail
    r(ctx, 7, 12, 2, 3, t);
    // shading
    r(ctx, 4, 2, 1, 12, tD);
    // outline
    p(ctx, 3, 2, COL.ink); p(ctx, 3, 13, COL.ink);
    pix.stroke(ctx, 4, 2, 6, 12, COL.ink);
    r(ctx, 5, 4, 1, 1, COL.tealL);
  }

  function drawMapEnemy(ctx) {
    // red skull, flat.
    var s = COL.red;
    // cranium
    disc(ctx, 8, 7, 5, s);
    // jaw
    r(ctx, 5, 9, 6, 4, s);
    pix.stroke(ctx, 5, 9, 6, 4, COL.ink);
    // eyes
    r(ctx, 5, 6, 2, 2, COL.ink);
    r(ctx, 9, 6, 2, 2, COL.ink);
    // nose
    p(ctx, 8, 9, COL.ink);
    // teeth
    r(ctx, 5, 11, 6, 1, COL.ink);
    p(ctx, 6, 12, COL.ink);
    p(ctx, 8, 12, COL.ink);
    p(ctx, 10, 12, COL.ink);
    // top highlight
    r(ctx, 6, 3, 3, 1, sh(s, 0.3));
  }

  function drawMapChest(ctx) {
    // small flat treasure chest.
    r(ctx, 2, 6, 12, 8, COL.wood);
    r(ctx, 2, 4, 12, 3, COL.woodL);
    pix.stroke(ctx, 2, 4, 12, 10, COL.ink);
    r(ctx, 2, 7, 12, 1, COL.steel);  // band
    r(ctx, 7, 8, 2, 3, COL.gold);    // lock
    pix.stroke(ctx, 7, 8, 2, 3, COL.ink);
    r(ctx, 2, 4, 12, 1, sh(COL.wood, 0.3));
  }

  function drawMapShop(ctx) {
    // green "$" sign.
    disc(ctx, 8, 8, 7, COL.greenD);
    disc(ctx, 8, 8, 6, COL.green);
    p(ctx, 5, 4, sh(COL.green, 0.4));
    // big $ glyph (scaled font)
    glyph(ctx, '$', 6, 3, COL.white, 1);
    // vertical bar through it
    r(ctx, 8, 2, 1, 12, COL.white);
    // redraw $ over the bar for crispness
    glyph(ctx, '$', 6, 3, COL.white, 1);
    pix.stroke(ctx, 1, 1, 14, 14, COL.ink);
    // round the corners by clearing
    p(ctx, 1, 1, COL.ink); p(ctx, 14, 1, COL.ink);
    p(ctx, 1, 14, COL.ink); p(ctx, 14, 14, COL.ink);
  }

  function drawMapBoss(ctx) {
    // purple monster / skull.
    var s = COL.purple;
    disc(ctx, 8, 8, 6, s);
    // horns
    r(ctx, 2, 2, 2, 2, s);
    r(ctx, 12, 2, 2, 2, s);
    p(ctx, 3, 1, s); p(ctx, 13, 1, s);
    pix.stroke(ctx, 2, 2, 12, 12, COL.ink);
    // glowing eyes
    r(ctx, 5, 6, 2, 2, COL.orange);
    r(ctx, 9, 6, 2, 2, COL.orange);
    p(ctx, 5, 6, COL.orangeL);
    p(ctx, 10, 6, COL.orangeL);
    // fanged mouth
    r(ctx, 5, 10, 6, 2, COL.ink);
    p(ctx, 6, 12, COL.white);
    p(ctx, 9, 12, COL.white);
    r(ctx, 5, 4, 3, 1, sh(s, 0.35));
  }

  function drawMapExit(ctx) {
    // blue door with a left-pointing arrow.
    // door frame
    r(ctx, 4, 2, 9, 13, COL.blue);
    pix.stroke(ctx, 4, 2, 9, 13, COL.ink);
    r(ctx, 5, 3, 7, 11, COL.blueD);
    r(ctx, 5, 3, 1, 11, sh(COL.blue, 0.3));
    // door knob
    p(ctx, 11, 8, COL.gold);
    // left arrow (exit)
    r(ctx, 1, 8, 6, 1, COL.white);
    p(ctx, 2, 6, COL.white);
    p(ctx, 1, 7, COL.white);
    p(ctx, 1, 8, COL.white);
    p(ctx, 1, 9, COL.white);
    p(ctx, 2, 10, COL.white);
    r(ctx, 1, 8, 1, 1, COL.white);
  }

  function drawMapQuest(ctx) {
    // yellow "!" on a small disc.
    disc(ctx, 8, 8, 7, COL.goldD);
    disc(ctx, 8, 8, 6, COL.gold);
    p(ctx, 5, 4, sh(COL.gold, 0.4));
    // exclamation mark
    r(ctx, 7, 3, 2, 6, COL.ink);
    r(ctx, 7, 11, 2, 2, COL.ink);
    pix.stroke(ctx, 1, 1, 14, 14, COL.ink);
    p(ctx, 1, 1, COL.ink); p(ctx, 14, 1, COL.ink);
    p(ctx, 1, 14, COL.ink); p(ctx, 14, 14, COL.ink);
  }

  function drawMapSave(ctx) {
    // blue floppy disk.
    r(ctx, 2, 2, 12, 12, COL.blue);
    pix.stroke(ctx, 2, 2, 12, 12, COL.ink);
    r(ctx, 2, 2, 12, 1, sh(COL.blue, 0.3));
    // metal shutter (top)
    r(ctx, 4, 2, 7, 4, COL.silver);
    r(ctx, 8, 3, 2, 3, COL.steelD); // shutter window
    // label (bottom)
    r(ctx, 4, 8, 8, 5, COL.white);
    r(ctx, 5, 9, 6, 1, COL.blueD);
    r(ctx, 5, 11, 6, 1, COL.blueD);
    // corner cut
    p(ctx, 13, 2, COL.ink);
    p(ctx, 12, 3, COL.blueD);
  }

  // =====================================================================
  //  REGISTRY — id -> { size, draw }
  // =====================================================================

  var SPEC = {
    // items (24x24)
    cigarette:  { size: 24, draw: drawCigarette },
    vape:       { size: 24, draw: drawVape },
    snus:       { size: 24, draw: drawSnus },
    nicsalts:   { size: 24, draw: drawNicSalts },
    juice:      { size: 24, draw: drawJuice },
    nicpouch:   { size: 24, draw: drawNicPouch },
    lighter:    { size: 24, draw: drawLighter },
    battery:    { size: 24, draw: drawBattery },
    coil:       { size: 24, draw: drawCoil },
    healthpack: { size: 24, draw: drawHealthPack },
    chest:      { size: 24, draw: drawChest },
    key:        { size: 24, draw: drawKey },
    // powerups (24x24)
    pu_strength: { size: 24, draw: drawPuStrength },
    pu_stealth:  { size: 24, draw: drawPuStealth },
    pu_focus:    { size: 24, draw: drawPuFocus },
    pu_recovery: { size: 24, draw: drawPuRecovery },
    pu_speed:    { size: 24, draw: drawPuSpeed },
    // coins (16x16)
    coin_gold:   { size: 16, draw: drawCoinGold },
    coin_silver: { size: 16, draw: drawCoinSilver },
    coin_bronze: { size: 16, draw: drawCoinBronze },
    coin_red:    { size: 16, draw: drawCoinRed },
    coin_purple: { size: 16, draw: drawCoinPurple },
    coin_green:  { size: 16, draw: drawCoinGreen },
    // map icons (16x16)
    map_player: { size: 16, draw: drawMapPlayer },
    map_enemy:  { size: 16, draw: drawMapEnemy },
    map_chest:  { size: 16, draw: drawMapChest },
    map_shop:   { size: 16, draw: drawMapShop },
    map_boss:   { size: 16, draw: drawMapBoss },
    map_exit:   { size: 16, draw: drawMapExit },
    map_quest:  { size: 16, draw: drawMapQuest },
    map_save:   { size: 16, draw: drawMapSave }
  };

  var IDS = [
    'cigarette', 'vape', 'snus', 'nicsalts', 'juice', 'nicpouch',
    'lighter', 'battery', 'coil', 'healthpack', 'chest', 'key',
    'pu_strength', 'pu_stealth', 'pu_focus', 'pu_recovery', 'pu_speed',
    'coin_gold', 'coin_silver', 'coin_bronze', 'coin_red', 'coin_purple', 'coin_green',
    'map_player', 'map_enemy', 'map_chest', 'map_shop', 'map_boss', 'map_exit',
    'map_quest', 'map_save'
  ];

  // Cache of id -> { canvas, size }. Populated by the registered builder at boot.
  var ICONS = {};
  var built = false;

  function buildAll() {
    for (var i = 0; i < IDS.length; i++) {
      var id = IDS[i];
      var spec = SPEC[id];
      if (!spec) continue;
      try {
        var made = pix.make(spec.size, spec.size);
        spec.draw(made.ctx, spec.size, spec.size);
        ICONS[id] = { canvas: made.canvas, size: spec.size };
      } catch (e) {
        if (typeof console !== 'undefined') {
          console.error('[icons] build failed:', id, e);
        }
      }
    }
    built = true;
    // Return a dummy sheet so it slots cleanly into the Assets cache too.
    return { canvas: (pix.make(1, 1)).canvas, frameW: 1, frameH: 1, frames: 1, fps: 1 };
  }

  // Lazy build fallback (in case draw() is called before NH.Assets.build()).
  function ensureBuilt() {
    if (!built) buildAll();
  }

  // Fallback "?" box for unknown ids.
  function drawUnknown(ctx, dx, dy, size) {
    var s = size || 16;
    pix.r(ctx, dx, dy, s, s, COL.panel);
    pix.stroke(ctx, dx, dy, s, s, COL.red);
    // tiny "?" using strokes
    var cx = dx + (s >> 1);
    pix.r(ctx, cx - 1, dy + 3, 3, 1, COL.text);
    pix.r(ctx, cx + 1, dy + 3, 1, 2, COL.text);
    pix.r(ctx, cx, dy + 5, 1, 2, COL.text);
    pix.r(ctx, cx, dy + 8, 1, 1, COL.text);
  }

  NH.Icons = {
    IDS: IDS.slice(),

    has: function (id) { return !!SPEC[id]; },

    // Draw icon `id` at dx,dy scaled to `size` (default = native). Smoothing off.
    draw: function (ctx, id, dx, dy, size) {
      ensureBuilt();
      dx = dx | 0; dy = dy | 0;
      var entry = ICONS[id];
      if (!entry) {
        drawUnknown(ctx, dx, dy, size || (SPEC[id] ? SPEC[id].size : 16));
        return false;
      }
      var dest = (size == null) ? entry.size : size;
      var prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(entry.canvas, 0, 0, entry.size, entry.size, dx, dy, dest, dest);
      ctx.imageSmoothingEnabled = prevSmooth;
      return true;
    }
  };

  // Register with the asset pipeline so icons are pre-rendered at boot.
  if (NH.Assets && typeof NH.Assets.register === 'function') {
    NH.Assets.register('__icons__', buildAll);
  }

})(window.NH = window.NH || {});
