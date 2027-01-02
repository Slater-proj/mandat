"""What the machines share: wheels, tracks, cabs and what is in them, arms, buckets."""
import math

from mathutils import Matrix

from kit import (
    AMBER, BLACK, BRIGHT, COAL, DARK, GLASS, IRON, LIGHT, RED, SHADE, STEEL, WHITE, YELLOW, Part, fillet, hose_path, ring, smooth_path,
)

RUBBER, CLOTH, GREY = "#1a1b1d", "#33383d", "#4a5056"


def lerp(a, b, t):
    return a + (b - a) * t


# --- Wheels ---------------------------------------------------------------------------------
def wheel(name, r, w, rim="#e9e4d8", kind="earth", lugs=None, twin=False):
    """A tyre on its rim, axle along x, outer side towards +x. kind: earth, farm, road, small."""
    p = Part(name, r)
    h = w / 2
    b = r * {"earth": 0.56, "farm": 0.6, "road": 0.56, "small": 0.5}[kind]  # bead, where the tyre meets the rim
    deep = r * {"earth": 0.055, "farm": 0.062, "road": 0.02, "small": 0.03}[kind]
    c = r - deep  # carcass under the tread
    sides = [(0, w)] if not twin else [(h * 0.53, w * 0.47), (-h * 0.53, w * 0.47)]
    for x0, W in sides:
        H = W / 2
        prof = [(b, -H * 0.72), (b + (c - b) * 0.12, -H * 0.9), (b + (c - b) * 0.38, -H), (b + (c - b) * 0.62, -H * 0.99),
                (b + (c - b) * 0.84, -H * 0.93), (c - r * 0.012, -H * 0.84), (c, -H * 0.62), (c + r * 0.006, 0)]
        prof += [(q, -x) for q, x in reversed(prof[:-1])]
        p.lathe("rubber", RUBBER, prof + [(b - r * 0.03, H * 0.6), (b - r * 0.03, -H * 0.6)], at=(x0, 0, 0), n=48, closed=True)
        # Raised ring on the side of the tyre, where its size is written.
        for s in (-1, 1):
            q = b + (c - b) * 0.55
            p.lathe("rubber", "#202124", [(q - r * 0.02, s * H * 0.985), (q, s * H * 1.01), (q + r * 0.02, s * H * 0.985)], at=(x0, 0, 0), n=48)
        n = lugs or {"earth": 20, "farm": 22, "road": 44, "small": 26}[kind]
        if kind in ("earth", "farm"):
            # Bars in a herringbone, that run down over the shoulder.
            wide = math.tau * r / n
            for i in range(n):
                for s in (-1, 1):
                    a0 = (i + (0.5 if s > 0 else 0)) / n * math.tau
                    rows = []
                    lean = wide * (1.05 if kind == "earth" else 1.35)
                    for t, top in ((-0.06, 1), (0.34, 1), (0.72, 1), (0.93, 0.985), (1.02, 0.93)):
                        x = s * H * t
                        a = a0 - lean * t / r
                        half = wide * (0.2 if kind == "earth" else 0.15) * (1 + 0.25 * t) / r
                        R0, R1 = (c if t < 0.9 else c * (0.975 if t < 1 else 0.9)) - r * 0.02, r * top
                        if t > 1:
                            R1 = R0 + r * 0.035
                        rows.append([(x + x0, R * math.cos(a + d), R * math.sin(a + d)) for R, d in
                                     ((R0, -half * 1.25), (R1, -half), (R1, half), (R0, half * 1.25))])
                    p.loft("rubber", RUBBER, rows)
        else:
            # Ribs and grooves of a road tyre.
            k = 5 if kind == "road" else 3
            for i in range(k):
                x = ((i + 0.5) / k - 0.5) * W * 0.84
                u = W * 0.84 / k * 0.4
                p.lathe("rubber", RUBBER, [(c - r * 0.01, x - u * 1.1), (r, x - u), (r, x + u), (c - r * 0.01, x + u * 1.1)], at=(x0, 0, 0), n=n)
            for i in range(n):
                a = i / n * math.tau
                for s in (-1, 1):
                    p.box("rubber", RUBBER, (x0 + s * H * 0.84, (r - deep * 0.9) * math.cos(a), (r - deep * 0.9) * math.sin(a)),
                          (W * 0.14, deep * 1.5, math.tau * r / n * 0.55), 0, (a, 0, 0))
    # Rim: a barrel, a dished disc with its hand holes, a hub and its nuts.
    off = h * (0.16 if kind != "farm" else 0.05) if not twin else h * 0.16
    R = b * 1.0
    edge = h * 0.72 if not twin else h * 0.53 + w * 0.47 / 2 * 0.72
    for s in (-1, 1):
        p.lathe("paint", rim, [(R - r * 0.055, s * edge * 0.2), (R - r * 0.05, s * edge * 0.9), (R - r * 0.01, s * edge * 0.96),
                               (R + r * 0.022, s * edge), (R + r * 0.022, s * (edge + r * 0.014)), (R - r * 0.02, s * (edge + r * 0.014)),
                               (R - r * 0.062, s * edge * 0.92), (R - r * 0.07, s * edge * 0.2)], n=48)
    d = R - r * 0.055
    p.lathe("paint", rim, [(0.001, off + 0.05 * r), (d * 0.3, off + 0.05 * r), (d * 0.36, off + 0.03 * r), (d * 0.5, off - 0.03 * r),
                           (d * 0.78, off + 0.02 * r), (d * 0.93, off + 0.06 * r), (d, off + 0.07 * r)], n=40)
    p.lathe("paint", rim, [(d, off + 0.035 * r), (d * 0.5, off - 0.06 * r), (0.001, off)], n=40)
    for i in range(8 if kind != "small" else 5):
        a = (i + 0.5) / (8 if kind != "small" else 5) * math.tau
        y, z = math.cos(a) * d * 0.68, math.sin(a) * d * 0.68
        p.rod("matte", BLACK, (off - 0.03 * r, y, z), (off + 0.021 * r, y, z), r * 0.045, n=14, r0=0)
    nuts = 10 if kind != "small" else 5
    p.rod("paint", COAL, (off, 0, 0), (off + r * 0.16, 0, 0), d * 0.25, d * 0.2, n=24)
    p.rod("steel", IRON, (off + r * 0.16, 0, 0), (off + r * 0.185, 0, 0), d * 0.13, n=18)
    for i in range(nuts):
        a = i / nuts * math.tau
        y, z = math.cos(a) * d * 0.345, math.sin(a) * d * 0.345
        p.rod("steel", BRIGHT, (off + 0.03 * r, y, z), (off + 0.085 * r, y, z), max(0.008, r * 0.022), n=6, r0=0)
    p.rod("steel", BRIGHT, (off, d * 0.86, 0), (off + r * 0.14, d * 0.86, 0), 0.006, n=6, r0=0)
    return p


