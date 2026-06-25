// js/world/dungeon.js — procedural rooms+corridors generator & tile renderer.
// Exposes NH.Dungeon. Self-registers, no top-level throws.
(function (NH) {
  'use strict';

  var TILE = NH.TILE || 32;
  var TT = NH.TT;

  // ---- local helpers (don't rely on other modules being present) ----
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  function ri(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); } // inclusive int
  function chance(rng, p) { return rng() < p; }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

  // ===================================================================
  // GENERATION
  // ===================================================================
  NH.Dungeon = {

    generate: function (floorIndex, opts) {
      opts = opts || {};
      var rng = opts.rng || NH.makeRng((floorIndex * 2654435761) ^ 0x9e3779b9);
      var bossKind = NH.bossForFloor ? NH.bossForFloor(floorIndex) : null;
      var isBossFloor = !!bossKind;

      // ---- map dimensions scale gently with floor ----
      var cols, rows;
      if (isBossFloor) {
        cols = clamp(34 + floorIndex, 34, 48);
        rows = clamp(28 + floorIndex, 28, 40);
      } else {
        cols = clamp(40 + floorIndex * 2, 40, 60);
        rows = clamp(30 + floorIndex, 30, 44);
      }

      var tiles = new Uint8Array(cols * rows); // all VOID(0) by default
      function idx(cx, cy) { return cy * cols + cx; }
      function inB(cx, cy) { return cx >= 0 && cy >= 0 && cx < cols && cy < rows; }
      function set(cx, cy, v) { if (inB(cx, cy)) tiles[idx(cx, cy)] = v; }
      function get(cx, cy) { return inB(cx, cy) ? tiles[idx(cx, cy)] : TT.VOID; }

      var rooms = []; // {x,y,w,h, cx,cy}

      function carveRoomRect(x, y, w, h) {
        for (var ry = y; ry < y + h; ry++) {
          for (var rx = x; rx < x + w; rx++) {
            set(rx, ry, TT.FLOOR);
          }
        }
      }

      // ----------------------------------------------------------------
      // 1) place rooms
      // ----------------------------------------------------------------
      if (isBossFloor) {
        // One big centered arena room.
        var aw = Math.min(cols - 8, 24 + Math.floor(floorIndex / 3) * 2);
        var ah = Math.min(rows - 8, 18 + Math.floor(floorIndex / 3) * 2);
        var ax = Math.floor((cols - aw) / 2);
        var ay = Math.floor((rows - ah) / 2);
        carveRoomRect(ax, ay, aw, ah);
        rooms.push({ x: ax, y: ay, w: aw, h: ah, cx: ax + (aw >> 1), cy: ay + (ah >> 1) });
      } else {
        var targetRooms = clamp(6 + Math.floor(floorIndex * 0.9), 6, 12);
        var attempts = targetRooms * 14;
        while (rooms.length < targetRooms && attempts-- > 0) {
          var rw = ri(rng, 6, 11);
          var rh = ri(rng, 5, 9);
          var rx0 = ri(rng, 1, cols - rw - 2);
          var ry0 = ri(rng, 1, rows - rh - 2);
          var cand = { x: rx0, y: ry0, w: rw, h: rh };
          // keep a 1-tile gap between rooms so walls read separately
          var padded = { x: rx0 - 1, y: ry0 - 1, w: rw + 2, h: rh + 2 };
          var ok = true;
          for (var i = 0; i < rooms.length; i++) {
            if (rectsOverlap(padded, rooms[i])) { ok = false; break; }
          }
          if (!ok) continue;
          cand.cx = rx0 + (rw >> 1);
          cand.cy = ry0 + (rh >> 1);
          carveRoomRect(rx0, ry0, rw, rh);
          rooms.push(cand);
        }
        // Fallback: guarantee at least two rooms even on a hostile rng.
        if (rooms.length < 2) {
          carveRoomRect(2, 2, 7, 6);
          rooms.push({ x: 2, y: 2, w: 7, h: 6, cx: 5, cy: 5 });
          carveRoomRect(cols - 9, rows - 8, 7, 6);
          rooms.push({ x: cols - 9, y: rows - 8, w: 7, h: 6, cx: cols - 6, cy: rows - 5 });
        }
      }

      // ----------------------------------------------------------------
      // 2) connect rooms with L-shaped corridors
      // ----------------------------------------------------------------
      function carveH(x0, x1, y) {
        var a = Math.min(x0, x1), b = Math.max(x0, x1);
        for (var x = a; x <= b; x++) if (get(x, y) === TT.VOID) set(x, y, TT.FLOOR);
      }
      function carveV(y0, y1, x) {
        var a = Math.min(y0, y1), b = Math.max(y0, y1);
        for (var y = a; y <= b; y++) if (get(x, y) === TT.VOID) set(x, y, TT.FLOOR);
      }
      function connect(a, b) {
        if (chance(rng, 0.5)) {
          carveH(a.cx, b.cx, a.cy);
          carveV(a.cy, b.cy, b.cx);
        } else {
          carveV(a.cy, b.cy, a.cx);
          carveH(a.cx, b.cx, b.cy);
        }
      }

      if (!isBossFloor && rooms.length > 1) {
        // Sort by center x to chain neighbours, then add a couple of extra
        // branches so the layout isn't a pure line.
        var order = rooms.slice().sort(function (p, q) { return (p.cx + p.cy) - (q.cx + q.cy); });
        for (var k = 1; k < order.length; k++) connect(order[k - 1], order[k]);
        var extra = clamp(Math.floor(rooms.length / 3), 1, 4);
        for (var e = 0; e < extra; e++) {
          var ra = pick(rng, rooms), rb = pick(rng, rooms);
          if (ra !== rb) connect(ra, rb);
        }
      }

      // ----------------------------------------------------------------
      // 3) wall the carved space, then promote front walls to WALL_TOP
      // ----------------------------------------------------------------
      var cx2, cy2;
      // Pass A: any VOID adjacent (8-dir) to a non-void carved cell becomes WALL.
      for (cy2 = 0; cy2 < rows; cy2++) {
        for (cx2 = 0; cx2 < cols; cx2++) {
          if (get(cx2, cy2) !== TT.VOID) continue;
          var touch = false;
          for (var dy = -1; dy <= 1 && !touch; dy++) {
            for (var dx = -1; dx <= 1; dx++) {
              if (!dx && !dy) continue;
              var nv = get(cx2 + dx, cy2 + dy);
              if (nv !== TT.VOID && nv !== TT.WALL) { touch = true; break; }
            }
          }
          if (touch) set(cx2, cy2, TT.WALL);
        }
      }
      // Pass B: a WALL whose tile-below is walkable floor reads as a 3D front
      // face -> WALL_TOP.
      function isFloorish(v) {
        return v === TT.FLOOR || v === TT.FLOOR_ALT || v === TT.MOSS ||
               v === TT.RUBBLE || v === TT.STAIRS || v === TT.CHEST ||
               v === TT.CHEST_OPEN || v === TT.TRAP || v === TT.TRAP_ARMED ||
               v === TT.DOOR || v === TT.DOOR_OPEN;
      }
      for (cy2 = 0; cy2 < rows; cy2++) {
        for (cx2 = 0; cx2 < cols; cx2++) {
          if (get(cx2, cy2) === TT.WALL && isFloorish(get(cx2, cy2 + 1))) {
            set(cx2, cy2, TT.WALL_TOP);
          }
        }
      }

      // ----------------------------------------------------------------
      // 4) collect floor cells & choose start / stairs
      // ----------------------------------------------------------------
      function roomFloorCells(r) {
        var out = [];
        for (var y = r.y; y < r.y + r.h; y++)
          for (var x = r.x; x < r.x + r.w; x++)
            if (get(x, y) === TT.FLOOR) out.push({ cx: x, cy: y });
        return out;
      }

      var startRoom, stairsRoom;
      if (isBossFloor) {
        startRoom = rooms[0];
        stairsRoom = rooms[0];
      } else {
        // start = top-left-most room; stairs = the farthest room from it.
        startRoom = rooms[0];
        for (var s = 1; s < rooms.length; s++) {
          if ((rooms[s].cx + rooms[s].cy) < (startRoom.cx + startRoom.cy)) startRoom = rooms[s];
        }
        stairsRoom = startRoom; var best = -1;
        for (var f = 0; f < rooms.length; f++) {
          var d = Math.abs(rooms[f].cx - startRoom.cx) + Math.abs(rooms[f].cy - startRoom.cy);
          if (d > best) { best = d; stairsRoom = rooms[f]; }
        }
      }

      var startCell = { cx: startRoom.cx, cy: startRoom.cy };
      var stairsCell;
      if (isBossFloor) {
        // Stairs on the far side of the arena (appears after the boss).
        stairsCell = { cx: startRoom.cx, cy: startRoom.y + 1 };
      } else {
        stairsCell = { cx: stairsRoom.cx, cy: stairsRoom.cy };
      }
      // ensure start cell is actually floor (room centers always are)
      set(startCell.cx, startCell.cy, TT.FLOOR);
      set(stairsCell.cx, stairsCell.cy, TT.STAIRS);

      // ----------------------------------------------------------------
      // 5) reachability flood from start (used for valid spawn/decor cells)
      // ----------------------------------------------------------------
      var reach = new Uint8Array(cols * rows);
      (function flood() {
        var stack = [startCell.cx, startCell.cy];
        while (stack.length) {
          var y = stack.pop(), x = stack.pop();
          if (!inB(x, y) || reach[idx(x, y)]) continue;
          var v = get(x, y);
          if (v !== TT.FLOOR && v !== TT.FLOOR_ALT && v !== TT.STAIRS &&
              v !== TT.MOSS && v !== TT.RUBBLE) continue;
          reach[idx(x, y)] = 1;
          stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
        }
      })();

      // List of reachable plain-floor cells (candidates for things).
      var floorCells = [];
      for (cy2 = 0; cy2 < rows; cy2++)
        for (cx2 = 0; cx2 < cols; cx2++)
          if (reach[idx(cx2, cy2)] && get(cx2, cy2) === TT.FLOOR)
            floorCells.push({ cx: cx2, cy: cy2 });

      // helper: is this cell adjacent (4-dir) to a wall?
      function nearWall(cx, cy) {
        var n = [get(cx + 1, cy), get(cx - 1, cy), get(cx, cy + 1), get(cx, cy - 1)];
        for (var i = 0; i < n.length; i++)
          if (n[i] === TT.WALL || n[i] === TT.WALL_TOP) return true;
        return false;
      }
      function farFromStart(cx, cy, min) {
        return (Math.abs(cx - startCell.cx) + Math.abs(cy - startCell.cy)) >= min;
      }
      // claimed cells so two features don't stack
      var claimed = {};
      function key(cx, cy) { return cx + ',' + cy; }
      function claim(cx, cy) { claimed[key(cx, cy)] = 1; }
      function isClaimed(cx, cy) { return !!claimed[key(cx, cy)]; }
      claim(startCell.cx, startCell.cy);
      claim(stairsCell.cx, stairsCell.cy);

      // grab a random free reachable floor cell matching a predicate
      function grabCell(pred, tries) {
        tries = tries || 30;
        if (!floorCells.length) return null;
        while (tries-- > 0) {
          var c = floorCells[Math.floor(rng() * floorCells.length)];
          if (isClaimed(c.cx, c.cy)) continue;
          if (pred && !pred(c.cx, c.cy)) continue;
          return c;
        }
        return null;
      }

      // ----------------------------------------------------------------
      // 6) decoration: MOSS/RUBBLE on floor, PIPE/JAIL against walls only
      // ----------------------------------------------------------------
      // Non-blocking floor decor.
      var decorCount = Math.floor(floorCells.length * 0.05);
      for (var d2 = 0; d2 < decorCount; d2++) {
        var dc = grabCell(function (x, y) { return get(x, y) === TT.FLOOR; }, 8);
        if (!dc) continue;
        set(dc.cx, dc.cy, chance(rng, 0.6) ? TT.MOSS : TT.RUBBLE);
        // MOSS/RUBBLE stay walkable & reachable; don't claim (decor may overlap nothing)
      }
      // Solid decor (PIPE/JAIL): only on wall-adjacent floor cells, and never a
      // cell that is the sole link of a corridor (require >=2 floor neighbours so
      // we never wall off the path).
      function floorNeighbourCount(cx, cy) {
        var n = 0, a = [get(cx + 1, cy), get(cx - 1, cy), get(cx, cy + 1), get(cx, cy - 1)];
        for (var i = 0; i < a.length; i++) {
          var v = a[i];
          if (v === TT.FLOOR || v === TT.FLOOR_ALT || v === TT.MOSS ||
              v === TT.RUBBLE || v === TT.STAIRS) n++;
        }
        return n;
      }
      var solidDecor = isBossFloor ? 0 : clamp(Math.floor(floorIndex / 2) + 1, 1, 5);
      for (var sd = 0; sd < solidDecor; sd++) {
        var pc = grabCell(function (x, y) {
          return get(x, y) === TT.FLOOR && nearWall(x, y) && floorNeighbourCount(x, y) >= 3;
        }, 25);
        if (!pc) continue;
        set(pc.cx, pc.cy, chance(rng, 0.5) ? TT.PIPE : TT.JAIL);
        claim(pc.cx, pc.cy);
      }

      // ----------------------------------------------------------------
      // 7) spawns / chests / pickups (world-px centers)
      // ----------------------------------------------------------------
      function px(cx) { return cx * TILE + TILE / 2; }
      function py(cy) { return cy * TILE + TILE / 2; }

      var spawns = [];
      if (!isBossFloor) {
        var enemyCount = clamp(5 + Math.floor(floorIndex * 0.6), 5, 9);
        // weight harder kinds higher on deeper floors
        var pool = buildEnemyPool(floorIndex);
        for (var sp = 0; sp < enemyCount; sp++) {
          var ec = grabCell(function (x, y) {
            return get(x, y) === TT.FLOOR && farFromStart(x, y, 7);
          }, 30);
          if (!ec) break;
          claim(ec.cx, ec.cy);
          spawns.push({ x: px(ec.cx), y: py(ec.cy), kind: pick(rng, pool) });
        }
      }

      var chests = [];
      var chestCount = ri(rng, 1, 3);
      for (var ch = 0; ch < chestCount; ch++) {
        var cc = grabCell(function (x, y) {
          return get(x, y) === TT.FLOOR && farFromStart(x, y, 4);
        }, 25);
        if (!cc) break;
        claim(cc.cx, cc.cy);
        set(cc.cx, cc.cy, TT.CHEST);
        chests.push({ x: px(cc.cx), y: py(cc.cy), loot: null }); // null = random
      }

      var pickups = [];
      var coinCount = clamp(4 + Math.floor(floorIndex * 0.7), 4, 12);
      for (var co = 0; co < coinCount; co++) {
        var coc = grabCell(function (x, y) { return get(x, y) === TT.FLOOR; }, 12);
        if (!coc) break;
        claim(coc.cx, coc.cy);
        pickups.push({ x: px(coc.cx), y: py(coc.cy), kind: 'coin' });
      }
      // occasional powerup
      var powerups = isBossFloor ? 1 : (chance(rng, 0.5) ? 1 : 0);
      for (var pw = 0; pw < powerups; pw++) {
        var puc = grabCell(function (x, y) { return get(x, y) === TT.FLOOR; }, 12);
        if (!puc) break;
        claim(puc.cx, puc.cy);
        pickups.push({ x: px(puc.cx), y: py(puc.cy), kind: 'powerup' });
      }

      // ----------------------------------------------------------------
      // 8) build & return dungeon object
      // ----------------------------------------------------------------
      var dungeon = {
        cols: cols,
        rows: rows,
        tiles: tiles,
        pixelW: cols * TILE,
        pixelH: rows * TILE,
        startPx: { x: px(startCell.cx), y: py(startCell.cy) },
        stairsPx: { x: px(stairsCell.cx), y: py(stairsCell.cy) },
        isBossFloor: isBossFloor,
        bossKind: bossKind || null,
        spawns: spawns,
        chests: chests,
        pickups: pickups,

        tileAt: function (cx, cy) {
          if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return TT.VOID;
          return this.tiles[cy * this.cols + cx];
        },
        setTile: function (cx, cy, v) {
          if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return;
          this.tiles[cy * this.cols + cx] = v;
        },
        cellOf: function (px2, py2) {
          return { cx: Math.floor(px2 / TILE), cy: Math.floor(py2 / TILE) };
        },
        isSolidPx: function (px2, py2) {
          var cx = Math.floor(px2 / TILE), cy = Math.floor(py2 / TILE);
          if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return true;
          return NH.SOLID_TILES.has(this.tiles[cy * this.cols + cx]);
        }
      };
      return dungeon;
    },

    // ===================================================================
    // RENDER — only cells inside the camera rect
    // ===================================================================
    render: function (ctx, dungeon, camera) {
      if (!ctx || !dungeon) return;
      var cam = camera || NH.Camera || { x: 0, y: 0, w: NH.VIEW_W, h: NH.VIEW_H };
      var cols = dungeon.cols, rows = dungeon.rows;

      var x0 = Math.floor(cam.x / TILE) - 1;
      var y0 = Math.floor(cam.y / TILE) - 1;
      var x1 = Math.floor((cam.x + cam.w) / TILE) + 1;
      var y1 = Math.floor((cam.y + cam.h) / TILE) + 1;
      if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0;
      if (x1 >= cols) x1 = cols - 1; if (y1 >= rows) y1 = rows - 1;

      var haveTiles = NH.Tiles && typeof NH.Tiles.draw === 'function';
      var PAL = NH.PAL || {};

      for (var cy = y0; cy <= y1; cy++) {
        for (var cx = x0; cx <= x1; cx++) {
          var t = dungeon.tileAt(cx, cy);
          var dx = cx * TILE - cam.x;
          var dy = cy * TILE - cam.y;
          if (haveTiles) {
            var seed = (cx * 31 + cy * 17) & 0x7fffffff;
            NH.Tiles.draw(ctx, t, dx, dy, seed);
          } else {
            // fallback so the level is still visible without the tiles module
            fallbackTile(ctx, t, dx, dy, PAL);
          }
        }
      }
    }
  };

  // ---- enemy weighting by depth ----
  function buildEnemyPool(floorIndex) {
    var K = NH.ENEMY_KINDS || ['smoker', 'vapefiend', 'snusguard', 'nicsaltwraith'];
    var pool = [];
    function add(kind, n) { for (var i = 0; i < n; i++) if (K.indexOf(kind) >= 0) pool.push(kind); }
    // smoker common early; tougher kinds grow with depth
    add('smoker', Math.max(1, 5 - floorIndex));
    add('vapefiend', 1 + Math.floor(floorIndex / 2));
    add('snusguard', Math.floor(floorIndex / 2));
    add('nicsaltwraith', Math.floor(floorIndex / 3));
    if (!pool.length) pool = K.slice();
    return pool;
  }

  // ---- simple flat-color fallback renderer ----
  function fallbackTile(ctx, t, dx, dy, PAL) {
    var col = null;
    switch (t) {
      case TT.VOID: col = PAL.bg0 || '#0a0e16'; break;
      case TT.FLOOR: col = PAL.floor || '#474d59'; break;
      case TT.FLOOR_ALT: col = PAL.floorD || '#3a3f4a'; break;
      case TT.MOSS: col = PAL.greenD || '#3c7a2a'; break;
      case TT.RUBBLE: col = PAL.stoneD || '#363c46'; break;
      case TT.STAIRS: col = PAL.gold || '#f1c64b'; break;
      case TT.CHEST: col = PAL.orangeD || '#c97f1f'; break;
      case TT.CHEST_OPEN: col = PAL.orange || '#f2a23a'; break;
      case TT.DOOR: case TT.DOOR_OPEN: col = PAL.hair || '#2c2420'; break;
      case TT.TRAP: case TT.TRAP_ARMED: col = PAL.red || '#e23b4e'; break;
      case TT.PIPE: col = PAL.green || '#6bbf3a'; break;
      case TT.JAIL: col = PAL.stoneL || '#7e8794'; break;
      case TT.WALL: col = PAL.stone || '#565d69'; break;
      case TT.WALL_TOP: col = PAL.stoneHi || '#a4adba'; break;
      default: col = PAL.floor || '#474d59';
    }
    ctx.fillStyle = col;
    ctx.fillRect(dx, dy, TILE, TILE);
    // a thin top highlight on wall-tops so the level reads in 3D even in fallback
    if (t === TT.WALL_TOP) {
      ctx.fillStyle = PAL.stoneHi || '#a4adba';
      ctx.fillRect(dx, dy, TILE, 4);
      ctx.fillStyle = PAL.stone || '#565d69';
      ctx.fillRect(dx, dy + 4, TILE, TILE - 4);
    }
  }

})(window.NH = window.NH || {});
