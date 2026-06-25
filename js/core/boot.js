// js/core/boot.js — loads LAST. Builds all registered sprite assets, inits
// audio, then hands off to the title screen (or a wait screen if a module is
// still missing during development).
(function (NH) {
  'use strict';

  NH.Game.addScene('boot', {
    enter() {
      this.t = 0;
      this.done = false;
      // Build every sprite the asset agents registered.
      try { NH.Assets.build(); } catch (e) { console.error(e); }
      try { if (NH.Audio && NH.Audio.init) NH.Audio.init(); } catch (e) { console.error(e); }
      try { if (NH.Menus && NH.Menus.mount) NH.Menus.mount(document.getElementById('ui-layer')); } catch (e) { console.error(e); }
    },
    update(dt) {
      this.t += dt;
      if (!this.done && this.t > 0.35) {
        this.done = true;
        if (NH.Game.has('title')) NH.Game.setScene('title');
        else if (NH.Game.has('play')) NH.Game.setScene('play', { newGame: true });
        // else: stay on the wait screen below
      }
    },
    render(ctx) {
      const P = NH.PAL;
      ctx.fillStyle = P.bg0; ctx.fillRect(0, 0, NH.VIEW_W, NH.VIEW_H);
      ctx.textAlign = 'center';
      ctx.fillStyle = P.orange;
      ctx.font = 'bold 26px "Courier New", monospace';
      ctx.fillText('NICOTINE HERO', NH.VIEW_W / 2, NH.VIEW_H / 2 - 8);
      ctx.fillStyle = P.textDim;
      ctx.font = '12px "Courier New", monospace';
      const dots = '.'.repeat(1 + (Math.floor(this.t * 3) % 3));
      ctx.fillText('loading' + dots + '  (' + NH.Assets.count() + ' assets)', NH.VIEW_W / 2, NH.VIEW_H / 2 + 16);
      ctx.textAlign = 'left';
    }
  });

})(window.NH = window.NH || {});