def arch_pts(z, y, r, thick, a0=0.1, a1=0.9, n=12):
    """A mudguard seen from the side, around a hub at (z, y)."""
    at = lambda q, R: (z + math.cos(math.pi * lerp(a0, a1, q / n)) * R, y + math.sin(math.pi * lerp(a0, a1, q / n)) * R)
    return [at(q, r + thick) for q in range(n + 1)] + [at(q, r) for q in range(n, -1, -1)]


def guard(p, c, z, y, r, w, x, a0=0.1, a1=0.9, thick=0.025, lip=0.05):
    """A folded mudguard: its sheet, and a lip outside."""
    p.side("paint", c, arch_pts(z, y, r, thick, a0, a1), w, x, 0.006)
    s = 1 if x > 0 else -1
    p.side("paint", c, arch_pts(z, y, r - lip, thick + lip, a0, a1), 0.02, x + s * (w / 2 - 0.01), 0.005)


# --- Tracks ---------------------------------------------------------------------------------
def shoe(w, pitch, kind="triple"):
    """One plate of a track and the links under it. Its outer face looks down."""
    p = Part("shoe", 0)
    p.box("steel", "#4a4e52", (0, 0.016, 0), (w, 0.02, pitch * 0.97), 0.005)
    bars = {"triple": ((-0.36, 0.024), (0, 0.03), (0.36, 0.024)), "single": ((0.38, 0.062),), "flat": ()}[kind]
    for z, h in bars:
        p.side("steel", "#62676b", [(z * pitch - 0.011, 0.01), (z * pitch + 0.011, 0.01), (z * pitch + 0.006, -h), (z * pitch - 0.006, -h)], w, 0, 0.002)
    if kind == "flat":
        p.box("rubber", RUBBER, (0, -0.008, 0), (w, 0.045, pitch * 0.86), 0.01)
    for s in (-1, 1):
        p.side("steel", "#3c4043", fillet([(-pitch * 0.62, 0.03), (pitch * 0.62, 0.03), (pitch * 0.62, 0.075), (pitch * 0.2, 0.1), (-pitch * 0.2, 0.1), (-pitch * 0.62, 0.075)], 0.015), 0.032, s * w * 0.13, 0.003)
        for z in (-0.25, 0.25):
            p.rod("steel", BRIGHT, (s * w * 0.27, 0.024, z * pitch), (s * w * 0.27, 0.036, z * pitch), 0.012, n=6, r0=0)
    return p


def sprocket(p, x, y, z, r, w, teeth=13, c=IRON):
    """Toothed wheel that pulls the track."""
    pts = []
    for i in range(teeth):
        for d, R in ((-0.3, 0.86), (-0.14, 1.0), (0.14, 1.0), (0.3, 0.86)):
            a = (i + d) / teeth * math.tau
            pts.append((z + math.cos(a) * r * R, y + math.sin(a) * r * R))
    p.side("steel", c, pts, w * 0.16, x, 0.006, holes=[[(z + a, y + b) for a, b in ring(20, r * 0.52)]])
    p.lathe("steel", "#4a4e52", [(r * 0.56, -w * 0.12), (r * 0.56, w * 0.2), (r * 0.46, w * 0.26), (0.001, w * 0.28)], at=(x, y, z), n=28)
    for i in range(10):
        a = i / 10 * math.tau
        p.rod("steel", BRIGHT, (x + w * 0.2, y + math.cos(a) * r * 0.5, z + math.sin(a) * r * 0.5), (x + w * 0.29, y + math.cos(a) * r * 0.5, z + math.sin(a) * r * 0.5), 0.015, n=6, r0=0)


