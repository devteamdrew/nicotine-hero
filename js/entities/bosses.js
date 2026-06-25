// js/entities/bosses.js — NH.Bosses: the three floor bosses for Nicotine Hero.
// A boss is a BIG enemy: same entity interface (x,y,w,h,hp,dead,update,render,
// takeDamage) plus a display `name`, a fat `hp/maxHp` bar (drawn by the HUD), and
// multi-PHASE attack patterns that escalate as the boss is worn down.
//
// IMPORTANT: NH.Combat is owned by the enemies module. We only CALL it — we read
// NH.Combat.projectiles and call NH.Combat.spawnEnemyShot. Every projectile we
// push matches the enemies-module shape so NH.Combat.update moves & collides it:
//   { owner:'enemy', x, y, vx, vy, damage, life, r, type:'vapor' }
// All optional modules (Combat, FX, Enemies, Audio, Camera, Assets) are guarded so
// this file never throws at load and never crashes if a sibling module is absent.
(function (NH) {
  'use strict';

  var clamp = NH.clamp || function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; };
  var dist = NH.dist || function (ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); };
  var PAL = NH.PAL || {};
  var TAU = Math.PI * 2;

  // ---- per-kind tuning ---------------------------------------------------
  // Sizes ~56, HP big, escalating. xp/coins are large rewards (applied by the
  // play scene when it sees boss.dead).
  var DEFS = {
    tobacco_tyrant: {
      name: 'The Tobacco Tyrant',
      w: 56, h: 56, maxHp: 120, speed: 38, damage: 1,
      xpDrop: 120, coinDrop: 80, color: '#2a2630', accent: PAL.orange || '#f2a23a'
    },
    cloud_king: {
      name: 'The Cloud King',
      w: 56, h: 56, maxHp: 170, speed: 56, damage: 1,
      xpDrop: 180, coinDrop: 120, color: PAL.smoke || '#cfd6df', accent: PAL.teal || '#45e0d8'
    },
    lungs: {
      name: 'Lungs of Addiction',
      w: 58, h: 58, maxHp: 220, speed: 14, damage: 1,
      xpDrop: 260, coinDrop: 160, color: PAL.redD || '#a8233a', accent: PAL.green || '#6bbf3a'
    }
  };

  // ---- helpers -----------------------------------------------------------

  // Safe access to the shared projectile array (owned by the enemies module).
  function projArray() {
    if (NH.Combat && Array.isArray(NH.Combat.projectiles)) return NH.Combat.projectiles;
    return null;
  }

  // Push one enemy-owned projectile in the canonical shape. No-op (safe) if the
  // Combat module hasn't loaded yet. Caps the array so a runaway pattern can't
  // balloon memory if the play scene isn't pruning for some reason.
  function shoot(x, y, vx, vy, damage, life, r) {
    var arr = projArray();
    if (!arr) return;
    if (arr.length > 400) return;
    arr.push({
      owner: 'enemy',
      x: x, y: y, vx: vx, vy: vy,
      damage: damage == null ? 1 : damage,
      life: life == null ? 3 : life,
      r: r == null ? 5 : r,
      type: 'vapor'
    });
  }

  // Fire a shot aimed from (x,y) toward the player, with an angular offset.
  function shootAt(x, y, player, speed, angOff, damage, life, r) {
    var tx = player ? player.x : x;
    var ty = player ? player.y : y;
    var a = Math.atan2(ty - y, tx - x) + (angOff || 0);
    shoot(x, y, Math.cos(a) * speed, Math.sin(a) * speed, damage, life, r);
  }

  var fxOf = function (ctx) { return (ctx && ctx.fx) || NH.FX || null; };

  // ------------------------------------------------------------------------
  // BOSS FACTORY
  // ------------------------------------------------------------------------
  function makeBoss(kind, x, y) {
    var def = DEFS[kind] || DEFS.tobacco_tyrant;

    var boss = {
      // ---- identity / transform ----
      kind: kind,
      name: def.name,
      x: x, y: y,
      w: def.w, h: def.h,
      dir: 'down', facing: 1,

      // ---- vitals ----
      hp: def.maxHp, maxHp: def.maxHp,
      damage: def.damage,
      speed: def.speed,
      xpDrop: def.xpDrop, coinDrop: def.coinDrop,

      // ---- state machine ----
      state: 'idle',
      dead: false,
      hitFlash: 0,
      phase: 0,            // 0 = full, 1 = bloodied (<66%), 2 = enraged (<33%)
      timer: 0,            // generic cooldown clock
      animTime: 0,

      // ---- internal pattern bookkeeping ----
      _atkCd: 1.2,         // time until next attack
      _kx: 0, _ky: 0,      // knockback velocity (decays)
      _touchCd: 0,         // contact-damage cooldown
      _dash: null,         // active dash {vx,vy,t}
      _minions: []         // tracked summoned minions (lungs)
    };

    // ====================================================================
    // PHASE RESOLUTION  ( >66% -> 0 , 33..66% -> 1 , <33% -> 2 )
    // ====================================================================
    boss._resolvePhase = function () {
      var frac = this.maxHp > 0 ? this.hp / this.maxHp : 0;
      var np = frac > 0.66 ? 0 : frac > 0.33 ? 1 : 2;
      if (np !== this.phase) {
        this.phase = np;
        // a brief tell + screen punch on each escalation
        if (NH.Camera && NH.Camera.addShake) NH.Camera.addShake(6);
        var fx = NH.FX;
        if (fx && fx.nicSaltBurst) fx.nicSaltBurst(this.x, this.y);
      }
    };

    // ====================================================================
    // SHARED MOVEMENT — step toward a target with axis-separated wall slide.
    // ====================================================================
    boss._moveToward = function (dt, tx, ty, spd, isSolid) {
      var dx = tx - this.x, dy = ty - this.y;
      var d = Math.hypot(dx, dy) || 1;
      var nvx = (dx / d) * spd, nvy = (dy / d) * spd;
      this._tryMove(dt, nvx, nvy, isSolid);
      // facing from horizontal intent
      if (Math.abs(dx) > 2) this.facing = dx < 0 ? -1 : 1;
      this.dir = Math.abs(dx) > Math.abs(dy) ? 'side' : (dy < 0 ? 'up' : 'down');
    };

    // Move by velocity (px/s) with axis-separated collision against isSolid.
    boss._tryMove = function (dt, vx, vy, isSolid) {
      isSolid = isSolid || function () { return false; };
      var hw = this.w / 2, hh = this.h / 2;
      if (vx) {
        var nx = this.x + vx * dt;
        var bx = vx > 0 ? nx + hw : nx - hw;
        if (!isSolid(bx, this.y - hh) && !isSolid(bx, this.y + hh - 1)) this.x = nx;
      }
      if (vy) {
        var ny = this.y + vy * dt;
        var by = vy > 0 ? ny + hh : ny - hh;
        if (!isSolid(this.x - hw, by) && !isSolid(this.x + hw - 1, by)) this.y = ny;
      }
    };

    // Contact damage to the player (melee body), on its own cooldown.
    boss._touch = function (player) {
      if (!player || player.state === 'dead') return;
      if (this._touchCd > 0) return;
      var pw = player.w || 18, ph = player.h || 26;
      var a = { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h };
      var b = { x: player.x - pw / 2, y: player.y - ph / 2, w: pw, h: ph };
      if (NH.rectsOverlap ? NH.rectsOverlap(a, b)
        : (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y)) {
        if (player.takeDamage) player.takeDamage(this.damage);
        this._touchCd = 0.8;
      }
    };

    // ====================================================================
    // UPDATE — ctx = { player, dungeon, isSolidPx, fx }
    // ====================================================================
    boss.update = function (dt, ctx) {
      if (!(dt > 0)) dt = 0;
      this.animTime += dt;
      if (this.dead) return;

      ctx = ctx || {};
      var player = ctx.player || null;
      var isSolid = ctx.isSolidPx || (ctx.dungeon && ctx.dungeon.isSolidPx) ||
        function () { return false; };
      var fx = fxOf(ctx);

      // tick timers
      if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
      if (this._touchCd > 0) this._touchCd = Math.max(0, this._touchCd - dt);
      this.timer += dt;

      // knockback decay (applied as velocity, respects walls)
      if (this._kx || this._ky) {
        this._tryMove(dt, this._kx, this._ky, isSolid);
        var decay = Math.pow(0.0008, dt); // ~strong damping
        this._kx *= decay; this._ky *= decay;
        if (Math.abs(this._kx) < 2) this._kx = 0;
        if (Math.abs(this._ky) < 2) this._ky = 0;
      }

      this._resolvePhase();

      // dispatch to the per-kind brain
      if (this.kind === 'cloud_king') this._updCloudKing(dt, player, isSolid, fx);
      else if (this.kind === 'lungs') this._updLungs(dt, player, isSolid, fx, ctx);
      else this._updTobaccoTyrant(dt, player, isSolid, fx);

      // body contact damage every frame
      this._touch(player);
    };

    // --------------------------------------------------------------------
    // TOBACCO TYRANT — lumbers in, fires escalating cigar SPREAD volleys,
    // trails cigar smoke. Phases add projectiles & shorten the volley gap.
    // --------------------------------------------------------------------
    boss._updTobaccoTyrant = function (dt, player, isSolid, fx) {
      this.state = 'idle';
      // lumber toward the player (slow); enrage speeds him up a touch
      if (player) {
        var spd = this.speed * (1 + this.phase * 0.18);
        var d = dist(this.x, this.y, player.x, player.y);
        if (d > 44) { this._moveToward(dt, player.x, player.y, spd, isSolid); this.state = 'walk'; }
      }

      // ambient cigar smoke from the lit cigar (~mouth height)
      if (fx && fx.cigSmoke && Math.random() < 0.18) {
        fx.cigSmoke(this.x + this.facing * 14, this.y - 18);
      }

      // SPREAD volley
      this._atkCd -= dt;
      if (this._atkCd <= 0 && player) {
        var gap = [2.0, 1.5, 1.0][this.phase];
        this._atkCd = gap;
        var count = [3, 5, 7][this.phase];        // pellets in the fan
        var spread = 0.55;                        // total fan half-angle-ish
        var spd2 = 120 + this.phase * 18;
        var ox = this.x + this.facing * 10, oy = this.y - 6;
        for (var i = 0; i < count; i++) {
          var t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1; // -1..1
          shootAt(ox, oy, player, spd2, t * spread, this.damage, 3.2, 6);
        }
        // phase 2: lob a couple of wide flankers too
        if (this.phase >= 2) {
          shootAt(ox, oy, player, spd2 * 0.9, 0.95, this.damage, 3.5, 6);
          shootAt(ox, oy, player, spd2 * 0.9, -0.95, this.damage, 3.5, 6);
        }
        if (fx && fx.cigSmoke) fx.cigSmoke(ox, oy);
        if (NH.Audio && NH.Audio.play) NH.Audio.play('vape');
      }
    };

    // --------------------------------------------------------------------
    // CLOUD KING — floats, periodically DASHES across the arena at the
    // player, and emits EXPANDING VAPE RINGS. Leaves vape clouds in its wake.
    // Phases: faster/closer-spaced dashes, denser rings.
    // --------------------------------------------------------------------
    boss._updCloudKing = function (dt, player, isSolid, fx) {
      // ---- active dash ----
      if (this._dash) {
        this._dash.t -= dt;
        this._tryMove(dt, this._dash.vx, this._dash.vy, isSolid);
        this.state = 'walk';
        // billowing vape trail
        if (fx && fx.vapeCloud && Math.random() < 0.7) {
          fx.vapeCloud(this.x, this.y, this._dash.vx * 0.15, this._dash.vy * 0.15);
        }
        if (this._dash.t <= 0) { this._dash = null; this._atkCd = [0.9, 0.7, 0.45][this.phase]; }
        return;
      }

      this.state = 'idle';
      // gentle float toward the player when idling (keeps pressure on)
      if (player) {
        var d = dist(this.x, this.y, player.x, player.y);
        if (d > 70) this._moveToward(dt, player.x, player.y, this.speed * 0.5, isSolid);
        else if (Math.abs(player.x - this.x) > 2) this.facing = player.x < this.x ? -1 : 1;
      }
      // ambient drifting vape
      if (fx && fx.vapeCloud && Math.random() < 0.05) {
        fx.vapeCloud(this.x, this.y - 4, 0, -8);
      }

      this._atkCd -= dt;
      if (this._atkCd <= 0 && player) {
        // alternate between a DASH and a RING based on a toggle
        this._ckToggle = !this._ckToggle;
        if (this._ckToggle) {
          // ---- expanding vape RING: a full circle of outward projectiles ----
          var n = [10, 14, 18][this.phase];
          var spd = 90 + this.phase * 20;
          var base = Math.random() * TAU;
          for (var i = 0; i < n; i++) {
            var a = base + (i / n) * TAU;
            shoot(this.x, this.y, Math.cos(a) * spd, Math.sin(a) * spd, this.damage, 3.4, 6);
          }
          // phase 2: a second, faster ring offset by half a step
          if (this.phase >= 2) {
            var n2 = n, spd2 = spd * 1.4;
            for (var k = 0; k < n2; k++) {
              var a2 = base + ((k + 0.5) / n2) * TAU;
              shoot(this.x, this.y, Math.cos(a2) * spd2, Math.sin(a2) * spd2, this.damage, 3.0, 5);
            }
          }
          if (fx && fx.vapeCloud) fx.vapeCloud(this.x, this.y, 0, 0);
          if (NH.Audio && NH.Audio.play) NH.Audio.play('vape');
          this._atkCd = [1.4, 1.1, 0.8][this.phase];
        } else {
          // ---- DASH across the arena toward the player ----
          var dx = player.x - this.x, dy = player.y - this.y;
          var dd = Math.hypot(dx, dy) || 1;
          var ds = 240 + this.phase * 60;
          this._dash = { vx: (dx / dd) * ds, vy: (dy / dd) * ds, t: 0.45 + this.phase * 0.05 };
          this.facing = dx < 0 ? -1 : 1;
          if (NH.Camera && NH.Camera.addShake) NH.Camera.addShake(4);
          if (NH.Audio && NH.Audio.play) NH.Audio.play('vape');
        }
      }
    };

    // --------------------------------------------------------------------
    // LUNGS OF ADDICTION — near-stationary; breathes TOXIC CONE volleys at
    // the player and periodically SUMMONS 1–2 minions. Phases tighten the
    // breath cadence and the summon cadence.
    // --------------------------------------------------------------------
    boss._updLungs = function (dt, player, isSolid, fx, ctx) {
      this.state = 'idle';
      // barely shuffles — heaves toward the player very slowly so it can't be
      // perfectly kited into a corner forever.
      if (player) {
        var d = dist(this.x, this.y, player.x, player.y);
        if (d > 120) this._moveToward(dt, player.x, player.y, this.speed, isSolid);
        else if (Math.abs(player.x - this.x) > 2) this.facing = player.x < this.x ? -1 : 1;
      }
      // ambient noxious wisps
      if (fx && fx.cigSmoke && Math.random() < 0.12) {
        fx.cigSmoke(this.x + (Math.random() * 2 - 1) * 18, this.y - 10);
      }

      // ---- TOXIC BREATH CONE ----
      this._atkCd -= dt;
      if (this._atkCd <= 0 && player) {
        this._atkCd = [1.6, 1.2, 0.85][this.phase];
        var cone = [5, 7, 9][this.phase];          // pellets across the cone
        var halfArc = 0.45 + this.phase * 0.08;     // cone widens when enraged
        var spd = 105 + this.phase * 15;
        var ax = this.x, ay = this.y - 4;
        var aimA = player ? Math.atan2(player.y - ay, player.x - ax) : 0;
        for (var i = 0; i < cone; i++) {
          var t = cone === 1 ? 0 : (i / (cone - 1)) * 2 - 1; // -1..1
          var a = aimA + t * halfArc;
          shoot(ax, ay, Math.cos(a) * spd, Math.sin(a) * spd, this.damage, 3.2, 6);
        }
        if (fx && fx.cigSmoke) fx.cigSmoke(ax, ay);
        if (NH.Audio && NH.Audio.play) NH.Audio.play('boss');
      }

      // ---- SUMMON minions (only if the enemies module exists) ----
      // Prune dead/removed minions first so the cap reflects what's alive.
      if (this._minions.length) {
        this._minions = this._minions.filter(function (m) { return m && !m.dead; });
      }
      if (NH.Enemies && NH.Enemies.spawn) {
        if (this._summonCd == null) this._summonCd = 4;
        this._summonCd -= dt;
        var cap = [2, 3, 4][this.phase];           // max simultaneous minions
        if (this._summonCd <= 0 && this._minions.length < cap && player) {
          this._summonCd = [7, 5.5, 4][this.phase];
          var howMany = this.phase >= 1 ? 2 : 1;
          for (var s = 0; s < howMany && this._minions.length < cap; s++) {
            var ang = Math.random() * TAU;
            var rad = 36 + Math.random() * 24;
            var mx = this.x + Math.cos(ang) * rad;
            var my = this.y + Math.sin(ang) * rad;
            // don't spawn inside a wall
            if (isSolid(mx, my)) { mx = this.x; my = this.y + 30; }
            var mk = (Math.random() < 0.5) ? 'smoker' : 'vapefiend';
            var m = NH.Enemies.spawn(mk, mx, my);
            if (m) {
              this._minions.push(m);
              // let the play scene adopt it for updating/rendering/rewards
              if (ctx && Array.isArray(ctx.enemies)) ctx.enemies.push(m);
              if (NH.emit) NH.emit('boss_summon', m, this);
              if (fx && fx.nicSaltBurst) fx.nicSaltBurst(mx, my);
            }
          }
          if (NH.Audio && NH.Audio.play) NH.Audio.play('boss');
        }
      }
    };

    // ====================================================================
    // RENDER — bigger sprite (64×64) anchored per the contract. White flash
    // while hitFlash>0; colored fallback rect if the sprite is missing.
    // ====================================================================
    boss.render = function (ctx, camera) {
      camera = camera || { x: 0, y: 0 };
      var flip = this.facing < 0;
      var sheetName = 'boss_' + this.kind + '_idle';

      // frame from animTime & sheet fps
      var frame = 0;
      var sheet = NH.Assets && NH.Assets.get ? NH.Assets.get(sheetName) : null;
      if (sheet) frame = Math.floor(this.animTime * (sheet.fps || 6));

      var cx = this.x - camera.x;
      var baseY = this.y - camera.y + this.h / 2;

      var drew = false;
      if (NH.Assets && NH.Assets.drawSprite) {
        drew = NH.Assets.drawSprite(ctx, sheetName, frame, cx, baseY, 108, flip);
      }

      if (!drew) {
        // fallback: a chunky colored body so the boss is never invisible
        var def = DEFS[this.kind] || DEFS.tobacco_tyrant;
        ctx.fillStyle = def.color;
        ctx.fillRect((this.x - camera.x - this.w / 2) | 0,
                     (this.y - camera.y - this.h / 2) | 0,
                     this.w | 0, this.h | 0);
        ctx.fillStyle = def.accent;
        ctx.fillRect((this.x - camera.x - this.w / 2) | 0,
                     (this.y - camera.y - this.h / 2) | 0,
                     this.w | 0, 4);
        // glowing eyes
        ctx.fillStyle = def.accent;
        ctx.fillRect((this.x - camera.x - 12) | 0, (this.y - camera.y - 8) | 0, 6, 6);
        ctx.fillRect((this.x - camera.x + 6) | 0, (this.y - camera.y - 8) | 0, 6, 6);
      }

      // white hit flash overlay (covers the sprite's footprint)
      if (this.hitFlash > 0) {
        var prev = ctx.globalAlpha;
        ctx.globalAlpha = Math.min(0.8, this.hitFlash / 0.12) * 0.7;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect((this.x - camera.x - this.w / 2) | 0,
                     (this.y - camera.y - this.h / 2) | 0,
                     this.w | 0, this.h | 0);
        ctx.globalAlpha = prev;
      }
    };

    // ====================================================================
    // TAKE DAMAGE — flash, spark, knockback away from the hit; death FX +
    // event. (The play scene reads boss.dead to apply xp/coin rewards.)
    // ====================================================================
    boss.takeDamage = function (n, fromX, fromY) {
      if (this.dead) return;
      this.hp -= n;
      this.hitFlash = 0.12;

      var fx = NH.FX;
      if (fx && fx.hitSpark) fx.hitSpark(this.x, this.y);
      if (fx && fx.floatText) fx.floatText(this.x, this.y - this.h / 2, '-' + n, '#ffffff');
      if (NH.Audio && NH.Audio.play) NH.Audio.play('hit');

      // light knockback away from the damage source (bosses are heavy → gentle)
      if (fromX != null && fromY != null) {
        var dx = this.x - fromX, dy = this.y - fromY;
        var d = Math.hypot(dx, dy) || 1;
        var kb = 70; // px/s, decays fast
        this._kx += (dx / d) * kb;
        this._ky += (dy / d) * kb;
      }

      this._resolvePhase();

      if (this.hp <= 0 && !this.dead) {
        this.hp = 0;
        this.dead = true;
        this.state = 'dead';
        if (fx && fx.nicSaltBurst) fx.nicSaltBurst(this.x, this.y);
        if (NH.Camera && NH.Camera.addShake) NH.Camera.addShake(10);
        if (NH.Audio && NH.Audio.play) NH.Audio.play('boss');
        if (NH.emit) NH.emit('boss_killed', this);
      }
    };

    return boss;
  }

  // ------------------------------------------------------------------------
  // PUBLIC API
  // ------------------------------------------------------------------------
  NH.Bosses = {
    KINDS: (NH.BOSS_KINDS || ['tobacco_tyrant', 'cloud_king', 'lungs']).slice(),
    spawn: function (kind, x, y) {
      if (!DEFS[kind]) kind = 'tobacco_tyrant';
      return makeBoss(kind, x, y);
    },
    // expose defs for any tooling/debug (not required by the contract)
    defs: DEFS
  };

})(window.NH = window.NH || {});
