// js/core/assets.js — pixel-art drawing helpers + the sprite registry.
// Sprite agents call NH.Assets.register(name, builderFn). builderFn returns a
// "sheet": { canvas, frameW, frameH, frames, fps }. NH.Assets.build() runs every
// builder once (during the boot scene) and caches the results.
(function (NH) {
  'use strict';

  // ---------- low-level pixel helpers ----------
  const pix = {
    // Create an offscreen canvas with smoothing OFF (crisp pixels).
    make(w, h) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, w | 0);
      c.height = Math.max(1, h | 0);
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      return { canvas: c, ctx };
    },
    // Filled rectangle ("pixel block").
    r(ctx, x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(x | 0, y | 0, w | 0, h | 0); },
    // Single pixel.
    p(ctx, x, y, col) { ctx.fillStyle = col; ctx.fillRect(x | 0, y | 0, 1, 1); },
    // 1px outline rectangle.
    stroke(ctx, x, y, w, h, col) {
      ctx.fillStyle = col;
      ctx.fillRect(x | 0, y | 0, w | 0, 1);
      ctx.fillRect(x | 0, (y + h - 1) | 0, w | 0, 1);
      ctx.fillRect(x | 0, y | 0, 1, h | 0);
      ctx.fillRect((x + w - 1) | 0, y | 0, 1, h | 0);
    },
    // Filled circle of "pixels".
    disc(ctx, cx, cy, rad, col) {
      ctx.fillStyle = col;
      for (let y = -rad; y <= rad; y++) {
        const span = Math.floor(Math.sqrt(rad * rad - y * y));
        ctx.fillRect((cx - span) | 0, (cy + y) | 0, (span * 2 + 1) | 0, 1);
      }
    },
    // Linear vertical gradient fill (handy for FX / backgrounds).
    vgrad(ctx, x, y, w, h, c0, c1) {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, c0); g.addColorStop(1, c1);
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    },
    // Lighten/darken a #rrggbb hex by amt (-1..1).
    shade(hex, amt) {
      const n = parseInt(hex.slice(1), 16);
      let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
      const f = amt < 0 ? 0 : 255, t = Math.abs(amt);
      r = Math.round((f - r) * t + r); g = Math.round((f - g) * t + g); b = Math.round((f - b) * t + b);
      return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    }
  };
  NH.pix = pix;

  // ---------- sprite registry ----------
  const builders = [];
  const cache = {};

  NH.Assets = {
    // Register a named sheet builder. fn() must return a sheet object.
    register(name, fn) { builders.push({ name, fn }); },

    // Convenience: build a horizontal strip of `frames` cells. drawFn(ctx,i,w,h)
    // draws one frame; the origin is the cell's top-left, clipped to the cell.
    sheet(frameW, frameH, frames, drawFn) {
      const { canvas, ctx } = pix.make(frameW * frames, frameH);
      for (let i = 0; i < frames; i++) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(i * frameW, 0, frameW, frameH);
        ctx.clip();
        ctx.translate(i * frameW, 0);
        drawFn(ctx, i, frameW, frameH);
        ctx.restore();
      }
      return { canvas, frameW, frameH, frames, fps: 8 };
    },

    // Single-frame sheet helper.
    one(w, h, drawFn) {
      return this.sheet(w, h, 1, (ctx, i, fw, fh) => drawFn(ctx, fw, fh));
    },

    build() {
      for (const b of builders) {
        try { cache[b.name] = b.fn(); }
        catch (e) { console.error('[assets] build failed:', b.name, e); }
      }
      if (NH.emit) NH.emit('assets_built');
    },

    get(name) { return cache[name]; },
    has(name) { return !!cache[name]; },
    count() { return Object.keys(cache).length; },

    // Draw frame `frame` of registered sheet `name` at dx,dy scaled to dw,dh.
    // flip=true mirrors horizontally (used for left-facing from a side sheet).
    draw(ctx, name, frame, dx, dy, dw, dh, flip) {
      const s = cache[name];
      if (!s) return false;
      const fw = s.frameW, fh = s.frameH;
      const idx = ((frame | 0) % s.frames + s.frames) % s.frames;
      const sx = idx * fw;
      dw = dw == null ? fw : dw;
      dh = dh == null ? fh : dh;
      if (flip) {
        ctx.save();
        ctx.translate(dx + dw, dy);
        ctx.scale(-1, 1);
        ctx.drawImage(s.canvas, sx, 0, fw, fh, 0, 0, dw, dh);
        ctx.restore();
      } else {
        ctx.drawImage(s.canvas, sx, 0, fw, fh, dx, dy, dw, dh);
      }
      return true;
    }
  };

  // Replace (or add) a cached sheet from a loaded <img>. Used by the art-override
  // layer to swap procedural sprites for real extracted reference art at runtime.
  NH.Assets.setImageSheet = function (name, img, frames) {
    frames = frames || 1;
    var fw = Math.floor(img.width / frames), fh = img.height;
    var o = pix.make(img.width, img.height);
    o.ctx.drawImage(img, 0, 0);
    cache[name] = { canvas: o.canvas, frameW: fw, frameH: fh, frames: frames, fps: 6, _img: true };
    return true;
  };

  // Draw a frame of sheet `name` preserving its native aspect, horizontally
  // centered on cx with the sprite's FEET at baseY, scaled so the sprite is
  // `dispH` pixels tall. Works for both procedural (square) and image sheets,
  // so callers don't need to know which backs a given name.
  NH.Assets.drawSprite = function (ctx, name, frame, cx, baseY, dispH, flip) {
    var s = cache[name];
    if (!s) return false;
    var fw = s.frameW, fh = s.frameH;
    var idx = ((frame | 0) % s.frames + s.frames) % s.frames;
    var sx = idx * fw;
    var dh = Math.round(dispH);
    var dw = Math.round(dispH * (fw / fh));
    var dx = Math.round(cx - dw / 2);
    var dy = Math.round(baseY - dh);
    if (flip) {
      ctx.save();
      ctx.translate(dx + dw, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(s.canvas, sx, 0, fw, fh, 0, 0, dw, dh);
      ctx.restore();
    } else {
      ctx.drawImage(s.canvas, sx, 0, fw, fh, dx, dy, dw, dh);
    }
    return true;
  };

})(window.NH = window.NH || {});