def crawler(p, t, s, c=SHADE, top=2, rollers=8, name=None):
    """Frame of one track, `s` its side: beam, rollers, idler, motor. t: x, l, r, w."""
    x, h, r, w = s * t["x"], t["l"] / 2, t["r"], t["w"]
    flip = Matrix.Translation((x, 0, 0)) @ Matrix.Diagonal((s, 1, 1, 1))

    def one():
        # The beam: folded sheet, roof-shaped on top so that earth slides off.
        rows = []
        for z, k in ((-h + r * 0.5, 0.75), (-h + r * 1.1, 1), (h - r * 1.5, 1), (h - r * 0.7, 0.8)):
            W, lo, hi = w * 0.36 * (0.9 if k < 1 else 1), r * 0.62, r * (0.62 + 0.86 * k)
            rows.append([(-W, lo, z), (W, lo, z), (W, lo + (hi - lo) * 0.55, z), (W * 0.35, hi, z), (-W * 0.35, hi, z), (-W, lo + (hi - lo) * 0.55, z)])
        p.loft("paint", c, rows, r=0.01)
        p.box("paint", c, (w * 0.3, r * 0.56, 0), (0.025, r * 0.3, t["l"] * 0.72), 0.006)
        # Openings in its side, where earth falls out.
        for i in range(3):
            z = (i - 1) * t["l"] * 0.2
            p.side("matte", BLACK, fillet([(z - 0.16, r * 0.78), (z + 0.16, r * 0.78), (z + 0.13, r * 1.0), (z - 0.13, r * 1.0)], 0.03), 0.012, w * 0.358, 0)
        for i in range(rollers):
            z = ((i + 0.5) / rollers - 0.5) * (t["l"] - r * 1.05)
            p.lathe("steel", "#4b4f53", [(0.001, -w * 0.24), (0.1, -w * 0.24), (0.1, -w * 0.18), (0.078, -w * 0.16), (0.078, w * 0.16), (0.1, w * 0.18), (0.1, w * 0.24), (0.05, w * 0.26), (0.001, w * 0.26)], at=(0, 0.2, z), n=20)
        for i in range(top):
            z = ((i + 0.5) / top - 0.5) * t["l"] * 0.62
            p.lathe("steel", "#4b4f53", [(0.001, -w * 0.2), (0.07, -w * 0.2), (0.07, w * 0.2), (0.03, w * 0.24), (0.001, w * 0.24)], at=(0, 2 * r - 0.17, z), n=18)
            p.box("paint", c, (0, 2 * r - 0.28, z), (0.08, 0.16, 0.1), 0.01)
        # Idler in front, held by its tension fork; motor and sprocket behind.
        p.lathe("steel", "#54585c", [(r * 0.2, -w * 0.13), (r * 0.66, -w * 0.07), (r * 0.72, -w * 0.15), (r * 0.8, -w * 0.15), (r * 0.8, w * 0.15), (r * 0.72, w * 0.15), (r * 0.66, w * 0.07), (r * 0.2, w * 0.13), (0.001, w * 0.13)], at=(0, r, h), n=36)
        p.side("paint", c, fillet([(h - r * 1.1, r * 0.72), (h + 0.07, r * 0.8), (h + 0.07, r * 1.2), (h - r * 1.1, r * 1.28)], 0.04), 0.04, w * 0.2, 0.006)
        p.rod("steel", STEEL, (w * 0.12, r, h), (w * 0.26, r, h), 0.05)
        sprocket(p, 0, r, -h, r * 0.84, w)

    p.placed(flip, one)


# --- Cab ------------------------------------------------------------------------------------
def outline(w, h, l, rake=0.1, back=0.04, belly=0.0):
    """Side of a cab, (z, y): the windscreen leans, the back a little."""
    L = l / 2
    return [(-L, 0), (L - belly, 0), (L, h * 0.3), (L - rake * 0.6, h * 0.93), (L - rake - 0.06, h), (-L + back, h), (-L, h * 0.7)]


