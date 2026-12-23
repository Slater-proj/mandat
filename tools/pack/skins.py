"""Gathers the pictures of each person (body, head, hair) into one atlas of colour and one of relief.

Usage: python3 -I skins.py <Rocketbox folder> <output folder> <people.txt>
"""
import sys
from glob import glob

from PIL import Image

SRC, OUT, LIST = sys.argv[1:4]
people = [l.split() for l in open(LIST) if l.strip() and l[0] != "#"]


def tile(folder, part, what, size):
    f = sorted(glob(f"{SRC}/Assets/Avatars/{folder}/Textures/*{part}*{what}*.tga"))
    return Image.open(f[0]).resize(size, Image.LANCZOS) if f else None


for i, (_, folder) in enumerate(people):
    # 40% body, 40% head, 20% hair, as in people.mjs.
    colour, relief = Image.new("RGBA", (2560, 1024), (90, 70, 60, 255)), Image.new("RGB", (1280, 512), (128, 128, 255))
    for k, part in enumerate(("body", "head")):
        c, n = tile(folder, part, "color", (1024, 1024)), tile(folder, part, "normal", (512, 512))
        colour.paste(c.convert("RGB"), (k * 1024, 0))
        if n:
            relief.paste(n.convert("RGB"), (k * 512, 0))
    hair = tile(folder, "opacity", "color", (512, 1024))
    if hair:
        colour.paste(hair.convert("RGBA"), (2048, 0))
    colour.save(f"{OUT}/{i:02d}.webp", quality=76, method=5)
    relief.save(f"{OUT}/{i:02d}n.webp", quality=74, method=5)
