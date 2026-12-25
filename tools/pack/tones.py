"""Average colours of every scanned person, part by part, for the simple figures of the map: whoever is drawn with a few
boxes wears what the scan wears, whatever the quality of the picture. Writes packages/client/src/view/tones.ts.

Usage: python3 -I tones.py <packages/client/public/real/people/> <tones.ts>
The rules that tell skin from cloth are those of the shader, see DYE in packages/client/src/view/dye.ts.
"""
import json
import struct
import sys

import numpy as np
from PIL import Image

SRC, OUT = sys.argv[1:3]
TYPES = {"Int16Array": "<i2", "Int8Array": "i1", "Uint16Array": "<u2", "Uint8Array": "u1", "Float32Array": "<f4"}
# What no average can tell. s: skirt, r: long robe, p: pony tail, l: long hair, a: afro, b: beard, g: glasses, h: helmet.
SHAPE = {
    "00": "p", "01": "sp", "03": "l", "04": "l", "05": "p", "06": "l", "09": "ab", "10": "b", "12": "p", "17": "p",
    "18": "rl", "21": "h", "22": "h", "23": "h", "24": "h", "25": "h", "26": "h", "27": "b", "28": "h", "29": "h",
    "32": "h", "33": "h", "35": "lg",
}  # fmt: skip
TOP = 1.5


def unpack(name):
    b = open(SRC + name, "rb").read()
    n = struct.unpack("<I", b[:4])[0]
    d = json.loads(b[4 : 4 + n])
    for k, (t, at, l) in d["arrays"].items():
        d[k] = np.frombuffer(b, TYPES[t], l, 4 + n + at)
    return d


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


rows = []
for c in unpack("moves.bin")["cast"]:
    d = unpack(c["id"] + ".bin")
    im = np.asarray(Image.open(SRC + c["id"] + ".webp").convert("RGBA")) / 255.0
    rgb = np.where(im[..., :3] <= 0.04045, im[..., :3] / 12.92, ((im[..., :3] + 0.055) / 1.055) ** 2.4)
    pos = d["pos"].reshape(-1, 4)[:, :3] * 0.01 * 180 / c["tall"]
    uv, tri = d["uv"].reshape(-1, 2) / 65535, d["near"].reshape(-1, 3)
    # So many points per square centimetre, wherever the triangle is.
    rnd = np.random.default_rng(7)
    a, b_, c_ = pos[tri[:, 0]], pos[tri[:, 1]], pos[tri[:, 2]]
    area = np.linalg.norm(np.cross(b_ - a, c_ - a), axis=1) / 2
    pick = rnd.choice(len(tri), 160000, p=area / area.sum())
    u = rnd.random((len(pick), 2))
    u[u.sum(1) > 1] = 1 - u[u.sum(1) > 1]
    w = np.stack([1 - u.sum(1), u[:, 0], u[:, 1]], 1)
    p = np.einsum("tc,tcj->tj", w, pos[tri[pick]])
    q = np.einsum("tc,tcj->tj", w, uv[tri[pick]])
    h, wide = im.shape[:2]
    iy, ix = np.clip(((1 - q[:, 1]) * h).astype(int), 0, h - 1), np.clip((q[:, 0] * wide).astype(int), 0, wide - 1)
    seen = im[iy, ix, 3] > 0.4
    p, k, tx = p[seen], rgb[iy, ix][seen], q[seen, 0]
    x, y, z = p.T
    top = k.max(1)
    warm = (k[:, 0] - k[:, 2]) / np.maximum(top, 0.02)
    skin = smooth(0.32, 0.5, warm) * (k[:, 2] <= k[:, 1] + 0.01) * smooth(0.05, 0.14, top)
    side = abs(x)
    along = side * 0.72 + (150 - y) * 0.69
    arm = (side > 17) & (y > 90)
    low = (y < 92) & ~arm
    uniform = c["kind"] not in ("woman", "man", "girl", "boy", "suit")
    raw = np.where((uniform | (y > 156))[:, None], k, k * 0.14 + (np.maximum(top, 0.1) * 0.86 * 0.86)[:, None])
    shape = SHAPE.get(c["id"], "")
    hair = (tx > 0.8) & (y > 150) if ((tx > 0.8) & (y > 160)).sum() > 1500 else (y > 160) & (tx > 0.4) & ((y > 173) | (z < 0))
    if "h" in shape:
        hair = y > 172
    parts = [
        (y > 97) & (y < 148) & ~arm,
        arm & (along > 18) & (along < 36),
        arm & (along > 38) & (along < 60),
        low & (y > 46) & (y < 84),
        low & (y > 14) & (y < 40),
        y < 8,
        (y > 156) & (y < 172) & (z > 4) & (tx < 0.8) & (skin > 0.6),
        hair,
    ]
    row = ""
    for g in parts:
        s, r = skin[g][:, None], raw[g]
        fold = 0.75 + 0.5 * top[g][:, None]
        cloth, bare = ((1 - s) * r).mean(0), 1.35 * (s * k[g]).mean(0)
        if g is parts[6]:
            cloth, bare = cloth * 0, 1.35 * k[g].mean(0)
        for v in (*cloth, *bare, (s * fold).mean(), fold.mean()):
            row += f"{int(round(np.sqrt(min(v, TOP) / TOP) * 255)):02x}"
    rows.append((c["id"], c["kind"], c["woman"], round(c["tall"]), shape, row))
with open(OUT, "w") as f:
    f.write(
        "/** Written by tools/pack/tones.py: colours of the scanned people, part by part. See tint.ts for the reading. */\n"
        "/** Number, trade, woman, height in centimetres, shape, then eight bytes for each part. */\n"
        "export const TONES: readonly (readonly [string, string, 0 | 1, number, string, string])[] = [\n"
    )
    for r in rows:
        f.write(f"  [\n    '{r[0]}',\n    '{r[1]}',\n    {int(r[2])},\n    {r[3]},\n    '{r[4]}',\n    '{r[5]}',\n  ],\n")
    f.write("];\n")