def cab(size, c=YELLOW, post=COAL, rake=0.1, door=1, mirrors=(1, -1), sill=0.1, rear=0.42, roof=None, lights=4, arch=None, tag=None):
    """Shell of a cab: frame, roof, doors, lamps, mirrors. Floor at y = 0, middle at 0. Returns the shell and its panes.
    `arch`: (z, y, radius) of a rear mudguard its sides follow."""
    w, h, l = size
    W, L = w / 2, l / 2
    p, g = Part("cab"), Part("panes")
    low = lambda z: max(0.0, arch[1] + math.sqrt(max(0, arch[2] ** 2 - (z - arch[0]) ** 2))) if arch and abs(z - arch[0]) < arch[2] else 0.0
    under = [(z, low(z)) for z in [lerp(-L, L, i / 24) for i in range(25)]] if arch else [(-L, 0), (L, 0)]
    out = under + outline(w, h, l, rake)[2:]
    t = 0.055
    zf = lambda y: lerp(L, L - rake * 0.6, (y / h - 0.3) / 0.63) if y > h * 0.3 else L
    mid = -L * 0.28  # post between the door and the quarter window
    for s in (1, -1):
        def win(z0, z1, y0):
            n = 10 if arch else 1
            base = [(lerp(z0, z1, i / n), max(y0, low(lerp(z0, z1, i / n)) + 0.07)) for i in range(n + 1)]
            knee = [(z1, h * 0.3)] if base[-1][1] < h * 0.25 else []
            return fillet(base + knee + [(min(z1, zf(h * 0.9) - t * 1.3), h - 0.085), (z0, h - 0.085)], 0.05)

        front = win(mid + t * 0.5, L - t * 1.3, sill)
        quarter = win(-L + t * 1.2, mid - t * 0.5, h * 0.36)
        p.side("paint", post, out, t, s * (W - t / 2), 0.012, 0 if arch else 0.05, holes=[front, quarter], seg=2)
        g.side("glass", GLASS, front, 0.008, s * (W - 0.014), 0)
        g.side("glass", GLASS, quarter, 0.008, s * (W - 0.014), 0)
        # Lower half of the cab, in the colour of the machine.
        if not arch:
            p.side("paint", c, fillet([(-L + 0.005, 0.01), (mid - 0.02, 0.01), (mid - 0.02, h * 0.34), (-L + 0.005, h * 0.34)], 0.03), 0.014, s * (W + 0.005), 0.004)
        # Door: its seam, its hinges, a long handle.
        p.tube("matte", BLACK, [(s * (W + 0.001), y, z) for z, y in [(z, max(sill * 0.35, low(z) + 0.03)) for z in [lerp(mid, L - 0.05, i / 8) for i in range(9)]] + [(L - 0.05, h * 0.3), (zf(h * 0.92) - 0.05, h - 0.05), (mid, h - 0.05), (mid, max(sill * 0.35, low(mid) + 0.03))]], 0.007, 6)
        for y in (h * 0.24, h * 0.8):
            p.rod("steel", DARK, (s * (W + 0.012), y - 0.05, mid - 0.005), (s * (W + 0.012), y + 0.05, mid - 0.005), 0.016, n=12)
        p.box("matte", BLACK, (s * (W + 0.014), h * 0.42, L - 0.13), (0.03, 0.13, 0.05), 0.01)
        p.box("steel", STEEL, (s * (W + 0.034), h * 0.42, L - 0.13), (0.012, 0.1, 0.03), 0.005)
        p.rail([(s * (W + 0.004), h * 0.2, L + 0.02), (s * (W + 0.06), h * 0.22, L + 0.035), (s * (W + 0.06), h * 0.68, zf(h * 0.68) + 0.035), (s * (W + 0.004), h * 0.7, zf(h * 0.7) + 0.02)], 0.013, DARK, 0.04)
    # Cross members, windscreen in two panes, rear window over a solid panel.
    p.box("paint", post, (0, 0.05, L - 0.03), (w - 0.06, 0.1, 0.06), 0.012)
    p.box("paint", post, (0, h - 0.05, zf(h) - 0.05), (w - 0.06, 0.08, 0.07), 0.012)
    p.box("paint", post, (0, h * rear * 0.5, -L + 0.03), (w - 0.06, h * rear, 0.05), 0.012)
    p.box("paint", post, (0, h - 0.05, -L + 0.06), (w - 0.06, 0.08, 0.06), 0.012)
    pane = lambda z0, y0, z1, y1: g.side("glass", GLASS, [(z0, y0), (z0 + 0.008, y0), (z1 + 0.008, y1), (z1, y1)], w - 0.1, 0, 0)
    pane(L - 0.02, 0.1, L - 0.02, h * 0.3)
    pane(L - 0.02, h * 0.3, zf(h * 0.95) - 0.02, h * 0.95)
    pane(-L + 0.02, h * rear, -L + 0.045, h - 0.08)
    # Roof: a shell that overhangs, a raised middle for the air conditioning, gutters.
    zr0, zr1 = -L - 0.03, zf(h) + 0.06
    c2 = roof or c
    rows = []
    for y, k in ((h - 0.01, 0.985), (h + 0.02, 1.0), (h + 0.055, 1.0), (h + 0.085, 0.955), (h + 0.1, 0.86)):
        a, b = (w / 2 + 0.03) * k, (zr1 - zr0) / 2 * k
        rows.append([(x, y, z + (zr0 + zr1) / 2) for x, z in fillet([(-a, -b), (a, -b), (a, b), (-a, b)], 0.13 * k, 5)])
    p.loft("paint", c2, rows)
    p.top("paint", c2, [(-W * 0.6, zr0 + 0.1), (W * 0.6, zr0 + 0.1), (W * 0.55, zr0 + 0.62), (-W * 0.55, zr0 + 0.62)], 0.06, h + 0.12, 0.02, 0.08)
    p.grille((0, h + 0.118, zr0 + 0.095), w * 0.5, 0.05, 3, "back")
    p.box("matte", "#c6c9c8", (0, h - 0.022, (zr0 + zr1) / 2), (w - 0.1, 0.02, zr1 - zr0 - 0.16), 0.008)
    # Lamps under the eaves, in front and behind.
    for i in range(lights):
        x = ((i + 0.5) / lights - 0.5) * (w - 0.12)
        p.lamp((x, h + 0.035, zr1 + 0.015), 0.15, 0.065)
    for s in (1, -1):
        p.lamp((s * (W - 0.13), h + 0.035, zr0 - 0.015), 0.13, 0.06, "back")
    for s in mirrors:
        a = (s * W, h * 0.8, zf(h * 0.8) - 0.02)
        b = (s * (W + 0.2), h * 0.82, zf(h * 0.8) + 0.13)
        p.tube("matte", BLACK, [a, (s * (W + 0.1), h * 0.86, zf(h * 0.8) + 0.08), b, (b[0], h * 0.55, b[2])], 0.011, 8, 0.05)
        m = Matrix.Translation((b[0], h * 0.66, b[2] - 0.02)) @ Matrix.Rotation(s * -0.3, 4, "Y")
        p.placed(m, lambda: p.box("matte", BLACK, (0, 0, 0), (0.17, 0.27, 0.05), 0.022).box("mirror", "#ffffff", (0, 0, -0.027), (0.145, 0.24, 0.004), 0.0))
    # Inside: floor with its mat, skirting.
    fw = arch[3] if arch else w - 0.06
    p.box("matte", "#3b4045", (0, 0.0, 0), (fw, 0.05, l - 0.06), 0.01)
    if arch:
        # Walls of the footwell, up to the mudguards.
        for s in (1, -1):
            top = arch[1] + arch[2]
            p.box("matte", "#2f3438", (s * fw / 2, top / 2, 0), (0.025, top, l - 0.08), 0.005)
            p.box("matte", "#2f3438", (s * (fw / 2 + W) / 2, top + 0.005, -0.1), ((w - fw) / 2, 0.02, l - 0.3), 0.005)
    p.box("rubber", "#26292c", (0, 0.03, 0.06), (fw - 0.12, 0.014, l - 0.3), 0.005)
    for i in range(7):
        p.box("rubber", "#33373b", (0, 0.039, L - 0.28 - i * 0.07), (w * 0.5, 0.008, 0.02), 0.003)
    if tag:
        for s, f in ((1, "left"), (-1, "right")):
            p.text("paint", BLACK, tag, (s * (W + 0.013), h * 0.2, (mid - L) / 2), 0.1, f)
    return p, g


def seat(name="chair"):
    """Suspended seat, its middle at the origin, floor at y = 0."""
    p = Part(name)
    for i in range(5):
        p.box("rubber", BLACK, (0, 0.07 + i * 0.038, 0), (0.3 - (i % 2) * 0.03, 0.036, 0.3 - (i % 2) * 0.03), 0.014)
    p.box("matte", COAL, (0, 0.03, 0), (0.36, 0.05, 0.42), 0.012)
    p.box("matte", DARK, (0, 0.285, 0), (0.46, 0.06, 0.46), 0.02)
    # Cushion with raised edges.
    p.front("cloth", CLOTH, fillet([(-0.25, 0.31), (0.25, 0.31), (0.26, 0.43), (0.19, 0.45), (0.15, 0.415), (-0.15, 0.415), (-0.19, 0.45), (-0.26, 0.43)], 0.03), 0.5, 0.02, 0.03, seg=3)
    m = Matrix.Translation((0, 0.42, -0.21)) @ Matrix.Rotation(-0.13, 4, "X")

    def back():
        p.top("cloth", CLOTH, fillet([(-0.25, -0.05), (0.25, -0.05), (0.25, 0.07), (0.19, 0.085), (0.15, 0.045), (-0.15, 0.045), (-0.19, 0.085), (-0.25, 0.07)], 0.025), 0.56, 0.27, 0.035, seg=3)
        p.box("cloth", "#3f454b", (0, 0.27, 0.05), (0.26, 0.46, 0.03), 0.014)
        p.box("matte", DARK, (0, 0.27, -0.06), (0.44, 0.52, 0.03), 0.014)
        p.box("cloth", CLOTH, (0, 0.66, 0.0), (0.27, 0.17, 0.09), 0.035, seg=3)
        for s in (1, -1):
            p.rod("steel", STEEL, (s * 0.07, 0.53, -0.01), (s * 0.07, 0.62, -0.01), 0.009, n=8)
        # Orange belt, hanging at rest.
        p.tube("cloth", "#e2571c", [(0.24, 0.5, 0.06), (0.25, 0.3, 0.1), (0.24, 0.02, 0.09)], 0.011, 6, 0.1)

    p.placed(m, back)
    return p


