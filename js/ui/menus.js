// js/ui/menus.js — NH.Menus: the DOM overlay menus that live inside #ui-layer.
// Beveled dark-metal chrome (styled by css/ui.css). Panels: inventory, equip, map,
// quests, options. Built once at boot via mount(); the play scene opens/closes
// them on key presses and pauses the world while one is open.
//
// Agent 11. Self-registers on NH; no top-level throws. All cross-module use
// (NH.Inventory / NH.Icons / NH.Audio / NH.Game.state) is null-guarded.
(function (NH) {
  'use strict';

  var PANEL_NAMES = ['inventory', 'equip', 'map', 'quests', 'options'];

  var root = null;        // #ui-layer
  var backdrop = null;    // dim layer behind panels
  var panels = {};        // name -> panel root element
  var openName = null;    // currently-open panel name
  var mounted = false;

  // refs we re-render on open
  var invListEl = null;
  var invTooltipEl = null;
  var invSelected = null; // currently-selected item id
  var mapBodyEl = null;
  var audioToggleEl = null;

  // ---- tiny DOM helpers ----
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function on(e, ev, fn) { if (e) e.addEventListener(ev, fn); }
  function clear(e) { while (e && e.firstChild) e.removeChild(e.firstChild); }

  function sfx(name) {
    if (NH.Audio && typeof NH.Audio.play === 'function') {
      try { NH.Audio.play(name); } catch (e) {}
    }
  }

  // The active player the inventory acts on.
  function activePlayer() {
    return (NH.Game && NH.Game.state && NH.Game.state.player) || null;
  }

  // Draw an icon id into a fresh <canvas> sized `size` (crisp). Returns the canvas.
  function iconCanvas(id, size) {
    var c = document.createElement('canvas');
    c.width = size; c.height = size;
    c.className = 'nh-icon';
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    if (NH.Icons && typeof NH.Icons.draw === 'function') {
      NH.Icons.draw(ctx, id, 0, 0, size);
    } else {
      // fallback box
      ctx.fillStyle = '#242d3d'; ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#e23b4e'; ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
    }
    return c;
  }

  // ---------------------------------------------------------------------------
  // Generic panel scaffold: a titled, centered beveled window with a ✕ button.
  // ---------------------------------------------------------------------------
  function makePanel(name, title) {
    var panel = el('div', 'nh-panel nh-panel-' + name);
    panel.setAttribute('data-panel', name);
    panel.style.display = 'none';

    var head = el('div', 'nh-panel-head');
    var h = el('h2', 'nh-panel-title', title);
    var close = el('button', 'nh-x', '✕'); // ✕
    close.setAttribute('aria-label', 'Close');
    on(close, 'click', function () { sfx('select'); NH.Menus.closeAll(); });
    head.appendChild(h);
    head.appendChild(close);

    var body = el('div', 'nh-panel-body');

    panel.appendChild(head);
    panel.appendChild(body);
    panel._body = body;
    return panel;
  }

  // ---------------------------------------------------------------------------
  // INVENTORY — item grid + tooltip card with a USE button.
  // ---------------------------------------------------------------------------
  function buildInventory() {
    var panel = makePanel('inventory', 'INVENTORY');
    var body = panel._body;
    body.classList.add('nh-inv-body');

    var grid = el('div', 'nh-inv-grid');
    invListEl = grid;

    var tip = el('div', 'nh-tooltip');
    tip.style.visibility = 'hidden';
    invTooltipEl = tip;

    body.appendChild(grid);
    body.appendChild(tip);
    return panel;
  }

  function renderInventory() {
    if (!invListEl) return;
    clear(invListEl);

    var list = (NH.Inventory && typeof NH.Inventory.list === 'function')
      ? NH.Inventory.list() : [];

    if (!list.length) {
      var empty = el('div', 'nh-inv-empty', 'Your bag is empty.');
      invListEl.appendChild(empty);
      clearTooltip();
      return;
    }

    // keep selection valid
    var stillThere = false;
    for (var k = 0; k < list.length; k++) if (list[k].id === invSelected) stillThere = true;
    if (!stillThere) invSelected = null;

    for (var i = 0; i < list.length; i++) {
      (function (item) {
        var slot = el('div', 'nh-slot');
        if (item.id === invSelected) slot.classList.add('nh-slot-sel');
        slot.setAttribute('data-id', item.id);

        var iconWrap = el('div', 'nh-slot-icon');
        iconWrap.appendChild(iconCanvas(item.icon || item.id, 32));
        slot.appendChild(iconWrap);

        var label = el('div', 'nh-slot-name', item.name || item.id);
        slot.appendChild(label);

        if (item.qty > 1) {
          var qty = el('span', 'nh-slot-qty', 'x' + item.qty);
          slot.appendChild(qty);
        }

        on(slot, 'click', function () {
          invSelected = item.id;
          sfx('select');
          renderInventory();      // refresh selection ring
          showTooltip(item);
        });

        invListEl.appendChild(slot);
      })(list[i]);
    }

    // refresh tooltip for the selected item (qty may have changed)
    if (invSelected) {
      for (var j = 0; j < list.length; j++) {
        if (list[j].id === invSelected) { showTooltip(list[j]); break; }
      }
    }
  }

  function clearTooltip() {
    if (!invTooltipEl) return;
    invTooltipEl.style.visibility = 'hidden';
    clear(invTooltipEl);
  }

  function showTooltip(item) {
    if (!invTooltipEl || !item) return;
    clear(invTooltipEl);
    invTooltipEl.style.visibility = 'visible';

    var topRow = el('div', 'nh-tip-top');
    var ic = el('div', 'nh-tip-icon');
    ic.appendChild(iconCanvas(item.icon || item.id, 40));
    topRow.appendChild(ic);

    var titleCol = el('div', 'nh-tip-titlecol');
    titleCol.appendChild(el('div', 'nh-tip-name', item.name || item.id));
    var typeLabel = (item.type || 'item');
    titleCol.appendChild(el('div', 'nh-tip-type', typeLabel.toUpperCase()));
    topRow.appendChild(titleCol);
    invTooltipEl.appendChild(topRow);

    if (item.desc) invTooltipEl.appendChild(el('div', 'nh-tip-desc', item.desc));

    if (item.stat) {
      var stat = el('div', 'nh-tip-stat', item.stat);
      // tint the stat green for the "+NIC"/"+heart" boon look from the sheet.
      stat.classList.add('nh-tip-stat-pos');
      invTooltipEl.appendChild(stat);
    }

    var footer = el('div', 'nh-tip-footer');
    if (item.type === 'consumable') {
      var useBtn = el('button', 'nh-btn nh-btn-use', 'USE');
      on(useBtn, 'click', function () {
        var pl = activePlayer();
        var ok = false;
        if (NH.Inventory && typeof NH.Inventory.use === 'function') {
          ok = NH.Inventory.use(item.id, pl);
        }
        if (ok) sfx('item'); else sfx('select');
        renderInventory(); // qty changed / item may be gone
      });
      footer.appendChild(useBtn);
    } else {
      var note = el('div', 'nh-tip-note',
        item.type === 'key' ? 'Used automatically on locked doors.' : 'Sell to a vendor for coin.');
      footer.appendChild(note);
    }
    invTooltipEl.appendChild(footer);
  }

  // ---------------------------------------------------------------------------
  // EQUIP — mostly cosmetic slots; weapon = Vape.
  // ---------------------------------------------------------------------------
  function buildEquip() {
    var panel = makePanel('equip', 'EQUIP');
    var body = panel._body;
    body.classList.add('nh-equip-body');

    var slots = [
      { key: 'weapon', label: 'Weapon', icon: 'vape', val: 'Vape Mod' },
      { key: 'sidearm', label: 'Sidearm', icon: 'lighter', val: 'Lighter' },
      { key: 'charm', label: 'Charm', icon: 'snus', val: 'Snus Tin' },
      { key: 'core', label: 'Core', icon: 'battery', val: 'Battery' }
    ];

    var grid = el('div', 'nh-equip-grid');
    for (var i = 0; i < slots.length; i++) {
      var s = slots[i];
      var slotEl = el('div', 'nh-equip-slot');
      var iconWrap = el('div', 'nh-slot-icon');
      iconWrap.appendChild(iconCanvas(s.icon, 32));
      slotEl.appendChild(iconWrap);
      var meta = el('div', 'nh-equip-meta');
      meta.appendChild(el('div', 'nh-equip-label', s.label));
      meta.appendChild(el('div', 'nh-equip-val', s.val));
      slotEl.appendChild(meta);
      grid.appendChild(slotEl);
    }
    body.appendChild(grid);
    body.appendChild(el('div', 'nh-equip-note',
      'Your trusty Vape is your main weapon. Exhale to fight.'));
    return panel;
  }

  // ---------------------------------------------------------------------------
  // MAP — floor number + a legend of the map_* icons.
  // ---------------------------------------------------------------------------
  function buildMap() {
    var panel = makePanel('map', 'MAP');
    var body = panel._body;
    body.classList.add('nh-map-body');

    var floorLine = el('div', 'nh-map-floor', 'Floor 1');
    mapBodyEl = floorLine;
    body.appendChild(floorLine);

    var legendTitle = el('div', 'nh-map-legend-title', 'LEGEND');
    body.appendChild(legendTitle);

    var legend = el('div', 'nh-map-legend');
    var entries = [
      { id: 'map_player', label: 'You' },
      { id: 'map_enemy', label: 'Enemy' },
      { id: 'map_chest', label: 'Chest' },
      { id: 'map_boss', label: 'Boss' },
      { id: 'map_exit', label: 'Stairs / Exit' },
      { id: 'map_quest', label: 'Quest' },
      { id: 'map_shop', label: 'Shop' },
      { id: 'map_save', label: 'Save Point' }
    ];
    for (var i = 0; i < entries.length; i++) {
      var en = entries[i];
      var row = el('div', 'nh-legend-row');
      var iw = el('div', 'nh-legend-icon');
      iw.appendChild(iconCanvas(en.id, 16));
      row.appendChild(iw);
      row.appendChild(el('div', 'nh-legend-label', en.label));
      legend.appendChild(row);
    }
    body.appendChild(legend);
    return panel;
  }

  function renderMap() {
    if (!mapBodyEl) return;
    var floor = (NH.Game && NH.Game.state && NH.Game.state.floor != null)
      ? NH.Game.state.floor : 1;
    mapBodyEl.textContent = 'Floor ' + floor;
  }

  // ---------------------------------------------------------------------------
  // QUESTS — a short static list.
  // ---------------------------------------------------------------------------
  function buildQuests() {
    var panel = makePanel('quests', 'QUESTS');
    var body = panel._body;
    body.classList.add('nh-quests-body');

    var quests = [
      { t: 'Descend to Floor 9', d: 'Fight down through the dungeon, floor by floor.', done: false },
      { t: 'Defeat the Tobacco Tyrant', d: 'The cigar-chomping mob boss waits on Floor 3.', done: false },
      { t: 'Defeat the Cloud King', d: 'A giant of vapor rules Floor 6.', done: false },
      { t: 'Destroy the Lungs of Addiction', d: 'The final horror lurks on Floor 9.', done: false },
      { t: 'Stay topped up on Nicotine', d: 'Your vape attack spends Nicotine — keep it stocked.', done: false }
    ];

    var listEl = el('div', 'nh-quest-list');
    for (var i = 0; i < quests.length; i++) {
      var q = quests[i];
      var row = el('div', 'nh-quest-row');
      var mark = el('div', 'nh-quest-mark', q.done ? '✓' : '□');
      if (q.done) mark.classList.add('nh-quest-done');
      row.appendChild(mark);
      var col = el('div', 'nh-quest-col');
      col.appendChild(el('div', 'nh-quest-title', q.t));
      col.appendChild(el('div', 'nh-quest-desc', q.d));
      row.appendChild(col);
      listEl.appendChild(row);
    }
    body.appendChild(listEl);
    return panel;
  }

  // ---------------------------------------------------------------------------
  // OPTIONS — audio toggle + close.
  // ---------------------------------------------------------------------------
  function buildOptions() {
    var panel = makePanel('options', 'OPTIONS');
    var body = panel._body;
    body.classList.add('nh-options-body');

    // Audio toggle
    var row = el('div', 'nh-opt-row');
    row.appendChild(el('div', 'nh-opt-label', 'Audio'));
    var toggle = el('button', 'nh-toggle', 'ON');
    toggle.classList.add('nh-toggle-on');
    audioToggleEl = toggle;
    on(toggle, 'click', function () {
      var nowOn = !toggle.classList.contains('nh-toggle-on');
      setAudioToggleUI(nowOn);
      if (NH.Audio && typeof NH.Audio.setEnabled === 'function') {
        try { NH.Audio.setEnabled(nowOn); } catch (e) {}
      }
      sfx('select');
    });
    row.appendChild(toggle);
    body.appendChild(row);

    body.appendChild(el('div', 'nh-opt-hint',
      'WASD / Arrows move • SPACE vape attack • I inventory • M map • Q quests • ESC close'));

    var btnRow = el('div', 'nh-opt-buttons');
    var closeBtn = el('button', 'nh-btn nh-btn-wide', 'CLOSE');
    on(closeBtn, 'click', function () { sfx('select'); NH.Menus.closeAll(); });
    btnRow.appendChild(closeBtn);
    body.appendChild(btnRow);

    return panel;
  }

  function setAudioToggleUI(onState) {
    if (!audioToggleEl) return;
    if (onState) {
      audioToggleEl.classList.add('nh-toggle-on');
      audioToggleEl.classList.remove('nh-toggle-off');
      audioToggleEl.textContent = 'ON';
    } else {
      audioToggleEl.classList.remove('nh-toggle-on');
      audioToggleEl.classList.add('nh-toggle-off');
      audioToggleEl.textContent = 'OFF';
    }
  }

  // ---------------------------------------------------------------------------
  // The left-hand column of beveled menu buttons (cosmetic chrome from the sheet:
  // INVENTORY / EQUIP / MAP / QUESTS / OPTIONS / SAVE-EXIT). These open panels;
  // SAVE-EXIT closes all menus (the play scene owns the actual save/exit flow).
  // ---------------------------------------------------------------------------
  function buildSideNav() {
    var nav = el('div', 'nh-sidenav');
    nav.style.display = 'none';
    var buttons = [
      { label: 'INVENTORY', act: function () { NH.Menus.open('inventory'); } },
      { label: 'EQUIP', act: function () { NH.Menus.open('equip'); } },
      { label: 'MAP', act: function () { NH.Menus.open('map'); } },
      { label: 'QUESTS', act: function () { NH.Menus.open('quests'); } },
      { label: 'OPTIONS', act: function () { NH.Menus.open('options'); } },
      { label: 'SAVE-EXIT', act: function () { NH.Menus.closeAll(); } }
    ];
    for (var i = 0; i < buttons.length; i++) {
      (function (b) {
        var btn = el('button', 'nh-navbtn', b.label);
        on(btn, 'click', function () { sfx('select'); b.act(); });
        nav.appendChild(btn);
      })(buttons[i]);
    }
    return nav;
  }
  var sideNav = null;

  // ---------------------------------------------------------------------------
  // PUBLIC API
  // ---------------------------------------------------------------------------
  var Menus = {
    // Build all panels (hidden) inside the given container (#ui-layer). Once.
    mount: function (container) {
      if (mounted) return;
      root = container || document.getElementById('ui-layer');
      if (!root) return;

      // dim backdrop (click outside to close)
      backdrop = el('div', 'nh-backdrop');
      backdrop.style.display = 'none';
      on(backdrop, 'click', function () { sfx('select'); Menus.closeAll(); });
      root.appendChild(backdrop);

      // side nav column (cosmetic chrome buttons)
      sideNav = buildSideNav();
      root.appendChild(sideNav);

      // panels
      panels.inventory = buildInventory();
      panels.equip = buildEquip();
      panels.map = buildMap();
      panels.quests = buildQuests();
      panels.options = buildOptions();

      for (var i = 0; i < PANEL_NAMES.length; i++) {
        root.appendChild(panels[PANEL_NAMES[i]]);
      }

      mounted = true;
    },

    open: function (name) {
      if (!mounted || !panels[name]) return;
      // hide any currently-open panel first
      if (openName && panels[openName]) panels[openName].style.display = 'none';

      openName = name;
      panels[name].style.display = '';
      if (backdrop) backdrop.style.display = '';
      if (sideNav) sideNav.style.display = '';

      // per-panel refresh on open
      if (name === 'inventory') { invSelected = null; renderInventory(); clearTooltip(); }
      else if (name === 'map') renderMap();
      else if (name === 'options') syncOptions();

      sfx('open');
    },

    close: function () {
      if (openName && panels[openName]) panels[openName].style.display = 'none';
      openName = null;
      if (backdrop) backdrop.style.display = 'none';
      if (sideNav) sideNav.style.display = 'none';
    },

    closeAll: function () {
      for (var i = 0; i < PANEL_NAMES.length; i++) {
        if (panels[PANEL_NAMES[i]]) panels[PANEL_NAMES[i]].style.display = 'none';
      }
      openName = null;
      if (backdrop) backdrop.style.display = 'none';
      if (sideNav) sideNav.style.display = 'none';
    },

    // Toggle a panel: open it if closed/other, close if it's already the open one.
    toggle: function (name) {
      if (!mounted) return;
      if (openName === name) { this.close(); }
      else { this.open(name); }
    },

    isOpen: function () { return openName != null; },
    current: function () { return openName; }
  };

  // Mirror the Audio module's current enabled state onto the toggle UI.
  function syncOptions() {
    var enabled = true;
    if (NH.Audio) {
      if (typeof NH.Audio.isEnabled === 'function') {
        try { enabled = !!NH.Audio.isEnabled(); } catch (e) {}
      } else if (typeof NH.Audio.enabled === 'boolean') {
        enabled = NH.Audio.enabled;
      }
    }
    setAudioToggleUI(enabled);
  }

  NH.Menus = Menus;

})(window.NH = window.NH || {});
