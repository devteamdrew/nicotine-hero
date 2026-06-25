# Nicotine Hero — Build Contract (READ FIRST)

A **real-time top-down action dungeon crawler** in pure HTML/CSS/JS (Tailwind CDN
allowed). 32-bit pixel-art style. No build step — `index.html` loads plain
`<script>` files in order. Everything hangs off a single global namespace `NH`.

You are **one agent on a 12-agent team**. Build **only your assigned file(s)**.
Do **not** edit any other file, `index.html`, or the core files. Your file must be
self-contained and self-register onto `NH` at load (IIFE pattern below). Match the
APIs here **exactly** — other agents are coding against them in parallel.

```js
(function (NH) {
  'use strict';
  // ... your module ...
})(window.NH = window.NH || {});
```

## Already built for you (read these, don't change them)
- `js/core/constants.js` — `NH.VIEW_W=640`, `NH.VIEW_H=360`, `NH.TILE=32`,
  `NH.TT` (tile types), `NH.SOLID_TILES`, `NH.ENEMY_KINDS`, `NH.BOSS_KINDS`,
  `NH.TOTAL_FLOORS`, `NH.bossForFloor(f)`, `NH.PAL` (palette), `NH.makeRng(seed)`,
  `NH.clamp/lerp/dist/rectsOverlap`.
- `js/core/assets.js` — `NH.pix` (drawing helpers) and `NH.Assets` (sprite registry).
- `js/core/engine.js` — `NH.on/emit`, `NH.Input`, `NH.Camera`, `NH.Game` (scenes), loop.

### Pixel helpers — `NH.pix`
- `make(w,h) -> {canvas,ctx}` offscreen canvas, smoothing off.
- `r(ctx,x,y,w,h,col)` filled block · `p(ctx,x,y,col)` pixel · `stroke(ctx,x,y,w,h,col)` outline.
- `disc(ctx,cx,cy,rad,col)` filled circle · `vgrad(ctx,x,y,w,h,c0,c1)` vertical gradient.
- `shade(hex,amt)` lighten(+)/darken(-) a hex color by amt in -1..1.

### Sprite registry — `NH.Assets`
- `register(name, fn)` — register a builder. `fn()` returns a **sheet**:
  `{ canvas, frameW, frameH, frames, fps }`.
- `sheet(frameW, frameH, frameCount, drawFn)` — convenience builder. `drawFn(ctx,i,w,h)`
  draws frame `i` with origin at the cell top-left (already clipped). Returns a sheet.
- `one(w,h, drawFn)` — single-frame sheet; `drawFn(ctx,w,h)`.
- `draw(ctx, name, frame, dx, dy, dw, dh, flip)` — blit a frame (used by game code).
- `get(name)`, `has(name)`, `count()`.

**Art style:** chunky 32-bit pixel art. Author sprites at their native pixel size
(e.g. 32×32 player, 64×64 boss) using `NH.pix` blocks — do NOT draw smooth vectors.
Use `NH.PAL` colors as anchors so everything matches. Build sprites inside the
`register` builder (runs once at boot) — never per frame.

### Input / Camera / Scenes
- `NH.Input.axis() -> {x,y}` normalized 8-dir from WASD/arrows; `down(code)`,
  `pressed(code)` (one-shot this frame), `anyDown(...codes)`. Codes are
  `KeyW/KeyA/.../Space/Enter/Escape/KeyE/KeyI/KeyM/KeyQ` etc.
- `NH.Camera` `{x,y,w,h}` world→screen offset; `follow(tx,ty,worldW,worldH)`,
  `addShake(n)`. Screen X = worldX − Camera.x.
- `NH.Game.addScene(key, scene)`, `setScene(key, params)`, `has(key)`, `state` (shared
  store). A **scene** = `{ enter(params), exit(), update(dt), render(ctx) }`.

---

## Coordinate model
World units are pixels. Dungeon cell = `TILE`×`TILE` (32px). Entities have a center
`x,y` and a hitbox `w,h`. Screen pos = world − camera. `NH.Camera` is applied by the
play scene; **FX/Dungeon/entity render methods receive the camera and subtract it
themselves** (signatures below). HUD/Menus draw in screen space (no camera).