def armrests(p, x, z):
    """Consoles on both sides of the seat, with their switches: the joysticks stand on them."""
    for s in (1, -1):
        p.side("matte", "#2a2e32", fillet([(z - 0.34, 0.04), (z + 0.1, 0.04), (z + 0.16, 0.5), (z + 0.1, 0.62), (z - 0.4, 0.58)], 0.05), 0.16, s * (x + 0.02), 0.02)
        p.side("cloth", CLOTH, fillet([(z - 0.42, 0.6), (z - 0.06, 0.645), (z - 0.07, 0.7), (z - 0.42, 0.66)], 0.025), 0.11, s * x, 0.02, seg=3)
        for i in range(3):
            p.box("matte", "#8b9196", (s * (x + 0.055), 0.625 - i * 0.004, z + 0.06 - i * 0.05), (0.022, 0.02, 0.03), 0.004)
        p.rod("lamp", "#57d08a" if s > 0 else AMBER, (s * (x - 0.03), 0.62, z + 0.1), (s * (x - 0.03), 0.632, z + 0.1), 0.01, n=12, r0=0)


def stick(name):
    """A joystick: boot, stem, grip for a hand, buttons. Pivot at the origin."""
    p = Part(name)
    p.lathe("rubber", BLACK, [(0.05, -0.03), (0.05, -0.02), (0.036, -0.005), (0.04, 0.004), (0.024, 0.022), (0.027, 0.03), (0.012, 0.05), (0.001, 0.05)], "y", n=18)
    p.rod("steel", IRON, (0, 0.03, 0), (0, 0.09, 0), 0.008, n=10)
    rows = []
    for y, a, b, z in ((0.075, 0.02, 0.024, 0), (0.1, 0.021, 0.027, 0.002), (0.13, 0.018, 0.023, 0.004), (0.165, 0.021, 0.026, 0.006), (0.195, 0.025, 0.03, 0.012), (0.212, 0.021, 0.026, 0.014)):
        rows.append([(x * a, y, zz * b + z) for x, zz in ring(14, 1)])
    p.loft("matte", "#15171a", rows)
    p.rod("lamp", RED, (0.008, 0.208, 0.012), (0.008, 0.219, 0.012), 0.006, n=10, r0=0)
    p.rod("matte", "#7d848a", (-0.009, 0.208, 0.012), (-0.009, 0.218, 0.012), 0.006, n=10, r0=0)
    return p


def helm(r=0.19):
    """Steering wheel: turns around z at the origin, its face towards +z."""
    p = Part("helm")
    p.lathe("rubber", "#141618", [(r + 0.0155 * math.cos(a), 0.0155 * math.sin(a)) for a in [i / 10 * math.tau for i in range(10)]], "z", n=40, closed=True)
    for a in (0.3, math.pi - 0.3, -math.pi / 2):
        p.tube("matte", "#24282c", [(math.cos(a) * r, math.sin(a) * r, 0), (math.cos(a) * r * 0.5, math.sin(a) * r * 0.5, -0.02), (0, 0, -0.025)], 0.012, 8, 0.03)
    p.lathe("matte", "#1b1e21", [(0.001, 0.006), (0.04, 0.004), (0.056, -0.008), (0.056, -0.03), (0.02, -0.06), (0.001, -0.06)], "z", n=24)
    p.rod("matte", "#1b1e21", (-r * 0.72, r * 0.6, 0.01), (-r * 0.72, r * 0.6, 0.06), 0.019, 0.022, n=14)
    return p


def dash(p, l, h, w=0.5, pedals=2):
    """Column under the steering wheel, instrument panel, pedals."""
    z = l / 2 - 0.16
    p.side("matte", "#272b2f", fillet([(z - 0.06, 0.03), (z + 0.1, 0.03), (z + 0.1, 0.72), (z + 0.02, 0.84), (z - 0.1, 0.72), (z - 0.05, 0.5)], 0.04), w * 0.45, 0, 0.02)
    p.side("matte", "#1d2023", fillet([(z - 0.12, 0.7), (z + 0.1, 0.78), (z + 0.08, 0.86), (z - 0.02, 0.89)], 0.03), w, 0, 0.018)
    pedal(p, z, pedals)


def pedal(p, z, n=2):
    for i in range(n):
        x = -0.17 + i * 0.15 if n > 1 else -0.14
        m = Matrix.Translation((x, 0.1, z - 0.12)) @ Matrix.Rotation(-0.7, 4, "X")

        def one():
            p.box("steel", IRON, (0, 0, 0), (0.085, 0.012, 0.15), 0.004)
            for k in range(5):
                p.box("rubber", BLACK, (0, 0.008, -0.055 + k * 0.027), (0.075, 0.008, 0.012), 0.002)

        p.placed(m, one)
        p.rod("steel", IRON, (x, 0.03, z - 0.05), (x, 0.09, z - 0.1), 0.01, n=8)


