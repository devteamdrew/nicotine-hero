// js/scenes/title.js — main menu / title screen scene.
// Registers NH.Game.addScene('title', {...}). Draws a 'city' parallax bg, a big blocky
// NICOTINE HERO logo, subtitle, and a vertical menu navigable by keyboard + mouse.
(function (NH) {
  'use strict';

  const VW = NH.VIEW_W || 640;
  const VH = NH.VIEW_H || 360;
  const PAL = NH.PAL || {};

  // Menu definitions.
  const ITEMS = [
    { key: 'new', label: 'NEW GAME' },
    { key: 'load', label: 'LOAD GAME' },
    { key: 'options', label: 'OPTIONS' },
    { key: 'credits', label: 'CREDITS' },
    { key: 'exit', label: 'EXIT' }
  ];

  // ---- blocky pixel font for the logo (5x5 cells, scaled up) ----
  // Each glyph is 5 rows of 5-char strings; '#' = lit pixel.
  const GLYPHS = {
    N: ['#...#', '##..#', '#.#.#', '#..##', '#...#'],
    I: ['#####', '..#..', '..#..', '..#..', '#####'],
    C: ['.####', '#....', '#....', '#....', '.####'],
    O: ['.###.', '#...#', '#...#', '#...#', '.###.'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..'],
    E: ['#####', '#....', '###..', '#....', '#####'],
    H: ['#...#', '#...#', '#####', '#...#', '#...#'],
    R: ['####.', '#...#', '####.', '#..#.', '#...#'],
    ' ': ['.....', '.....', '.....', '.....', '.....']
  };

  // Draw a word with the blocky font; returns total width drawn.
  function drawWord(ctx, word, x, y, px, fill, shadow) {
    const cw = 5, gap = px; // 1 empty pixel-cell between glyphs
    let cx = x;
    for (let c = 0; c < word.length; c++) {
      const g = GLYPHS[word[c]] || GLYPHS[' '];
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 5; col++) {
          if (g[row][col] === '#') {
            // 3D drop shadow
            if (shadow) { ctx.fillStyle = shadow; ctx.fillRect(cx + col * px + 2, y + row * px + 2, px, px); }
            ctx.fillStyle = fill; ctx.fillRect(cx + col * px, y + row * px, px, px);
          }
        }
      }
      cx += cw * px + gap;
    }
    return cx - x;
  }

  function wordWidth(word, px) { return word.length * (5 * px + px) - px; }

  const scene = {
    parallax: null,
    sel: 0,
    overlay: null,     // null | 'options' | 'credits' | 'exit'
    time: 0,
    _mouseItem: -1,

    enter(params) {
      this.sel = 0;
      this.overlay = null;
      this.time = 0;
      this._mouseItem = -1;
      try { this.parallax = NH.Parallax ? NH.Parallax.create('city') : null; } catch (e) { this.parallax = null; }
      if (NH.Audio) { try { NH.Audio.init(); NH.Audio.music('title'); } catch (e) {} }

      // bind mouse handlers to the live canvas
      const cv = NH.Game.canvas ? NH.Game.canvas() : document.getElementById('game');
      this._cv = cv;
      if (cv) {
        this._onMove = (e) => { this._handleMouse(e, false); };
        this._onClick = (e) => { if (NH.Audio) NH.Audio.resume(); this._handleMouse(e, true); };
        cv.addEventListener('mousemove', this._onMove);
        cv.addEventListener('click', this._onClick);
      }
    },

    exit() {
      if (this._cv) {
        if (this._onMove) this._cv.removeEventListener('mousemove', this._onMove);
        if (this._onClick) this._cv.removeEventListener('click', this._onClick);
      }
      // music stop is optional; leave title music running into a brief fade is fine,
      // but stop cleanly so the play scene can start its own bed.
      if (NH.Audio) { try { NH.Audio.music(null); } catch (e) {} }
    },

    _menuLayout() {
      // Returns [{x,y,w,h}] hitboxes for each item, screen space (left column,
      // matching the asset-sheet title mockup).
      const boxes = [];
      const startY = 152;
      const lineH = 30;
      const boxW = 210, boxH = 26;
      const x = 38;
      for (let i = 0; i < ITEMS.length; i++) {
        boxes.push({ x: x, y: startY + i * lineH, w: boxW, h: boxH });
      }
      return boxes;
    },

    _handleMouse(e, click) {
      if (!NH.toCanvasXY) return;
      const pt = NH.toCanvasXY(e.clientX, e.clientY);
      // If an overlay is up, a click dismisses it.
      if (this.overlay) {
        if (click) { this.overlay = null; if (NH.Audio) NH.Audio.play('select'); }
        return;
      }
      const boxes = this._menuLayout();
      let hit = -1;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) { hit = i; break; }
      }
      if (hit >= 0) {
        if (hit !== this.sel) { this.sel = hit; if (!click && NH.Audio) NH.Audio.play('select'); }
        if (click) this._activate();
      }
      this._mouseItem = hit;
    },

    _loadAvailable() {
      return !!(NH.Save && NH.Save.has && NH.Save.has());
    },

    _activate() {
      const item = ITEMS[this.sel];
      if (!item) return;
      switch (item.key) {
        case 'new':
          if (NH.Audio) NH.Audio.play('select');
          if (NH.Game.has && NH.Game.has('play')) NH.Game.setScene('play', { newGame: true });
          else this.overlay = 'noplay';
          break;
        case 'load':
          if (this._loadAvailable()) {
            if (NH.Audio) NH.Audio.play('select');
            if (NH.Game.has && NH.Game.has('play')) NH.Game.setScene('play', { load: true });
            else this.overlay = 'noplay';
          } else {
            if (NH.Audio) NH.Audio.play('hurt'); // disabled buzz
          }
          break;
        case 'options':
          if (NH.Audio) NH.Audio.play('select');
          this.overlay = this.overlay === 'options' ? null : 'options';
          break;
        case 'credits':
          if (NH.Audio) NH.Audio.play('select');
          this.overlay = this.overlay === 'credits' ? null : 'credits';
          break;
        case 'exit':
          if (NH.Audio) NH.Audio.play('select');
          this.overlay = this.overlay === 'exit' ? null : 'exit';
          break;
      }
    },

    update(dt) {
      this.time += dt;
      if (this.parallax) this.parallax.update(dt);

      const I = NH.Input;
      if (!I) return;

      // Overlay handling: in OPTIONS, Left/Right or Enter toggles audio; any Esc/Enter closes.
      if (this.overlay) {
        if (this.overlay === 'options') {
          if (I.pressed('ArrowLeft') || I.pressed('ArrowRight') || I.pressed('KeyA') || I.pressed('KeyD') ||
              I.pressed('Enter') || I.pressed('Space')) {
            const now = NH.Audio ? (NH.Audio.isEnabled ? NH.Audio.isEnabled() : true) : true;
            if (NH.Audio) NH.Audio.setEnabled(!now);
            if (NH.Audio) NH.Audio.play('select');
          }
          if (I.pressed('Escape')) { this.overlay = null; if (NH.Audio) NH.Audio.play('select'); }
        } else {
          if (I.pressed('Escape') || I.pressed('Enter') || I.pressed('Space')) {
            this.overlay = null; if (NH.Audio) NH.Audio.play('select');
          }
        }
        return;
      }

      // Menu navigation.
      if (I.pressed('ArrowUp') || I.pressed('KeyW')) {
        this.sel = (this.sel - 1 + ITEMS.length) % ITEMS.length;
        if (NH.Audio) NH.Audio.play('select');
      }
      if (I.pressed('ArrowDown') || I.pressed('KeyS')) {
        this.sel = (this.sel + 1) % ITEMS.length;
        if (NH.Audio) NH.Audio.play('select');
      }
      if (I.pressed('Enter') || I.pressed('Space')) {
        this._activate();
      }
    },

    render(ctx) {
      // --- background parallax ---
      if (this.parallax) this.parallax.render(ctx);
      else { ctx.fillStyle = PAL.bg1 || '#0f141e'; ctx.fillRect(0, 0, VW, VH); }

      // --- painted title hero (right side), if the real reference art is loaded ---
      var hero = NH.Art && NH.Art.titleHero;
      if (hero) {
        var hh = VH, hw = Math.round(VH * (hero.width / hero.height));
        var hx = VW - hw;
        ctx.save(); ctx.imageSmoothingEnabled = true;
        ctx.drawImage(hero, hx, 0, hw, hh);
        ctx.restore();
        var bgrad = ctx.createLinearGradient(hx, 0, hx + 100, 0);
        bgrad.addColorStop(0, 'rgba(10,14,22,0.92)');
        bgrad.addColorStop(1, 'rgba(10,14,22,0)');
        ctx.fillStyle = bgrad; ctx.fillRect(hx, 0, 110, VH);
      }
      // left-side vignette so the logo + menu always read over the art
      var lv = ctx.createLinearGradient(0, 0, VW * 0.6, 0);
      lv.addColorStop(0, 'rgba(0,0,0,0.55)');
      lv.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lv; ctx.fillRect(0, 0, VW, VH);

      // darken top so logo reads
      const g = ctx.createLinearGradient(0, 0, 0, VH);
      g.addColorStop(0, 'rgba(0,0,0,0.30)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.05)');
      g.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);

      // --- logo: real extracted art if loaded, else procedural blocky text ---
      const bob = Math.sin(this.time * 1.6) * 2;
      const logoImg = NH.Art && NH.Art.logo;
      let subY, subX;
      if (logoImg) {
        const lw = 232, lh = Math.round(lw * (logoImg.height / logoImg.width));
        const lx = 34, ly = 20 + bob;
        ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(logoImg, lx, ly, lw, lh); ctx.restore();
        subY = ly + lh + 9; subX = lx + 6;
      } else {
        const px = 5, x1 = 34;
        drawWord(ctx, 'NICOTINE', x1, 26 + bob, px, PAL.orange || '#f2a23a', PAL.ink || '#080a0f');
        drawHighlight(ctx, 'NICOTINE', x1, 26 + bob, px, '#ffe6b0');
        const hY = 26 + 6 * px + 12 + bob;
        drawWord(ctx, 'HERO', x1, hY, px, PAL.teal || '#45e0d8', PAL.ink || '#080a0f');
        drawHighlight(ctx, 'HERO', x1, hY, px, '#d8fffb');
        subY = hY + 6 * px + 12; subX = x1 + 2;
      }
      // --- subtitle ---
      ctx.save();
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillText('32-BIT DUNGEON CRAWLER', subX + 1, subY + 1);
      ctx.fillStyle = PAL.orange || '#f2a23a';
      ctx.fillText('32-BIT DUNGEON CRAWLER', subX, subY);
      ctx.restore();

      // --- vertical menu (left column, beveled buttons) ---
      const boxes = this._menuLayout();
      const loadOk = this._loadAvailable();
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 17px monospace';
      for (let i = 0; i < ITEMS.length; i++) {
        const b = boxes[i];
        const it = ITEMS[i];
        const selected = i === this.sel;
        const disabled = it.key === 'load' && !loadOk;
        const cy = b.y + b.h / 2;

        // button chrome (always drawn, like the sheet's beveled metal buttons)
        ctx.fillStyle = selected ? 'rgba(69,224,216,0.18)' : 'rgba(10,14,22,0.62)';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = (PAL.ink || '#080a0f');
        ctx.lineWidth = 1;
        ctx.strokeRect(b.x + 1.5, b.y + 1.5, b.w - 2, b.h - 2);
        ctx.strokeStyle = selected ? (PAL.teal || '#45e0d8') : (PAL.border2 || '#5a6e8c');
        ctx.lineWidth = selected ? 2 : 1;
        ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
        if (selected) {
          const pulse = Math.abs(Math.sin(this.time * 5)) * 4;
          ctx.fillStyle = PAL.orange || '#f2a23a';
          drawTri(ctx, b.x - 7 - pulse, cy, 7, 1);
        }

        // label
        let col = disabled ? (PAL.textDim || '#8b97ab') : selected ? (PAL.orangeL || '#ffc46b') : (PAL.text || '#e6ecf7');
        const tx = b.x + 16;
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillText(it.label, tx + 1, cy + 1);
        ctx.fillStyle = col;
        ctx.fillText(it.label, tx, cy);
        if (disabled) {
          ctx.font = '9px monospace';
          ctx.fillStyle = PAL.textDim || '#8b97ab';
          ctx.fillText('(no save)', b.x + b.w - 58, cy);
          ctx.font = 'bold 17px monospace';
        }
      }
      ctx.restore();

      // hint footer
      ctx.save();
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillText('↑↓ SELECT    ENTER CONFIRM    MOUSE OK', VW / 2 + 1, VH - 10);
      ctx.fillStyle = PAL.textDim || '#8b97ab';
      ctx.fillText('↑↓ SELECT    ENTER CONFIRM    MOUSE OK', VW / 2, VH - 11);
      ctx.restore();

      // version
      ctx.save();
      ctx.font = '9px monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = PAL.textDim || '#8b97ab';
      ctx.fillText('v' + (NH.VERSION || '1.0.0'), VW - 6, 12);
      ctx.restore();

      // --- overlays ---
      if (this.overlay) this._renderOverlay(ctx);
    },

    _renderOverlay(ctx) {
      // dim
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(0, 0, VW, VH);
      const pw = 360, ph = 150;
      const ox = (VW - pw) / 2, oy = (VH - ph) / 2;
      // panel chrome
      ctx.fillStyle = PAL.panel || '#1b2230';
      ctx.fillRect(ox, oy, pw, ph);
      ctx.strokeStyle = PAL.border2 || '#5a6e8c';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox + 1, oy + 1, pw - 2, ph - 2);
      ctx.strokeStyle = PAL.border || '#3b4a63';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 4, oy + 4, pw - 8, ph - 8);

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (this.overlay === 'options') {
        const on = NH.Audio && NH.Audio.isEnabled ? NH.Audio.isEnabled() : true;
        ctx.font = 'bold 18px monospace';
        ctx.fillStyle = PAL.orangeL || '#ffc46b';
        ctx.fillText('OPTIONS', VW / 2, oy + 30);
        ctx.font = 'bold 16px monospace';
        ctx.fillStyle = PAL.text || '#e6ecf7';
        ctx.fillText('AUDIO:  ' + (on ? 'ON' : 'OFF'), VW / 2, oy + 72);
        // toggle pill
        ctx.fillStyle = on ? (PAL.teal || '#45e0d8') : (PAL.textDim || '#8b97ab');
        ctx.fillRect(VW / 2 - 30, oy + 86, 60, 14);
        ctx.fillStyle = PAL.ink || '#080a0f';
        ctx.font = '10px monospace';
        ctx.fillText(on ? '◀ ON' : 'OFF ▶', VW / 2, oy + 93);
        ctx.font = '10px monospace';
        ctx.fillStyle = PAL.textDim || '#8b97ab';
        ctx.fillText('←/→ or ENTER toggle   •   ESC close', VW / 2, oy + ph - 18);
      } else if (this.overlay === 'credits') {
        ctx.font = 'bold 18px monospace';
        ctx.fillStyle = PAL.teal || '#45e0d8';
        ctx.fillText('CREDITS', VW / 2, oy + 30);
        ctx.font = '13px monospace';
        ctx.fillStyle = PAL.text || '#e6ecf7';
        ctx.fillText('A 12-agent build.', VW / 2, oy + 66);
        ctx.fillStyle = PAL.orangeL || '#ffc46b';
        ctx.font = 'bold 15px monospace';
        ctx.fillText('Nicotine Hero.', VW / 2, oy + 90);
        ctx.font = '10px monospace';
        ctx.fillStyle = PAL.textDim || '#8b97ab';
        ctx.fillText('press any key to close', VW / 2, oy + ph - 18);
      } else if (this.overlay === 'exit') {
        ctx.font = 'bold 18px monospace';
        ctx.fillStyle = PAL.orangeL || '#ffc46b';
        ctx.fillText('THANKS FOR PLAYING', VW / 2, oy + 56);
        ctx.font = '12px monospace';
        ctx.fillStyle = PAL.textDim || '#8b97ab';
        ctx.fillText('You can close this tab.', VW / 2, oy + 86);
        ctx.font = '10px monospace';
        ctx.fillText('press any key to return', VW / 2, oy + ph - 18);
      } else if (this.overlay === 'noplay') {
        ctx.font = 'bold 15px monospace';
        ctx.fillStyle = PAL.red || '#e23b4e';
        ctx.fillText('PLAY SCENE NOT LOADED', VW / 2, oy + 60);
        ctx.font = '11px monospace';
        ctx.fillStyle = PAL.textDim || '#8b97ab';
        ctx.fillText('press any key to return', VW / 2, oy + ph - 18);
      }
      ctx.restore();
    }
  };

  // top-row highlight overlay for the logo (gives the 3D/shiny edge)
  function drawHighlight(ctx, word, x, y, px, col) {
    const cw = 5;
    let cx = x;
    for (let c = 0; c < word.length; c++) {
      const g = GLYPHS[word[c]] || GLYPHS[' '];
      for (let col2 = 0; col2 < 5; col2++) {
        if (g[0][col2] === '#') { ctx.fillStyle = col; ctx.fillRect(cx + col2 * px, y, px, Math.max(2, px - 4)); }
      }
      cx += cw * px + px;
    }
  }

  // small filled triangle pointer; dir 1 = pointing right, -1 = pointing left
  function drawTri(ctx, x, cy, size, dir) {
    ctx.beginPath();
    ctx.moveTo(x, cy - size);
    ctx.lineTo(x + size * dir, cy);
    ctx.lineTo(x, cy + size);
    ctx.closePath();
    ctx.fill();
  }

  if (NH.Game && NH.Game.addScene) NH.Game.addScene('title', scene);

})(window.NH = window.NH || {});