---

## MODULE CONTRACTS (build the one(s) assigned to you)

### Agent 1 — `js/assets/sprites_player.js` → registers player sheets
Middle-aged man: short dark hair, **light-blue denim/chambray button shirt**, dark
navy jeans, tan skin, often holding a vape. Register these sheets (native 32×32,
except portrait). Animations are horizontal strips:
- `player_idle_down`, `player_idle_up`, `player_idle_side` — 4 frames, gentle bob.
- `player_walk_down`, `player_walk_up`, `player_walk_side` — 6 frames, step cycle.
- `player_attack_down`, `player_attack_up`, `player_attack_side` — 4 frames, raises
  vape & exhales (leave room; the FX cloud is drawn separately by combat).
- `player_hurt` — 2 frames, recoil/red flash. `player_defeat` — 2 frames, collapses
  face-down (matches sheet).
- `player_portrait` — single 48×48 close-up face (used in the HUD).
- `emote_excl`, `emote_quest`, `emote_smoke` — single 16×16 each (`!`, `?`, puff).
`side` faces RIGHT; left is the same sheet drawn with `flip=true`.

### Agent 2 — `js/assets/sprites_enemies.js` → enemy + boss sheets
Enemies (native 32×32; `_idle` 4f gentle, `_walk` 4f):
- `enemy_smoker_idle/_walk` — skeletal grim-reaper in a **tattered brown hood**, skull
  face, lit cigarette, smoke wisps.
- `enemy_vapefiend_idle/_walk` — **faceless black-hooded** wraith holding a vape,
  exhaling vapor; empty dark hood.
- `enemy_snusguard_idle/_walk` — heavy **greenish-bronze armored brute**, round helm,
  big round shield reading "SNUS". Tanky.
- `enemy_nicsaltwraith_idle/_walk` — translucent glowing **cyan ghost**, ethereal
  flame body, glowing eyes, tiny blue juice bottle.
Bosses (native **64×64**; `_idle` 4f, plus `_attack` 2f optional):
- `boss_tobacco_tyrant_idle` — fat cigar-smoking **mob boss in a black suit on a
  throne**, balding, jowly.
- `boss_cloud_king_idle` — giant humanoid **made of vapor**, gold crown, glowing blue
  eyes, big vape mod.
- `boss_lungs_idle` — grotesque **diseased dark-red lungs** monster, veined, bronchial
  tube limbs.

### Agent 3 — `js/assets/tiles.js` → `NH.Tiles`
Stone dungeon tileset (32×32, tileable). Build an internal atlas in a registered
builder, then expose:
- `NH.Tiles.draw(ctx, tileType, dx, dy, variantSeed)` — draw one 32×32 tile of
  `NH.TT.*` at screen `dx,dy`. `variantSeed` (int) lets you vary floor/wall texture so
  large areas don't tile obviously.
Cover every `NH.TT`: `FLOOR`/`FLOOR_ALT` (flagstones), `WALL`/`WALL_TOP` (grey brick +
mortar, lit top edge), `DOOR`/`DOOR_OPEN` (arched wood/iron), `STAIRS` (descending),
`CHEST`/`CHEST_OPEN` (banded wood chest), `TRAP`/`TRAP_ARMED` (floor spikes), `PIPE`
(rusty pipe w/ green ooze), `MOSS` (mossy floor), `JAIL` (cell bars), `RUBBLE`. Use
`NH.PAL.stone*`/`floor*`/`mortar`/`green`. Keep edges seamless.

### Agent 4 — `js/assets/sprites_items.js` → `NH.Icons`
Crisp pixel icons (native 24×24 unless noted). Expose:
- `NH.Icons.draw(ctx, id, dx, dy, size)` — draw icon `id` at `dx,dy` scaled to `size`
  (default native). `NH.Icons.IDS` = array of all ids.
