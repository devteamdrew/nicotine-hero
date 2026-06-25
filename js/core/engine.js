// js/core/engine.js — event bus, input, camera, scene manager, main loop.
(function (NH) {
  'use strict';

  // ================= event bus =================
  const handlers = {};
  NH.on = (e, fn) => { (handlers[e] || (handlers[e] = [])).push(fn); };
  NH.off = (e, fn) => { if (handlers[e]) handlers[e] = handlers[e].filter(h => h !== fn); };
  NH.emit = (e, ...a) => { (handlers[e] || []).forEach(fn => { try { fn(...a); } catch (err) { console.error(err); } }); };

  // ================= input =================
  const down = {}, pressed = {};
  const Input = {
    down(code) { return !!down[code]; },
    pressed(code) { return !!pressed[code]; },
    anyDown(...c) { return c.some(k => down[k]); },
    // normalized 8-dir movement axis from WASD / arrows
    axis() {
      let x = 0, y = 0;
      if (down.KeyA || down.ArrowLeft) x -= 1;
      if (down.KeyD || down.ArrowRight) x += 1;
      if (down.KeyW || down.ArrowUp) y -= 1;
      if (down.KeyS || down.ArrowDown) y += 1;
      if (x && y) { const k = 0.7071; x *= k; y *= k; }
      return { x, y };
    },
    _clear() { for (const k in pressed) delete pressed[k]; }
  };
  window.addEventListener('keydown', e => {
    if (!down[e.code]) pressed[e.code] = true;
    down[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (NH.Audio && NH.Audio.resume) NH.Audio.resume(); // unlock audio on first gesture
  });
  window.addEventListener('keyup', e => { down[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in down) down[k] = false; });
  NH.Input = Input;

  // ================= camera (world -> screen) =================
  NH.Camera = {
    x: 0, y: 0, w: NH.VIEW_W, h: NH.VIEW_H, shake: 0, _ox: 0, _oy: 0,
    follow(tx, ty, worldW, worldH) {
      this.x = Math.round(tx - this.w / 2);
      this.y = Math.round(ty - this.h / 2);
      this.x = NH.clamp(this.x, 0, Math.max(0, worldW - this.w));
      this.y = NH.clamp(this.y, 0, Math.max(0, worldH - this.h));
    },
    addShake(n) { this.shake = Math.min(14, this.shake + n); },
    _applyShake() {
      if (this.shake > 0.3) {
        this._ox = ((Math.random() * 2 - 1) * this.shake) | 0;
        this._oy = ((Math.random() * 2 - 1) * this.shake) | 0;
        this.shake *= 0.86;
      } else { this._ox = this._oy = 0; this.shake = 0; }
    }
  };

  // ================= scene manager + loop =================
  let canvas, ctx, frameEl, scale = 1;
  const scenes = {};
  let current = null, currentKey = null, pendingClear = false;

  const Game = {
    addScene(key, scene) { scenes[key] = scene; },
    has(key) { return !!scenes[key]; },
    setScene(key, params) {
      if (!scenes[key]) { console.error('[engine] no scene:', key); return; }
      if (current && current.exit) { try { current.exit(); } catch (e) { console.error(e); } }
      // tear down any DOM overlays from the previous scene
      if (NH.Menus && NH.Menus.closeAll) NH.Menus.closeAll();
      current = scenes[key]; currentKey = key;
      pendingClear = true;
      if (current.enter) { try { current.enter(params || {}); } catch (e) { console.error(e); } }
    },
    scene() { return current; },
    sceneKey() { return currentKey; },
    ctx() { return ctx; },
    canvas() { return canvas; },
    scale() { return scale; },
    state: {} // cross-scene store (active player, inventory ref, floor #, ...)
  };
  NH.Game = Game;

  function resize() {
    const sx = Math.floor(window.innerWidth / NH.VIEW_W);
    const sy = Math.floor(window.innerHeight / NH.VIEW_H);
    scale = Math.max(1, Math.min(sx, sy));
    if (frameEl) {
      frameEl.style.width = (NH.VIEW_W * scale) + 'px';
      frameEl.style.height = (NH.VIEW_H * scale) + 'px';
    }
  }
  NH.screenScale = () => scale;

  let last = 0;
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000) || 0;
    last = t;
    if (current) {
      if (current.update) { try { current.update(dt); } catch (e) { console.error(e); } }
      NH.Camera._applyShake();
      ctx.save();
      ctx.translate(NH.Camera._ox, NH.Camera._oy);
      if (current.render) { try { current.render(ctx); } catch (e) { console.error(e); } }
      ctx.restore();
    }
    Input._clear();
    requestAnimationFrame(frame);
  }

  NH.start = function () {
    canvas = document.getElementById('game');
    frameEl = document.getElementById('frame');
    canvas.width = NH.VIEW_W;
    canvas.height = NH.VIEW_H;
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    window.addEventListener('resize', resize);
    resize();
    // expose canvas->internal pixel mapping for DOM menus / mouse
    NH.toCanvasXY = (clientX, clientY) => {
      const r = canvas.getBoundingClientRect();
      return { x: (clientX - r.left) / scale, y: (clientY - r.top) / scale };
    };
    requestAnimationFrame(frame);
  };

})(window.NH = window.NH || {});
