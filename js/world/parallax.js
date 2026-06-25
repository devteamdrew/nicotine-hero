// js/world/parallax.js — procedural scrolling parallax backgrounds (NH.Parallax).
// NH.Parallax.create(theme) -> { update(dt, scrollX), render(ctx, scrollX) }
// Themes: 'city' (smoggy ruined skyline), 'dungeon' (receding stone corridor),
// 'neon' (VAPE/SNUS neon alley), 'ruins' (moonlit overgrown). Cheap shapes/gradients,
// each layer is a function of scrollX (tiled horizontally). Fills the whole VIEW.
(function (NH) {
  'use strict';

  const PAL = NH.PAL || {};
  const VW = NH.VIEW_W || 640;
  const VH = NH.VIEW_H || 360;
  const r = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w | 0, h | 0); };
  const TAU = Math.PI * 2;

  // Deterministic pseudo-random keyed on an integer (so layers are stable per call).
  function hash(n) {
    let t = (n * 2654435761) >>> 0;
    t ^= t >>> 15; t = Math.imul(t, 0x85ebca6b) >>> 0; t ^= t >>> 13;
    return (t >>> 0) / 4294967296;
  }

  // Vertical gradient fill helper.
  function vgrad(ctx, x, y, w, h, c0, c1) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, c0); g.addColorStop(1, c1);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  }

  // ---- a single horizontally-tiled silhouette band drawn by a per-segment fn ----
  // drawSeg(segIndex, baseX) draws one tile worth of shapes (the painter closes over ctx).
  // segIndex is a stable integer per repeating slot (used to seed per-segment randomness),
  // baseX is the screen-space left edge of that segment. Covers the whole view + 1 margin.
  function tiled(ctx, scroll, speed, tileW, drawSeg) {
    const shift = scroll * speed;
    // index of the segment whose left edge is just left of x=0
    const firstSeg = Math.floor(shift / tileW);
    const count = Math.ceil(VW / tileW) + 2;
    for (let k = -1; k < count; k++) {
      const seg = firstSeg + k;
      const baseX = seg * tileW - shift;
      drawSeg(seg, baseX);
    }
  }

  // =====================================================================
  //  THEME PAINTERS
  // =====================================================================

  // ---- 'city' : smoggy brown post-apocalyptic ruined skyline ----
  function cityRender(ctx, scroll) {
    // Smoggy sky.
    vgrad(ctx, 0, 0, VW, VH, '#4a3a2c', '#6b5036');
    // Hazy sun glow.
    const g = ctx.createRadialGradient(VW * 0.72, VH * 0.30, 8, VW * 0.72, VH * 0.30, 150);
    g.addColorStop(0, 'rgba(240,200,140,0.55)');
    g.addColorStop(1, 'rgba(240,200,140,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);

    // Far haze layer — low rolling smog bumps (very slow).
    tiled(ctx, scroll, 0.06, 200, (cx, bx) => {
      const h = 40 + hash(cx * 7 + 1) * 30;
      ctx.fillStyle = 'rgba(90,70,55,0.55)';
      ctx.beginPath();
      ctx.moveTo(bx, VH * 0.62);
      for (let i = 0; i <= 4; i++) {
        const px = bx + (i / 4) * 200;
        const py = VH * 0.62 - (Math.sin(i * 1.3 + cx) * 0.5 + 0.5) * h;
        ctx.lineTo(px, py);
      }
      ctx.lineTo(bx + 200, VH); ctx.lineTo(bx, VH); ctx.closePath(); ctx.fill();
    });

    // Mid skyline silhouettes — ruined towers (medium).
    tiled(ctx, scroll, 0.22, 96, (cx, bx) => {
      const rnd = hash(cx * 13 + 3);
      const w = 30 + rnd * 40;
      const h = 70 + hash(cx * 17 + 5) * 120;
      const top = VH * 0.72 - h;
      r(ctx, bx + 8, top, w, h + 8, '#2f2118');
      // jagged broken roofline
      ctx.fillStyle = '#241a12';
      const teeth = 3 + ((cx % 3));
      for (let t = 0; t < teeth; t++) {
        if (hash(cx * 31 + t) > 0.5) r(ctx, bx + 8 + (t / teeth) * w, top - 4, (w / teeth) * 0.7, 6, '#241a12');
      }
      // lit windows
      for (let wy = top + 8; wy < VH * 0.72; wy += 12) {
        for (let wx = bx + 12; wx < bx + 8 + w - 4; wx += 9) {
          if (hash(wx * 3 + wy * 5 + cx) > 0.72) r(ctx, wx, wy, 3, 4, 'rgba(240,180,90,0.45)');
        }
      }
    });

    // Near rubble — broken foreground chunks (fast).
    tiled(ctx, scroll, 0.5, 120, (cx, bx) => {
      const baseY = VH * 0.80;
      r(ctx, bx, baseY, 120, VH - baseY, '#1c130c');
      // chunky rubble lumps
      for (let k = 0; k < 4; k++) {
        const rx = bx + 6 + k * 28 + hash(cx * 9 + k) * 10;
        const rh = 14 + hash(cx * 5 + k * 3) * 26;
        const rw = 18 + hash(cx * 11 + k) * 16;
        r(ctx, rx, baseY - rh, rw, rh, '#251a11');
        r(ctx, rx, baseY - rh, rw, 3, '#3a2a1a');
      }
    });
    // ground line
    r(ctx, 0, VH * 0.80 - 1, VW, 2, '#0e0a06');
  }

  // ---- 'dungeon' : dark stone corridor receding into the distance ----
  function dungeonRender(ctx, scroll) {
    // Dark backdrop with a faint vanishing-point glow.
    vgrad(ctx, 0, 0, VW, VH, '#0c0f15', '#161b24');
    const cxp = VW / 2, cyp = VH * 0.5;
    const g = ctx.createRadialGradient(cxp, cyp, 4, cxp, cyp, 110);
    g.addColorStop(0, 'rgba(70,90,120,0.30)');
    g.addColorStop(1, 'rgba(70,90,120,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);

    // Receding floor & ceiling perspective lines toward the vanishing point.
    ctx.strokeStyle = 'rgba(120,135,160,0.10)'; ctx.lineWidth = 1;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cxp + i * 110, 0); ctx.lineTo(cxp + i * 16, cyp); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cxp + i * 110, VH); ctx.lineTo(cxp + i * 16, cyp); ctx.stroke();
    }

    // Arches/pillars: several depth rings getting smaller toward center, sliding sideways.
    const PAL_stone = PAL.stone || '#565d69';
    const PAL_stoneD = PAL.stoneD || '#363c46';
    const PAL_stoneL = PAL.stoneL || '#7e8794';
    const rings = 6;
    for (let d = rings; d >= 1; d--) {
      const t = d / rings;                 // 1 = nearest, ~0 = far
      const halfW = NH.lerp ? NH.lerp(20, VW * 0.55, t) : (20 + (VW * 0.55 - 20) * t);
      const halfH = (VH * 0.5) * t;
      const archTop = cyp - halfH;
      const archBot = cyp + halfH;
      const shade = 0.30 + 0.55 * t;
      const slide = (scroll * (0.08 + t * 0.18)) % 40 - 20; // subtle horizontal drift
      const lx = cxp - halfW + slide;
      const rx = cxp + halfW + slide;
      const pw = 8 + 16 * t;
      // pillars
      r(ctx, lx - pw, archTop, pw, archBot - archTop, NH.pix ? NH.pix.shade(PAL_stoneD, -(1 - shade) * 0.5) : PAL_stoneD);
      r(ctx, rx, archTop, pw, archBot - archTop, NH.pix ? NH.pix.shade(PAL_stoneD, -(1 - shade) * 0.5) : PAL_stoneD);
      // lit inner edge
      r(ctx, lx - 2, archTop, 2, archBot - archTop, 'rgba(150,165,190,' + (shade * 0.5).toFixed(2) + ')');
      // arch lintel (top beam)
      r(ctx, lx - pw, archTop - 6 * t, (rx + pw) - (lx - pw), 6 * t + 5, NH.pix ? NH.pix.shade(PAL_stone, -(1 - shade) * 0.4) : PAL_stone);
      // floor & ceiling slab for this ring
      r(ctx, lx - pw, archBot, (rx + pw) - (lx - pw), 5 * t + 3, PAL_stoneD);
    }
    // vignette edges
    r(ctx, 0, 0, 40, VH, 'rgba(0,0,0,0.35)');
    r(ctx, VW - 40, 0, 40, VH, 'rgba(0,0,0,0.35)');
  }

  // ---- 'neon' : dark alley with glowing VAPE / SNUS neon signs ----
  function neonRender(ctx, scroll) {
    vgrad(ctx, 0, 0, VW, VH, '#0a0814', '#15101f');
    // distant glow haze
    const g = ctx.createRadialGradient(VW * 0.5, VH * 0.55, 10, VW * 0.5, VH * 0.55, 220);
    g.addColorStop(0, 'rgba(60,30,80,0.35)');
    g.addColorStop(1, 'rgba(60,30,80,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);

    // Far buildings (dark, slow), windows tinted teal/purple.
    tiled(ctx, scroll, 0.12, 110, (cx, bx) => {
      const h = 120 + hash(cx * 7 + 2) * 120;
      const top = VH - h;
      r(ctx, bx, top, 104, h, '#120c1c');
      for (let wy = top + 8; wy < VH - 20; wy += 14) {
        for (let wx = bx + 8; wx < bx + 96; wx += 14) {
          if (hash(wx * 2 + wy + cx) > 0.6) {
            const c = hash(wx + wy * 3) > 0.5 ? 'rgba(69,224,216,0.25)' : 'rgba(163,92,216,0.22)';
            r(ctx, wx, wy, 6, 8, c);
          }
        }
      }
    });

    // Mid layer: glowing neon signs (medium speed). Cycle VAPE / SNUS / colours.
    const signs = [
      { txt: 'VAPE', col: PAL.teal || '#45e0d8' },
      { txt: 'SNUS', col: PAL.orange || '#f2a23a' },
      { txt: 'NIC', col: PAL.purple || '#a35cd8' },
      { txt: 'VAPE', col: PAL.purple || '#a35cd8' },
      { txt: 'JUICE', col: PAL.teal || '#45e0d8' }
    ];
    tiled(ctx, scroll, 0.3, 180, (cx, bx) => {
      const s = signs[((cx % signs.length) + signs.length) % signs.length];
      const sy = 70 + hash(cx * 19 + 4) * 120;
      const flick = 0.65 + 0.35 * Math.abs(Math.sin(scroll * 0.01 + cx * 1.7));
      // sign backing
      const bw = 16 + s.txt.length * 16;
      r(ctx, bx + 18, sy - 6, bw, 34, 'rgba(0,0,0,0.5)');
      // glow blob
      const gg = ctx.createRadialGradient(bx + 18 + bw / 2, sy + 11, 4, bx + 18 + bw / 2, sy + 11, 60);
      gg.addColorStop(0, rgbaFrom(s.col, 0.40 * flick));
      gg.addColorStop(1, rgbaFrom(s.col, 0));
      ctx.fillStyle = gg; ctx.fillRect(bx - 30, sy - 40, bw + 96, 110);
      // neon text (chunky)
      ctx.save();
      ctx.globalAlpha = flick;
      ctx.fillStyle = s.col;
      ctx.shadowColor = s.col; ctx.shadowBlur = 8;
      ctx.font = 'bold 22px monospace';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.txt, bx + 24, sy + 12);
      ctx.shadowBlur = 0;
      ctx.restore();
    });

    // Near alley walls (fast, dark foreground framing).
    tiled(ctx, scroll, 0.6, 140, (cx, bx) => {
      // hanging cables
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx, 18); ctx.quadraticCurveTo(bx + 70, 46, bx + 140, 14); ctx.stroke();
    });
    // wet ground reflection band
    vgrad(ctx, 0, VH - 26, VW, 26, 'rgba(69,224,216,0.05)', 'rgba(163,92,216,0.10)');
    r(ctx, 0, VH - 26, VW, 1, 'rgba(120,200,220,0.12)');
  }

  // ---- 'ruins' : moonlit overgrown ruins, big full moon, green foliage ----
  function ruinsRender(ctx, scroll) {
    vgrad(ctx, 0, 0, VW, VH, '#0a1018', '#142235');
    // Big full moon (almost static — very slow parallax).
    const moonX = VW * 0.74 - (scroll * 0.02) % (VW * 2);
    const mx = ((moonX % (VW * 1.5)) + VW * 1.5) % (VW * 1.5);
    const my = VH * 0.30;
    const mg = ctx.createRadialGradient(mx, my, 6, mx, my, 90);
    mg.addColorStop(0, 'rgba(220,235,245,0.95)');
    mg.addColorStop(0.5, 'rgba(180,205,225,0.6)');
    mg.addColorStop(1, 'rgba(120,160,200,0)');
    ctx.fillStyle = mg; ctx.fillRect(mx - 100, my - 100, 200, 200);
    ctx.fillStyle = '#dfeaf2';
    ctx.beginPath(); ctx.arc(mx, my, 34, 0, TAU); ctx.fill();
    // moon craters
    ctx.fillStyle = 'rgba(150,170,190,0.5)';
    ctx.beginPath(); ctx.arc(mx - 10, my - 8, 6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 12, my + 6, 4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 2, my - 14, 3, 0, TAU); ctx.fill();

    // Far ruined columns silhouettes (slow).
    tiled(ctx, scroll, 0.14, 130, (cx, bx) => {
      const h = 80 + hash(cx * 7 + 9) * 90;
      const top = VH * 0.66 - h;
      r(ctx, bx + 30, top, 22, h, '#14202c');
      r(ctx, bx + 26, top - 6, 30, 8, '#16242f'); // capital
      // broken column next to it
      if (hash(cx * 5) > 0.4) r(ctx, bx + 80, VH * 0.66 - h * 0.5, 18, h * 0.5, '#121d27');
    });

    // Mid foliage silhouettes — overgrown bushes/trees (medium).
    tiled(ctx, scroll, 0.3, 90, (cx, bx) => {
      const baseY = VH * 0.74;
      ctx.fillStyle = '#0e2417';
      for (let k = 0; k < 3; k++) {
        const lx = bx + 10 + k * 28;
        const lr = 16 + hash(cx * 13 + k) * 14;
        ctx.beginPath(); ctx.arc(lx, baseY - lr * 0.4, lr, 0, TAU); ctx.fill();
      }
    });

    // Near grass/foliage band (fast) with moonlit green rim.
    tiled(ctx, scroll, 0.55, 70, (cx, bx) => {
      const baseY = VH * 0.82;
      r(ctx, bx, baseY, 70, VH - baseY, '#08160e');
      ctx.strokeStyle = 'rgba(107,191,58,0.25)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let bx2 = bx; bx2 < bx + 70; bx2 += 5) {
        const gh = 8 + hash(bx2 + cx) * 14;
        ctx.moveTo(bx2, baseY); ctx.lineTo(bx2 + 2, baseY - gh);
      }
      ctx.stroke();
    });
    r(ctx, 0, VH * 0.82 - 1, VW, 2, '#05100a');
  }

  // helper: turn a #rrggbb into rgba() with alpha
  function rgbaFrom(hex, a) {
    if (hex[0] !== '#') return hex;
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  const PAINTERS = {
    city: cityRender,
    dungeon: dungeonRender,
    neon: neonRender,
    ruins: ruinsRender
  };

  NH.Parallax = {
    create(theme) {
      const paint = PAINTERS[theme] || PAINTERS.city;
      let scroll = 0;       // internal auto-scroll (for ambient drift)
      return {
        theme: theme,
        // dt in seconds; scrollX is the world scroll position from the caller (optional).
        update(dt, scrollX) {
          // Auto-drift slowly so the title screen is alive even with no camera movement.
          scroll += (dt || 0) * 18;
          if (typeof scrollX === 'number') scroll = scrollX + scroll * 0.0; // prefer caller scroll if given
          if (typeof scrollX === 'number') this._scrollX = scrollX;
        },
        render(ctx, scrollX) {
          let s = scroll;
          if (typeof scrollX === 'number') s = scrollX;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          paint(ctx, s);
          ctx.restore();
        }
      };
    }
  };

})(window.NH = window.NH || {});