def levers(p, x, z):
    """Travel levers and pedals of a machine on tracks."""
    for s in (1, -1):
        p.tube("steel", DARK, [(x + s * 0.06, 0.03, z), (x + s * 0.06, 0.35, z + 0.02), (x + s * 0.08, 0.68, z - 0.06)], 0.011, 8, 0.08)
        p.rod("rubber", BLACK, (x + s * 0.08, 0.66, z - 0.055), (x + s * 0.088, 0.78, z - 0.082), 0.018, n=12)
        m = Matrix.Translation((x + s * 0.09, 0.07, z + 0.02)) @ Matrix.Rotation(-0.25, 4, "X")
        p.placed(m, lambda: p.box("steel", IRON, (0, 0, 0), (0.1, 0.014, 0.24), 0.005))


# --- Arms -----------------------------------------------------------------------------------
def boxed(p, c, up, down, w, skin=0.022, flange=0.035, r=0.012, plates=True):
    """A welded box beam from its upper and lower lines, (z, y): two webs, and two flanges that stick out a little."""
    p.side("paint", c, up + down[::-1], w - flange, 0, r)
    for line, s in ((up, 1), (down, -1)):
        L = [(z, y) for z, y in line]
        strip = L + [(z, y - s * skin) for z, y in reversed(L)]
        p.side("paint", c, strip, w, 0, 0.006, seg=1)
    return p


def curve(pts, n=5):
    """A soft line through points (Catmull-Rom)."""
    out = []
    for i in range(len(pts) - 1):
        a, b, c, d = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t**3) for j in (0, 1)))
    return out + [pts[-1]]


def boss(p, z, y, half, r, c=YELLOW):
    """Forged hub around a pin: a thick ring on each side."""
    p.rod("paint", c, (-half, y, z), (half, y, z), r, n=28, r0=0.01)


def lug(p, c, pts, x, t=0.035, pin=None, r=0.035, half=None, round_=0.05):
    """A pair of ears welded to a beam, and the pin through them."""
    for s in (1, -1):
        p.side("paint", c, fillet(pts, round_), t, s * x, 0.006)
    if pin:
        p.pin(pin[0], pin[1], half or x + 0.04, r)


def hoses(p, x, pts, r=0.014, n=2, gap=0.045, bend=0.15, c=BLACK, clamps=True):
    """Lines that run side by side along a beam, held by clamps."""
    for i in range(n):
        dx = (i - (n - 1) / 2) * gap
        p.tube("rubber", c, [(x + dx, y, z) for z, y in pts], r, 8, bend)
    if clamps:
        for (z0, y0), (z1, y1) in zip(pts, pts[1:]):
            if math.hypot(z1 - z0, y1 - y0) > 0.5:
                p.box("steel", IRON, (x, (y0 + y1) / 2, (z0 + z1) / 2), (n * gap + 0.03, r * 2.6, 0.045), 0.006, (-math.atan2(y1 - y0, z1 - z0), 0, 0))


def tooth(p, x, z, y, w=0.09, L=0.2, h=0.07):
    """Adapter welded to the lip, and the worn point it carries."""
    p.loft("steel", "#55595d", [[(x - w * a, y - h * b, zz), (x + w * a, y - h * b, zz), (x + w * a, y + h * b, zz), (x - w * a, y + h * b, zz)] for zz, a, b in ((z - L * 0.62, 0.42, 0.5), (z - L * 0.2, 0.5, 0.62), (z + L * 0.05, 0.42, 0.42))], r=0.006)
    p.loft("steel", "#a9adb0", [[(x - w * a, y - h * b + d, zz), (x + w * a, y - h * b + d, zz), (x + w * a, y + h * b + d, zz), (x - w * a, y + h * b + d, zz)] for zz, a, b, d in ((z - L * 0.05, 0.5, 0.58, 0), (z + L * 0.3, 0.44, 0.36, 0.002), (z + L * 0.62, 0.34, 0.1, 0.004))], r=0.004)


def digger(name, wide, C, teeth, ear, c=COAL, deep=0.56, flat=False, k=1.0, side="#3a3f44"):
    """Digging bucket: pin at the origin, teeth at C along +z, its mouth towards -y. `ear`: pin of the tilt link (z, y)."""
    p = Part(name, 0.2)
    D = C * deep
    lip = C * 0.84
    # Profile of the shell, from the lip round the heel to the top plate.
    shell = curve([(lip, -0.02 * k), (C * 0.8, D * 0.3), (C * 0.66, D * 0.72), (C * 0.44, D * 0.97), (C * 0.2, D * 0.93), (C * 0.02, D * 0.62), (-C * 0.085, D * 0.2), (-C * 0.1, -C * 0.06)], 4)
    thick = 0.022 * k + 0.006
    inner = []
    for i, (z, y) in enumerate(shell):
        a, b = shell[max(i - 1, 0)], shell[min(i + 1, len(shell) - 1)]
        dz, dy = b[0] - a[0], b[1] - a[1]
        m = math.hypot(dz, dy)
        inner.append((z - dy / m * thick, y + dz / m * thick))
    p.side("steel", c, shell + inner[::-1], wide, 0, 0.004)
    hw = wide / 2
    for s in (1, -1):
        # Side plates, with a thicker cutting edge in front.
        p.side("steel", side, shell + [(C * 0.5, -C * 0.09), (C * 0.1, -C * 0.12)], 0.022 * k + 0.004, s * (hw - 0.006), 0.004)
        p.side("steel", "#70757a", fillet([(C * 0.3, -C * 0.13), (lip + 0.04 * k, -0.045 * k), (lip + 0.02 * k, D * 0.16), (C * 0.5, D * 0.04), (C * 0.3, -C * 0.03)], 0.02 * k), 0.028 * k, s * (hw + 0.008), 0.005)
    # Cutting edge, wear strips around the heel, teeth.
    p.side("steel", "#7c8186", [(lip - 0.14 * k, D * 0.1), (lip + 0.075 * k, -0.03 * k), (lip + 0.075 * k, -0.045 * k), (lip - 0.12 * k, D * 0.02)], wide + 0.02, 0, 0.003)
    if flat:
        p.side("steel", "#8d9297", [(lip - 0.02, 0.0), (C, -0.01), (C, -0.03), (lip - 0.02, -0.03)], wide + 0.03, 0, 0.003)
    for i in range(3 if wide > 0.8 else 2):
        m = 3 if wide > 0.8 else 2
        x = ((i + 0.5) / m - 0.5) * wide * 0.9
        seg = shell[5:-9]
        off = [(z, y) for z, y in seg]
        out = []
        for j, (z, y) in enumerate(seg):
            a, b = seg[max(j - 1, 0)], seg[min(j + 1, len(seg) - 1)]
            dz, dy = b[0] - a[0], b[1] - a[1]
            q = math.hypot(dz, dy)
            out.append((z - dy / q * -0.018 * k, y - dz / q * 0.018 * k))
        p.side("steel", "#62676b", off + out[::-1], 0.07 * k, x, 0.003)
    for i in range(teeth):
        x = ((i / max(1, teeth - 1)) - 0.5) * (wide - 0.075 * k)
        tooth(p, x, C - 0.125 * k, -0.01 * k, 0.095 * k, 0.2 * k, 0.07 * k)
    # Ears: two thick plates, a tube between them, both pins.
    ez, ey = ear
    X = 0.24 * k if wide > 0.4 * k else wide * 0.36
    for s in (1, -1):
        p.side("paint", SHADE, fillet([(-0.13 * k, -0.09 * k), (0.1 * k, -0.11 * k), (C * 0.34, D * 0.5), (C * 0.3, D * 0.9), (C * 0.16, D * 0.9), (ez + 0.1 * k, ey + 0.06 * k), (ez - 0.06 * k, ey + 0.085 * k), (ez - 0.09 * k, ey - 0.03 * k)], 0.06 * k), 0.045 * k, s * X, 0.008)
    p.pin(0, 0, X + 0.07 * k, 0.05 * k)
    p.pin(ez, ey, X + 0.06 * k, 0.042 * k)
    return p


