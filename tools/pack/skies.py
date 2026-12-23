"""Packs photographed skies (CC0, .hdr) into small pictures: c / (1 + c), square root, sun turned to the middle.

Usage: python3 -I skies.py <folder holding the sources> <output folder>
"""
import os
import sys

import numpy as np
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
SKIES = {
    "fair": "kloofendal_48d_partly_cloudy_puresky",
    "grey": "kloofendal_overcast_puresky",
    "dusk": "wasteland_clouds_puresky",
    "night": "qwantani_night_puresky",
}


def hdr(path):
    """Radiance RGBE with new-style run lengths."""
    d = open(path, "rb").read()
    at = d.index(b"\n\n") + 2
    end = d.index(b"\n", at)
    _, h, _, w = d[at:end].split()
    h, w, p = int(h), int(w), end + 1
    out = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        p += 4
        for k in range(4):
            x = 0
            while x < w:
                n = d[p]
                p += 1
                if n > 128:
                    out[y, x : x + n - 128, k] = d[p]
                    p += 1
                    x += n - 128
                else:
                    out[y, x : x + n, k] = np.frombuffer(d, np.uint8, n, p)
                    p += n
                    x += n
    return out[..., :3].astype(np.float32) * np.ldexp(1.0, out[..., 3].astype(np.int32) - 136)[..., None]


os.makedirs(OUT, exist_ok=True)
for name, src in SKIES.items():
    c = hdr(f"{SRC}/ls-polyhaven-hdris-pure-skies/{src}/{src}_2k.hdr")
    h, w, _ = c.shape
    lum = c.mean(2)
    sun = np.unravel_index(np.argmax(lum), lum.shape)
    c = np.roll(c, w // 2 - sun[1], 1)[: h // 2 + 32]
    # Same brightness for every sky: the game drives the light itself.
    c /= np.median(c[: h // 2].mean(2)) * 1.6
    v = np.sqrt(c / (1 + c))
    Image.fromarray((v.clip(0, 1) * 255).astype(np.uint8)).save(f"{OUT}/{name}.webp", quality=88, method=6)
    print(name, "sun height", round(90 - sun[0] / h * 180), "deg")
