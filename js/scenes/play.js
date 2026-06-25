// js/scenes/play.js — INTEGRATION scene (orchestrator-owned).
// Wires dungeon + player + enemies + bosses + combat + items + fx + hud together,
// drives floor flow, pickups, pausing, game-over and victory.
(function (NH) {
  'use strict';

  const TILE = NH.TILE;

  // ---- helpers ----
  function overlapDist(ax, ay, bx, by, r) { return NH.dist(ax, ay, bx, by) <= r; }
  function missingModules() {
    const need = { Dungeon: NH.Dungeon, Player: NH.Player, Enemies: NH.Enemies, Combat: NH.Combat };
    return Object.keys(need).filter(k => !need[k]);
  }

  const Play = {
    enter(params) {
      params = params || {};
      this.miss = missingModules();
      this.fade = 1;          // fade-in
      this.flash = 0;         // floor transition flash
      this.over = 0;          // delay timer to game-over
      this.win = 0;           // delay timer to victory
      this.bossCleared = false;
      this.boss = null;
      this.enemies = [];
      this.msg = '';
      this.msgT = 0;

      if (this.miss.length) return; // render() shows the error

      if (NH.Combat && NH.Combat.reset) NH.Combat.reset();
      if (NH.FX && NH.FX.reset) NH.FX.reset();

      // --- (re)build player + inventory ---
      if (params.load && NH.Save.has()) {
        const data = NH.Save.load() || {};
        this.floor = data.floor || 1;
        this.player = NH.Player.create(0, 0);
        if (this.player.restore && data.player) this.player.restore(data.player);
        if (NH.Inventory) { NH.Inventory.reset(); if (NH.Inventory.restore && data.inventory) NH.Inventory.restore(data.inventory); }
      } else {
        this.floor = 1;
        this.player = NH.Player.create(0, 0);
        if (NH.Inventory && NH.Inventory.reset) NH.Inventory.reset();
      }

      NH.Game.state.player = this.player;
      NH.Game.state.inventory = NH.Inventory || null;

      // --- event hooks (scoped to this scene) ---
      this._onPlayerDead = () => { if (this.over <= 0) this.over = 1.2; };
      this._onBossKilled = (b) => {
        this.bossCleared = true;
        this.flash = 1;
        this.showMsg(b && b.name ? b.name + ' defeated!' : 'Boss defeated!');
        if (this.floor >= NH.TOTAL_FLOORS) this.win = 1.6;
      };
      NH.on('player_dead', this._onPlayerDead);
      NH.on('boss_killed', this._onBossKilled);

      this.buildFloor(this.floor);
      if (NH.Audio) NH.Audio.music(this.dungeon.isBossFloor ? 'boss' : 'dungeon');
      this.save();
    },

    exit() {
      NH.off('player_dead', this._onPlayerDead);
      NH.off('boss_killed', this._onBossKilled);
      if (NH.Menus && NH.Menus.closeAll) NH.Menus.closeAll();
    },

    showMsg(t) { this.msg = t; this.msgT = 2.2; },

    save() {
      try {
        NH.Save.save({
          floor: this.floor,
          player: this.player.serialize ? this.player.serialize() : null,
          inventory: (NH.Inventory && NH.Inventory.serialize) ? NH.Inventory.serialize() : null
        });
      } catch (e) {}
    },

    buildFloor(floor) {
      const d = NH.Dungeon.generate(floor, {});
      this.dungeon = d;
      this.bossCleared = false;
      this.boss = null;
      this.enemies = [];
      this.chests = (d.chests || []).map(c => ({ x: c.x, y: c.y, loot: c.loot, opened: false }));
      this.pickups = (d.pickups || []).map(p => ({ x: p.x, y: p.y, kind: p.kind, taken: false }));

      // place player at start
      this.player.x = d.startPx.x; this.player.y = d.startPx.y;

      // spawn enemies or boss
      if (d.isBossFloor && NH.Bosses) {
        const cx = d.startPx.x, cy = d.startPx.y;
        // put the boss roughly in the arena centre (far from start if possible)
        const bx = d.stairsPx ? (d.startPx.x + d.stairsPx.x) / 2 : d.pixelW / 2;
        const by = d.stairsPx ? (d.startPx.y + d.stairsPx.y) / 2 : d.pixelH / 2;
        this.boss = NH.Bosses.spawn(d.bossKind, bx, by);
      } else if (NH.Enemies) {
        for (const s of (d.spawns || [])) {
          const e = NH.Enemies.spawn(s.kind, s.x, s.y);
          if (e) this.enemies.push(e);
        }
      }
      this.fade = 1;
      this.flash = 0.6;
      this.showMsg(d.isBossFloor ? 'FLOOR ' + floor + ' — BOSS' : 'FLOOR ' + floor);
      NH.Camera.follow(this.player.x, this.player.y, d.pixelW, d.pixelH);
    },

    gotoFloor(floor) {
      if (floor > NH.TOTAL_FLOORS) { this.win = 0.2; return; }
      this.floor = floor;
      if (NH.Audio) NH.Audio.music(NH.bossForFloor(floor) ? 'boss' : 'dungeon');
      this.buildFloor(floor);
      this.save();
    },

    update(dt) {
      if (this.miss.length) return;

      // timers
      if (this.fade > 0) this.fade = Math.max(0, this.fade - dt * 1.6);
      if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 1.4);
      if (this.msgT > 0) this.msgT -= dt;

      // game over / victory transitions
      if (this.over > 0) { this.over -= dt; if (this.over <= 0) { NH.Game.setScene('gameover', { floor: this.floor }); return; } }
      if (this.win > 0) { this.win -= dt; if (this.win <= 0) { NH.Game.setScene('victory', { floor: this.floor }); return; } }

      // ---- menu toggles ----
      const M = NH.Menus;
      if (M) {
        if (NH.Input.pressed('KeyI')) M.toggle('inventory');
        if (NH.Input.pressed('KeyM')) M.toggle('map');
        if (NH.Input.pressed('KeyQ')) M.toggle('quests');
        if (NH.Input.pressed('KeyP')) M.toggle('equip');
        if (NH.Input.pressed('Escape')) { if (M.isOpen()) M.closeAll(); else M.toggle('options'); }
      }
      const paused = M ? M.isOpen() : false;
      if (paused || this.over > 0) { return; }

      const d = this.dungeon, p = this.player;
      const isSolidPx = (px, py) => d.isSolidPx(px, py);

      // ---- player ----
      p.update(dt, {
        input: NH.Input, dungeon: d, isSolidPx,
        onAttack: (pl) => { if (NH.Combat && NH.Combat.playerVapeAttack) NH.Combat.playerVapeAttack(pl); },
        menuOpen: false
      });

      // ---- enemies ---- (enemies array is shared so the Lungs boss can adopt summoned minions)
      const ectx = { player: p, dungeon: d, isSolidPx, fx: NH.FX, enemies: this.enemies };
      for (let i = 0; i < this.enemies.length; i++) { const e = this.enemies[i]; if (!e.dead) e.update(dt, ectx); }
      if (this.boss && !this.boss.dead) this.boss.update(dt, ectx);

      // ---- combat (projectiles) ----
      if (NH.Combat && NH.Combat.update) {
        const targets = this.boss && !this.boss.dead ? this.enemies.concat([this.boss]) : this.enemies;
        NH.Combat.update(dt, { player: p, enemies: targets, dungeon: d, isSolidPx });
      }

      // ---- reward & cull dead enemies ----
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.dead && !e._rewarded) {
          e._rewarded = true;
          if (p.addXp) p.addXp(e.xpDrop || 5);
          if (p.addCoins) p.addCoins(e.coinDrop || 1);
          if (NH.FX) NH.FX.floatText(e.x, e.y - 18, '+' + (e.xpDrop || 5) + ' XP', '#3fa9f5');
          this.enemies.splice(i, 1);
        }
      }

      // ---- pickups ----
      for (const it of this.pickups) {
        if (it.taken) continue;
        if (overlapDist(p.x, p.y, it.x, it.y, 18)) {
          it.taken = true;
          this.collect(it.kind, it.x, it.y);
        }
      }

      // ---- chests ----
      for (const c of this.chests) {
        if (c.opened) continue;
        if (overlapDist(p.x, p.y, c.x, c.y, 22)) {
          c.opened = true;
          const cell = d.cellOf(c.x, c.y);
          if (d.setTile) d.setTile(cell.cx, cell.cy, NH.TT.CHEST_OPEN);
          if (NH.Audio) NH.Audio.play('open');
          const loot = c.loot || this.randomLoot();
          if (NH.Inventory && NH.Inventory.add) NH.Inventory.add(loot, 1);
          if (NH.FX) NH.FX.floatText(c.x, c.y - 18, this.itemName(loot), '#f1c64b');
          p.addCoins && p.addCoins(5 + (this.floor * 2));
        }
      }

      // ---- stairs / descend ----
      const canDescend = !d.isBossFloor || this.bossCleared;
      if (canDescend && d.stairsPx && overlapDist(p.x, p.y, d.stairsPx.x, d.stairsPx.y, 18)) {
        if (NH.Audio) NH.Audio.play('door');
        if (this.floor >= NH.TOTAL_FLOORS) this.win = 0.2;
        else this.gotoFloor(this.floor + 1);
        return;
      }

      // ---- fx + camera ----
      if (NH.FX && NH.FX.update) NH.FX.update(dt);
      NH.Camera.follow(p.x, p.y, d.pixelW, d.pixelH);
    },

    randomLoot() {
      const pool = ['vape', 'cigarette', 'snus', 'juice', 'healthpack', 'nicsalts', 'nicpouch'];
      return pool[(Math.random() * pool.length) | 0];
    },
    itemName(id) {
      if (NH.Items && NH.Items.DB && NH.Items.DB[id]) return NH.Items.DB[id].name;
      return id;
    },
    collect(kind, x, y) {
      const p = this.player;
      if (kind === 'coin') {
        const v = 3 + ((Math.random() * 5) | 0);
        p.addCoins && p.addCoins(v);
        if (NH.FX) { NH.FX.coinPop(x, y); NH.FX.floatText(x, y - 14, '+' + v, '#f1c64b'); }
        return;
      }
      if (kind === 'powerup') {
        const ids = NH.Items && NH.Items.POWERUPS ? Object.keys(NH.Items.POWERUPS) : [];
        if (ids.length) {
          const id = ids[(Math.random() * ids.length) | 0];
          NH.Items.POWERUPS[id].apply && NH.Items.POWERUPS[id].apply(p);
          if (NH.Audio) NH.Audio.play('powerup');
          if (NH.FX) NH.FX.floatText(x, y - 14, NH.Items.POWERUPS[id].name || id, '#a35cd8');
        }
        return;
      }
      // else treat as item id
      if (NH.Items && NH.Items.POWERUPS && NH.Items.POWERUPS[kind]) {
        NH.Items.POWERUPS[kind].apply && NH.Items.POWERUPS[kind].apply(p);
        if (NH.Audio) NH.Audio.play('powerup');
        return;
      }
      if (NH.Inventory && NH.Inventory.add) {
        NH.Inventory.add(kind, 1);
        if (NH.Audio) NH.Audio.play('item');
        if (NH.FX) NH.FX.floatText(x, y - 14, this.itemName(kind), '#45e0d8');
      }
    },

    render(ctx) {
      const P = NH.PAL;
      ctx.fillStyle = P.bg0; ctx.fillRect(0, 0, NH.VIEW_W, NH.VIEW_H);

      if (this.miss.length) {
        ctx.fillStyle = P.red; ctx.textAlign = 'center';
        ctx.font = 'bold 16px "Courier New", monospace';
        ctx.fillText('Waiting for modules:', NH.VIEW_W / 2, NH.VIEW_H / 2 - 10);
        ctx.fillStyle = P.text; ctx.font = '12px "Courier New", monospace';
        ctx.fillText(this.miss.join(', '), NH.VIEW_W / 2, NH.VIEW_H / 2 + 12);
        ctx.textAlign = 'left';
        return;
      }

      const d = this.dungeon, cam = NH.Camera;

      // dungeon tiles
      if (NH.Dungeon.render) NH.Dungeon.render(ctx, d, cam);

      // pickups (draw simple icons via NH.Icons if available)
      for (const it of this.pickups) {
        if (it.taken) continue;
        const sx = it.x - cam.x, sy = it.y - cam.y;
        if (sx < -16 || sy < -16 || sx > NH.VIEW_W + 16 || sy > NH.VIEW_H + 16) continue;
        let icon = it.kind === 'coin' ? 'coin_gold' : it.kind === 'powerup' ? 'pu_strength' : null;
        const bob = Math.sin((performance.now() / 300) + it.x) * 2;
        if (NH.Icons && icon && NH.Icons.has && NH.Icons.has(icon)) NH.Icons.draw(ctx, icon, sx - 8, sy - 8 + bob, 16);
        else { ctx.fillStyle = P.gold; ctx.fillRect(sx - 4, sy - 4 + bob, 8, 8); }
      }

      // entities sorted by y (painter's order)
      const ents = this.enemies.filter(e => !e.dead).slice();
      ents.push(this.player);
      if (this.boss && !this.boss.dead) ents.push(this.boss);
      ents.sort((a, b) => a.y - b.y);
      for (const e of ents) if (e.render) e.render(ctx, cam);

      // projectiles + fx on top
      if (NH.Combat && NH.Combat.render) NH.Combat.render(ctx, cam);
      if (NH.FX && NH.FX.render) NH.FX.render(ctx, cam);

      // HUD
      if (NH.HUD && NH.HUD.render) {
        NH.HUD.render(ctx, {
          player: this.player,
          inventory: NH.Inventory,
          floor: this.floor,
          boss: this.boss && !this.boss.dead ? this.boss : null
        });
      }

      // centre floor banner
      if (this.msgT > 0) {
        const a = Math.min(1, this.msgT);
        ctx.globalAlpha = a; ctx.textAlign = 'center';
        ctx.fillStyle = P.ink; ctx.fillRect(NH.VIEW_W / 2 - 120, 54, 240, 30);
        ctx.strokeStyle = P.orange; ctx.lineWidth = 2; ctx.strokeRect(NH.VIEW_W / 2 - 120, 54, 240, 30);
        ctx.fillStyle = P.orange; ctx.font = 'bold 16px "Courier New", monospace';
        ctx.fillText(this.msg, NH.VIEW_W / 2, 74);
        ctx.globalAlpha = 1; ctx.textAlign = 'left';
      }

      // controls hint (bottom)
      ctx.globalAlpha = 0.5; ctx.fillStyle = P.textDim; ctx.font = '9px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('WASD move · SPACE vape · I inventory · M map · Esc options', NH.VIEW_W / 2, NH.VIEW_H - 6);
      ctx.textAlign = 'left'; ctx.globalAlpha = 1;

      // fades / flash
      if (this.flash > 0) { ctx.globalAlpha = this.flash * 0.6; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, NH.VIEW_W, NH.VIEW_H); ctx.globalAlpha = 1; }
      if (this.fade > 0) { ctx.globalAlpha = this.fade; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, NH.VIEW_W, NH.VIEW_H); ctx.globalAlpha = 1; }
    }
  };

  NH.Game.addScene('play', Play);

  // ---------------- game over ----------------
  NH.Game.addScene('gameover', {
    enter(params) { this.floor = (params && params.floor) || 1; this.t = 0; if (NH.Audio) { NH.Audio.music(null); NH.Audio.play('death'); } },
    update(dt) {
      this.t += dt;
      if (this.t > 0.6 && (NH.Input.pressed('Enter') || NH.Input.pressed('Space'))) NH.Game.setScene(NH.Game.has('title') ? 'title' : 'play', { newGame: true });
    },
    render(ctx) {
      const P = NH.PAL;
      ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, NH.VIEW_W, NH.VIEW_H);
      ctx.textAlign = 'center';
      ctx.fillStyle = P.red; ctx.font = 'bold 34px "Courier New", monospace';
      ctx.fillText('YOU DIED', NH.VIEW_W / 2, NH.VIEW_H / 2 - 10);
      ctx.fillStyle = P.textDim; ctx.font = '13px "Courier New", monospace';
      ctx.fillText('The addiction won on floor ' + this.floor + '.', NH.VIEW_W / 2, NH.VIEW_H / 2 + 18);
      if (this.t > 0.6 && Math.floor(this.t * 2) % 2 === 0) ctx.fillText('Press ENTER', NH.VIEW_W / 2, NH.VIEW_H / 2 + 46);
      ctx.textAlign = 'left';
    }
  });

  // ---------------- victory ----------------
  NH.Game.addScene('victory', {
    enter(params) { this.floor = (params && params.floor) || NH.TOTAL_FLOORS; this.t = 0; if (NH.Audio) { NH.Audio.music(null); NH.Audio.play('levelup'); } NH.Save.clear(); },
    update(dt) {
      this.t += dt;
      if (this.t > 0.8 && (NH.Input.pressed('Enter') || NH.Input.pressed('Space'))) NH.Game.setScene(NH.Game.has('title') ? 'title' : 'play', { newGame: true });
    },
    render(ctx) {
      const P = NH.PAL;
      ctx.fillStyle = '#06120e'; ctx.fillRect(0, 0, NH.VIEW_W, NH.VIEW_H);
      ctx.textAlign = 'center';
      ctx.fillStyle = P.teal; ctx.font = 'bold 30px "Courier New", monospace';
      ctx.fillText('FREEDOM', NH.VIEW_W / 2, NH.VIEW_H / 2 - 16);
      ctx.fillStyle = P.orange; ctx.font = 'bold 16px "Courier New", monospace';
      ctx.fillText('You beat the Lungs of Addiction.', NH.VIEW_W / 2, NH.VIEW_H / 2 + 10);
      ctx.fillStyle = P.textDim; ctx.font = '12px "Courier New", monospace';
      ctx.fillText('Nicotine Hero — cleared.', NH.VIEW_W / 2, NH.VIEW_H / 2 + 30);
      if (this.t > 0.8 && Math.floor(this.t * 2) % 2 === 0) ctx.fillText('Press ENTER', NH.VIEW_W / 2, NH.VIEW_H / 2 + 56);
      ctx.textAlign = 'left';
    }
  });

})(window.NH = window.NH || {});