IDs (match exactly — inventory/HUD reference these):
items → `cigarette, vape, snus, nicsalts, juice, nicpouch, lighter, battery, coil,
healthpack, chest, key`; powerups → `pu_strength` (bicep), `pu_stealth` (hooded
shadow), `pu_focus` (eye), `pu_recovery` (green cross), `pu_speed` (winged boot);
coins (16×16) → `coin_gold, coin_silver, coin_bronze, coin_red, coin_purple,
coin_green`; map icons (16×16) → `map_player` (teal arrow), `map_enemy` (red skull),
`map_chest, map_shop` ($), `map_boss` (purple), `map_exit` (blue door arrow),
`map_quest` (yellow !), `map_save` (floppy). Look per the asset sheet.

### Agent 5 — `js/fx/fx.js` → `NH.FX`
Particle system rendered in WORLD space (subtract camera in render). Expose:
- `reset()`, `update(dt)`, `render(ctx, camera)`.
- `vapeCloud(x,y,vx,vy)` big white puff · `cigSmoke(x,y)` thin grey wisp ·
  `nicSaltBurst(x,y)` cyan star burst · `hitSpark(x,y)` orange impact spark ·
  `coinPop(x,y)` · `floatText(x,y,text,color)` rising damage/heal numbers.
Cap particle count (~400) and fade by life. Pure canvas (no sprites needed, but you
may use `NH.PAL`). This is called heavily by combat & the player.

### Agent 6 — `js/world/dungeon.js` → `NH.Dungeon`
Procedural rooms+corridors generator. Expose:
- `generate(floorIndex, opts) -> dungeon` where opts may include `{ rng }` (else make
  one). For boss floors (`NH.bossForFloor(floorIndex)` truthy) make a single large
  arena room (no roaming spawns; the play scene places the boss).
- dungeon object: `{ cols, rows, tiles /*Uint8Array length cols*rows, NH.TT values*/,
  pixelW, pixelH, startPx:{x,y}, stairsPx:{x,y}, isBossFloor, bossKind,
  spawns:[{x,y,kind}] (kind in NH.ENEMY_KINDS, world px center),
  chests:[{x,y,loot}] (loot = item id string or null for random),
  pickups:[{x,y,kind}] (kind: 'coin'|'powerup'|item id),
  tileAt(cx,cy), isSolidPx(px,py) (uses NH.SOLID_TILES + bounds),
  cellOf(px,py)->{cx,cy} }`.
- `render(ctx, dungeon, camera)` — draw only visible cells via `NH.Tiles.draw` at
  screen coords (`cx*TILE - camera.x`). Guard if `NH.Tiles` missing.
Ensure start & stairs are reachable; keep rooms walled. ~5–9 enemy spawns on normal
floors. Difficulty/room-count may scale with `floorIndex`.

### Agent 7 — `js/entities/player.js` → `NH.Player`
- `NH.Player.create(px,py) -> p`. Fields: `x,y, w:18,h:26, dir('down'|'up'|'side'),
  facing(1|-1), state('idle'|'walk'|'attack'|'hurt'|'dead'), hearts(float),
  maxHearts(3), level(1), xp, xpToNext, nicotine(0..maxNicotine), maxNicotine(100),
  coins, speed(~95 px/s), attackPower(8), invuln(sec), animTime`.
- `p.update(dt, world)` — `world = { input:NH.Input, dungeon, isSolidPx(px,py),
  onAttack(p), menuOpen }`. Move via `input.axis()` × speed with **axis-separated
  collision** against `isSolidPx` (slide along walls). Set `dir/facing/state`. On
  attack key (`Space`) when `nicotine>=10` and cooldown ready: set `state='attack'`,
  spend 10 nicotine, **call `world.onAttack(p)`** once. Tick `invuln`. If `menuOpen`,
  freeze movement/attacks.
- `p.render(ctx, camera)` — draw `player_<state>_<dir>` frame (flip when `dir==='side'
  && facing<0`). Blink while `invuln>0`. Use `NH.Assets.draw`.
- `p.takeDamage(n)` (ignore if `invuln>0` or dead): `hearts-=n`, `invuln=1`,
  `state='hurt'`, `NH.Camera.addShake(6)`, `NH.Audio?.play('hurt')`,
  `NH.FX?.floatText`. If `hearts<=0` → `state='dead'`, `NH.emit('player_dead')`.
