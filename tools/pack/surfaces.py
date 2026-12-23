"""Packs photographed materials (CC0) into the light pairs of pictures the hands-on mode loads.

Usage: python3 -I surfaces.py <folder holding the sources> <output folder>
Each layer gives <nn>.webp (colour, shaded by its own ambient occlusion) and <nn>n.webp (R, G: normal, B: roughness).
"""
import json
import os
import sys
from glob import glob

import numpy as np
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
SIZE = 1024
# Order shared with view/real.ts (MEAN).
LAYERS = [
    ("asphalt", "ambientcg-materials-road/Road012B"),
    ("pavement", "ambientcg-materials-paving-stones/PavingStones002"),
    ("brick", "polyhaven-textures-brick-and-block/brick_wall_006"),
    ("plaster", "ambientcg-materials-painted-plaster/PaintedPlaster017"),
    ("tile", "ceramic/clay_roof_tiles_03"),
    ("slate", "ceramic/grey_roof_01"),
    ("ashlar", "ambientcg-materials-paving-stones/PavingStones017"),
    ("concrete", "concrete/concrete_wall_008"),
    ("cladding", "metal/box_profile_metal_sheet"),
    ("grass", "ambientcg-materials-grass/Grass004"),
    ("soil", "polyhaven-textures-ground-and-terrain-2/farm_soil"),
    ("gravel", "polyhaven-textures-ground-and-terrain-2/gravel_floor_02"),
    ("rock", "stone-3/rock_face_03"),
    ("litter", "polyhaven-textures-ground-and-terrain-2/forest_leaves_04"),
    ("sand", "polyhaven-textures-ground-and-terrain/coast_sand_01"),
    ("dirt", "polyhaven-textures-ground-and-terrain/brown_mud_03"),
]


def read(folder, *ends):
    for e in ends:
        found = glob(f"{SRC}/ls-{folder}/1[kK]*/*{e}")
        if found:
            return Image.open(found[0]).convert("RGB").resize((SIZE, SIZE), Image.LANCZOS)
    return None


def grey(im, default):
    return np.full((SIZE, SIZE), default, np.float32) if im is None else np.asarray(im, np.float32)[..., 0] / 255


os.makedirs(OUT, exist_ok=True)
means = {}
for i, (name, folder) in enumerate(LAYERS):
    c = np.asarray(read(folder, "_Color.jpg", "_diff_1k.jpg"), np.float32) / 255
    ao = grey(read(folder, "_AmbientOcclusion.jpg", "_ao_1k.jpg"), 1)
    n = np.asarray(read(folder, "_NormalGL.jpg", "_nor_gl_1k.jpg"), np.float32) / 255
    r = grey(read(folder, "_Roughness.jpg", "_rough_1k.jpg"), 0.8)
    linear = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    linear *= (0.35 + 0.65 * ao)[..., None]
    means[name] = [round(float(x), 4) for x in linear.mean((0, 1))]
    c = np.where(linear <= 0.0031308, linear * 12.92, 1.055 * np.maximum(linear, 1e-6) ** (1 / 2.4) - 0.055)
    Image.fromarray((c.clip(0, 1) * 255).astype(np.uint8)).save(f"{OUT}/{i:02d}.webp", quality=78, method=6)
    n[..., 2] = r
    Image.fromarray((n * 255).astype(np.uint8)).save(f"{OUT}/{i:02d}n.webp", quality=80, method=6)
print(json.dumps(means))