def tilt(t, k=1.0, x=0.2):
    """Lever on the stick and link to the tool: each drawn from its pin along +z."""
    a = Part("lever")
    for s in (1, -1):
        L = t["lever"]
        a.side("steel", "#4b5055", fillet([(-0.07 * k, -0.06 * k), (L + 0.055 * k, -0.045 * k), (L + 0.055 * k, 0.045 * k), (-0.07 * k, 0.06 * k)], 0.04 * k), 0.032 * k, s * (x + 0.03 * k), 0.005)
    a.pin(0, 0, x + 0.08 * k, 0.04 * k)
    a.pin(t["lever"], 0, x + 0.07 * k, 0.04 * k)
    b = Part("link")
    L = t["link"]
    b.side("steel", "#565b60", fillet([(-0.07 * k, -0.07 * k), (L * 0.3, -0.05 * k), (L + 0.07 * k, -0.06 * k), (L + 0.07 * k, 0.06 * k), (L * 0.3, 0.05 * k), (-0.07 * k, 0.07 * k)], 0.05 * k), x * 1.3, 0, 0.014)
    return [a, b]


def scoop(f, teeth=8, c=COAL, edge="#7c8186", name="scoop", bolt=True):
    """Front bucket of a loader: pin at the origin, lip at C ahead and `up` below, mouth towards +z."""
    wide, C, up, tall = f["wide"], f["C"], f["up"], f["tall"]
    p = Part(name, up)
    y0 = -up
    line = curve([(C * 0.8, y0 + 0.012), (C * 0.42, y0 + 0.01), (C * 0.2, y0 + tall * 0.1), (C * 0.09, y0 + tall * 0.34), (C * 0.11, y0 + tall * 0.68), (C * 0.27, y0 + tall * 1.02)], 4)
    t = 0.02
    inner = []
    for i, (z, y) in enumerate(line):
        a, b = line[max(i - 1, 0)], line[min(i + 1, len(line) - 1)]
        dz, dy = b[0] - a[0], b[1] - a[1]
        m = math.hypot(dz, dy)
        inner.append((z + dy / m * t, y - dz / m * t))
    p.side("steel", c, line + inner[::-1], wide, 0, 0.004)
    hw = wide / 2
    for s in (1, -1):
        p.side("steel", c, line + [(C * 0.4, y0 + tall * 0.98), (C * 0.62, y0 + tall * 0.42), (C * 0.86, y0 + 0.07)], 0.026, s * (hw - 0.008), 0.005)
        p.side("steel", "#70757a", fillet([(C * 0.55, y0 - 0.004), (C * 0.95, y0), (C * 0.9, y0 + 0.09), (C * 0.66, y0 + tall * 0.44), (C * 0.58, y0 + tall * 0.4)], 0.02), 0.034, s * (hw + 0.008), 0.006)
    # Bolted edge, its bolts, teeth.
    L = C - 0.02 if not teeth else C * 0.9
    p.side("steel", edge, [(C * 0.68, y0 + 0.03), (L - 0.02, y0 + 0.022), (L + 0.05, y0 + 0.002), (L + 0.04, y0 - 0.006), (C * 0.68, y0 - 0.006)], wide + 0.05, 0, 0.003)
    n = max(8, round(wide / 0.24))
    for i in range(n):
        x = ((i + 0.5) / n - 0.5) * wide
        p.rod("steel", IRON, (x, y0 + 0.028, C * 0.76), (x, y0 + 0.036, C * 0.76), 0.02, n=6, r0=0)
    for i in range(teeth):
        tooth(p, (i / (teeth - 1) - 0.5) * (wide - 0.08), C - 0.1, y0 + 0.02, 0.085, 0.19, 0.06)
    # Back: ribs, ears of the arms and of the rams, spill guard.
    p.side("steel", c, fillet([(C * 0.22, y0 + tall * 0.94), (C * 0.3, y0 + tall * 0.99), (C * 0.36, y0 + tall * 1.1), (C * 0.3, y0 + tall * 1.12)], 0.012), wide * 0.98, 0, 0.004)
    for i in range(5):
        x = (i / 4 - 0.5) * wide * 0.9
        p.side("steel", c, [(z - 0.045, y) for z, y in line[6:-2]] + [(z + 0.004, y) for z, y in reversed(line[6:-2])], 0.05, x, 0.006)
    return p


