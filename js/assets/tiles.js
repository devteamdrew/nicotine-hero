// js/assets/tiles.js — NH.Tiles: 32x32 stone-dungeon tileset.
// Builds an internal atlas (one offscreen 32x32 canvas per tile/variant) at boot
// using NH.pix, then NH.Tiles.draw(ctx, tileType, dx, dy, variantSeed) just blits.
// Self-registers a builder on NH.Assets so it caches once during NH.Assets.build().
(function (NH) {
  'use strict';

  var TILE = (NH && NH.TILE) || 32;
  var P = (NH && NH.PAL) || {};
  // Local palette anchors with safe fallbacks so we never throw if PAL changes.
  var COL = {
    void0: P.ink || '#080a0f',
    stoneD: P.stoneD || '#363c46', stone: P.stone || '#565d69',
    stoneL: P.stoneL || '#7e8794', stoneHi: P.stoneHi || '#a4adba',
    floorD: P.floorD || '#3a3f4a', floor: P.floor || '#474d59',
    floorL: P.floorL || '#565d6b', mortar: P.mortar || '#23272f',
    green: P.green || '#6bbf3a', greenD: P.greenD || '#3c7a2a',
    gold: P.gold || '#f1c64b', goldD: P.goldD || '#c79a2c',
    red: P.red || '#e23b4e', redD: P.redD || '#a8233a',
    smoke: P.smoke || '#cfd6df', smokeD: P.smokeD || '#9aa3b0',
    bg0: P.bg0 || '#0a0e16', bg1: P.bg1 || '#0f141e'
  };

  // pix helpers (with tiny fallbacks if NH.pix is unavailable for any reason)
  var pix = (NH && NH.pix) || null;
  function makeCanvas() {
    if (pix && pix.make) return pix.make(TILE, TILE);
    var c = document.createElement('canvas');
    c.width = TILE; c.height = TILE;
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { canvas: c, ctx: ctx };
  }
  function R(ctx, x, y, w, h, col) {
    if (pix && pix.r) return pix.r(ctx, x, y, w, h, col);
    ctx.fillStyle = col; ctx.fillRect(x | 0, y | 0, w | 0, h | 0);
  }
  function PX(ctx, x, y, col) {
    if (pix && pix.p) return pix.p(ctx, x, y, col);
    ctx.fillStyle = col; ctx.fillRect(x | 0, y | 0, 1, 1);
  }
  function SHADE(hex, amt) {
    if (pix && pix.shade) return pix.shade(hex, amt);
    return hex;
  }
  function disc(ctx, cx, cy, rad, col) {
    if (pix && pix.disc) return pix.disc(ctx, cx, cy, rad, col);
    ctx.fillStyle = col;
    for (var y = -rad; y <= rad; y++) {
      var span = Math.floor(Math.sqrt(rad * rad - y * y));
      ctx.fillRect((cx - span) | 0, (cy + y) | 0, (span * 2 + 1) | 0, 1);
    }
  }

  // ---- Deterministic per-tile hash RNG (so variants are stable & seamless) ----
  // Mixing a fixed salt with x,y,variant gives reproducible speckle that is
  // identical for the same inputs every build → seamless across cached tiles.
  function hash(x, y, salt) {
    var h = (x * 374761393 + y * 668265263 + salt * 2654435761) | 0;
    h = (h ^ (h >>> 13)) | 0;
    h = Math.imul(h, 1274126177) | 0;
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296; // 0..1
  }

  var TT = (NH && NH.TT) || {
    VOID: 0, FLOOR: 1, WALL: 2, WALL_TOP: 3, DOOR: 4, DOOR_OPEN: 5,
    STAIRS: 6, CHEST: 7, CHEST_OPEN: 8, TRAP: 9, TRAP_ARMED: 10,
    PIPE: 11, MOSS: 12, JAIL: 13, RUBBLE: 14, FLOOR_ALT: 15
  };

  // ============================================================
  //  Tile painters. Each fills a 32x32 ctx. `v` = variant index.
  // ============================================================

  // Shared: paint a flagstone base into ctx for a given base color set + variant.
  function paintFlagstone(ctx, base, baseL, baseD, mortarCol, v, speckleSalt) {
    // base fill
    R(ctx, 0, 0, TILE, TILE, base);
    // 2x2 flagstone grid with mortar gaps; offset slightly per variant.
    var off = (v % 2) * 1; // shift seam a hair so 4 variants differ
    var midX = 16 + (v === 2 ? -1 : 0);
    var midY = 16 + (v === 3 ? 1 : 0);
    // mortar cross (seamless: lines touch tile edges so neighbours line up subtly)
    R(ctx, 0, midY, TILE, 1, mortarCol);
    R(ctx, midX, 0, 1, TILE, mortarCol);
    // soft top-left light on each stone block: lighter top/left, darker bottom/right
    // block A (top-left)
    R(ctx, 0, 0, midX, 1, baseL);
    R(ctx, 0, 0, 1, midY, baseL);
    R(ctx, 0, midY - 1, midX, 1, baseD);
    R(ctx, midX - 1, 0, 1, midY, baseD);
    // block B (top-right)
    R(ctx, midX + 1, 0, TILE - midX - 1, 1, baseL);
    R(ctx, TILE - 1, 0, 1, midY, baseD);
    R(ctx, midX + 1, midY - 1, TILE - midX - 1, 1, baseD);
    // block C (bottom-left)
    R(ctx, 0, midY + 1, 1, TILE - midY - 1, baseL);
    R(ctx, 0, TILE - 1, midX, 1, baseD);
    // block D (bottom-right)
    R(ctx, midX + 1, midY + 1, 1, TILE - midY - 1, baseL);
    R(ctx, TILE - 1, midY + 1, 1, TILE - midY - 1, baseD);
    R(ctx, midX + 1, TILE - 1, TILE - midX - 1, 1, baseD);

    // dithered speckle for texture (deterministic per cell+variant)
    for (var y = 0; y < TILE; y++) {
      for (var x = 0; x < TILE; x++) {
        var n = hash(x, y, speckleSalt + v * 31);
        // skip mortar lines
        if (y === midY || x === midX) continue;
        if (n > 0.93) PX(ctx, x, y, baseL);
        else if (n < 0.06) PX(ctx, x, y, baseD);
      }
    }

    // subtle cracks: a short jagged darker line, position varies by variant
    var cracks = [
      [[4, 6], [7, 9], [9, 14]],
      [[20, 4], [22, 8], [21, 12]],
      [[6, 20], [9, 23], [13, 25]],
      [[22, 19], [25, 22], [27, 27]]
    ];
    var crk = cracks[v % cracks.length];
    for (var i = 0; i < crk.length; i++) {
      PX(ctx, crk[i][0], crk[i][1], mortarCol);
      PX(ctx, crk[i][0] + (off ? 1 : 0), crk[i][1], baseD);
    }
    off = off; // keep linter calm
  }

  function paintVoid(ctx) {
    R(ctx, 0, 0, TILE, TILE, COL.void0);
    // a couple of barely-there flecks so pure-black voids aren't dead flat
    PX(ctx, 6, 9, SHADE(COL.void0, 0.08));
    PX(ctx, 21, 24, SHADE(COL.void0, 0.08));
  }

  function paintFloor(ctx, v) {
    paintFlagstone(ctx, COL.floor, COL.floorL, COL.floorD, COL.mortar, v, 101);
  }

  function paintFloorAlt(ctx, v) {
    // alt flagstones: slightly bluer/cooler & a touch lighter to differentiate.
    var base = SHADE(COL.floor, 0.06);
    var baseL = SHADE(COL.floorL, 0.10);
    var baseD = SHADE(COL.floorD, -0.06);
    paintFlagstone(ctx, base, baseL, baseD, COL.mortar, v, 211);
    // a few diagonal hatch ticks to read as "alt"
    for (var i = 3; i < TILE; i += 8) {
      PX(ctx, i, i, baseL);
      PX(ctx, i + 1, i, baseD);
    }
  }

  // Brick wall body (seamless left/right; courses are horizontal).
  function paintWall(ctx, v, withTop) {
    R(ctx, 0, 0, TILE, TILE, COL.stone);
    var mort = SHADE(COL.mortar, -0.05);
    var courseH = 8;
    var startY = withTop ? 6 : 0; // leave room for the lit cap on WALL_TOP
    // brick rows
    for (var cy = startY; cy < TILE; cy += courseH) {
      // horizontal mortar line at top of each course (seamless with neighbour above)
      R(ctx, 0, cy, TILE, 1, mort);
      // staggered vertical mortar joints; brick offset alternates per row + variant
      var rowIdx = (cy / courseH) | 0;
      var stagger = ((rowIdx + v) % 2) ? 16 : 0;
      // verticals at stagger and stagger+16 (wrap for seamless tiling)
      var j1 = stagger % TILE;
      var j2 = (stagger + 16) % TILE;
      R(ctx, j1, cy, 1, courseH, mort);
      R(ctx, j2, cy, 1, courseH, mort);
      // brick face shading: lit top edge of each brick, dark bottom
      R(ctx, 0, cy + 1, TILE, 1, SHADE(COL.stone, 0.10));
      R(ctx, 0, cy + courseH - 1, TILE, 1, SHADE(COL.stone, -0.12));
      // speckle within bricks
      for (var x = 0; x < TILE; x++) {
        for (var y = cy + 2; y < cy + courseH - 1 && y < TILE; y++) {
          var n = hash(x, y, 303 + v * 17);
          if (n > 0.94) PX(ctx, x, y, COL.stoneL);
          else if (n < 0.05) PX(ctx, x, y, COL.stoneD);
        }
      }
    }
    // left/right edge mortar so adjacent wall tiles share a clean seam
    R(ctx, 0, startY, 1, TILE - startY, mort);
  }

  function paintWallTop(ctx, v) {
    // lit, bevelled cap so walls read as 3D (light from top-left).
    paintWall(ctx, v, true);
    // cap band across the top 6px
    R(ctx, 0, 0, TILE, 6, COL.stoneL);
    R(ctx, 0, 0, TILE, 1, COL.stoneHi);            // bright highlight ridge
    R(ctx, 0, 1, TILE, 1, SHADE(COL.stoneHi, 0.06));
    R(ctx, 0, 5, TILE, 1, COL.stoneD);             // shadow line under the cap
    // bevel light catching on the left
    R(ctx, 0, 0, 1, 6, COL.stoneHi);
    R(ctx, TILE - 1, 0, 1, 6, COL.stoneD);
    // a little speckle on the cap
    for (var x = 0; x < TILE; x++) {
      var n = hash(x, 2, 717 + v * 9);
      if (n > 0.9) PX(ctx, x, 2 + ((n * 3) | 0), COL.stoneHi);
    }
  }

  function paintDoor(ctx, open) {
    // floor showing through the arched opening
    paintFloor(ctx, 0);
    // stone arch frame
    var frame = COL.stoneD;
    R(ctx, 1, 0, 30, 32, COL.stone);
    R(ctx, 4, 4, 24, 28, frame);
    // arched top (round off corners)
    PX(ctx, 4, 4, COL.stone); PX(ctx, 5, 4, COL.stone);
    PX(ctx, 27, 4, COL.stone); PX(ctx, 26, 4, COL.stone);
    PX(ctx, 4, 5, COL.stone); PX(ctx, 27, 5, COL.stone);
    if (open) {
      // dark passage beyond
      R(ctx, 6, 6, 20, 26, COL.void0);
      R(ctx, 6, 6, 20, 2, SHADE(COL.void0, 0.10));
      // open wooden door swung to the left side (edge-on plank)
      R(ctx, 6, 6, 3, 26, '#5a3d24');
      R(ctx, 6, 6, 1, 26, '#74502f');
      R(ctx, 8, 6, 1, 26, '#3a2716');
      // faint floor visible at base of passage
      R(ctx, 9, 29, 16, 3, SHADE(COL.floorD, -0.05));
      return;
    }
    // closed wooden door: vertical planks
    var wood = '#6b4426', woodL = '#86562f', woodD = '#492c16';
    R(ctx, 6, 6, 20, 26, wood);
    for (var px = 6; px < 26; px += 5) {
      R(ctx, px, 6, 1, 26, woodD);          // plank gap
      R(ctx, px + 1, 6, 1, 26, woodL);      // plank highlight
    }
    // wood grain speckle
    for (var x = 7; x < 26; x++) {
      for (var y = 7; y < 31; y++) {
        var n = hash(x, y, 909);
        if (n > 0.95) PX(ctx, x, y, woodL);
        else if (n < 0.05) PX(ctx, x, y, woodD);
      }
    }
    // iron bands + studs
    R(ctx, 6, 10, 20, 2, '#3a3f47');
    R(ctx, 6, 24, 20, 2, '#3a3f47');
    R(ctx, 6, 10, 20, 1, '#565d69');
    R(ctx, 6, 24, 20, 1, '#565d69');
    var studs = [8, 13, 18, 23];
    for (var s = 0; s < studs.length; s++) {
      PX(ctx, studs[s], 10, '#7e8794'); PX(ctx, studs[s], 11, '#2b2f36');
      PX(ctx, studs[s], 24, '#7e8794'); PX(ctx, studs[s], 25, '#2b2f36');
    }
    // ring handle
    disc(ctx, 22, 19, 2, '#2b2f36');
    disc(ctx, 22, 19, 1, '#1a1d22');
    PX(ctx, 21, 18, '#7e8794');
  }

  function paintStairs(ctx) {
    // descending steps fading into darkness toward the bottom.
    R(ctx, 0, 0, TILE, TILE, COL.floor);
    // side walls
    R(ctx, 0, 0, 3, TILE, COL.stoneD);
    R(ctx, TILE - 3, 0, 3, TILE, COL.stoneD);
    R(ctx, 0, 0, 1, TILE, COL.stone);
    var steps = 5;
    for (var i = 0; i < steps; i++) {
      var y = 2 + i * 6;
      var darkAmt = -0.10 - i * 0.16;            // each step deeper = darker
      var face = SHADE(COL.floor, darkAmt);
      var tread = SHADE(COL.floorL, darkAmt + 0.05);
      var riser = SHADE(COL.floorD, darkAmt - 0.05);
      var inset = i;                              // steps recede inward
      R(ctx, 3 + inset, y, TILE - 6 - inset * 2, 4, face);
      R(ctx, 3 + inset, y, TILE - 6 - inset * 2, 1, tread);     // lit nose
      R(ctx, 3 + inset, y + 3, TILE - 6 - inset * 2, 1, riser); // shadow riser
    }
    // pit of darkness at the very bottom
    R(ctx, 6, 32 - 4, TILE - 12, 4, COL.void0);
    R(ctx, 7, 32 - 5, TILE - 14, 1, SHADE(COL.void0, 0.12));
  }

  function paintChest(ctx, open) {
    // sits on floor
    paintFloor(ctx, 1);
    var wood = '#7a4e29', woodL = '#9a6636', woodD = '#522f15';
    var iron = '#3a3f47', ironL = '#565d69', ironD = '#22262c';
    if (open) {
      // open: lid up at back, gold spilling out
      // lid (raised, tilted back)
      R(ctx, 6, 3, 20, 7, wood);
      R(ctx, 6, 3, 20, 1, woodL);
      R(ctx, 6, 9, 20, 1, woodD);
      R(ctx, 14, 3, 2, 7, iron);                 // lid band
      // body
      R(ctx, 5, 14, 22, 15, wood);
      R(ctx, 5, 14, 22, 1, woodL);
      R(ctx, 5, 28, 22, 1, woodD);
      // inside is dark, filled with gold
      R(ctx, 7, 13, 18, 4, COL.void0);
      // gold pile + glints
      R(ctx, 8, 14, 16, 3, COL.goldD);
      R(ctx, 9, 14, 14, 1, COL.gold);
      disc(ctx, 12, 15, 1, COL.gold);
      disc(ctx, 18, 15, 1, COL.gold);
      PX(ctx, 11, 14, '#fff4c2');                // glint
      PX(ctx, 20, 15, '#fff4c2');
      // body bands + lock
      R(ctx, 5, 20, 22, 2, iron);
      R(ctx, 5, 20, 22, 1, ironL);
      R(ctx, 14, 22, 4, 4, iron);
      PX(ctx, 15, 23, COL.gold);
      return;
    }
    // closed banded treasure chest
    // body
    R(ctx, 5, 13, 22, 16, wood);
    // domed lid
    R(ctx, 5, 8, 22, 6, wood);
    R(ctx, 6, 7, 20, 1, wood);
    R(ctx, 5, 8, 22, 1, woodL);                  // lit lid top
    R(ctx, 6, 7, 20, 1, woodL);
    R(ctx, 5, 28, 22, 1, woodD);                 // shadow base
    // plank shading on body
    R(ctx, 5, 13, 22, 1, woodD);                 // lid/body seam shadow
    R(ctx, 5, 14, 22, 1, woodL);
    // wood grain speckle
    for (var x = 6; x < 26; x++) {
      for (var y = 8; y < 28; y++) {
        var n = hash(x, y, 555);
        if (n > 0.95) PX(ctx, x, y, woodL);
        else if (n < 0.04) PX(ctx, x, y, woodD);
      }
    }
    // iron bands (3 vertical) + edge trim
    var bands = [9, 15, 21];
    for (var b = 0; b < bands.length; b++) {
      R(ctx, bands[b], 7, 2, 22, iron);
      R(ctx, bands[b], 7, 1, 22, ironL);
      R(ctx, bands[b] + 1, 7, 1, 22, ironD);
    }
    // horizontal rim band along lid base
    R(ctx, 5, 13, 22, 2, iron);
    R(ctx, 5, 13, 22, 1, ironL);
    // lock plate
    R(ctx, 14, 17, 4, 5, iron);
    R(ctx, 14, 17, 4, 1, ironL);
    PX(ctx, 15, 19, COL.gold);                   // keyhole glint
    PX(ctx, 16, 20, COL.goldD);
    // corner studs
    PX(ctx, 6, 9, ironL); PX(ctx, 25, 9, ironL);
    PX(ctx, 6, 27, ironL); PX(ctx, 25, 27, ironL);
  }

  function paintTrap(ctx, armed) {
    // looks like an innocuous floor plate set into the flagstones.
    paintFloor(ctx, 2);
    // metal plate outline
    R(ctx, 6, 6, 20, 20, SHADE(COL.stone, -0.06));
    R(ctx, 7, 7, 18, 18, SHADE(COL.floor, -0.04));
    R(ctx, 6, 6, 20, 1, COL.stoneL);             // lit top edge
    R(ctx, 6, 25, 20, 1, COL.stoneD);            // shadow bottom
    R(ctx, 6, 6, 1, 20, COL.stoneL);
    R(ctx, 25, 6, 1, 20, COL.stoneD);
    // bolt holes at corners
    PX(ctx, 9, 9, COL.mortar); PX(ctx, 22, 9, COL.mortar);
    PX(ctx, 9, 22, COL.mortar); PX(ctx, 22, 22, COL.mortar);
    // central seam where spikes emerge
    R(ctx, 15, 8, 2, 16, COL.mortar);
    R(ctx, 8, 15, 16, 2, COL.mortar);
    if (armed) {
      // spikes sprung out — metallic triangles through the seams
      var sp = '#b9c2cf', spD = '#6c7480', spHi = '#e6ecf7';
      var spikes = [[11, 11], [20, 11], [11, 20], [20, 20], [15, 15]];
      for (var i = 0; i < spikes.length; i++) {
        var sx = spikes[i][0], sy = spikes[i][1];
        // little 5px pyramid spike
        R(ctx, sx - 2, sy + 2, 5, 1, spD);
        R(ctx, sx - 1, sy + 1, 3, 1, sp);
        R(ctx, sx, sy, 1, 1, spHi);
        PX(ctx, sx, sy + 1, spHi);
        PX(ctx, sx - 1, sy + 2, spD);
      }
      // faint red warning glow at base
      PX(ctx, 8, 24, COL.red); PX(ctx, 23, 24, COL.red);
    }
  }

  function paintPipe(ctx, v) {
    // rusty metal pipe running vertically, leaking green toxic ooze.
    // background floor so it reads as set against the wall/floor
    R(ctx, 0, 0, TILE, TILE, COL.stoneD);
    var rust = '#7a4a2a', rustL = '#a06838', rustD = '#4e2e18';
    var metal = '#5a5048', metalL = '#7d7064';
    // vertical pipe body (seamless top/bottom)
    R(ctx, 10, 0, 12, TILE, metal);
    R(ctx, 10, 0, 2, TILE, metalL);              // left highlight
    R(ctx, 20, 0, 2, TILE, '#3a342e');           // right shadow
    // rust patches
    for (var y = 0; y < TILE; y++) {
      for (var x = 10; x < 22; x++) {
        var n = hash(x, y, 404 + v * 13);
        if (n > 0.78) PX(ctx, x, y, rust);
        else if (n > 0.72) PX(ctx, x, y, rustL);
        else if (n < 0.05) PX(ctx, x, y, rustD);
      }
    }
    // flange couplings across the pipe
    R(ctx, 8, 6, 16, 3, rustD);
    R(ctx, 8, 6, 16, 1, rustL);
    R(ctx, 8, 22, 16, 3, rustD);
    R(ctx, 8, 22, 16, 1, rustL);
    // bolts
    PX(ctx, 10, 7, '#caa07a'); PX(ctx, 21, 7, '#caa07a');
    PX(ctx, 10, 23, '#caa07a'); PX(ctx, 21, 23, '#caa07a');
    // GREEN toxic ooze leaking from a joint, dripping down
    var leakX = 12 + (v % 3) * 3;
    R(ctx, leakX, 9, 3, 1, COL.green);
    R(ctx, leakX, 10, 2, 14, COL.greenD);        // running streak
    R(ctx, leakX, 10, 1, 14, COL.green);         // lit edge of streak
    // pooling drip + glow
    disc(ctx, leakX + 1, 26, 3, COL.greenD);
    disc(ctx, leakX + 1, 26, 2, COL.green);
    PX(ctx, leakX + 1, 25, SHADE(COL.green, 0.3));
    // a couple of falling droplets
    PX(ctx, leakX + 1, 16, COL.green);
    PX(ctx, leakX, 20, COL.green);
  }

  function paintMoss(ctx, v) {
    // floor overgrown with green moss patches.
    paintFloor(ctx, v % 4);
    // mossy clumps — deterministic blobs by variant
    var seeds = [
      [[8, 7, 4], [22, 14, 3], [14, 24, 5]],
      [[6, 20, 5], [24, 6, 4], [18, 18, 3]],
      [[16, 10, 5], [9, 25, 4], [25, 22, 3]],
      [[12, 14, 6], [26, 12, 3], [6, 8, 3]]
    ];
    var blobs = seeds[v % seeds.length];
    for (var i = 0; i < blobs.length; i++) {
      var bx = blobs[i][0], by = blobs[i][1], br = blobs[i][2];
      disc(ctx, bx, by, br, COL.greenD);
      disc(ctx, bx, by, br - 1, COL.green);
      // lit fuzzy top + speckle to read as moss
      for (var dy = -br; dy <= br; dy++) {
        for (var dx = -br; dx <= br; dx++) {
          if (dx * dx + dy * dy > br * br) continue;
          var n = hash(bx + dx, by + dy, 606 + v * 7);
          if (n > 0.6) PX(ctx, bx + dx, by + dy, SHADE(COL.green, 0.18));
          else if (n < 0.2) PX(ctx, bx + dx, by + dy, COL.greenD);
        }
      }
      PX(ctx, bx - 1, by - br, SHADE(COL.green, 0.3)); // tiny highlight tip
    }
  }

  function paintJail(ctx, v) {
    // vertical iron cell bars over a dark cell interior.
    R(ctx, 0, 0, TILE, TILE, COL.void0);
    // faint floor inside the cell
    R(ctx, 2, 26, TILE - 4, 4, SHADE(COL.floorD, -0.2));
    // top & bottom rails (seamless with neighbours)
    var iron = '#4a525c', ironL = '#7e8794', ironD = '#2b3037';
    R(ctx, 0, 1, TILE, 3, iron);
    R(ctx, 0, 1, TILE, 1, ironL);
    R(ctx, 0, 28, TILE, 3, iron);
    R(ctx, 0, 28, TILE, 1, ironL);
    // vertical bars (4 across, spaced to tile seamlessly: at 3,11,19,27)
    var barsX = [3, 11, 19, 27];
    for (var i = 0; i < barsX.length; i++) {
      var x = barsX[i];
      R(ctx, x, 0, 3, TILE, iron);
      R(ctx, x, 0, 1, TILE, ironL);              // left highlight (light top-left)
      R(ctx, x + 2, 0, 1, TILE, ironD);          // right shadow
      // rust fleck variety
      var fy = 8 + (hash(x, i, 808 + v) * 16) | 0;
      PX(ctx, x + 1, fy, '#7a4a2a');
      PX(ctx, x + 1, fy + 4, '#5a4a3a');
    }
  }

  function paintRubble(ctx, v) {
    // broken stone & dirt pile on a floor base.
    paintFloor(ctx, (v + 1) % 4);
    // dirt scatter
    var dirt = '#4a3f33', dirtL = '#5e5040', dirtD = '#322a20';
    for (var y = 0; y < TILE; y++) {
      for (var x = 0; x < TILE; x++) {
        var n = hash(x, y, 707 + v * 19);
        if (n > 0.82) PX(ctx, x, y, dirt);
        else if (n > 0.78) PX(ctx, x, y, dirtL);
      }
    }
    // broken stone chunks — small shaded blocks, varied by variant
    var chunkSets = [
      [[6, 8, 6, 5], [18, 16, 7, 6], [10, 22, 5, 4]],
      [[16, 6, 8, 6], [5, 18, 6, 7], [22, 22, 6, 5]],
      [[9, 14, 7, 6], [20, 8, 6, 5], [14, 24, 6, 4]],
      [[7, 20, 8, 6], [19, 18, 6, 6], [12, 6, 6, 5]]
    ];
    var chunks = chunkSets[v % chunkSets.length];
    for (var i = 0; i < chunks.length; i++) {
      var cx = chunks[i][0], cy = chunks[i][1], cw = chunks[i][2], ch = chunks[i][3];
      R(ctx, cx, cy, cw, ch, COL.stone);
      R(ctx, cx, cy, cw, 1, COL.stoneL);         // lit top
      R(ctx, cx, cy, 1, ch, COL.stoneL);         // lit left
      R(ctx, cx, cy + ch - 1, cw, 1, COL.stoneD); // shadow bottom
      R(ctx, cx + cw - 1, cy, 1, ch, COL.stoneD); // shadow right
      // a chip of darkness for depth
      PX(ctx, cx + 1, cy + 1, COL.mortar);
      PX(ctx, cx + cw - 2, cy + ch - 2, dirtD);
    }
  }

  // ============================================================
  //  Atlas: build & cache every tile (with variants).
  // ============================================================
  var FLOOR_VARIANTS = 4;
  var WALL_VARIANTS = 3;
  var atlas = null; // { typeKey: [canvas, canvas, ...] }
  var built = false;

  function buildOne(painter, variants) {
    var arr = [];
    for (var v = 0; v < variants; v++) {
      var o = makeCanvas();
      painter(o.ctx, v);
      arr.push(o.canvas);
    }
    return arr;
  }
  function buildOneArg(painter, arg) {
    var o = makeCanvas();
    painter(o.ctx, arg);
    return [o.canvas];
  }

  function buildAtlas() {
    if (built) return;
    atlas = {};
    atlas[TT.VOID] = buildOne(function (c) { paintVoid(c); }, 1);
    atlas[TT.FLOOR] = buildOne(paintFloor, FLOOR_VARIANTS);
    atlas[TT.FLOOR_ALT] = buildOne(paintFloorAlt, FLOOR_VARIANTS);
    atlas[TT.WALL] = buildOne(function (c, v) { paintWall(c, v, false); }, WALL_VARIANTS);
    atlas[TT.WALL_TOP] = buildOne(paintWallTop, WALL_VARIANTS);
    atlas[TT.DOOR] = buildOneArg(function (c) { paintDoor(c, false); });
    atlas[TT.DOOR_OPEN] = buildOneArg(function (c) { paintDoor(c, true); });
    atlas[TT.STAIRS] = buildOneArg(function (c) { paintStairs(c); });
    atlas[TT.CHEST] = buildOneArg(function (c) { paintChest(c, false); });
    atlas[TT.CHEST_OPEN] = buildOneArg(function (c) { paintChest(c, true); });
    atlas[TT.TRAP] = buildOneArg(function (c) { paintTrap(c, false); });
    atlas[TT.TRAP_ARMED] = buildOneArg(function (c) { paintTrap(c, true); });
    atlas[TT.PIPE] = buildOne(paintPipe, 3);
    atlas[TT.MOSS] = buildOne(paintMoss, FLOOR_VARIANTS);
    atlas[TT.JAIL] = buildOne(paintJail, 2);
    atlas[TT.RUBBLE] = buildOne(paintRubble, FLOOR_VARIANTS);
    built = true;
  }

  // ============================================================
  //  Public API
  // ============================================================
  var Tiles = {
    // Draw one 32x32 tile of NH.TT.<type> at screen coords dx,dy.
    // variantSeed (int) deterministically selects a texture variant.
    draw: function (ctx, tileType, dx, dy, variantSeed) {
      if (!built) buildAtlas();
      var variants = atlas[tileType];
      if (!variants) variants = atlas[TT.VOID]; // unknown -> VOID
      var idx = 0;
      var n = variants.length;
      if (n > 1) {
        var s = (variantSeed | 0);
        idx = ((s % n) + n) % n; // safe positive modulo
      }
      ctx.drawImage(variants[idx], dx | 0, dy | 0);
    },

    // Force-build now (otherwise lazily built on first draw). Returns nothing.
    build: function () { buildAtlas(); },

    // Introspection helpers (handy for other agents / debugging).
    TILE: TILE,
    variantCount: function (tileType) {
      if (!built) buildAtlas();
      var a = atlas[tileType];
      return a ? a.length : 0;
    }
  };

  NH.Tiles = Tiles;

  // Register with the asset pipeline so the atlas is cached during boot's
  // NH.Assets.build(). The registry expects a "sheet" object; return a tiny
  // valid placeholder sheet so the registry stays happy, while the real work
  // (building the tile atlas) happens as a side-effect.
  if (NH.Assets && NH.Assets.register) {
    NH.Assets.register('__tiles_atlas__', function () {
      buildAtlas();
      var o = makeCanvas();
      return { canvas: o.canvas, frameW: TILE, frameH: TILE, frames: 1, fps: 1 };
    });
  }

})(window.NH = window.NH || {});
