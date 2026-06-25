# Nicotine Hero — Fidelity Upgrade Guide (Wave 2)

Goal: raise the art from flat/blocky to **rich, detailed 32-bit pixel art** matching the
Nicotine Hero reference sheet — deep multi-tone shading, ambient occlusion, rim light,
hue-shifted shadows, fine micro-detail. This is a PIXEL-QUALITY pass only.

## HARD CONSTRAINTS — do not break the running game
You are rewriting the DRAWING inside an existing asset file. You MUST keep, **exactly**:
- every registered sheet / icon / tile **name**,
- every animation **frame count**,
- every **native frame size** (e.g. player 32×32, enemy 32×32, boss 64×64, tiles 32×32,
  item icons 24×24, coins/map 16×16, portrait 48×48).
Same public API (`NH.Assets.register` / `NH.Icons` / `NH.Tiles`). IIFE, self-register, no
top-level throws, build sprites inside the builder (cached once at boot). Read the CURRENT
file first and preserve its API surface precisely — only the pixels change.

## Technique checklist (apply throughout)
1. **Tonal range:** 5–6 steps per material — deep-shadow, shadow, base, light, highlight,
   spec. Use `NH.pix.shade(hex, amt)` or explicit hues. No flat single-fill shapes.
2. **Light source:** consistent from the **top-left**. Brighten top-left faces, darken
   bottom-right.
3. **Ambient occlusion:** darken crevices, seams, contact lines, under overhangs, and where
   two forms meet (neck/shoulders, brick joints, where a prop sits on the floor).
4. **Rim / back light:** a subtle 1px **cool** highlight along the lower-right silhouette
   edge so sprites pop off the dark `#0a0e16` background.
5. **Hue shift:** shadows shift **cooler** (toward blue/purple), highlights **warmer**
   (toward yellow/orange) — never just darken/lighten one flat hue.
6. **Dithering:** 2×2 ordered dithering to smooth any gradient/transition >2px instead of
   hard bands (skies, metal, vapor, large floors).
7. **Contact shadow:** a soft semi-transparent dark ellipse under every character/prop.
8. **Selective outline ("selout"):** outline = a *darkened version of the adjacent fill*,
   not flat black everywhere; drop/lighten the outline on top-lit edges.
9. **Micro-detail:** fabric seams/stitching/buttons/pockets, hair strands, brow + eyes,
   boot soles/laces, metal scratches + rivets + bevels, stone chips/cracks + mortar AO,
   rust streaks, glossy/glowing ooze, ghost translucency, ember glow + bloom.
10. **Specular pops:** tiny 1px white/near-white spec dots on metal, eyes, glass, gems,
    wet surfaces, ember tips.

## Palette anchors (from `NH.PAL`, may add intermediate tones)
stone `#565d69` / floor `#474d59` / mortar AO `#23272f`; denim shirt `#5a86bd`+`#3c5f93`,
jeans `#2f3a4d`; skin `#caa07a`+`#9c7350`; vape teal `#45e0d8`; nicotine orange `#f2a23a`;
heart red `#e23b4e`; xp blue `#3fa9f5`; coin gold `#f1c64b`; moss/ooze green `#6bbf3a`;
ghost cyan `#8ff0ff`; smoke `#cfd6df`. Hue-shift freely around these.

The result should read as a cohesive, premium 32-bit dungeon crawler — same silhouettes and
sizes as now, but far more depth, detail, and polish.
