// js/systems/save.js — localStorage save/load (owned by orchestrator).
(function (NH) {
  'use strict';
  const KEY = 'nicotine_hero_save_v1';
  NH.Save = {
    save(data) { try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch (e) { return false; } },
    load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } },
    has() { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } },
    clear() { try { localStorage.removeItem(KEY); } catch (e) {} }
  };
})(window.NH = window.NH || {});
