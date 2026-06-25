// js/assets/sprites_enemies.js — enemy (32×32) and boss (64×64) sprite sheets.
// Agent 2. Pure pixel-art via NH.pix, anchored to NH.PAL. Self-registers on NH.
// Builders run once at boot (NH.Assets.build); never draws per-frame.
(function (NH) {
  'use strict';

  // Guard: if core isn't present yet, bail silently (no top-level throw).
  if (!NH || !NH.Assets || !NH.pix || !NH.PAL) return;

  var pix = NH.pix;
  var PAL = NH.PAL;
  var R = function (ctx, x, y, w, h, c) { pix.r(ctx, x, y, w, h, c); };
  var P = function (ctx, x, y, c) { pix.p(ctx, x, y, c); };
  var SH = pix.shade;

  // Extra material colors derived from the palette (kept local).
  var C = {
    brown: '#6b4a2e', brownD: '#4a3220', brownL: '#8a6440',   // tattered robe
    bone: '#d9cfb8', boneD: '#a89a7d',                        // skull / bone
    voidHood: '#13161f', voidHoodL: '#23283a',                // black hood
    cloak: '#171b27', cloakL: '#272d3e',                      // dark cloak
    bronze: '#7d6a34', bronzeL: '#a89048', bronzeD: '#544722',// armor
    armorGrn: '#5c7a3c', armorGrnL: '#7fa356', armorGrnD: '#3c5226', // greenish armor
    suit: '#15171f', suitL: '#262b39', pin: '#3a4258',        // pinstripe suit
    throne: '#5a4012', throneL: '#8a6420', throneD: '#3a2a0c', // dark-gold throne
    cigar: '#7a5a32', cigarL: '#9c7642',                      // cigar body
    ember: '#ff7a2a', emberL: '#ffd24a',                      // lit ember
    lung: '#b0263a', lungL: '#d24a5c', lungD: '#7a1626',      // diseased lungs
    pipe: '#cdb9a0', pipeD: '#9c8a72'                         // windpipe
  };

  // --- tiny helpers ---------------------------------------------------------
  // gentle vertical bob offset per frame (idle): 0,-1,0,1 style sway.
  function bob(i) { var t = [0, -1, -1, 0]; return t[i % 4]; }
  // walk leg/step phase (4f): subtle up/down hop + arm swing direction.
  function step(i) { return (i % 2) === 0 ? 0 : -1; }

  // Outline a silhouette region cheaply by drawing a 1px ink frame helper.
  function outlineCol(ctx, x, y, w, h, col) { pix.stroke(ctx, x, y, w, h, col); }

  // ==========================================================================
  // ENEMY: SMOKER — skeletal grim reaper, tattered brown hood, lit cigarette.
  // ==========================================================================
  function drawSmoker(ctx, i, w, h, walking) {
    var oy = walking ? step(i) : bob(i);
    var lean = walking ? ((i % 2) ? 1 : 0) : 0;
    // Robe body (tattered brown), wide at base.
    R(ctx, 9 + lean, 13 + oy, 14, 16, C.brownD);
    R(ctx, 10 + lean, 13 + oy, 12, 15, C.brown);
    R(ctx, 11 + lean, 14 + oy, 4, 13, C.brownL);   // lit fold highlight
    // Tattered hem (jagged bottom).
    R(ctx, 9 + lean, 28 + oy, 2, 2, PAL.ink);
    R(ctx, 13 + lean, 28 + oy, 2, 3, C.brownD);
    R(ctx, 17 + lean, 28 + oy, 2, 2, PAL.ink);
    R(ctx, 20 + lean, 28 + oy, 2, 3, C.brownD);
    // Hood up over the skull.
    R(ctx, 9 + lean, 4 + oy, 14, 11, C.brownD);
    R(ctx, 10 + lean, 5 + oy, 12, 9, C.brown);
    R(ctx, 10 + lean, 4 + oy, 3, 8, C.brownL);     // hood lit edge
    // Hood opening (dark) + bony skull face.
    R(ctx, 12 + lean, 7 + oy, 8, 7, PAL.ink);
    R(ctx, 13 + lean, 7 + oy, 6, 6, C.bone);
    R(ctx, 13 + lean, 12 + oy, 6, 1, C.boneD);     // jaw shade
    // Eye sockets (hollow) + nasal.
    P(ctx, 14 + lean, 9 + oy, PAL.ink);
    P(ctx, 17 + lean, 9 + oy, PAL.ink);
    P(ctx, 15 + lean, 11 + oy, C.boneD);
    P(ctx, 16 + lean, 11 + oy, C.boneD);
    // Skeletal arm reaching out holding cigarette.
    R(ctx, 21 + lean, 15 + oy, 5, 2, C.brown);     // sleeve
    R(ctx, 25 + lean, 16 + oy, 2, 2, C.bone);      // bony hand
    // Cigarette (white) with orange ember + ash.
    R(ctx, 27 + lean, 16 + oy, 3, 1, C.bone);      // cig body
    P(ctx, 30 + lean, 16 + oy, C.ember);           // ember
    P(ctx, 31 + lean, 16 + oy, C.emberL);          // hot tip glow
    // Smoke wisps rising from the ember.
    P(ctx, 30 + lean, 14 + oy, PAL.smokeD);
    P(ctx, 29 + lean, 12 + oy + (i % 2), PAL.smoke);
    P(ctx, 30 + lean, 10 + oy, SH(PAL.smoke, 0.2));
    P(ctx, 28 + lean, 8 + oy + (i % 2), PAL.smokeD);
    // Outline silhouette.
    outlineCol(ctx, 9 + lean, 4 + oy, 14, 11, PAL.ink);
    outlineCol(ctx, 9 + lean, 13 + oy, 14, 15, PAL.ink);
  }

  // ==========================================================================
  // ENEMY: VAPE FIEND — faceless black-hooded wraith, vape, pale vapor.
  // ==========================================================================
  function drawVapeFiend(ctx, i, w, h, walking) {
    var oy = walking ? step(i) : bob(i);
    var sway = walking ? ((i % 2) ? -1 : 1) : (bob(i) === 0 ? 0 : -1);
    // Flowing cloak body, slightly wider/tattered.
    R(ctx, 8 + sway, 12 + oy, 16, 18, C.cloak);
    R(ctx, 9 + sway, 12 + oy, 14, 17, C.cloakL);
    R(ctx, 9 + sway, 13 + oy, 3, 15, SH(C.cloakL, 0.18)); // cloth highlight
    // Wispy flowing cloak tails at the bottom.
    R(ctx, 8 + sway, 29 + oy, 2, 2, C.cloak);
    R(ctx, 12 + sway, 30 + oy, 2, 1, C.cloak);
    R(ctx, 16 + sway, 29 + oy, 2, 2, C.cloak);
    R(ctx, 20 + sway, 30 + oy, 2, 1, C.cloak);
    // Pointed hood up.
    R(ctx, 10 + sway, 3 + oy, 12, 11, C.cloak);
    R(ctx, 11 + sway, 4 + oy, 10, 10, C.cloakL);
    P(ctx, 15 + sway, 2 + oy, C.cloak);            // hood peak
    P(ctx, 16 + sway, 2 + oy, C.cloak);
    // Empty void hood opening.
    R(ctx, 12 + sway, 6 + oy, 8, 8, PAL.ink);
    R(ctx, 13 + sway, 7 + oy, 6, 6, '#05070b');
    // Two faint eye glints in the void.
    P(ctx, 14 + sway, 9 + oy, PAL.teal);
    P(ctx, 17 + sway, 9 + oy, PAL.teal);
    P(ctx, 14 + sway, 10 + oy, SH(PAL.tealD, -0.2));
    P(ctx, 17 + sway, 10 + oy, SH(PAL.tealD, -0.2));
    // Cloak arm clutching a vape (dark device with teal tank + lit tip).
    R(ctx, 20 + sway, 16 + oy, 4, 3, C.cloakL);    // sleeve/hand
    R(ctx, 23 + sway, 15 + oy, 2, 5, '#2a2f3c');   // vape mod body
    R(ctx, 23 + sway, 14 + oy, 2, 2, PAL.tealD);   // tank glass
    P(ctx, 24 + sway, 13 + oy, PAL.tealL);         // mouthpiece glow
    // Pale exhaled vapor cloud drifting from the mouthpiece.
    var vx = 25 + sway + (i % 2);
    R(ctx, vx, 11 + oy, 3, 2, SH(PAL.smoke, 0.1));
    R(ctx, vx + 2, 9 + oy - (i % 2), 3, 2, PAL.smoke);
    P(ctx, vx + 4, 8 + oy, PAL.smokeD);
    P(ctx, vx + 1, 13 + oy, PAL.smokeD);
    // Outline silhouette.
    outlineCol(ctx, 10 + sway, 3 + oy, 12, 11, PAL.ink);
    outlineCol(ctx, 8 + sway, 12 + oy, 16, 18, PAL.ink);
  }

  // ==========================================================================
  // ENEMY: SNUS GUARD — greenish-bronze armored brute, horned helm, SNUS shield.
  // ==========================================================================
  function drawSnusGuard(ctx, i, w, h, walking) {
    var oy = walking ? step(i) : (bob(i) === 0 ? 0 : -1); // slow, heavy
    // Stocky legs/boots.
    R(ctx, 9, 26 + oy, 5, 5, C.bronzeD);
    R(ctx, 18, 26 + oy, 5, 5, C.bronzeD);
    R(ctx, 9, 30 + oy, 5, 1, PAL.ink);
    R(ctx, 18, 30 + oy, 5, 1, PAL.ink);
    // Bulky armored torso (greenish-bronze).
    R(ctx, 7, 13 + oy, 18, 14, C.armorGrnD);
    R(ctx, 8, 13 + oy, 16, 13, C.armorGrn);
    R(ctx, 8, 14 + oy, 14, 4, C.armorGrnL);        // chest plate sheen
    R(ctx, 10, 19 + oy, 11, 1, C.bronzeD);         // belt
    R(ctx, 8, 18 + oy, 16, 1, C.bronze);           // plate seam
    // Pauldrons (shoulder plates).
    R(ctx, 6, 13 + oy, 4, 4, C.bronzeL);
    R(ctx, 22, 13 + oy, 4, 4, C.bronzeL);
    R(ctx, 6, 13 + oy, 4, 1, SH(C.bronzeL, 0.3));
    // Round horned helmet.
    R(ctx, 9, 5 + oy, 14, 9, C.bronzeD);
    pix.disc(ctx, 16, 9 + oy, 6, C.bronze);
    R(ctx, 10, 5 + oy, 12, 4, C.bronzeL);          // helm dome sheen
    // Horns.
    R(ctx, 7, 4 + oy, 2, 4, C.bone); P(ctx, 6, 3 + oy, C.boneD);
    R(ctx, 23, 4 + oy, 2, 4, C.bone); P(ctx, 25, 3 + oy, C.boneD);
    // Helm visor slit + glowing eyes.
    R(ctx, 11, 9 + oy, 10, 2, PAL.ink);
    P(ctx, 13, 9 + oy, PAL.green);
    P(ctx, 18, 9 + oy, PAL.green);
    // Big round SNUS shield on the left arm (PAL.blue tin label).
    pix.disc(ctx, 7, 20 + oy, 7, C.bronzeD);
    pix.disc(ctx, 7, 20 + oy, 6, C.bronzeL);
    pix.disc(ctx, 7, 20 + oy, 4, PAL.blueD);       // tin label ring
    pix.disc(ctx, 7, 20 + oy, 3, PAL.blue);
    // "SNUS" text suggestion (tiny light marks on the blue label).
    P(ctx, 5, 20 + oy, PAL.text);
    P(ctx, 6, 20 + oy, PAL.text);
    P(ctx, 8, 20 + oy, PAL.text);
    P(ctx, 9, 20 + oy, PAL.text);
    P(ctx, 7, 18 + oy, SH(PAL.blue, 0.4));         // label sheen
    // Outline silhouette.
    outlineCol(ctx, 7, 5 + oy, 18, 9, PAL.ink);
    outlineCol(ctx, 7, 13 + oy, 18, 14, PAL.ink);
  }

  // ==========================================================================
  // ENEMY: NIC-SALT WRAITH — translucent glowing cyan ghost, flame body, bottle.
  // ==========================================================================
  function drawNicSaltWraith(ctx, i, w, h, walking) {
    var oy = walking ? step(i) : bob(i);
    var flick = (i % 2) ? 1 : 0;                   // ethereal flicker
    var dark = SH(PAL.tealD, -0.45);               // dark spectral base
    var glow = PAL.cyanGhost, mid = PAL.teal, hi = PAL.tealL;
    // Ethereal flame-like lower body (tapering wisps, no legs).
    R(ctx, 12, 22 + oy, 8, 6, dark);
    R(ctx, 13, 22 + oy, 6, 6, mid);
    R(ctx, 11 + flick, 27 + oy, 2, 3, mid);        // flame tongue L
    R(ctx, 15, 28 + oy, 2, 3, glow);               // flame tongue M
    R(ctx, 19 - flick, 27 + oy, 2, 3, mid);        // flame tongue R
    P(ctx, 14, 30 + oy, hi);
    P(ctx, 17, 30 + oy, hi);
    // Spectral torso (semi-transparent: dark core, bright edges).
    R(ctx, 10, 12 + oy, 12, 12, dark);
    R(ctx, 11, 12 + oy, 10, 11, mid);
    R(ctx, 11, 12 + oy, 3, 11, glow);              // glowing lit edge
    R(ctx, 18, 13 + oy, 2, 10, SH(mid, -0.15));    // shaded far edge
    // Ghostly head/cowl.
    R(ctx, 11, 5 + oy, 10, 9, dark);
    R(ctx, 12, 5 + oy, 8, 8, mid);
    R(ctx, 12, 5 + oy, 3, 8, glow);
    // Glowing eyes.
    R(ctx, 13, 8 + oy, 2, 2, hi);
    R(ctx, 17, 8 + oy, 2, 2, hi);
    P(ctx, 13, 8 + oy, PAL.text);
    P(ctx, 17, 8 + oy, PAL.text);
    // Wispy arm holding a tiny blue nic-salt juice bottle.
    R(ctx, 19, 16 + oy, 4, 2, mid);                // arm wisp
    R(ctx, 22, 15 + oy, 2, 4, PAL.blueD);          // bottle body
    R(ctx, 22, 15 + oy, 2, 1, mid);                // bottle highlight
    P(ctx, 22, 14 + oy, PAL.blue);                 // dropper cap
    P(ctx, 23, 16 + oy, PAL.blue);                 // liquid glint
    // Drifting glow specks (spectral aura).
    P(ctx, 9 + flick, 10 + oy, glow);
    P(ctx, 22, 22 + oy - flick, glow);
    P(ctx, 10, 26 + oy, hi);
    // Soft outline (lighter than ink so it reads translucent).
    outlineCol(ctx, 10, 5 + oy, 12, 9, dark);
    outlineCol(ctx, 10, 12 + oy, 12, 12, dark);
  }

  // ==========================================================================
  // BOSS: TOBACCO TYRANT — fat cigar mob boss in black pinstripe suit, throne.
  // ==========================================================================
  function drawTobaccoTyrant(ctx, i, w, h) {
    var oy = bob(i);                               // subtle breathing
    var puff = i % 4;                              // smoke phase
    // ---- Ornate dark-gold throne behind him ----
    R(ctx, 8, 6, 48, 54, C.throneD);               // throne back slab
    R(ctx, 10, 8, 44, 50, C.throne);
    R(ctx, 11, 8, 42, 3, C.throneL);               // top sheen
    // Throne crest (pointed top with gold knobs).
    R(ctx, 26, 2, 12, 5, C.throne);
    R(ctx, 28, 1, 8, 3, C.throneL);
    pix.disc(ctx, 12, 9, 3, C.throneL);            // corner finials
    pix.disc(ctx, 52, 9, 3, C.throneL);
    R(ctx, 6, 24, 4, 30, C.throneD);               // armrest posts
    R(ctx, 54, 24, 4, 30, C.throneD);
    R(ctx, 8, 38, 8, 5, C.throneL);                // armrests
    R(ctx, 48, 38, 8, 5, C.throneL);
    // Decorative inlay lines.
    R(ctx, 14, 14, 36, 1, C.throneD);
    R(ctx, 14, 50, 36, 1, C.throneD);
    // ---- Body: fat boss in black pinstripe suit ----
    // Big seated torso/belly.
    R(ctx, 16, 28 + oy, 32, 30, C.suit);
    R(ctx, 17, 29 + oy, 30, 28, C.suitL);
    pix.disc(ctx, 32, 44 + oy, 14, C.suit);        // round belly
    pix.disc(ctx, 32, 44 + oy, 13, C.suitL);
    // Pinstripes on the suit.
    R(ctx, 21, 30 + oy, 1, 26, C.pin);
    R(ctx, 27, 30 + oy, 1, 28, C.pin);
    R(ctx, 33, 30 + oy, 1, 28, C.pin);
    R(ctx, 39, 30 + oy, 1, 26, C.pin);
    R(ctx, 44, 32 + oy, 1, 22, C.pin);
    // Open jacket V + white shirt + red tie.
    R(ctx, 28, 30 + oy, 8, 16, '#cdd3dd');         // shirt front
    R(ctx, 31, 30 + oy, 2, 18, PAL.red);           // tie
    R(ctx, 30, 47 + oy, 4, 2, PAL.redD);           // tie knot/base
    R(ctx, 25, 29 + oy, 4, 18, C.suit);            // left lapel
    R(ctx, 35, 29 + oy, 4, 18, C.suit);            // right lapel
    // Fat arms resting on armrests.
    R(ctx, 12, 36 + oy, 8, 14, C.suit);
    R(ctx, 13, 37 + oy, 6, 12, C.suitL);
    R(ctx, 44, 36 + oy, 8, 14, C.suit);
    R(ctx, 45, 37 + oy, 6, 12, C.suitL);
    pix.disc(ctx, 16, 50 + oy, 3, PAL.skin);       // left hand
    pix.disc(ctx, 48, 50 + oy, 3, PAL.skin);       // right hand
    // ---- Jowly, red-faced, balding head ----
    pix.disc(ctx, 32, 19 + oy, 11, PAL.skinD);     // head base/shadow
    pix.disc(ctx, 32, 19 + oy, 10, '#cf8a6a');     // ruddy red face
    R(ctx, 24, 20 + oy, 16, 6, '#d4906f');         // jowls
    pix.disc(ctx, 26, 24 + oy, 3, '#c47a5c');      // jowl shade L
    pix.disc(ctx, 38, 24 + oy, 3, '#c47a5c');      // jowl shade R
    // Bald pate with side hair.
    R(ctx, 23, 9 + oy, 18, 6, PAL.skinD);          // scalp skin
    pix.disc(ctx, 32, 12 + oy, 9, '#cf8a6a');
    R(ctx, 22, 13 + oy, 4, 8, PAL.hair);           // side hair L
    R(ctx, 38, 13 + oy, 4, 8, PAL.hair);           // side hair R
    R(ctx, 23, 12 + oy, 18, 2, SH('#cf8a6a', 0.25)); // forehead sheen
    // Heavy brow, angry eyes, frown.
    R(ctx, 26, 16 + oy, 4, 1, PAL.hair);
    R(ctx, 34, 16 + oy, 4, 1, PAL.hair);
    P(ctx, 28, 18 + oy, PAL.ink);
    P(ctx, 36, 18 + oy, PAL.ink);
    R(ctx, 29, 23 + oy, 6, 1, '#8a4a38');          // frown mouth
    // ---- Thick cigar with ember + smoke ----
    R(ctx, 36, 23 + oy, 8, 2, C.cigar);            // cigar body
    R(ctx, 36, 23 + oy, 8, 1, C.cigarL);
    P(ctx, 44, 23 + oy, C.ember);                  // ember
    P(ctx, 45, 23 + oy, C.emberL);
    // Cigar smoke billowing.
    P(ctx, 46, 20 + oy, PAL.smokeD);
    R(ctx, 45 + puff, 17 + oy, 2, 2, PAL.smoke);
    R(ctx, 47 - (puff % 2), 13 + oy, 3, 2, SH(PAL.smoke, 0.15));
    P(ctx, 49, 10 + oy, PAL.smokeD);
    // Outline the figure for a strong silhouette.
    outlineCol(ctx, 16, 28 + oy, 32, 30, PAL.ink);
    outlineCol(ctx, 22, 9 + oy, 20, 18, PAL.ink);
  }

  // ==========================================================================
  // BOSS: CLOUD KING — giant vapor humanoid, gold crown, glowing blue eyes,
  // vape mod fused into the body. Roiling cloud form.
  // ==========================================================================
  function drawCloudKing(ctx, i, w, h) {
    var roll = i % 4;
    var oy = bob(i);
    var sm = PAL.smoke, smD = PAL.smokeD, smL = SH(PAL.smoke, 0.25);
    var smDD = SH(PAL.smokeD, -0.2);
    // Helper to blob a billow at x,y with radius.
    function billow(cx, cy, rad, c1, c2) {
      pix.disc(ctx, cx, cy, rad, c1);
      pix.disc(ctx, cx - 1, cy - 1, Math.max(1, rad - 2), c2);
    }
    // ---- Roiling cloud body (large, fills most of frame) ----
    // Lower mass.
    billow(22, 48 + oy, 11, smD, sm);
    billow(40, 50 + oy, 12, smD, sm);
    billow(32, 52 + oy, 13, smDD, smD);
    billow(14, 44 + oy, 7, smDD, smD);
    billow(50, 44 + oy, 7, smDD, smD);
    // Mid torso billows.
    billow(26, 34 + oy + (roll % 2), 9, smD, sm);
    billow(40, 34 + oy + ((roll + 1) % 2), 9, smD, sm);
    billow(32, 30 + oy, 10, sm, smL);
    // Shoulders.
    billow(16, 30 + oy, 6, smD, sm);
    billow(48, 30 + oy, 6, smD, sm);
    // Wispy edge puffs (animate outward).
    pix.disc(ctx, 10 - (roll % 2), 36 + oy, 3, smD);
    pix.disc(ctx, 54 + (roll % 2), 36 + oy, 3, smD);
    pix.disc(ctx, 8, 50 + oy + (roll % 2), 2, smDD);
    pix.disc(ctx, 56, 50 + oy - (roll % 2), 2, smDD);
    // ---- Head (cloud) with angry glowing blue eyes ----
    billow(32, 18 + oy, 10, sm, smL);
    pix.disc(ctx, 32, 18 + oy, 8, smL);
    // Angry brow (smoke shadow) + glowing blue eyes.
    R(ctx, 25, 15 + oy, 6, 2, smD);                // angled brow L
    R(ctx, 33, 15 + oy, 6, 2, smD);                // angled brow R
    R(ctx, 26, 17 + oy, 4, 3, PAL.blueD);          // eye socket L
    R(ctx, 34, 17 + oy, 4, 3, PAL.blueD);          // eye socket R
    R(ctx, 27, 18 + oy, 2, 2, PAL.blue);
    R(ctx, 35, 18 + oy, 2, 2, PAL.blue);
    P(ctx, 27, 18 + oy, '#bfe4ff');                // eye glint
    P(ctx, 35, 18 + oy, '#bfe4ff');
    // Open roaring mouth (dark vapor) exhaling.
    R(ctx, 29, 23 + oy, 6, 3, smDD);
    R(ctx, 30, 24 + oy, 4, 2, PAL.ink);
    // ---- Gold crown floating above the head ----
    R(ctx, 24, 5 + oy, 16, 4, PAL.goldD);
    R(ctx, 24, 6 + oy, 16, 3, PAL.gold);
    // Crown points.
    R(ctx, 24, 2 + oy, 2, 4, PAL.gold);
    R(ctx, 31, 1 + oy, 2, 5, PAL.gold);
    R(ctx, 38, 2 + oy, 2, 4, PAL.gold);
    P(ctx, 25, 1 + oy, SH(PAL.gold, 0.4));
    P(ctx, 32, 0 + oy, SH(PAL.gold, 0.4));
    P(ctx, 39, 1 + oy, SH(PAL.gold, 0.4));
    // Crown jewels.
    P(ctx, 28, 7 + oy, PAL.red);
    P(ctx, 32, 7 + oy, PAL.teal);
    P(ctx, 36, 7 + oy, PAL.blue);
    // ---- Large vape mod fused into the chest/body ----
    R(ctx, 27, 36 + oy, 10, 16, '#2a2f3c');        // mod body
    R(ctx, 28, 37 + oy, 8, 14, '#3a4150');
    R(ctx, 28, 37 + oy, 2, 14, '#4a5366');         // device sheen
    R(ctx, 29, 33 + oy, 6, 4, PAL.tealD);          // glowing tank
    R(ctx, 30, 33 + oy, 4, 3, PAL.teal);
    P(ctx, 31, 32 + oy, PAL.tealL);                // mouthpiece
    R(ctx, 30, 41 + oy, 4, 2, PAL.teal);           // fire button glow
    // Mod screen.
    R(ctx, 30, 45 + oy, 4, 3, PAL.ink);
    P(ctx, 31, 46 + oy, PAL.tealL);
    // Soft outline on the silhouette extremes.
    outlineCol(ctx, 24, 5 + oy, 16, 4, SH(PAL.goldD, -0.2));
  }

  // ==========================================================================
  // BOSS: LUNGS OF ADDICTION — grotesque diseased dark-red lungs monster,
  // veined, pale bronchial windpipe, bronchial-tube tentacle limbs. Body-horror.
  // ==========================================================================
  function drawLungs(ctx, i, w, h) {
    var oy = bob(i);
    var breathe = (i % 2) ? 1 : 0;                 // lungs inflate
    var lung = C.lung, lungL = C.lungL, lungD = C.lungD;
    var necro = '#5c2a2e';                         // necrotic dark patch
    // ---- Pale bronchial windpipe (trachea) down the centre ----
    R(ctx, 29, 6, 6, 14, C.pipeD);
    R(ctx, 30, 6, 4, 14, C.pipe);
    // Tracheal ring segments.
    for (var ry = 8; ry < 19; ry += 3) { R(ctx, 29, ry, 6, 1, C.pipeD); }
    // Larynx top knob.
    pix.disc(ctx, 32, 6, 4, C.pipe);
    P(ctx, 31, 5, SH(C.pipe, 0.3));
    // Carina split where it enters the lungs.
    R(ctx, 26, 18, 4, 2, C.pipeD);
    R(ctx, 34, 18, 4, 2, C.pipeD);
    // ---- Left lung lobe (bulging, breathing) ----
    pix.disc(ctx, 19, 38 + oy, 13 + breathe, lungD);
    pix.disc(ctx, 20, 38 + oy, 12, lung);
    pix.disc(ctx, 18, 34 + oy, 8, lungL);          // upper lobe sheen
    // Wet highlight on left lung.
    pix.disc(ctx, 16, 32 + oy, 4, SH(lungL, 0.2));
    // ---- Right lung lobe ----
    pix.disc(ctx, 45, 38 + oy, 13 + breathe, lungD);
    pix.disc(ctx, 44, 38 + oy, 12, lung);
    pix.disc(ctx, 46, 34 + oy, 8, lungL);
    pix.disc(ctx, 48, 32 + oy, 4, SH(lungL, 0.2));
    // Connect lobes to the windpipe with bronchi.
    R(ctx, 24, 20, 6, 6, lungD);
    R(ctx, 34, 20, 6, 6, lungD);
    R(ctx, 25, 20, 4, 5, lung);
    R(ctx, 35, 20, 4, 5, lung);
    // ---- Diseased detail: dark necrotic tar patches ----
    pix.disc(ctx, 14, 42 + oy, 3, necro);
    pix.disc(ctx, 22, 46 + oy, 2, necro);
    pix.disc(ctx, 50, 42 + oy, 3, necro);
    pix.disc(ctx, 42, 47 + oy, 2, necro);
    pix.disc(ctx, 19, 40 + oy, 1, PAL.ink);        // tar spots
    pix.disc(ctx, 46, 41 + oy, 1, PAL.ink);
    // ---- Veining (darker red lines snaking over the lobes) ----
    R(ctx, 18, 30 + oy, 1, 10, lungD);
    R(ctx, 18, 36 + oy, 4, 1, lungD);
    R(ctx, 14, 38 + oy, 5, 1, lungD);
    R(ctx, 46, 30 + oy, 1, 10, lungD);
    R(ctx, 43, 36 + oy, 4, 1, lungD);
    R(ctx, 46, 38 + oy, 5, 1, lungD);
    // ---- Glowing sickly eyes set in the lobes (monstrous face) ----
    R(ctx, 16, 36 + oy, 3, 3, PAL.ink);
    R(ctx, 45, 36 + oy, 3, 3, PAL.ink);
    P(ctx, 17, 37 + oy, PAL.green);                // sickly glow
    P(ctx, 46, 37 + oy, PAL.green);
    P(ctx, 17, 37 + oy, SH(PAL.green, 0.5));
    // Gaping toxic maw between the lobes.
    R(ctx, 28, 42 + oy, 8, 6, necro);
    R(ctx, 29, 43 + oy, 6, 5, PAL.ink);
    R(ctx, 30, 44 + oy, 4, 1, PAL.red);            // inner throat
    // Drool / toxic drip.
    P(ctx, 31, 49 + oy, PAL.green);
    P(ctx, 33, 50 + oy + breathe, PAL.green);
    // ---- Bronchial-tube tentacle limbs writhing out the sides/bottom ----
    var t = (i % 4);
    // Left tentacle.
    R(ctx, 6, 44, 4, 3, lungD);
    R(ctx, 4, 47 + (t % 2), 3, 3, lung);
    R(ctx, 2, 50, 3, 3, lungD);
    P(ctx, 1, 52 + (t % 2), C.pipe);               // suction tip
    // Right tentacle.
    R(ctx, 54, 44, 4, 3, lungD);
    R(ctx, 57, 47 + ((t + 1) % 2), 3, 3, lung);
    R(ctx, 59, 50, 3, 3, lungD);
    P(ctx, 62, 52 + ((t + 1) % 2), C.pipe);
    // Bottom tentacles.
    R(ctx, 22, 52 + oy, 3, 6, lungD);
    R(ctx, 22, 56, 3, 4 + (t % 2), lung);
    R(ctx, 39, 52 + oy, 3, 6, lungD);
    R(ctx, 39, 56, 3, 4 + ((t + 1) % 2), lung);
    // Outline the main mass.
    outlineCol(ctx, 7, 24, 50, 32, PAL.ink);
  }

  // ==========================================================================
  // REGISTER ALL SHEETS
  // ==========================================================================
  // Enemies: 32×32, 4 frames each.
  function regEnemy(name, fn, walking) {
    NH.Assets.register(name, function () {
      return NH.Assets.sheet(32, 32, 4, function (ctx, i, fw, fh) {
        fn(ctx, i, fw, fh, walking);
      });
    });
  }

  regEnemy('enemy_smoker_idle', drawSmoker, false);
  regEnemy('enemy_smoker_walk', drawSmoker, true);
  regEnemy('enemy_vapefiend_idle', drawVapeFiend, false);
  regEnemy('enemy_vapefiend_walk', drawVapeFiend, true);
  regEnemy('enemy_snusguard_idle', drawSnusGuard, false);
  regEnemy('enemy_snusguard_walk', drawSnusGuard, true);
  regEnemy('enemy_nicsaltwraith_idle', drawNicSaltWraith, false);
  regEnemy('enemy_nicsaltwraith_walk', drawNicSaltWraith, true);

  // Bosses: 64×64, 4 idle frames.
  function regBoss(name, fn, frames) {
    NH.Assets.register(name, function () {
      return NH.Assets.sheet(64, 64, frames || 4, function (ctx, i, fw, fh) {
        fn(ctx, i, fw, fh);
      });
    });
  }

  regBoss('boss_tobacco_tyrant_idle', drawTobaccoTyrant, 4);
  regBoss('boss_cloud_king_idle', drawCloudKing, 4);
  regBoss('boss_lungs_idle', drawLungs, 4);

})(window.NH = window.NH || {});