- `p.heal(h)`, `p.addNicotine(n)`, `p.addCoins(n)`, `p.addXp(n)` (level up when
  `xp>=xpToNext`: level++, raise xpToNext, refill, `NH.emit('levelup',p)`,
  `NH.Audio?.play('levelup')`). `p.serialize()/p.restore(data)` for saves.
- `p.attackOrigin()` -> `{x,y,dir,facing}` muzzle point in front of player (combat
  spawns the vape projectile there).

### Agent 8 — `js/entities/enemies.js` → `NH.Enemies` + `NH.Combat`
- `NH.Enemies.spawn(kind, x, y) -> e` (kind in `NH.ENEMY_KINDS`). Fields:
  `x,y,w,h,kind,hp,maxHp,dir,facing,state,speed,damage,xpDrop,coinDrop,dead,
  hitFlash`. `e.update(dt, ctx)` where `ctx={player,dungeon,isSolidPx,fx:NH.FX}` —
  patrol when far, **chase** when within aggro; melee kinds damage player on contact
  (own cooldown → `player.takeDamage`); ranged kinds (`vapefiend`, `nicsaltwraith`)
  periodically `NH.Combat.spawnEnemyShot(e, player)`. Respect walls via `isSolidPx`.
  `e.render(ctx,camera)` draws `enemy_<kind>_<state>`; white flash while `hitFlash>0`.
  `e.takeDamage(n, fromX, fromY)` → hp--, knockback, `hitFlash`, `NH.FX.hitSpark`,
  `NH.Audio?.play('hit')`; at `hp<=0` set `dead=true` and `NH.FX.nicSaltBurst`.
- `NH.Combat`:
  - `projectiles` (array). `reset()`.
  - `playerVapeAttack(p)` — spawn a player-owned vape-cloud projectile at
    `p.attackOrigin()` traveling in facing dir; `NH.FX.vapeCloud`; `NH.Audio?.play('vape')`.
  - `spawnEnemyShot(e, player)` — enemy-owned projectile toward the player.
  - `update(dt, ctx)` `ctx={player,enemies,dungeon,isSolidPx}` — move projectiles,
    kill on wall hit; player shots vs enemies → `e.takeDamage`; enemy shots vs player →
    `player.takeDamage`; expire by lifetime.
  - `render(ctx,camera)` — draw projectiles (vape cloud / nic-salt bolt).
  Death rewards (xp/coins) are applied by the **play scene** when it sees `e.dead`.

### Agent 9 — `js/entities/bosses.js` → `NH.Bosses`
Same entity interface as an enemy plus phases & a name/HP bar. `NH.Bosses.spawn(kind,
x,y) -> boss` (kind in `NH.BOSS_KINDS`). Fields include `name, hp, maxHp, w~56,h~56`.
`boss.update(dt, ctx)` (same ctx as enemies) drives multi-phase attack patterns using
`NH.Combat.projectiles`/`spawnEnemyShot`-style shots, `NH.FX`, `NH.Audio?.play('boss')`.
`boss.render(ctx,camera)` draws `boss_<kind>_idle` (bigger). `boss.takeDamage(...)`;
at death set `boss.dead=true` and `NH.emit('boss_killed', boss)`. Patterns: Tobacco
Tyrant = cigar-spread volleys + smoke; Cloud King = dashes + expanding vape rings;
Lungs of Addiction = toxic breath cones + spawns minions (`NH.Enemies.spawn`). Keep it
beatable with the vape attack.

### Agent 10 — `js/systems/inventory.js` → `NH.Items` + `NH.Inventory`
- `NH.Items.DB` — map of item id → `{ id, name, icon (NH.Icons id), type
  ('consumable'|'key'|'material'), desc, stat (e.g. '+25 NIC'), use(player) }`.
  Include at least: `vape` (`+25 NIC`, restores nicotine), `cigarette` (`+10 NIC`),
  `juice` (`+50 NIC`), `snus` (`+15 NIC`), `healthpack` (`+1 heart`), `nicsalts`,
  `nicpouch`, `lighter`, `battery`, `coil` (materials/sellable), `key`.
- `NH.Items.POWERUPS` — `{ strength, stealth, focus, recovery, speed }`, each
  `{ id, name, icon, desc, apply(player) }` (buff player stats; recovery heals).
