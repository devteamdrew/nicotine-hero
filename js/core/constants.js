// js/core/constants.js — shared constants, palette & helpers for Nicotine Hero.
// Loaded FIRST. Everything hangs off the global NH namespace.
(function (NH) {
  'use strict';

  NH.VERSION = '1.0.0';

  // ---- Internal render resolution (integer-scaled to the window) ----
  NH.VIEW_W = 640;
  NH.VIEW_H = 360;
  NH.TILE = 32; // world pixels per dungeon cell

  // ---- Scene keys ----
  NH.SCENES = { BOOT: 'boot', TITLE: 'title', PLAY: 'play', GAMEOVER: 'gameover', VICTORY: 'victory' };

  // ---- Tile types (shared by dungeon generator + tiles renderer) ----
  NH.TT = {
    VOID: 0, FLOOR: 1, WALL: 2, WALL_TOP: 3, DOOR: 4, DOOR_OPEN: 5,
    STAIRS: 6, CHEST: 7, CHEST_OPEN: 8, TRAP: 9, TRAP_ARMED: 10,
    PIPE: 11, MOSS: 12, JAIL: 13, RUBBLE: 14, FLOOR_ALT: 15
  };
  // Tiles that block movement.
  NH.SOLID_TILES = new Set([NH.TT.WALL, NH.TT.WALL_TOP, NH.TT.JAIL, NH.TT.PIPE, NH.TT.VOID, NH.TT.DOOR]);

  // ---- Entity kinds ----
  NH.ENEMY_KINDS = ['smoker', 'vapefiend', 'snusguard', 'nicsaltwraith'];
  NH.BOSS_KINDS = ['tobacco_tyrant', 'cloud_king', 'lungs'];

  // ---- Floor plan (full game) ----
  // 9 floors; a boss every 3rd floor. Reaching the stairs descends; killing the
  // floor-9 boss wins the game.
  NH.TOTAL_FLOORS = 9;
  NH.bossForFloor = function (floor) {
    if (floor === 3) return 'tobacco_tyrant';
    if (floor === 6) return 'cloud_king';
    if (floor === 9) return 'lungs';
    return null;
  };

  // ---- Palette (sampled from the asset sheet) ----
  NH.PAL = {
    bg0: '#0a0e16', bg1: '#0f141e', bg2: '#161d2b',
    panel: '#1b2230', panel2: '#242d3d', border: '#3b4a63', border2: '#5a6e8c',
    text: '#e6ecf7', textDim: '#8b97ab', ink: '#080a0f',
    stoneD: '#363c46', stone: '#565d69', stoneL: '#7e8794', stoneHi: '#a4adba',
    floorD: '#3a3f4a', floor: '#474d59', floorL: '#565d6b', mortar: '#23272f',
    teal: '#45e0d8', tealD: '#26b6c9', tealL: '#8ff4ee',     // vape
    orange: '#f2a23a', orangeL: '#ffc46b', orangeD: '#c97f1f', // nicotine
    red: '#e23b4e', redD: '#a8233a',                           // hearts / blood
    blue: '#3fa9f5', blueD: '#2566b0',                         // xp / snus
    gold: '#f1c64b', goldD: '#c79a2c',                         // coins
    green: '#6bbf3a', greenD: '#3c7a2a',                       // moss / recovery
    purple: '#a35cd8', cyanGhost: '#8ff0ff',
    smoke: '#cfd6df', smokeD: '#9aa3b0',
    skin: '#caa07a', skinD: '#9c7350', hair: '#2c2420',
    shirt: '#5a86bd', shirtD: '#3c5f93', jeans: '#2f3a4d', jeansD: '#222a38'
  };

  // ---- Seeded RNG (Mulberry32) — deterministic dungeons when seeded ----
  NH.makeRng = function (seed) {
    let a = (seed >>> 0) || 0x9e3779b9;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // ---- Small math helpers ----
  NH.clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
  NH.lerp = (a, b, t) => a + (b - a) * t;
  NH.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  NH.rectsOverlap = (a, b) =>
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

})(window.NH = window.NH || {});
