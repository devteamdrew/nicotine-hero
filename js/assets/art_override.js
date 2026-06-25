// js/assets/art_override.js — swaps procedural sprites for the real reference
// art sliced out of the asset sheet (art/sprites/*.png). Loads asynchronously and
// overrides as each image arrives; the game runs fine before/without them.
(function (NH) {
  'use strict';

  NH.Art = NH.Art || { items: {}, titleHero: null, logo: null };
  var BASE = 'art/sprites/';

  function load(file, cb) {
    var img = new Image();
    img.onload = function () { try { cb(img); } catch (e) {} };
    img.onerror = function () { /* keep procedural fallback */ };
    img.src = BASE + file + '.png';
  }

  // --- enemies: one image drives both _idle and _walk ---
  ['enemy_smoker', 'enemy_vapefiend', 'enemy_snusguard', 'enemy_nicsaltwraith'].forEach(function (base) {
    load(base + '_idle', function (img) {
      if (NH.Assets && NH.Assets.setImageSheet) {
        NH.Assets.setImageSheet(base + '_idle', img);
        NH.Assets.setImageSheet(base + '_walk', img);
      }
    });
  });

  // --- bosses ---
  ['boss_tobacco_tyrant_idle', 'boss_cloud_king_idle', 'boss_lungs_idle'].forEach(function (n) {
    load(n, function (img) { if (NH.Assets && NH.Assets.setImageSheet) NH.Assets.setImageSheet(n, img); });
  });

  // --- item icons -> NH.Art.items, consumed via the NH.Icons patch below ---
  ['cigarette', 'vape', 'snus', 'nicsalts', 'juice', 'nicpouch',
   'lighter', 'battery', 'coil', 'healthpack', 'chest', 'key'].forEach(function (id) {
    load('item_' + id, function (img) { NH.Art.items[id] = img; });
  });

  // --- title art ---
  load('title_hero', function (img) { NH.Art.titleHero = img; });
  load('ui_logo', function (img) { NH.Art.logo = img; });

  // --- patch NH.Icons.draw to prefer extracted item art (falls back to procedural
  //     for coins / map icons / power-ups, which have no sheet art) ---
  function patchIcons() {
    if (!NH.Icons || NH.Icons.__artPatched) return;
    var orig = NH.Icons.draw;
    NH.Icons.draw = function (ctx, id, dx, dy, size) {
      var img = NH.Art.items[id];
      if (img) {
        size = size || 24;
        var asp = img.width / img.height, dw, dh;
        if (asp >= 1) { dw = size; dh = Math.round(size / asp); }
        else { dh = size; dw = Math.round(size * asp); }
        var ox = dx + Math.round((size - dw) / 2), oy = dy + Math.round((size - dh) / 2);
        var prev = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, ox, oy, dw, dh);
        ctx.imageSmoothingEnabled = prev;
        return true;
      }
      return orig ? orig.call(NH.Icons, ctx, id, dx, dy, size) : false;
    };
    NH.Icons.__artPatched = true;
  }
  if (NH.Icons) patchIcons();
  if (NH.on) NH.on('assets_built', patchIcons);
  window.addEventListener('load', patchIcons);

})(window.NH = window.NH || {});