- `NH.Inventory` — `slots:[{id,qty}]`, `reset()`, `add(id,qty=1)`, `remove(id,qty=1)`,
  `has(id)`, `count(id)`, `use(id, player)->bool` (applies `DB[id].use`, decrements
  consumables), `list()->[{id,qty,...DB}]`, `serialize()/restore(data)`.

### Agent 11 — `js/ui/hud.js`, `js/ui/menus.js`, `css/ui.css` → `NH.HUD` + `NH.Menus`
Match the sheet's **beveled dark-metal chrome** panels.
- `NH.HUD.render(ctx, data)` (screen space) — `data={player, inventory, floor, boss}`.
  Draw: top-left `player_portrait` + `LVL n` + blue **XP** bar + orange **Nicotine**
  bar; a row of red **hearts** (full/half/empty from `player.hearts/maxHearts`); a gold
  **coin** count (`NH.Icons.draw('coin_gold',...)` + number); `FLOOR n/9`. If
  `data.boss`, draw a boss name + red HP bar across the top.
- `NH.Menus` (DOM in `#ui-layer`, styled by `css/ui.css`): `mount(container)` builds
  hidden panels; `open(name)`, `close()`, `closeAll()`, `toggle(name)`, `isOpen()`,
  `current()`. Names: `inventory, equip, map, quests, options`. Inventory lists
  `NH.Inventory.list()` with icons + a tooltip panel (icon, name, desc, stat, USE
  button → `NH.Inventory.use(id, NH.Game.state.player)`). Options toggles audio
  (`NH.Audio.setEnabled`). Use Tailwind utilities + `ui.css` for the pixel chrome.
  The play scene calls `toggle()` on key presses and pauses the world while `isOpen()`.

### Agent 12 — `js/scenes/title.js`, `js/world/parallax.js`, `js/systems/audio.js`
- `js/world/parallax.js` → `NH.Parallax.create(theme) -> { update(dt, scrollX),
  render(ctx, scrollX) }`. Themes: `'city'` (smoggy ruined skyline), `'dungeon'`
  (receding stone corridor), `'neon'` (VAPE/SNUS neon alley), `'ruins'` (moonlit
  overgrown). Multiple procedurally-drawn layers scrolling at different speeds.
- `js/systems/audio.js` → `NH.Audio` (WebAudio, synthesized — NO external files):
  `init()`, `resume()` (called on first input), `setEnabled(bool)`, `play(name)` sfx
  in {`vape,hit,hurt,coin,item,door,levelup,select,boss,death,open,powerup`},
  `music(name)` looped chiptune in {`title,dungeon,boss`} (`music(null)` stops). Guard
  against missing AudioContext.
- `js/scenes/title.js` → registers `NH.Game.addScene('title', {...})`. Draws a
  `'city'` parallax bg, a big blocky **NICOTINE HERO** logo (orange/white) +
  `32-BIT DUNGEON CRAWLER`, and a vertical menu **NEW GAME / LOAD GAME / OPTIONS /
  CREDITS / EXIT** navigable by Up/Down + Enter (and mouse). NEW GAME →
  `NH.Game.setScene('play',{newGame:true})`; LOAD GAME → if `NH.Save.has()`
  `setScene('play',{load:true})` else disabled; OPTIONS/CREDITS → overlay panels;
  start `NH.Audio.music('title')` in `enter()`.

---

## Orchestrator owns (do not build these)
`index.html`, `css/base.css`, `js/core/*`, `js/systems/save.js`, and
`js/scenes/play.js` (integration: floor flow, spawns, pickups, camera, pause, game
over / victory). The play scene wires everything; build your API to match the calls
described above and it will plug in.

## Rules
1. Only create your assigned file(s). Never touch others or `index.html`/core.
2. Self-register on `NH` at load; no top-level errors if another module is absent yet.
3. Pixel-art only (`NH.pix` blocks), anchored to `NH.PAL`. Build sprites in `register`.
4. Keep it performant (cache sprites at boot; cap particles; cull off-screen).
5. Plain ES5-ish browser JS in an IIFE. No imports, no bundler, no external asset files.