def ears(p, c, xs, pin, ear, t=0.04, r=0.045):
    """Ears behind a front bucket: the pin of the arm, and that of the tilt ram."""
    for x, which in xs:
        z, y = pin if which == "pin" else ear
        for s in (1, -1):
            p.side("paint", c, fillet([(z - 0.085, y - 0.075), (0.1, y - 0.13), (0.11, y + 0.13), (z - 0.06, y + 0.085)], 0.05), t, x + s * (0.075 + t / 2), 0.006)
        m = p.at
        p.at = m @ Matrix.Translation((x, 0, 0))
        p.pin(z, y, 0.075 + t + 0.02, r)
        p.at = m


# --- Small equipment ------------------------------------------------------------------------
def exhaust(p, x, y, z, h, r=0.05, c=COAL):
    """A stack with its heat shield and a cut tip."""
    p.rod("matte", c, (x, y, z), (x, y + h * 0.55, z), r * 1.7, n=22, r0=0.02)
    for i in range(5):
        for a in range(8):
            q = a / 8 * math.tau
            p.box("matte", BLACK, (x + math.cos(q) * r * 1.7, y + h * (0.12 + i * 0.085), z + math.sin(q) * r * 1.7), (0.012, h * 0.04, 0.022), 0, (0, -q, 0))
    p.tube("steel", "#6d6258", [(x, y + h * 0.5, z), (x, y + h * 0.9, z), (x, y + h, z - r * 1.6)], r, 16, r * 2)


def cleaner(p, x, y, z, h=0.24, r=0.085):
    """Air intake with its pre-cleaner."""
    p.rod("matte", DARK, (x, y, z), (x, y + h * 0.5, z), r * 0.6, n=16)
    p.lathe("matte", BLACK, [(r * 0.6, 0), (r, h * 0.08), (r, h * 0.4), (r * 0.82, h * 0.52), (0.001, h * 0.55)], "y", (x, y + h * 0.45, z), 20)


def steps(p, x, ys, z, w=0.3, d=0.34, s=1, rails=True, c=COAL):
    """Ladder: steps and its two uprights."""
    for y in ys:
        p.step((x, y, z), w, d, c)
    for e in (-1, 1):
        p.box("paint", c, (x, (ys[0] + ys[-1]) / 2 + 0.05, z + e * (d / 2 + 0.012)), (w * 0.5, ys[-1] - ys[0] + 0.16, 0.022), 0.006)


def plate_text(p, s, x, y, z, size, faces=("left", "right"), c=BLACK):
    for f in faces:
        p.text("paint", c, s, ((x if f == "left" else -x), y, z), size, f)


def ladder_rail(p, s, x, y0, y1, z0, z1, mid=True):
    """Guard rail along the machine."""
    p.rail([(s * x, y0, z0), (s * x, y1, z0), (s * x, y1, z1), (s * x, y0, z1)], 0.017, DARK, 0.09)
    if mid:
        p.rail([(s * x, (y0 + y1) / 2, z0), (s * x, (y0 + y1) / 2, z1)], 0.011, DARK, 0)


def tail_lamp(p, x, y, z, w=0.12, h=0.16):
    p.box("matte", BLACK, (x, y, z + 0.015), (w + 0.03, h + 0.03, 0.05), 0.012)
    p.box("lamp", RED, (x, y + h * 0.25, z - 0.012), (w, h * 0.46, 0.012), 0.004)
    p.box("lamp", AMBER, (x, y - h * 0.25, z - 0.012), (w, h * 0.46, 0.012), 0.004)


def rams(specs):
    """Barrel and rod of each ram, drawn from their eyes along z: the barrel forward, the rod backward."""
    out = []
    for q in specs:
        r, T, n = q["r"], q["tube"], q.get("stages", 1)
        b = Part("ram-" + q["id"], 1.2)
        half = r * 1.05
        eye = lambda p, c: p.rod("paint", c, (-half, 0, 0), (half, 0, 0), r * 1.0, n=22).rod("steel", BRIGHT, (-half - 0.012, 0, 0), (half + 0.012, 0, 0), r * 0.55, n=16)
        eye(b, COAL)
        b.rod("paint", COAL, (0, 0, r * 0.7), (0, 0, T - r * 0.5), r, n=26, r0=r * 0.2)
        if n == 1:
            b.rod("paint", DARK, (0, 0, T - r * 1.5), (0, 0, T - r * 0.1), r * 1.13, n=26, r0=r * 0.15)
            b.rod("steel", IRON, (0, 0, T - r * 0.2), (0, 0, T), r * 0.82, n=22)
            # Ports, and the line that feeds the far end.
            for z in (r * 1.9, T - r * 2.2):
                b.box("steel", IRON, (0, r * 1.15, z), (r * 0.6, r * 0.5, r * 0.8), r * 0.1)
            b.tube("steel", "#7b8186", [(r * 0.2, r * 1.3, r * 2.0), (r * 0.62, r * 1.3, r * 2.6), (r * 0.62, r * 1.3, T - r * 3), (r * 0.2, r * 1.3, T - r * 2.3)], r * 0.13, 7, r * 0.5)
            a = Part("rod-" + q["id"], 1.2)
            eye(a, COAL)
            a.rod("steel", IRON, (0, 0, -r * 0.6), (0, 0, -r * 1.3), r * 0.78, n=20)
            a.rod("chrome", "#e6e9eb", (0, 0, -r * 1.0), (0, 0, -T * 0.985), r * 0.56, n=22, r0=0)
            out += [b, a]
        else:
            out.append(b)
            for i in range(n):
                a = Part(f"rod-{q['id']}-{i + 1}", 1.2)
                R = r * (1 - 0.13 * (i + 1))
                a.rod("chrome", "#d5d9dc", (0, 0, 0), (0, 0, -T * 0.99), R, n=24, r0=0)
                a.rod("steel", IRON, (0, 0, -0.03), (0, 0, 0.0), R * 1.08, n=24)
                if i == n - 1:
                    eye(a, COAL)
                out.append(a)
    return out
