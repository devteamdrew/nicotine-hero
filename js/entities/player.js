// js/entities/player.js — the player entity/controller for Nicotine Hero.
// Real-time top-down action: movement w/ axis-separated wall collision, a vape
// attack that spends nicotine, hearts/XP/level progression, and save support.
// Self-registers as NH.Player. No top-level throws; tolerant of missing modules.
(function (NH) {
  'use strict';

  var clamp = NH.clamp || function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; };
  var PAL = NH.PAL || {};

  // Map a logical state to the sheet "state key" used in sprite names.
  function stateKey(state) {
    if (state === 'dead') return 'defeat';
    if (state === 'hurt') return 'hurt';
    if (state === 'attack') return 'attack';
    if (state === 'walk') return 'walk';
    return 'idle';
  }

  // Build the sheet name for a given state+dir. hurt/defeat are direction-less.
  function sheetNameFor(state, dir) {
    var key = stateKey(state);
    if (key === 'hurt') return 'player_hurt';
    if (key === 'defeat') return 'player_defeat';
    return 'player_' + key + '_' + dir;
  }

  var Player = {
    create: function (px, py) {
      var p = {
        // ---- transform / hitbox ----
        x: px, y: py, w: 18, h: 26,
        dir: 'down', facing: 1,
        state: 'idle',

        // ---- vitals & progression ----
        hearts: 3, maxHearts: 3,
        level: 1, xp: 0, xpToNext: 20,
        nicotine: 50, maxNicotine: 100,
        coins: 0,

        // ---- combat / movement ----
        speed: 95,
        attackPower: 8,
        invuln: 0,
        attackCd: 0,
        attackTimer: 0,
        hurtTimer: 0,
        animTime: 0,

        // ---- transient flags ----
        buffs: {},
        _nicDrainAcc: 0
      };

      // ============================================================
      // UPDATE
      // ============================================================
      p.update = function (dt, world) {
        world = world || {};
        var input = world.input || NH.Input;
        var isSolid = world.isSolidPx || (world.dungeon && world.dungeon.isSolidPx) ||
          function () { return false; };

        // advance animation clock always
        this.animTime += dt;

        // tick timers always (so hurt/invuln recover even while frozen / dead)
        if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
        if (this.attackCd > 0) this.attackCd = Math.max(0, this.attackCd - dt);
        if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
        if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);

        // Frozen states: menu open or dead -> timers/anim only, no input.
        if (world.menuOpen || this.state === 'dead') {
          if (this.state !== 'dead') {
            // resolve any lingering hurt/attack so we don't get stuck
            if (this.hurtTimer <= 0 && this.state === 'hurt') this.state = 'idle';
            if (this.attackTimer <= 0 && this.state === 'attack') this.state = 'idle';
          }
          return;
        }

        // -------- mild withdrawal: very slow passive nicotine drain --------
        // ~0.5 NIC/sec, never lethal (only affects the nicotine resource).
        this._nicDrainAcc += dt;
        if (this._nicDrainAcc >= 1) {
          var whole = Math.floor(this._nicDrainAcc);
          this._nicDrainAcc -= whole;
          this.nicotine = clamp(this.nicotine - 0.5 * whole, 0, this.maxNicotine);
        }

        // -------- movement (axis-separated collision / wall-slide) --------
        var ax = input && input.axis ? input.axis() : { x: 0, y: 0 };
        var vx = ax.x, vy = ax.y;
        var speedMul = (this.buffs && this.buffs.speed) ? this.buffs.speed : 1;
        var spd = this.speed * speedMul;

        var moving = (vx !== 0 || vy !== 0);

        if (moving) {
          var hw = this.w / 2, hh = this.h / 2;

          // --- X axis ---
          if (vx !== 0) {
            var nx = this.x + vx * spd * dt;
            // four corners of the hitbox at the proposed X (current Y)
            var bx = (vx > 0) ? (nx + hw) : (nx - hw);
            if (!isSolid(bx, this.y - hh) && !isSolid(bx, this.y + hh - 1)) {
              this.x = nx;
            }
          }
          // --- Y axis ---
          if (vy !== 0) {
            var ny = this.y + vy * spd * dt;
            var by = (vy > 0) ? (ny + hh) : (ny - hh);
            if (!isSolid(this.x - hw, by) && !isSolid(this.x + hw - 1, by)) {
              this.y = ny;
            }
          }

          // -------- facing / dir from movement intent --------
          if (Math.abs(vx) > Math.abs(vy)) {
            this.dir = 'side';
            this.facing = vx < 0 ? -1 : 1;
          } else if (vy < 0) {
            this.dir = 'up';
          } else if (vy > 0) {
            this.dir = 'down';
          }
        }

        // -------- attack --------
        var pressedAttack = input && input.pressed && input.pressed('Space');
        if (pressedAttack && this.attackCd <= 0 && this.nicotine >= 10) {
          this.state = 'attack';
          this.attackCd = 0.45;
          this.attackTimer = 0.25;
          this.nicotine = clamp(this.nicotine - 10, 0, this.maxNicotine);
          if (typeof world.onAttack === 'function') world.onAttack(this);
        }

        // -------- resolve state (priority: dead > hurt > attack > walk/idle) --------
        if (this.hurtTimer > 0) {
          this.state = 'hurt';
        } else if (this.attackTimer > 0) {
          this.state = 'attack';
        } else {
          this.state = moving ? 'walk' : 'idle';
        }
      };

      // ============================================================
      // RENDER
      // ============================================================
      p.render = function (ctx, camera) {
        camera = camera || { x: 0, y: 0 };

        // blink while invulnerable (skip drawing on alternating ~0.08s windows)
        if (this.invuln > 0) {
          var phase = Math.floor(this.animTime / 0.08) % 2;
          if (phase === 0) return;
        }

        var sheetName = sheetNameFor(this.state, this.dir);
        var flip = (this.dir === 'side' && this.facing < 0);

        // compute frame from animTime & sheet fps
        var frame = 0;
        var sheet = NH.Assets && NH.Assets.get ? NH.Assets.get(sheetName) : null;
        if (sheet) {
          var fps = sheet.fps || 8;
          frame = Math.floor(this.animTime * fps);
        }

        // draw foot-anchored & scaled up so the player reads at the same scale as
        // the (larger) extracted enemy art.
        var cx = this.x - camera.x;
        var baseY = this.y - camera.y + 10;

        var drew = false;
        if (NH.Assets && NH.Assets.drawSprite) {
          drew = NH.Assets.drawSprite(ctx, sheetName, frame, cx, baseY, 40, flip);
        }

        if (!drew) {
          // visible fallback so the player is never invisible
          var shirt = PAL.shirt || '#5a86bd';
          ctx.fillStyle = shirt;
          ctx.fillRect((this.x - camera.x - this.w / 2) | 0,
                       (this.y - camera.y - this.h) | 0,
                       this.w | 0, this.h | 0);
          // a little head block
          ctx.fillStyle = PAL.skin || '#caa07a';
          ctx.fillRect((this.x - camera.x - 5) | 0,
                       (this.y - camera.y - this.h - 8) | 0, 10, 9);
        }
      };

      // ============================================================
      // COMBAT / STAT METHODS
      // ============================================================
      p.takeDamage = function (n) {
        if (this.invuln > 0 || this.state === 'dead') return;
        this.hearts = Math.max(0, this.hearts - n);
        this.invuln = 1.0;
        this.state = 'hurt';
        this.hurtTimer = 0.35;
        if (NH.Camera && NH.Camera.addShake) NH.Camera.addShake(6);
        if (NH.Audio && NH.Audio.play) NH.Audio.play('hurt');
        if (NH.FX && NH.FX.floatText) NH.FX.floatText(this.x, this.y - 20, '-' + n, '#e23b4e');
        if (this.hearts <= 0) {
          this.state = 'dead';
          this.hurtTimer = 0;
          this.attackTimer = 0;
          if (NH.Audio && NH.Audio.play) NH.Audio.play('death');
          if (NH.emit) NH.emit('player_dead');
        }
      };

      p.heal = function (h) {
        this.hearts = Math.min(this.maxHearts, this.hearts + h);
        if (NH.FX && NH.FX.floatText) NH.FX.floatText(this.x, this.y - 20, '+' + h + '❤', '#6bbf3a');
      };

      p.addNicotine = function (n) {
        this.nicotine = clamp(this.nicotine + n, 0, this.maxNicotine);
        if (NH.FX && NH.FX.floatText) NH.FX.floatText(this.x, this.y - 20, '+' + n + ' NIC', '#f2a23a');
      };

      p.addCoins = function (n) {
        this.coins += n;
        if (NH.Audio && NH.Audio.play) NH.Audio.play('coin');
      };

      p.addXp = function (n) {
        this.xp += n;
        while (this.xp >= this.xpToNext) {
          this.xp -= this.xpToNext;
          this.level++;
          this.xpToNext = Math.round(this.xpToNext * 1.4);
          // keep maxHearts at 3, but a level-up refills hearts.
          this.hearts = this.maxHearts;
          if (NH.emit) NH.emit('levelup', this);
          if (NH.Audio && NH.Audio.play) NH.Audio.play('levelup');
        }
      };

      // ============================================================
      // ATTACK ORIGIN (muzzle point ~16px in front of the player)
      // ============================================================
      p.attackOrigin = function () {
        var ox = 0, oy = 0;
        var reach = 16;
        if (this.dir === 'side') {
          ox = reach * this.facing;
        } else if (this.dir === 'up') {
          oy = -reach;
        } else { // down
          oy = reach;
        }
        return { x: this.x + ox, y: this.y + oy, dir: this.dir, facing: this.facing };
      };

      // ============================================================
      // SAVE / RESTORE
      // ============================================================
      p.serialize = function () {
        return {
          x: this.x, y: this.y,
          dir: this.dir, facing: this.facing,
          hearts: this.hearts, maxHearts: this.maxHearts,
          level: this.level, xp: this.xp, xpToNext: this.xpToNext,
          nicotine: this.nicotine, maxNicotine: this.maxNicotine,
          coins: this.coins,
          speed: this.speed, attackPower: this.attackPower,
          buffs: JSON.parse(JSON.stringify(this.buffs || {}))
        };
      };

      p.restore = function (data) {
        if (!data) return this;
        if (data.x != null) this.x = data.x;
        if (data.y != null) this.y = data.y;
        if (data.dir != null) this.dir = data.dir;
        if (data.facing != null) this.facing = data.facing;
        if (data.hearts != null) this.hearts = data.hearts;
        if (data.maxHearts != null) this.maxHearts = data.maxHearts;
        if (data.level != null) this.level = data.level;
        if (data.xp != null) this.xp = data.xp;
        if (data.xpToNext != null) this.xpToNext = data.xpToNext;
        if (data.nicotine != null) this.nicotine = data.nicotine;
        if (data.maxNicotine != null) this.maxNicotine = data.maxNicotine;
        if (data.coins != null) this.coins = data.coins;
        if (data.speed != null) this.speed = data.speed;
        if (data.attackPower != null) this.attackPower = data.attackPower;
        if (data.buffs != null) this.buffs = data.buffs;
        // reset transient combat state
        this.state = 'idle';
        this.invuln = 0; this.attackCd = 0; this.attackTimer = 0; this.hurtTimer = 0;
        return this;
      };

      return p;
    }
  };

  NH.Player = Player;

})(window.NH = window.NH || {});
