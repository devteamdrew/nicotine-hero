#!/usr/bin/env python3
"""Slice Nicotine Hero sprites out of the reference art sheet.

Reads ../art/sheet.png and writes individual transparent PNGs to ../art/sprites/.
The sheet background is a dark navy that is colorimetrically close to the darkest
sprite tones, so a plain color key destroys dark sprites. Instead each region is
masked by:
  1. a "foreground" mask of clearly-non-background pixels,
  2. a morphological CLOSE that bridges near-black internals into a solid blob,
  3. enclosed-hole fill,
  4. a 1px erode to shave the navy halo,
then auto-trimmed to the sprite bounding box.

Usage:
    pip install Pillow
    python tools/extract_sprites.py
"""
from PIL import Image, ImageFilter
from collections import deque
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, "art", "sheet.png")
OUT = os.path.join(ROOT, "art", "sprites")

BG = (14, 20, 33)  # sheet background navy


def d2(a, b):
    return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2


def fgmask(im, T):
    w, h = im.size
    px = im.load()
    corners = [im.getpixel((0, 0))[:3], im.getpixel((w - 1, 0))[:3],
               im.getpixel((0, h - 1))[:3], im.getpixel((w - 1, h - 1))[:3]]
    refs = [BG] + corners
    m = Image.new("L", (w, h), 0)
    mp = m.load()
    TT = T * T
    for y in range(h):
        for x in range(w):
            c = px[x, y]
            mp[x, y] = 255 if all(d2(c, r) > TT for r in refs) else 0
    return m


def close(m, R):
    for _ in range(R):
        m = m.filter(ImageFilter.MaxFilter(3))
    for _ in range(R):
        m = m.filter(ImageFilter.MinFilter(3))
    return m


def holefill(m):
    w, h = m.size
    mp = m.load()
    seen = bytearray(w * h)
    dq = deque()

    def push(x, y):
        i = y * w + x
        if not seen[i] and mp[x, y] < 128:
            seen[i] = 1
            dq.append((x, y))

    for x in range(w):
        push(x, 0); push(x, h - 1)
    for y in range(h):
        push(0, y); push(w - 1, y)
    while dq:
        x, y = dq.popleft()
        if x + 1 < w: push(x + 1, y)
        if x - 1 >= 0: push(x - 1, y)
        if y + 1 < h: push(x, y + 1)
        if y - 1 >= 0: push(x, y - 1)
    for y in range(h):
        for x in range(w):
            if mp[x, y] < 128 and not seen[y * w + x]:
                mp[x, y] = 255
    return m


def extract(im, T, R, trim=True):
    m = holefill(close(fgmask(im, T), R))
    m = m.filter(ImageFilter.MinFilter(3))  # 1px tighten to shave navy halo
    out = im.copy()
    op = out.load()
    mp = m.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            if mp[x, y] < 128:
                r, g, b, a = op[x, y]
                op[x, y] = (r, g, b, 0)
    if trim:
        bb = out.getbbox()
        if bb:
            out = out.crop(bb)
    return out


# name: (x0, y0, x1, y1, mode)   mode = 'raw' or ('blob', threshold, close_radius)
REGIONS = {
    "ui_logo": (8, 14, 243, 138, ('blob', 34, 2)),
    "title_hero": (1176, 664, 1470, 966, 'raw'),
    "boss_tobacco_tyrant_idle": (486, 732, 606, 896, ('blob', 30, 6)),
    "boss_cloud_king_idle": (630, 710, 770, 890, ('blob', 38, 4)),
    "boss_lungs_idle": (790, 704, 954, 898, ('blob', 38, 4)),
    "enemy_smoker_idle": (414, 250, 500, 422, ('blob', 40, 4)),
    "enemy_vapefiend_idle": (510, 250, 610, 422, ('blob', 34, 5)),
    "enemy_snusguard_idle": (616, 250, 730, 422, ('blob', 40, 4)),
    "enemy_nicsaltwraith_idle": (770, 250, 870, 422, ('blob', 34, 4)),
    "item_cigarette": (1198, 56, 1272, 117, ('blob', 40, 3)),
    "item_vape": (1296, 48, 1370, 118, ('blob', 40, 4)),
    "item_snus": (1374, 54, 1470, 118, ('blob', 36, 5)),
    "item_nicsalts": (1198, 158, 1274, 219, ('blob', 40, 3)),
    "item_juice": (1292, 158, 1374, 219, ('blob', 40, 3)),
    "item_nicpouch": (1384, 158, 1470, 219, ('blob', 40, 3)),
    "item_lighter": (1196, 266, 1270, 330, ('blob', 40, 3)),
    "item_battery": (1296, 266, 1370, 330, ('blob', 40, 3)),
    "item_coil": (1386, 266, 1470, 330, ('blob', 40, 3)),
    "item_healthpack": (1192, 354, 1274, 412, ('blob', 40, 3)),
    "item_chest": (1292, 354, 1374, 412, ('blob', 40, 3)),
    "item_key": (1392, 354, 1468, 412, ('blob', 40, 3)),
}


def main():
    os.makedirs(OUT, exist_ok=True)
    sheet = Image.open(SRC).convert("RGBA")
    for name, (x0, y0, x1, y1, mode) in REGIONS.items():
        crop = sheet.crop((x0, y0, x1, y1))
        if mode != 'raw':
            _, T, R = mode
            crop = extract(crop, T, R)
        crop.save(os.path.join(OUT, name + ".png"))
        print(f"{name}: {crop.size}")


if __name__ == "__main__":
    main()
