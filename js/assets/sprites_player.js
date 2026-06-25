// js/assets/sprites_player.js — Agent 1.
// Registers every PLAYER sprite sheet: a weary, slightly-stocky middle-aged man
// with short dark hair, a light-blue chambray button shirt, dark navy jeans, tan
// skin, often nursing a small black/silver vape. Authored in chunky 32-bit pixel
// blocks via NH.pix, anchored to NH.PAL. Built once inside register builders.
//
// Conventions (per CONTRACT.md):
//   - 32x32 per frame (portrait 48x48, emotes 16x16). Horizontal strips.
//   - `side` faces RIGHT; left is the same sheet drawn flipped by game code.
//   - down = front view, up = back view, side = profile.
//   - figure centered in the cell, feet near the bottom row.
(function (NH) {
  'use strict';

  // Bail gracefully if core assets haven't loaded yet — register nothing rather
  // than throw. (In normal boot order core/assets.js is loaded first.)
  if (!NH || !NH.Assets || !NH.pix || !NH.PAL) return;

  var pix = NH.pix;
  var PAL = NH.PAL;

  // ---- material palettes (2-3 shades each, anchored to NH.PAL) ----
  var SKIN = PAL.skin, SKIN_D = PAL.skinD, SKIN_L = pix.shade(PAL.skin, 0.18);
  var HAIR = PAL.hair, HAIR_L = pix.shade(PAL.hair, 0.22);
  var SHIRT = PAL.shirt, SHIRT_D = PAL.shirtD, SHIRT_L = pix.shade(PAL.shirt, 0.20);
  var JEANS = PAL.jeans, JEANS_D = PAL.jeansD, JEANS_L = pix.shade(PAL.jeans, 0.20);
  var BOOT = '#23262e', BOOT_L = '#3a3f4a';
  var OUT = PAL.ink;                       // 1px dark outline
  var VAPE = '#2b2f38', VAPE_L = '#6b7280', VAPE_TIP = PAL.teal; // device body / chrome / lit tip
  var MOUTH = '#6e3f3a';

  // r/p shorthands bound per-frame.
  function R(ctx, x, y, w, h, c) { pix.r(ctx, x, y, w, h, c); }
  function P(ctx, x, y, c) { pix.p(ctx, x, y, c); }

  // Apply a translucent red tint over the whole 32x32 cell (hurt flash).
  function redFlash(ctx, w, h, a) {
    ctx.save();
    ctx.globalAlpha = a;
    pix.r(ctx, 0, 0, w, h, PAL.red);
    ctx.restore();
  }

  // Soft contact shadow ellipse under the feet.
  function feetShadow(ctx, cx, y, rw) {
    ctx.save();
    ctx.globalAlpha = 0.30;
    ctx.fillStyle = PAL.ink;
    for (var dy = -1; dy <= 1; dy++) {
      var span = Math.round(rw * Math.sqrt(Math.max(0, 1 - (dy / 1.4) * (dy / 1.4))));
      ctx.fillRect(cx - span, y + dy, span * 2, 1);
    }
    ctx.restore();
  }

  // =====================================================================
  //  HEADS  (drawn at a given top-left; ~12px wide)
  // =====================================================================

  // Front-facing head: face, eyes, brow, short dark hair, light stubble cheeks.
  function headDown(ctx, x, y) {
    // hair cap + outline
    R(ctx, x + 1, y, 10, 2, OUT);
    R(ctx, x, y + 1, 12, 3, HAIR);
    R(ctx, x + 1, y + 1, 10, 1, HAIR_L);            // top light
    R(ctx, x, y + 4, 1, 4, OUT); R(ctx, x + 11, y + 4, 1, 4, OUT); // side outline
    // face
    R(ctx, x + 1, y + 4, 10, 5, SKIN);
    R(ctx, x + 1, y + 4, 1, 5, SKIN_D);             // left cheek shade
    R(ctx, x + 9, y + 4, 1, 5, SKIN_D);             // right cheek shade
    R(ctx, x + 2, y + 4, 8, 1, SKIN_L);             // forehead highlight
    // sideburns / hair frame
    R(ctx, x + 1, y + 3, 1, 2, HAIR); R(ctx, x + 10, y + 3, 1, 2, HAIR);
    // brow (weary)
    R(ctx, x + 2, y + 5, 3, 1, HAIR); R(ctx, x + 7, y + 5, 3, 1, HAIR);
    // eyes
    P(ctx, x + 3, y + 6, OUT); P(ctx, x + 8, y + 6, OUT);
    // nose + tired bag under eyes
    P(ctx, x + 5, y + 7, SKIN_D); P(ctx, x + 6, y + 7, SKIN_D);
    // stubble jaw
    R(ctx, x + 2, y + 8, 8, 1, pix.shade(SKIN_D, -0.12));
    // bottom outline
    R(ctx, x + 1, y + 9, 10, 1, OUT);
  }

  // Back-facing head: just the back of the dark-haired skull + neck.
  function headUp(ctx, x, y) {
    R(ctx, x + 1, y, 10, 2, OUT);
    R(ctx, x, y + 1, 12, 8, HAIR);
    R(ctx, x + 1, y + 1, 10, 1, HAIR_L);            // crown highlight
    R(ctx, x + 1, y + 2, 2, 5, pix.shade(HAIR, 0.10));
    R(ctx, x, y + 1, 1, 8, OUT); R(ctx, x + 11, y + 1, 1, 8, OUT);
    R(ctx, x + 1, y + 9, 10, 1, OUT);
    // a sliver of neck/ear skin at the sides
    P(ctx, x + 1, y + 7, SKIN_D); P(ctx, x + 10, y + 7, SKIN_D);
  }

  // Side/profile head (facing RIGHT). x,y top-left of a ~11x10 head box.
  function headSide(ctx, x, y) {
    // hair around back of skull
    R(ctx, x + 1, y, 8, 2, OUT);
    R(ctx, x, y + 1, 10, 3, HAIR);
    R(ctx, x + 1, y + 1, 8, 1, HAIR_L);
    R(ctx, x, y + 4, 3, 4, HAIR);                   // hair at back
    R(ctx, x, y + 1, 1, 7, OUT);
    // face (front is the right side)
    R(ctx, x + 3, y + 4, 6, 5, SKIN);
    R(ctx, x + 3, y + 4, 6, 1, SKIN_L);
    R(ctx, x + 8, y + 4, 1, 5, SKIN_D);             // chin/jaw shade
    // nose poke
    P(ctx, x + 9, y + 6, SKIN); R(ctx, x + 9, y + 6, 1, 2, SKIN);
    P(ctx, x + 10, y + 6, OUT);
    // brow + eye
    R(ctx, x + 4, y + 5, 2, 1, HAIR);
    P(ctx, x + 6, y + 6, OUT);
    // stubble
    R(ctx, x + 4, y + 8, 5, 1, pix.shade(SKIN_D, -0.12));
    R(ctx, x + 2, y + 9, 7, 1, OUT);
  }

  // =====================================================================
  //  BODIES  — chambray button shirt + navy jeans + boots
  //  bob: vertical pixel offset for breathing/step. step: leg phase (-1..1).
  //  arm: arm swing phase for walk. raise: 0..1 attack arm raise.
  // =====================================================================

  // FRONT torso+legs. cx ~ frame center. topY = shoulders row.
  function bodyDown(ctx, cx, topY, step, raiseArm) {
    var x = cx - 6;
    // torso outline
    pix.stroke(ctx, x - 1, topY - 1, 14, 11, OUT);
    // shirt body
    R(ctx, x, topY, 12, 9, SHIRT);
    R(ctx, x, topY, 12, 1, SHIRT_L);                // shoulder highlight
    R(ctx, x, topY, 2, 9, SHIRT_D);                 // left shade
    R(ctx, x + 10, topY, 2, 9, SHIRT_D);            // right shade
    // collar (open chambray)
    R(ctx, cx - 2, topY, 4, 1, SHIRT_D);
    P(ctx, cx - 1, topY + 1, pix.shade(SKIN, -0.1)); P(ctx, cx, topY + 1, pix.shade(SKIN, -0.1));
    // button placket
    R(ctx, cx - 1, topY + 1, 1, 8, SHIRT_D);
    P(ctx, cx - 1, topY + 2, VAPE_L); P(ctx, cx - 1, topY + 5, VAPE_L); P(ctx, cx - 1, topY + 8, VAPE_L);
    // pocket
    pix.stroke(ctx, x + 2, topY + 4, 3, 3, SHIRT_D);

    // arms (short sleeves -> forearms skin)
    var la = topY + 2, ra = topY + 2;
    if (raiseArm > 0) ra = topY + 2 - Math.round(raiseArm * 4); // raise right arm to mouth
    // left arm
    R(ctx, x - 1, la, 2, 4, SHIRT); R(ctx, x - 1, la + 4, 2, 2, SKIN);
    P(ctx, x - 1, la + 5, SKIN_D);
    // right arm
    R(ctx, x + 11, ra, 2, 4, SHIRT); R(ctx, x + 11, ra + 4, 2, 2, SKIN);
    P(ctx, x + 12, ra + 5, SKIN_D);

    // legs (jeans) with step
    legsFront(ctx, cx, topY + 10, step);
  }

  function legsFront(ctx, cx, ly, step) {
    var lx = cx - 5;
    // left leg
    var loff = step;     // forward/back lift
    var roff = -step;
    pix.stroke(ctx, lx - 1, ly - 1, 6, 8, OUT);
    R(ctx, lx, ly + loff, 4, 6 - Math.abs(loff), JEANS);
    R(ctx, lx, ly + loff, 1, 6 - Math.abs(loff), JEANS_D);
    R(ctx, lx, ly + loff, 4, 1, JEANS_L);
    // right leg
    pix.stroke(ctx, cx + 1, ly - 1, 6, 8, OUT);
    R(ctx, cx + 2, ly + roff, 4, 6 - Math.abs(roff), JEANS);
    R(ctx, cx + 5, ly + roff, 1, 6 - Math.abs(roff), JEANS_D);
    R(ctx, cx + 2, ly + roff, 4, 1, JEANS_L);
    // boots
    R(ctx, lx, ly + 5 + loff, 4, 2, BOOT); P(ctx, lx, ly + 5 + loff, BOOT_L);
    R(ctx, cx + 2, ly + 5 + roff, 4, 2, BOOT); P(ctx, cx + 2, ly + 5 + roff, BOOT_L);
  }

  // BACK torso+legs (back of shirt, no buttons/collar; seam down middle).
  function bodyUp(ctx, cx, topY, step) {
    var x = cx - 6;
    pix.stroke(ctx, x - 1, topY - 1, 14, 11, OUT);
    R(ctx, x, topY, 12, 9, SHIRT_D);                // back is shaded
    R(ctx, x, topY, 12, 1, SHIRT);                  // yoke highlight
    R(ctx, x + 1, topY + 1, 10, 2, SHIRT);          // upper-back lighter panel (yoke)
    R(ctx, cx - 1, topY + 1, 1, 8, pix.shade(SHIRT_D, -0.15)); // back seam
    R(ctx, x, topY, 2, 9, pix.shade(SHIRT_D, -0.12));
    R(ctx, x + 10, topY, 2, 9, pix.shade(SHIRT_D, -0.12));
    // arms
    R(ctx, x - 1, topY + 2, 2, 4, SHIRT_D); R(ctx, x - 1, topY + 6, 2, 2, SKIN_D);
    R(ctx, x + 11, topY + 2, 2, 4, SHIRT_D); R(ctx, x + 11, topY + 6, 2, 2, SKIN_D);
    legsFront(ctx, cx, topY + 10, step);
  }

  // SIDE torso+legs (profile, facing RIGHT). One visible arm in front.
  function bodySide(ctx, cx, topY, step, raiseArm) {
    var x = cx - 5;
    pix.stroke(ctx, x - 1, topY - 1, 12, 11, OUT);
    R(ctx, x, topY, 10, 9, SHIRT);
    R(ctx, x, topY, 10, 1, SHIRT_L);
    R(ctx, x, topY, 2, 9, SHIRT_D);                 // back shade
    R(ctx, x + 8, topY + 1, 2, 7, SHIRT_D);         // belly fold shade (stocky)
    // collar facing right
    P(ctx, x + 8, topY, SHIRT_D); R(ctx, x + 7, topY, 2, 1, SHIRT_D);

    // back arm (slightly behind) — only when not raising
    R(ctx, x + 2, topY + 2, 2, 4, SHIRT_D);
    R(ctx, x + 2, topY + 6, 2, 1, SKIN_D);

    // front arm
    if (raiseArm > 0) {
      // bent up toward the mouth (which is to the right of the head)
      var ah = 4 - Math.round(raiseArm * 1);
      R(ctx, x + 7, topY + 2, 2, 3, SHIRT);                  // upper arm
      R(ctx, x + 8, topY + 1 - Math.round(raiseArm * 2), 2, 3, SHIRT); // forearm up
      R(ctx, x + 8, topY - 1 - Math.round(raiseArm * 2), 2, 2, SKIN);  // hand near mouth
    } else {
      R(ctx, x + 6, topY + 2, 2, 4, SHIRT);
      R(ctx, x + 6, topY + 6, 2, 2, SKIN);
      P(ctx, x + 7, topY + 7, SKIN_D);
    }

    legsSide(ctx, cx, topY + 10, step);
  }

  function legsSide(ctx, cx, ly, step) {
    var lx = cx - 4;
    var foreOff = step;      // front leg
    var backOff = -step;     // back leg
    // back leg (shaded)
    pix.stroke(ctx, lx, ly - 1, 5, 8, OUT);
    R(ctx, lx + 1, ly + backOff, 3, 6 - Math.abs(backOff), JEANS_D);
    R(ctx, lx + 1, ly + backOff, 3, 1, pix.shade(JEANS_D, 0.12));
    R(ctx, lx + 1, ly + 5 + backOff, 4, 2, BOOT);
    // front leg (lighter, overlaps)
    pix.stroke(ctx, cx, ly - 1, 5, 8, OUT);
    R(ctx, cx + 1, ly + foreOff, 3, 6 - Math.abs(foreOff), JEANS);
    R(ctx, cx + 1, ly + foreOff, 3, 1, JEANS_L);
    R(ctx, cx + 3, ly + foreOff, 1, 6 - Math.abs(foreOff), JEANS_D);
    R(ctx, cx + 1, ly + 5 + foreOff, 5, 2, BOOT); P(ctx, cx + 1, ly + 5 + foreOff, BOOT_L);
  }

  // =====================================================================
  //  VAPE PROP
  // =====================================================================
  // Small black/silver vape held in the hand. orient: 'down'|'up'|'side'.
  function drawVape(ctx, x, y, orient, lit) {
    if (orient === 'side') {
      R(ctx, x, y, 5, 2, VAPE);
      R(ctx, x, y, 5, 1, VAPE_L);
      R(ctx, x + 4, y, 1, 2, VAPE_TIP);             // mouthpiece/tip
      if (lit) P(ctx, x + 5, y, pix.shade(VAPE_TIP, 0.3));
    } else {
      // vertical-ish device
      R(ctx, x, y, 2, 5, VAPE);
      R(ctx, x, y, 1, 5, VAPE_L);
      R(ctx, x, y - 1, 2, 1, VAPE_TIP);             // glowing tip up top
      if (lit) P(ctx, x, y - 2, pix.shade(VAPE_TIP, 0.3));
    }
  }

  // =====================================================================
  //  REGISTER  IDLE  (4 frames, gentle breathing bob)
  // =====================================================================
  function idleBob(i) { return (i === 1 || i === 3) ? 1 : 0; } // 0,1,0,1

  NH.Assets.register('player_idle_down', function () {
    return NH.Assets.sheet(32, 32, 4, function (ctx, i) {
      var bob = idleBob(i), cx = 16, top = 12 + bob;
      feetShadow(ctx, cx, 30, 8);
      bodyDown(ctx, cx, top, 0, 0);
      headDown(ctx, cx - 6, top - 11);
      // resting vape in left hand
      drawVape(ctx, cx - 8, top + 7, 'down', true);
    });
  });

  NH.Assets.register('player_idle_up', function () {
    return NH.Assets.sheet(32, 32, 4, function (ctx, i) {
      var bob = idleBob(i), cx = 16, top = 12 + bob;
      feetShadow(ctx, cx, 30, 8);
      bodyUp(ctx, cx, top, 0);
      headUp(ctx, cx - 6, top - 11);
    });
  });

  NH.Assets.register('player_idle_side', function () {
    return NH.Assets.sheet(32, 32, 4, function (ctx, i) {
      var bob = idleBob(i), cx = 16, top = 12 + bob;
      feetShadow(ctx, cx, 30, 7);
      bodySide(ctx, cx, top, 0, 0);
      headSide(ctx, cx - 5, top - 11);
      // resting vape in front hand
      drawVape(ctx, cx + 7, top + 6, 'side', true);
    });
  });

  // =====================================================================
  //  REGISTER  WALK  (6 frames, clear step cycle)
  // =====================================================================
  // step phase per frame -> leg lift/forward amount.
  var WALK_STEP = [0, 2, 1, 0, -2, -1];   // 6-frame contact/passing cycle
  function walkBob(i) { return (i === 1 || i === 4) ? 0 : (i === 2 || i === 5) ? 0 : 1; }

  NH.Assets.register('player_walk_down', function () {
    return NH.Assets.sheet(32, 32, 6, function (ctx, i) {
      var cx = 16, bob = (i % 2) === 0 ? 0 : 1, top = 12 + bob, st = WALK_STEP[i];
      feetShadow(ctx, cx, 30, 8 - Math.abs(st) * 0.4 | 0 || 7);
      bodyDown(ctx, cx, top, st, 0);
      headDown(ctx, cx - 6, top - 11);
      drawVape(ctx, cx - 8, top + 7, 'down', true);
    });
  });

  NH.Assets.register('player_walk_up', function () {
    return NH.Assets.sheet(32, 32, 6, function (ctx, i) {
      var cx = 16, bob = (i % 2) === 0 ? 0 : 1, top = 12 + bob, st = WALK_STEP[i];
      feetShadow(ctx, cx, 30, 7);
      bodyUp(ctx, cx, top, st);
      headUp(ctx, cx - 6, top - 11);
    });
  });

  NH.Assets.register('player_walk_side', function () {
    return NH.Assets.sheet(32, 32, 6, function (ctx, i) {
      var cx = 16, bob = (i % 2) === 0 ? 0 : 1, top = 12 + bob, st = WALK_STEP[i];
      feetShadow(ctx, cx, 30, 7);
      bodySide(ctx, cx, top, st, 0);
      headSide(ctx, cx - 5, top - 11);
      drawVape(ctx, cx + 7, top + 6, 'side', true);
    });
  });

  // =====================================================================
  //  REGISTER  ATTACK  (4 frames: raise vape to mouth & exhale)
  //  Leave headroom in FRONT of the mouth — the cloud FX is drawn elsewhere.
  // =====================================================================
  // raise ramp: anticipate(0) -> up(1) -> hold/exhale(1) -> recover(.4)
  var ATK_RAISE = [0.2, 1, 1, 0.5];

  NH.Assets.register('player_attack_down', function () {
    return NH.Assets.sheet(32, 32, 4, function (ctx, i) {
      var cx = 16, top = 12, raise = ATK_RAISE[i];
      feetShadow(ctx, cx, 30, 8);
      bodyDown(ctx, cx, top, 0, raise);
      headDown(ctx, cx - 6, top - 11);
      // vape rises to the mouth as right arm lifts; keep a clear gap above/around
      // the mouth (rows < top-11+7) free for the FX cloud.
      var vy = top + 7 - Math.round(raise * 8);
      drawVape(ctx, cx + 5, vy, 'down', true);
      // little exhale hint pixels (subtle; main cloud is FX)
      if (i >= 2) { P(ctx, cx + 1, top - 6, PAL.smoke); P(ctx, cx + 2, top - 7, PAL.smokeD); }
    });
  });

  NH.Assets.register('player_attack_up', function () {
    return NH.Assets.sheet(32, 32, 4, function (ctx, i) {
      var cx = 16, top = 12, raise = ATK_RAISE[i];
      feetShadow(ctx, cx, 30, 7);
      bodyUp(ctx, cx, top, 0);
      // from behind: right arm lifts up beside the head
      var ax = cx + 4, ay = top + 2 - Math.round(raise * 5);
      R(ctx, ax, ay, 2, 5, SHIRT_D); R(ctx, ax, ay - 1, 2, 1, SKIN_D);
      headUp(ctx, cx - 6, top - 11);
      var vy = top - 4 - Math.round(raise * 5);
      drawVape(ctx, cx + 5, vy, 'up', true);
      if (i >= 2) { P(ctx, cx + 5, top - 12, PAL.smoke); P(ctx, cx + 6, top - 13, PAL.smokeD); }
    });
  });

  NH.Assets.register('player_attack_side', function () {
    return NH.Assets.sheet(32, 32, 4, function (ctx, i) {
      var cx = 16, top = 12, raise = ATK_RAISE[i];
      feetShadow(ctx, cx, 30, 7);
      bodySide(ctx, cx, top, 0, raise);
      headSide(ctx, cx - 5, top - 11);
      // vape lifted to the mouth (mouth is at the front/right of the head)
      var vx = cx + 6, vy = top - 3 - Math.round(raise * 2);
      drawVape(ctx, vx, vy, 'side', true);
      // exhale hint to the RIGHT (front) — leave the rest of the gap to FX
      if (i >= 2) {
        P(ctx, cx + 11, top - 4, PAL.smoke);
        P(ctx, cx + 12, top - 5, PAL.smokeD);
        P(ctx, cx + 10, top - 6, PAL.smokeD);
      }
    });
  });

  // =====================================================================
  //  REGISTER  HURT  (2 frames: recoil + red tint flash)
  // =====================================================================
  NH.Assets.register('player_hurt', function () {
    return NH.Assets.sheet(32, 32, 2, function (ctx, i) {
      var cx = 16, top = 12, lean = i === 0 ? 2 : 0; // frame 0 recoils back
      feetShadow(ctx, cx, 30, 8);
      ctx.save();
      ctx.translate(-lean, lean === 0 ? 0 : 0); // slight horizontal recoil
      bodyDown(ctx, cx, top + (i === 0 ? 1 : 0), 0, 0);
      // pained head (front), eyes squeezed
      headDown(ctx, cx - 6, top - 11);
      // overdraw a wincing mouth + shut eyes
      R(ctx, cx - 3, top - 5, 2, 1, OUT); R(ctx, cx + 1, top - 5, 2, 1, OUT); // closed eyes
      R(ctx, cx - 2, top - 2, 4, 1, MOUTH);
      ctx.restore();
      // red flash, stronger on frame 0
      redFlash(ctx, 32, 32, i === 0 ? 0.42 : 0.20);
    });
  });

  // =====================================================================
  //  REGISTER  DEFEAT  (2 frames: collapses face-down on the ground)
  // =====================================================================
  NH.Assets.register('player_defeat', function () {
    return NH.Assets.sheet(32, 32, 2, function (ctx, i) {
      // i=0 mid-collapse (kneeling), i=1 fully face-down sprawled.
      var cx = 16, groundY = 26;
      // ground shadow grows as he falls
      ctx.save();
      ctx.globalAlpha = 0.32; ctx.fillStyle = PAL.ink;
      var sw = i === 0 ? 9 : 14;
      ctx.fillRect(cx - sw, groundY + 3, sw * 2, 2);
      ctx.restore();

      if (i === 0) {
        // kneeling, slumping forward
        var top = 16;
        bodyDown(ctx, cx, top, 0, 0);
        headDown(ctx, cx - 5, top - 8);
        // dropped vape
        drawVape(ctx, cx + 7, 28, 'side', false);
      } else {
        // face-down sprawl: horizontal body across the cell
        // legs
        R(ctx, cx - 9, groundY, 6, 4, JEANS); R(ctx, cx - 9, groundY, 6, 1, JEANS_L);
        R(ctx, cx - 9, groundY + 4, 3, 2, BOOT); R(ctx, cx - 6, groundY + 4, 3, 2, BOOT);
        pix.stroke(ctx, cx - 9, groundY - 1, 6, 7, OUT);
        // shirt back
        R(ctx, cx - 3, groundY - 1, 9, 6, SHIRT_D);
        R(ctx, cx - 3, groundY - 1, 9, 1, SHIRT);
        R(ctx, cx + 1, groundY, 1, 4, pix.shade(SHIRT_D, -0.15)); // back seam
        pix.stroke(ctx, cx - 3, groundY - 2, 9, 8, OUT);
        // outstretched arms
        R(ctx, cx - 1, groundY - 3, 2, 3, SHIRT_D); R(ctx, cx - 1, groundY - 5, 2, 2, SKIN_D);
        R(ctx, cx + 3, groundY + 3, 2, 3, SHIRT_D);
        // head (back of skull, face-down) at far right
        R(ctx, cx + 5, groundY, 5, 5, HAIR);
        R(ctx, cx + 5, groundY, 5, 1, HAIR_L);
        pix.stroke(ctx, cx + 5, groundY - 1, 5, 7, OUT);
        // dropped vape rolled away
        drawVape(ctx, cx - 12, groundY + 5, 'side', false);
        // faint defeat ('x' eye not visible face-down) — small dust puffs
        P(ctx, cx + 10, groundY + 1, PAL.smokeD); P(ctx, cx + 11, groundY, PAL.smoke);
      }
    });
  });

  // =====================================================================
  //  REGISTER  PORTRAIT  (single 48x48 face/shoulders close-up for the HUD)
  // =====================================================================
  NH.Assets.register('player_portrait', function () {
    return NH.Assets.one(48, 48, function (ctx, w, h) {
      // subtle panel-ish backdrop vignette
      pix.vgrad(ctx, 0, 0, 48, 48, pix.shade(PAL.panel2, 0.05), PAL.panel);
      var cx = 24;
      // shoulders / chambray shirt
      pix.stroke(ctx, 8, 34, 32, 16, OUT);
      R(ctx, 9, 35, 30, 13, SHIRT);
      R(ctx, 9, 35, 30, 2, SHIRT_L);
      R(ctx, 9, 35, 4, 13, SHIRT_D); R(ctx, 35, 35, 4, 13, SHIRT_D);
      // collar + placket
      R(ctx, cx - 5, 35, 4, 4, SHIRT_D); R(ctx, cx + 1, 35, 4, 4, SHIRT_D);
      R(ctx, cx - 1, 38, 2, 10, SHIRT_D);
      P(ctx, cx, 40, VAPE_L); P(ctx, cx, 44, VAPE_L);
      // neck
      R(ctx, cx - 4, 31, 8, 5, SKIN); R(ctx, cx - 4, 31, 8, 1, SKIN_D);
      R(ctx, cx - 4, 35, 8, 1, SKIN_D);

      // ---- head (big) ----
      var hx = cx - 11, hy = 4;
      // hair
      R(ctx, hx + 2, hy, 18, 3, OUT);
      R(ctx, hx, hy + 1, 22, 6, HAIR);
      R(ctx, hx + 1, hy + 1, 20, 2, HAIR_L);
      R(ctx, hx, hy + 6, 2, 6, HAIR); R(ctx, hx + 20, hy + 6, 2, 6, HAIR); // sideburns
      // face
      R(ctx, hx + 2, hy + 6, 18, 16, SKIN);
      R(ctx, hx + 2, hy + 6, 2, 16, SKIN_D);  // left shade
      R(ctx, hx + 18, hy + 6, 2, 16, SKIN_D); // right shade
      R(ctx, hx + 4, hy + 6, 14, 2, SKIN_L);  // forehead light
      pix.stroke(ctx, hx + 1, hy + 5, 20, 18, OUT);
      // brows (weary, slightly raised inner)
      R(ctx, hx + 4, hy + 10, 6, 2, HAIR); R(ctx, hx + 12, hy + 10, 6, 2, HAIR);
      // eyes + tired bags
      R(ctx, hx + 5, hy + 12, 3, 2, '#f2f3f7'); P(ctx, hx + 6, hy + 13, OUT);
      R(ctx, hx + 13, hy + 12, 3, 2, '#f2f3f7'); P(ctx, hx + 14, hy + 13, OUT);
      R(ctx, hx + 5, hy + 14, 3, 1, SKIN_D); R(ctx, hx + 13, hy + 14, 3, 1, SKIN_D); // eye bags
      // nose
      R(ctx, hx + 10, hy + 13, 2, 4, SKIN_D); P(ctx, hx + 9, hy + 16, SKIN_D);
      // mouth (flat, weary) + stubble
      R(ctx, hx + 7, hy + 18, 8, 1, MOUTH);
      R(ctx, hx + 3, hy + 17, 16, 3, pix.shade(SKIN_D, -0.10)); // jaw stubble overlay (kept light)
      // re-draw mouth over stubble
      R(ctx, hx + 7, hy + 18, 8, 1, MOUTH);
      // a vape near the corner of the mouth (held up)
      drawVape(ctx, hx + 16, hy + 18, 'side', true);
      // small chrome glint
      P(ctx, hx + 6, hy + 12, '#ffffff'); P(ctx, hx + 14, hy + 12, '#ffffff');
    });
  });

  // =====================================================================
  //  REGISTER  EMOTES  (single 16x16 each)
  // =====================================================================
  NH.Assets.register('emote_excl', function () {
    return NH.Assets.one(16, 16, function (ctx) {
      // bold "!" in a little bubble
      var c = PAL.orange, cd = PAL.orangeD;
      // bubble
      pix.disc(ctx, 8, 7, 6, pix.shade(c, -0.55));
      pix.disc(ctx, 8, 6, 5, '#fff5e0');
      // exclamation
      R(ctx, 7, 2, 3, 6, c); R(ctx, 7, 2, 3, 1, PAL.orangeL);
      R(ctx, 7, 2, 1, 6, cd);
      R(ctx, 7, 9, 3, 2, c); R(ctx, 7, 9, 1, 2, cd);
      // tail
      R(ctx, 6, 12, 3, 2, '#fff5e0'); P(ctx, 6, 14, pix.shade(c, -0.55));
    });
  });

  NH.Assets.register('emote_quest', function () {
    return NH.Assets.one(16, 16, function (ctx) {
      var c = PAL.teal, cd = PAL.tealD;
      pix.disc(ctx, 8, 7, 6, pix.shade(c, -0.55));
      pix.disc(ctx, 8, 6, 5, '#eafffe');
      // "?" shape
      R(ctx, 5, 3, 5, 1, c); R(ctx, 5, 3, 1, 2, cd);
      R(ctx, 9, 3, 1, 3, c);
      R(ctx, 7, 5, 3, 1, c); R(ctx, 7, 6, 2, 2, c);   // hook into center
      R(ctx, 7, 9, 2, 2, c);                          // dot
      // tail
      R(ctx, 6, 12, 3, 2, '#eafffe'); P(ctx, 6, 14, pix.shade(c, -0.55));
    });
  });

  NH.Assets.register('emote_smoke', function () {
    return NH.Assets.one(16, 16, function (ctx) {
      // a small rising puff cloud
      var s = PAL.smoke, sd = PAL.smokeD, sl = pix.shade(PAL.smoke, 0.25);
      pix.disc(ctx, 6, 10, 3, sd);
      pix.disc(ctx, 10, 9, 4, s);
      pix.disc(ctx, 7, 7, 3, s);
      pix.disc(ctx, 11, 11, 3, sd);
      // highlights
      pix.disc(ctx, 9, 8, 2, sl);
      P(ctx, 7, 6, sl); P(ctx, 11, 8, sl);
      // a couple of trailing wisp pixels
      P(ctx, 4, 13, sd); P(ctx, 3, 14, sd);
    });
  });

})(window.NH = window.NH || {});
