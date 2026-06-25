// js/entities/enemies.js — Agent 8: NH.Enemies (mob entities) + NH.Combat (projectiles).
// Pure-JS, self-registers on NH. No top-level throws. Robust to missing NH.FX / NH.Audio.
(function (NH) {
  'use strict';

  var PAL = NH.PAL || {};
  var clamp = NH.clamp || function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; };
  var dist = NH.dist || function (ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); };
  var rectsOverlap = NH.rectsOverlap || function (a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  };

  // ---- helpers -------------------------------------------------------------
  function fx() { return NH.FX || null; }
  function audio() { return NH.Audio || null; }
  function playSfx(name) { var a = audio(); if (a && a.play) { try { a.play(name); } catch (e) {} } }

  // Safe solid test: if no fn provided, treat everything as open floor.
  function solidAt(ctx, px, py) {
    var fn = ctx && ctx.isSolidPx;
    if (typeof fn !== 'function' && ctx && ctx.dungeon && ctx.dungeon.isSolidPx) {
      fn = ctx.dungeon.isSolidPx.bind(ctx.dungeon);
    }
    if (typeof fn !== 'function') return false;
    try { return !!fn(px, py); } catch (e) { return false; }
  }

  // Hitbox rect (top-left) for an entity centred on x,y.
  function box(o) { return { x: o.x - o.w / 2, y: o.y - o.h / 2, w: o.w, h: o.h }; }

  // Sample solid at the four corners of a would-be hitbox centred on cx,cy.
  function boxBlocked(ctx, cx, cy, hw, hh) {
    var l = cx - hw + 1, r = cx + hw - 1, t = cy - hh + 1, b = cy + hh - 1;
    return solidAt(ctx, l, t) || solidAt(ctx, r, t) ||
           solidAt(ctx, l, b) || solidAt(ctx, r, b) ||
           solidAt(ctx, cx, t) || solidAt(ctx, cx, b) ||
           solidAt(ctx, l, cy) || solidAt(ctx, r, cy);
  }

  // Axis-separated movement against walls. Returns true if it moved on that axis.
  function moveAxis(e, ctx, dx, dy) {
    var hw = e.w / 2, hh = e.h / 2;
    var moved = false;
    if (dx) {
      var nx = e.x + dx;
      if (!boxBlocked(ctx, nx, e.y, hw, hh)) { e.x = nx; moved = true; }
    }
    if (dy) {
      var ny = e.y + dy;
      if (!boxBlocked(ctx, e.x, ny, hw, hh)) { e.y = ny; moved = true; }
    }
    return moved;
  }

  function dirFromVec(vx, vy) {
    if (Math.abs(vx) > Math.abs(vy)) return 'side';
    return vy < 0 ? 'up' : 'down';
  }

  // Rough line-of-sight: step from a to b, fail if we hit a wall.
  function lineOfSight(ctx, ax, ay, bx, by) {
    var d = dist(ax, ay, bx, by);
    var steps = Math.max(1, (d / 12) | 0);
    var sx = (bx - ax) / steps, sy = (by - ay) / steps;
    var x = ax, y = ay;
    for (var i = 0; i < steps; i++) {
      x += sx; y += sy;
      if (solidAt(ctx, x, y)) return false;
    }
    return true;
  }

  // ---- per-kind tuning -----------------------------------------------------
  // smoker  : fast melee, low hp (swarmer)
  // vapefiend: ranged vapor spitter, medium
  // snusguard: slow tanky melee, high hp + high damage
  // nicsaltwraith: floaty ranged, medium hp, glowing bolts
  var STATS = {
    smoker:        { w: 22, h: 24, hp: 14, speed: 78, damage: 1, xpDrop: 6,  coinDrop: 2, aggro: 190, ranged: false, fallback: '#7a5b3a' },
    vapefiend:     { w: 22, h: 25, hp: 22, speed: 52, damage: 1, xpDrop: 10, coinDrop: 3, aggro: 240, ranged: true,  shotCd: 1.6, fallback: '#2b2030' },
    snusguard:     { w: 24, h: 26, hp: 46, speed: 34, damage: 2, xpDrop: 16, coinDrop: 5, aggro: 150, ranged: false, fallback: '#5d7a44' },
    nicsaltwraith: { w: 22, h: 24, hp: 26, speed: 60, damage: 1, xpDrop: 14, coinDrop: 4, aggro: 260, ranged: true,  shotCd: 1.9, fallback: '#3aa0b8', floaty: true }
  };

  // ===========================================================================
  // Enemy entity
  // ===========================================================================
  function Enemy(kind, x, y) {
    var s = STATS[kind] || STATS.smoker;
    this.kind = kind;
    this.x = x; this.y = y;
    this.w = s.w; this.h = s.h;
    this.hp = s.hp; this.maxHp = s.hp;
    this.dir = 'down'; this.facing = 1;
    this.state = 'idle';
    this.speed = s.speed;
    this.damage = s.damage;
    this.xpDrop = s.xpDrop; this.coinDrop = s.coinDrop;
    this.dead = false;
    this.hitFlash = 0;
    this.aggro = s.aggro;
    this.touchCd = 0;
    // internal
    this._ranged = !!s.ranged;
    this._floaty = !!s.floaty;
    this._shotCd = s.shotCd || 1.7;
    this._shotTimer = 0.4 + Math.random() * (s.shotCd || 1.7); // stagger first shots
    this._fallback = s.fallback;
    this._anim = Math.random() * 4;       // frame phase
    this._wanderT = 0;                    // time left on current wander heading
    this._wvx = 0; this._wvy = 0;         // current wander velocity dir (unit)
    this._stuckT = 0;                     // accumulates when chasing but not moving
    this._bob = Math.random() * Math.PI * 2; // floaty bob phase
  }

  Enemy.prototype.update = function (dt, ctx) {
    if (this.dead) return;
    ctx = ctx || {};
    var player = ctx.player;

    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.touchCd > 0) this.touchCd = Math.max(0, this.touchCd - dt);
    this._anim += dt * 6;
    this._bob += dt * 3;

    var moving = false;
    var pAlive = player && player.hearts === undefined ? true : (player ? player.hearts > 0 : false);
    var dToP = player ? dist(this.x, this.y, player.x, player.y) : Infinity;
    var aggro = (player && dToP < this.aggro && pAlive);

    if (aggro) {
      // ---- chase ----
      var vx = player.x - this.x, vy = player.y - this.y;
      var len = Math.hypot(vx, vy) || 1;
      vx /= len; vy /= len;
      this.dir = dirFromVec(vx, vy);
      if (Math.abs(vx) > 0.15) this.facing = vx < 0 ? -1 : 1;

      var step = this.speed * dt;
      var movedX = moveAxis(this, ctx, vx * step, 0);
      var movedY = moveAxis(this, ctx, 0, vy * step);
      moving = movedX || movedY;

      // If blocked while chasing, nudge perpendicular to slide around corners.
      if (!moving) {
        this._stuckT += dt;
        if (this._stuckT > 0.05) {
          var perp = (Math.random() < 0.5) ? 1 : -1;
          var px = -vy * perp, py = vx * perp;
          if (moveAxis(this, ctx, px * step, 0) || moveAxis(this, ctx, 0, py * step)) moving = true;
        }
      } else {
        this._stuckT = 0;
      }

      // ---- attack behaviour ----
      if (this._ranged) {
        this._shotTimer -= dt;
        var inRange = dToP < this.aggro * 0.95;
        if (this._shotTimer <= 0 && inRange && lineOfSight(ctx, this.x, this.y, player.x, player.y)) {
          if (NH.Combat && NH.Combat.spawnEnemyShot) {
            try { NH.Combat.spawnEnemyShot(this, player); } catch (e) {}
          }
          this._shotTimer = this._shotCd * (0.85 + Math.random() * 0.4);
          this.state = 'attack';
        }
      } else {
        // melee: damage player on hitbox overlap
        if (this.touchCd <= 0 && player && player.takeDamage && rectsOverlap(box(this), box(player))) {
          try { player.takeDamage(this.damage); } catch (e) {}
          this.touchCd = 0.8;
        }
      }
    } else {
      // ---- wander / idle ----
      this._stuckT = 0;
      this._wanderT -= dt;
      if (this._wanderT <= 0) {
        // pick a new heading (often idle)
        if (Math.random() < 0.45) {
          this._wvx = 0; this._wvy = 0;
          this._wanderT = 0.6 + Math.random() * 1.4;
        } else {
          var ang = Math.random() * Math.PI * 2;
          this._wvx = Math.cos(ang); this._wvy = Math.sin(ang);
          this._wanderT = 0.5 + Math.random() * 1.2;
        }
      }
      if (this._wvx || this._wvy) {
        var wstep = this.speed * 0.4 * dt;
        var wmx = moveAxis(this, ctx, this._wvx * wstep, 0);
        var wmy = moveAxis(this, ctx, 0, this._wvy * wstep);
        moving = wmx || wmy;
        if (!moving) this._wanderT = 0; // blocked: re-pick next frame
        else {
          this.dir = dirFromVec(this._wvx, this._wvy);
          if (Math.abs(this._wvx) > 0.15) this.facing = this._wvx < 0 ? -1 : 1;
        }
      }
    }

    // floaty kinds drift vertically a touch for flavour (no collision impact)
    this.state = (this.state === 'attack' && this._ranged && this._shotTimer > this._shotCd * 0.7)
      ? 'attack' : (moving ? 'walk' : 'idle');
  };

  Enemy.prototype.takeDamage = function (n, fromX, fromY) {
    if (this.dead) return;
    this.hp -= n;
    this.hitFlash = 0.12;

    // knockback away from the hit source, clamped so we don't tunnel walls.
    if (fromX != null && fromY != null) {
      var kx = this.x - fromX, ky = this.y - fromY;
      var len = Math.hypot(kx, ky) || 1;
      kx = (kx / len) * 9; ky = (ky / len) * 9; // ~9px knock
      var ctxLike = { isSolidPx: this._lastSolid }; // may be undefined; moveAxis guards it
      moveAxis(this, ctxLike, kx, 0);
      moveAxis(this, ctxLike, 0, ky);
    }

    var F = fx();
    if (F && F.hitSpark) { try { F.hitSpark(this.x, this.y); } catch (e) {} }
    if (F && F.floatText) { try { F.floatText(this.x, this.y - this.h / 2, '' + Math.round(n), PAL.text || '#fff'); } catch (e) {} }
    playSfx('hit');

    if (this.hp <= 0 && !this.dead) {
      this.dead = true;
      this.hp = 0;
      if (F && F.nicSaltBurst) { try { F.nicSaltBurst(this.x, this.y); } catch (e) {} }
    }
  };

  Enemy.prototype.render = function (ctx, camera) {
    var cam = camera || { x: 0, y: 0 };
    var flip = this.facing < 0;
    var anim = this.state === 'walk' ? 'walk' : 'idle';
    var name = 'enemy_' + this.kind + '_' + anim;
    var frame = Math.floor(this._anim) % 4;

    var floatY = this._floaty ? Math.sin(this._bob) * 2 : 0;
    var cx = this.x - cam.x;
    var baseY = this.y - cam.y + this.h / 2 + floatY;
    var disp = ({ smoker: 42, vapefiend: 44, snusguard: 48, nicsaltwraith: 50 })[this.kind] || 46;

    var drewSheet = false;
    if (NH.Assets && NH.Assets.drawSprite) {
      drewSheet = NH.Assets.drawSprite(ctx, name, frame, cx, baseY, disp, flip);
    }

    if (!drewSheet) {
      // fallback: chunky coloured body + simple head so it's still readable.
      var col = this._fallback || '#888';
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(this.x - cam.x - this.w / 2), Math.round(this.y - cam.y - this.h / 2 + floatY), this.w, this.h);
      ctx.fillStyle = (NH.pix ? NH.pix.shade(col, 0.25) : '#aaa');
      ctx.fillRect(Math.round(this.x - cam.x - 5), Math.round(this.y - cam.y - this.h / 2 - 6 + floatY), 10, 8);
      // eyes
      ctx.fillStyle = '#fff';
      ctx.fillRect(Math.round(this.x - cam.x - 3), Math.round(this.y - cam.y - this.h / 2 - 3 + floatY), 2, 2);
      ctx.fillRect(Math.round(this.x - cam.x + 1), Math.round(this.y - cam.y - this.h / 2 - 3 + floatY), 2, 2);
    }

    // white hit-flash overlay
    if (this.hitFlash > 0) {
      var a = Math.min(1, this.hitFlash / 0.12);
      ctx.save();
      ctx.globalAlpha = a * 0.75;
      ctx.globalCompositeOperation = 'lighter';
      if (drewSheet && NH.Assets && NH.Assets.drawSprite) {
        // draw a brightened copy by stacking the same frame under 'lighter'
        NH.Assets.drawSprite(ctx, name, frame, cx, baseY, disp, flip);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(this.x - cam.x - this.w / 2), Math.round(this.y - cam.y - this.h / 2 + floatY), this.w, this.h);
      }
      ctx.restore();
    }

    // small HP pip bar when damaged (cheap, readable)
    if (this.hp < this.maxHp && !this.dead) {
      var bw = 22, bh = 3;
      var bx = Math.round(this.x - cam.x - bw / 2);
      var by = Math.round(this.y - cam.y - this.h / 2 - 9 + floatY);
      ctx.fillStyle = PAL.ink || '#000';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = PAL.redD || '#a8233a';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = PAL.red || '#e23b4e';
      ctx.fillRect(bx, by, Math.max(0, Math.round(bw * (this.hp / this.maxHp))), bh);
    }
  };

  // ===========================================================================
  // NH.Enemies
  // ===========================================================================
  NH.Enemies = {
    KINDS: NH.ENEMY_KINDS || ['smoker', 'vapefiend', 'snusguard', 'nicsaltwraith'],
    STATS: STATS,
    spawn: function (kind, x, y) {
      if (!STATS[kind]) kind = 'smoker';
      return new Enemy(kind, x, y);
    }
  };

  // ===========================================================================
  // NH.Combat — projectiles
  // ===========================================================================
  var PLAYER_SHOT_SPEED = 260;
  var ENEMY_SHOT_SPEED = 150;

  function pBox(p) {
    // projectile AABB centred on x,y with radius r
    return { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 };
  }

  NH.Combat = {
    projectiles: [],

    reset: function () { this.projectiles.length = 0; },

    // Called by the play scene from the player's onAttack hook.
    playerVapeAttack: function (p) {
      if (!p) return;
      var o = (p.attackOrigin && p.attackOrigin()) || { x: p.x, y: p.y, dir: p.dir, facing: p.facing };
      var vx = 0, vy = 0;
      if (o.dir === 'up') { vy = -1; }
      else if (o.dir === 'down') { vy = 1; }
      else { vx = (o.facing < 0 ? -1 : 1); } // 'side'
      vx *= PLAYER_SHOT_SPEED; vy *= PLAYER_SHOT_SPEED;

      var dmg = (p.attackPower != null ? p.attackPower : 8);
      this.projectiles.push({
        owner: 'player', x: o.x, y: o.y, vx: vx, vy: vy,
        damage: dmg, life: 0.5, r: 7, type: 'vape', _t: 0
      });

      var F = fx();
      if (F && F.vapeCloud) { try { F.vapeCloud(o.x, o.y, vx * 0.1, vy * 0.1); } catch (e) {} }
      playSfx('vape');
    },

    // Enemy-owned shot toward the player.
    spawnEnemyShot: function (e, player) {
      if (!e || !player) return;
      var vx = player.x - e.x, vy = player.y - e.y;
      var len = Math.hypot(vx, vy) || 1;
      vx = (vx / len) * ENEMY_SHOT_SPEED;
      vy = (vy / len) * ENEMY_SHOT_SPEED;
      var dmg = (e.damage != null ? e.damage * 0.7 : 0) || 1;
      var type = (e.kind === 'nicsaltwraith') ? 'nicbolt' : 'vapor';
      this.projectiles.push({
        owner: 'enemy', x: e.x, y: e.y, vx: vx, vy: vy,
        damage: dmg, life: 2.0, r: 6, type: type, _t: 0
      });
      playSfx('vape');
    },

    update: function (dt, ctx) {
      ctx = ctx || {};
      var player = ctx.player;
      var enemies = ctx.enemies || [];
      var arr = this.projectiles;

      for (var i = arr.length - 1; i >= 0; i--) {
        var pr = arr[i];
        pr._t += dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        pr.life -= dt;

        var remove = false;

        // wall collision
        if (solidAt(ctx, pr.x, pr.y)) {
          remove = true;
          var F = fx();
          if (F && F.hitSpark && pr.owner === 'player') { try { F.hitSpark(pr.x, pr.y); } catch (e) {} }
        }

        if (!remove && pr.owner === 'player') {
          var b = pBox(pr);
          for (var j = 0; j < enemies.length; j++) {
            var en = enemies[j];
            if (!en || en.dead) continue;
            if (rectsOverlap(b, box(en))) {
              if (en.takeDamage) { try { en.takeDamage(pr.damage, pr.x, pr.y); } catch (e) {} }
              remove = true; // single-hit (no pierce)
              break;
            }
          }
        } else if (!remove && pr.owner === 'enemy') {
          if (player && player.takeDamage && rectsOverlap(pBox(pr), box(player))) {
            try { player.takeDamage(pr.damage); } catch (e) {}
            remove = true;
          }
        }

        if (remove || pr.life <= 0) arr.splice(i, 1);
      }
    },

    render: function (ctx, camera) {
      var cam = camera || { x: 0, y: 0 };
      var arr = this.projectiles;
      ctx.save();
      for (var i = 0; i < arr.length; i++) {
        var pr = arr[i];
        var sx = pr.x - cam.x, sy = pr.y - cam.y;
        var fade = clamp(pr.life * 2, 0.25, 1);

        if (pr.type === 'vape') {
          // soft white/teal puff — a few stacked translucent discs
          ctx.globalAlpha = 0.85 * fade;
          drawDisc(ctx, sx, sy, pr.r + 1, PAL.smoke || '#cfd6df');
          ctx.globalAlpha = 0.55 * fade;
          drawDisc(ctx, sx - 1, sy - 1, pr.r - 1, PAL.tealL || '#8ff4ee');
          ctx.globalAlpha = 0.9 * fade;
          drawDisc(ctx, sx, sy, 2, '#ffffff');
        } else if (pr.type === 'nicbolt') {
          // glowing cyan bolt
          ctx.globalAlpha = 0.35 * fade;
          ctx.globalCompositeOperation = 'lighter';
          drawDisc(ctx, sx, sy, pr.r + 2, PAL.tealD || '#26b6c9');
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 0.95 * fade;
          drawDisc(ctx, sx, sy, pr.r - 1, PAL.cyanGhost || '#8ff0ff');
          ctx.globalAlpha = 1 * fade;
          drawDisc(ctx, sx, sy, 2, '#ffffff');
        } else { // 'vapor' — grey enemy puff
          ctx.globalAlpha = 0.8 * fade;
          drawDisc(ctx, sx, sy, pr.r, PAL.smokeD || '#9aa3b0');
          ctx.globalAlpha = 0.5 * fade;
          drawDisc(ctx, sx - 1, sy - 1, pr.r - 2, PAL.smoke || '#cfd6df');
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
    }
  };

  // tiny disc helper (uses NH.pix.disc when available; else arc)
  function drawDisc(ctx, cx, cy, rad, col) {
    if (rad <= 0) return;
    if (NH.pix && NH.pix.disc) { NH.pix.disc(ctx, cx, cy, rad, col); return; }
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

})(window.NH = window.NH || {});
