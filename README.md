# Nicotine Hero

**A 32-bit top-down action dungeon crawler — pure HTML/CSS/JS, no build step.**

Fight down 9 floors of a grimy dungeon as a weary everyman armed with a vape —
blast Smokers, Vape Fiends, Snus Guards and Nic Salt Wraiths, manage your Nicotine,
and topple three bosses: **The Tobacco Tyrant**, **The Cloud King**, and the
**Lungs of Addiction**.

## Play

Open `index.html` directly in a modern browser (no server needed) and choose **New Game**.

**Controls**
- Move — `WASD` / Arrow keys
- Vape attack — `Space` (costs Nicotine)
- Inventory / Map / Quests / Options — `I` / `M` / `Q` / `Esc`

## Tech

- Vanilla JS on a single global `NH` namespace; Tailwind CDN for the menu DOM. No bundler, no build.
- A lightweight custom canvas engine: scene manager, fixed-timestep loop, integer-scaled
  640×360 render, sprite registry, particle FX, procedural dungeon generation, real-time
  combat, and `localStorage` save/load.
- The full module API is documented in [`CONTRACT.md`](CONTRACT.md); the codebase is a set
  of decoupled systems that each self-register on `NH`.

## Art

The detailed character, boss, item, title and logo art is sliced from the reference sheet
(`art/sheet.png`) into `art/sprites/` by [`tools/extract_sprites.py`](tools/extract_sprites.py)
(Pillow: border flood-fill background removal + morphological *close* to preserve near-black
sprite tones + auto-trim), and swapped in at runtime by `js/assets/art_override.js`. Tiles,
FX, coins and the HUD/menu chrome are drawn procedurally on the canvas.

Regenerate the sprite slices with:

```bash
pip install Pillow
python tools/extract_sprites.py
```

## Layout

```
index.html        page shell + script load order
css/              base + UI chrome styles
js/core/          constants, asset registry, engine, boot
js/world/         dungeon generator, parallax backgrounds
js/entities/      player, enemies + combat, bosses
js/systems/       inventory/items, audio, save
js/ui/            HUD, menus
js/assets/        procedural sprite builders + reference-art override
js/scenes/        title screen, play (integration)
art/              reference sheet + extracted sprites
tools/            sprite extraction script
```
