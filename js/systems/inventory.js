// js/systems/inventory.js — Items, Powerups & the player's Inventory bag.
// Agent 10. Self-registers on NH. No top-level throws.
// Exposes NH.Items (DB + POWERUPS) and NH.Inventory (singleton bag).
(function (NH) {
  'use strict';

  // ---------------------------------------------------------------------------
  // Items
  // ---------------------------------------------------------------------------
  var Items = {};

  // Item database. `icon` values MUST match an NH.Icons id (Agent 4).
  // type: 'consumable' | 'key' | 'material'.
  // Consumable use(player) returns true on success so Inventory can decrement.
  Items.DB = {
    vape: {
      id: 'vape', name: 'Vape', icon: 'vape', type: 'consumable',
      stat: '+25 NIC',
      desc: 'A trusty device. Restores Nicotine. Use in battle or exploration.',
      use: function (player) {
        if (!player || typeof player.addNicotine !== 'function') return false;
        player.addNicotine(25);
        return true;
      }
    },
    cigarette: {
      id: 'cigarette', name: 'Cigarette', icon: 'cigarette', type: 'consumable',
      stat: '+10 NIC',
      desc: 'A quick drag. A small hit of Nicotine in a pinch.',
      use: function (player) {
        if (!player || typeof player.addNicotine !== 'function') return false;
        player.addNicotine(10);
        return true;
      }
    },
    snus: {
      id: 'snus', name: 'Snus', icon: 'snus', type: 'consumable',
      stat: '+15 NIC',
      desc: 'A tucked pouch under the lip. Steady Nicotine, no smoke.',
      use: function (player) {
        if (!player || typeof player.addNicotine !== 'function') return false;
        player.addNicotine(15);
        return true;
      }
    },
    juice: {
      id: 'juice', name: 'E-Juice Bottle', icon: 'juice', type: 'consumable',
      stat: '+50 NIC',
      desc: 'A full bottle of e-liquid. A massive Nicotine refill.',
      use: function (player) {
        if (!player || typeof player.addNicotine !== 'function') return false;
        player.addNicotine(50);
        return true;
      }
    },
    nicsalts: {
      id: 'nicsalts', name: 'Nic Salts', icon: 'nicsalts', type: 'consumable',
      stat: '+35 NIC',
      desc: 'Smooth, potent salts. A strong, fast Nicotine boost.',
      use: function (player) {
        if (!player || typeof player.addNicotine !== 'function') return false;
        player.addNicotine(35);
        return true;
      }
    },
    nicpouch: {
      id: 'nicpouch', name: 'Nic Pouch', icon: 'nicpouch', type: 'consumable',
      stat: '+20 NIC',
      desc: 'A discreet white pouch. A reliable Nicotine top-up.',
      use: function (player) {
        if (!player || typeof player.addNicotine !== 'function') return false;
        player.addNicotine(20);
        return true;
      }
    },
    healthpack: {
      id: 'healthpack', name: 'Health Pack', icon: 'healthpack', type: 'consumable',
      stat: '+1 ❤',
      desc: 'A field medkit. Restores one heart of health.',
      use: function (player) {
        if (!player || typeof player.heal !== 'function') return false;
        player.heal(1);
        return true;
      }
    },

    // ---- Materials (sellable; no effective use) ----
    lighter: {
      id: 'lighter', name: 'Lighter', icon: 'lighter', type: 'material',
      stat: 'Material',
      desc: 'A battered flip-top lighter. Worth a few coins to the right buyer.',
      use: function () { return false; }
    },
    battery: {
      id: 'battery', name: 'Battery', icon: 'battery', type: 'material',
      stat: 'Material',
      desc: 'A spent vape battery. Salvage and sell it for coin.',
      use: function () { return false; }
    },
    coil: {
      id: 'coil', name: 'Coil', icon: 'coil', type: 'material',
      stat: 'Material',
      desc: 'A burnt-out atomiser coil. Trade it in for a little gold.',
      use: function () { return false; }
    },

    // ---- Key ----
    key: {
      id: 'key', name: 'Key', icon: 'key', type: 'key',
      stat: 'Key',
      desc: 'Opens a locked door or chest.',
      use: function () { return false; }
    }
  };

  // ---------------------------------------------------------------------------
  // Powerups — applied to the player (permanent-ish buffs). Null-safe apply().
  // icon values match Agent 4 ids: pu_strength/pu_stealth/pu_focus/pu_recovery/pu_speed
  // ---------------------------------------------------------------------------
  Items.POWERUPS = {
    strength: {
      id: 'strength', name: 'Strength', icon: 'pu_strength',
      desc: 'Raw power surges through you. Attacks hit harder (+4 ATK).',
      apply: function (player) {
        if (!player) return false;
        player.attackPower = (player.attackPower || 0) + 4;
        return true;
      }
    },
    speed: {
      id: 'speed', name: 'Speed', icon: 'pu_speed',
      desc: 'Winged feet. You move noticeably faster (+25 SPD).',
      apply: function (player) {
        if (!player) return false;
        player.speed = (player.speed || 0) + 25;
        if (player.buffs) player.buffs.speed = true;
        return true;
      }
    },
    recovery: {
      id: 'recovery', name: 'Recovery', icon: 'pu_recovery',
      desc: 'A wave of relief. Restores a heart of health.',
      apply: function (player) {
        if (!player || typeof player.heal !== 'function') return false;
        player.heal(1);
        return true;
      }
    },
    focus: {
      id: 'focus', name: 'Focus', icon: 'pu_focus',
      desc: 'Clarity sharpens. Expands max Nicotine (+25) and tops you up.',
      apply: function (player) {
        if (!player) return false;
        player.maxNicotine = (player.maxNicotine || 0) + 25;
        if (typeof player.addNicotine === 'function') player.addNicotine(25);
        return true;
      }
    },
    stealth: {
      id: 'stealth', name: 'Stealth', icon: 'pu_stealth',
      desc: 'You slip into the shadows. Enemies notice you at shorter range.',
      apply: function (player) {
        if (!player) return false;
        if (player.buffs) player.buffs.stealth = true;
        else player.buffs = { stealth: true };
        return true;
      }
    }
  };

  // ---------------------------------------------------------------------------
  // Inventory — singleton bag of { id, qty } slots.
  // ---------------------------------------------------------------------------
  var Inventory = {
    slots: [],

    // Clear and seed a small starting kit: 1 vape, 2 cigarette.
    reset: function () {
      this.slots = [];
      this.add('vape', 1);
      this.add('cigarette', 2);
      return this;
    },

    _find: function (id) {
      for (var i = 0; i < this.slots.length; i++) {
        if (this.slots[i] && this.slots[i].id === id) return this.slots[i];
      }
      return null;
    },

    add: function (id, qty) {
      if (!id) return false;
      qty = (qty == null) ? 1 : qty;
      if (qty <= 0) return false;
      var slot = this._find(id);
      if (slot) slot.qty += qty;
      else this.slots.push({ id: id, qty: qty });
      return true;
    },

    remove: function (id, qty) {
      qty = (qty == null) ? 1 : qty;
      if (qty <= 0) return false;
      for (var i = 0; i < this.slots.length; i++) {
        if (this.slots[i] && this.slots[i].id === id) {
          this.slots[i].qty -= qty;
          if (this.slots[i].qty <= 0) this.slots.splice(i, 1);
          return true;
        }
      }
      return false;
    },

    has: function (id) {
      var slot = this._find(id);
      return !!slot && slot.qty > 0;
    },

    count: function (id) {
      var slot = this._find(id);
      return slot ? slot.qty : 0;
    },

    // Use a consumable: apply its effect, decrement on success.
    use: function (id, player) {
      if (!this.has(id)) return false;
      var def = Items.DB[id];
      if (!def) return false;
      if (def.type !== 'consumable') return false;
      if (typeof def.use !== 'function') return false;
      var ok = false;
      try { ok = def.use(player); } catch (e) { ok = false; }
      if (!ok) return false;
      this.remove(id, 1);
      if (NH.Audio && typeof NH.Audio.play === 'function') {
        try { NH.Audio.play('item'); } catch (e) {}
      }
      return true;
    },

    // Merge slot + DB metadata for the UI.
    list: function () {
      var out = [];
      for (var i = 0; i < this.slots.length; i++) {
        var s = this.slots[i];
        if (!s) continue;
        var def = Items.DB[s.id] || {};
        out.push({
          id: s.id,
          qty: s.qty,
          name: def.name || s.id,
          icon: def.icon || s.id,
          type: def.type || 'material',
          desc: def.desc || '',
          stat: def.stat || ''
        });
      }
      return out;
    },

    serialize: function () {
      var copy = [];
      for (var i = 0; i < this.slots.length; i++) {
        var s = this.slots[i];
        if (s) copy.push({ id: s.id, qty: s.qty });
      }
      return { slots: copy };
    },

    restore: function (data) {
      this.slots = [];
      if (data && data.slots && data.slots.length) {
        for (var i = 0; i < data.slots.length; i++) {
          var s = data.slots[i];
          if (s && s.id && s.qty > 0) this.slots.push({ id: s.id, qty: s.qty });
        }
      }
      return this;
    }
  };

  NH.Items = Items;
  NH.Inventory = Inventory;

})(window.NH = window.NH || {});
