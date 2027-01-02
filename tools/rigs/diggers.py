"""Machines that dig and push: excavator, bulldozer, wheel loader, backhoe loader."""
import math

from mathutils import Matrix

from common import *  # noqa: F403
from kit import *  # noqa: F403


def turntable(p, r, y0, y1, n=24, c=IRON):
    p.rod("steel", c, (0, y0, 0), (0, y1, 0), r, n=48, r0=0.01)
    p.rod("steel", "#3c4043", (0, y0 + (y1 - y0) * 0.35, 0), (0, y0 + (y1 - y0) * 0.55, 0), r + 0.012, n=48, r0=0.003)
    for i in range(n):
        a = i / n * math.tau
        p.rod("steel", BRIGHT, (math.sin(a) * (r - 0.05), y1, math.cos(a) * (r - 0.05)), (math.sin(a) * (r - 0.05), y1 + 0.014, math.cos(a) * (r - 0.05)), 0.018, n=6, r0=0)


def interior(cab, size, cfg, z=None):
    w, h, l = size
    z = cfg["seat"] if z is None else z
    if cfg.get("sticks"):
        armrests(cab, cfg["sticks"]["x"], cfg["sticks"]["z"] - 0.1)
    if cfg.get("helm"):
        dash(cab, l, h)


def shovel(D):
    s, a = D["SPECS"]["shovel"], D["SPECS"]["shovel"]["arm"]
    t = {"x": 1.2, "l": 3.7, "r": 0.45, "w": 0.6}
    hull = Part("hull")
    # Lower frame: a box under the ring, four legs that run to the tracks.
    hull.loft("matte", COAL, [[(x * k, y, z * k) for x, z in fillet([(-0.62, -0.75), (0.62, -0.75), (0.62, 0.75), (-0.62, 0.75)], 0.25)] for y, k in ((0.48, 0.86), (0.56, 1), (0.9, 1), (0.96, 0.94))])
    for sx in (1, -1):
        for sz in (1, -1):
            hull.loft("matte", COAL, [[(x, y0, z - q), (x, y0, z + q), (x, y1, z + q * 0.8), (x, y1, z - q * 0.8)] for x, z, q, y0, y1 in ((sx * 0.35, sz * 0.42, 0.3, 0.5, 0.94), (sx * 0.75, sz * 0.72, 0.2, 0.46, 0.82), (sx * 1.1, sz * 0.9, 0.2, 0.42, 0.76))], r=0.012)
        crawler(hull, t, sx, COAL, 2, 8)
        hull.tube("rubber", BLACK, [(sx * 0.3, 0.62, -0.7), (sx * 0.5, 0.6, -1.2), (sx * 0.85, 0.5, -1.7)], 0.02, 8, 0.2)
        # Step welded to the track frame.
        hull.step((sx * 1.44, 0.62, 0.2), 0.16, 0.5)
    turntable(hull, 0.64, 0.95, 1.07)
    sh = shoe(t["w"], 0.19)

    post = Part("post")
    W = 1.39
    R = 2.78
    rear = [(math.sin(q) * R, -math.cos(q) * R) for q in [lerp(-0.5235, 0.5235, i / 12) for i in range(13)]]
    post.top("matte", COAL, [(W, 1.06), (0.42, 1.12), (-0.42, 1.12), (-W, 1.0), (-W, -2.0), (W, -2.0)], 0.13, 1.15, 0.015, 0.05)
    # Counterweight: cast iron, round behind so that it clears the wall it turns against.
    rows = []
    for y, k in ((1.1, 0.95), (1.16, 0.985), (1.3, 1.0), (1.78, 1.0), (1.95, 0.985), (2.06, 0.93)):
        rows.append([(x * k, y, z * (k if z < -2.1 else 1)) for x, z in fillet(rear + [(W, -1.98), (-W, -1.98)], [0.0] * 13 + [0.02, 0.02], 2)])
    post.loft("paint", COAL, rows, r=0.0)
    post.text("paint", YELLOW, "MANDAT 22", (0, 1.62, -2.79), 0.3, "back")
    for x in (-0.75, 0.75):
        post.rod("steel", IRON, (x, 2.02, -2.3), (x, 2.13, -2.3), 0.05, n=16)
        post.lathe("steel", IRON, [(0.055 + 0.018 * math.cos(q), 0.018 * math.sin(q)) for q in [i / 8 * math.tau for i in range(8)]], "x", (x, 2.16, -2.3), 20, closed=True)
    for sx in (1, -1):
        tail_lamp(post, sx * 1.16, 1.4, -2.535, 0.1, 0.16)
    # Engine bay under its hood.
    prof = fillet([(-W, 1.2), (W, 1.2), (W, 2.0), (W - 0.12, 2.1), (-W + 0.12, 2.1), (-W, 2.0)], 0.06)
    post.front("paint", YELLOW, prof, 1.24, -1.36, 0.02)
    post.front("paint", YELLOW, fillet([(-1.0, 2.08), (1.0, 2.08), (0.92, 2.24), (-0.92, 2.24)], 0.05), 0.98, -1.38, 0.03)
    post.box("matte", BLACK, (0, 2.245, -1.38), (1.3, 0.02, 0.62), 0.005)
    for i in range(9):
        post.box("matte", COAL, (0, 2.257, -1.64 + i * 0.065), (1.28, 0.02, 0.03), 0.004, (0.5, 0, 0))
    for sx, f in ((1, "left"), (-1, "right")):
        post.grille((sx * (W + 0.004), 1.68, -1.42), 0.82, 0.5, 9, f)
        post.tube("matte", BLACK, [(sx * (W + 0.002), y, z) for y, z in ((1.27, -0.84), (2.0, -0.84), (2.0, -1.94), (1.27, -1.94), (1.27, -0.84))], 0.008, 6)
        post.box("steel", DARK, (sx * (W + 0.01), 1.5, -0.9), (0.02, 0.12, 0.04), 0.006)
    exhaust(post, -0.82, 2.2, -1.02, 0.62, 0.05)
    cleaner(post, 0.55, 2.22, -1.05, 0.26, 0.08)
    # Tanks and tool box on the right, with steps one climbs by.
    post.side("paint", YELLOW, fillet([(-0.72, 1.2), (0.05, 1.2), (0.05, 2.04), (-0.72, 2.04)], 0.06), 0.94, -0.91, 0.03)
    post.side("paint", YELLOW, fillet([(0.07, 1.2), (0.98, 1.2), (0.98, 1.44), (0.86, 1.7), (0.07, 1.78)], 0.05), 0.94, -0.91, 0.03)
    post.step((-0.91, 1.795, 0.34), 0.7, 0.46).step((-0.91, 2.05, -0.34), 0.7, 0.5)
    post.rod("steel", IRON, (-0.72, 2.04, -0.58), (-0.72, 2.1, -0.58), 0.07, n=20)
    post.box("steel", DARK, (-W + 0.006, 1.5, 0.55), (0.02, 0.05, 0.14), 0.006)
    post.tube("matte", BLACK, [(-W - 0.001, y, z) for y, z in ((1.25, 0.12), (1.7, 0.12), (1.64, 0.84), (1.44, 0.92), (1.25, 0.92), (1.25, 0.12))], 0.007, 6)
    post.lamp((-0.98, 1.58, 0.955), 0.2, 0.12, tilt=-0.35)
    post.rail([(-1.3, 1.5, 0.96), (-1.3, 2.02, 0.9), (-1.3, 2.5, 0.1), (-1.3, 2.5, -0.62), (-1.3, 2.02, -0.66)], 0.018, DARK, 0.14)
    post.rail([(-0.52, 1.72, 0.84), (-0.52, 2.14, 0.8), (-0.52, 2.5, 0.0), (-0.52, 2.5, -0.62), (-0.52, 2.02, -0.66)], 0.018, DARK, 0.14)
    post.rail([(-1.3, 2.04, -0.76), (-1.3, 2.52, -0.76), (-1.3, 2.52, -1.92), (1.3, 2.52, -1.92), (1.3, 2.52, -0.95), (1.3, 2.06, -0.95)], 0.018, DARK, 0.12)
    for x, z in ((-1.3, -1.92), (0, -1.92), (1.3, -1.92)):
        post.rail([(x, 2.04, z), (x, 2.52, z)], 0.016)
    post.tube("matte", BLACK, [(-1.3, 2.05, 0.83), (-1.42, 2.2, 0.98), (-1.44, 2.45, 1.0)], 0.012, 8, 0.1)
    post.box("matte", BLACK, (-1.44, 2.38, 1.0), (0.17, 0.3, 0.05), 0.02).box("mirror", "#ffffff", (-1.44, 2.38, 0.972), (0.145, 0.27, 0.004), 0)
    # Foot of the boom: two thick plates, the pins of boom and rams, pumps and swivel between them.
    z0, y0 = a["pz"], a["py"]
    for sx in (1, -1):
        post.side("paint", COAL, fillet([(-0.42, 1.18), (0.95, 1.18), (0.9, 1.34), (0.6, 1.42), (z0 + 0.2, y0 + 0.1), (z0 + 0.05, y0 + 0.19), (z0 - 0.14, y0 + 0.14), (-0.4, 1.5)], 0.07), 0.05, sx * 0.235, 0.008)
        post.side("paint", COAL, fillet([(0.6, 1.16), (0.92, 1.16), (0.84, 1.36), (0.66, 1.36)], 0.06), 0.05, sx * 0.44, 0.008)
    post.pin(z0, y0, 0.3, 0.075)
    post.pin(0.74, 1.25, 0.49, 0.05)
    post.rod("matte", DARK, (0, 1.2, -0.28), (0, 1.55, -0.28), 0.16, n=20)
    for i in range(4):
        post.tube("rubber", BLACK, [((i - 1.5) * 0.07, 1.5, -0.28), ((i - 1.5) * 0.06, 2.02, -0.2), ((i - 1.5) * 0.05, 1.98, 0.05)], 0.018, 8, 0.25)
    post.box("matte", DARK, (0, 1.3, -0.6), (0.8, 0.24, 0.26), 0.03)
    post.step((0.92, 1.16, 1.12), 0.6, 0.16)

    boom = Part("boom", 1.9)
    up = curve([(-0.02, 0.2), (0.5, 0.42), (1.45, 0.86), (2.3, 1.03), (3.1, 0.93), (4.3, 0.57), (5.25, 0.3)], 5)
    lo = curve([(-0.02, -0.2), (0.5, -0.04), (1.45, 0.28), (2.3, 0.42), (3.1, 0.36), (4.3, 0.1), (5.25, -0.15)], 5)
    boxed(boom, YELLOW, up, lo, 0.4)
    boss(boom, 0, 0, 0.2, 0.2)
    boss(boom, 2.45, 0.45, 0.225, 0.15)
    boom.pin(2.45, 0.45, 0.46, 0.05)
    # Fork that holds the stick.
    for sx in (1, -1):
        boom.side("paint", YELLOW, fillet([(4.95, -0.08), (5.5, -0.2), (5.86, -0.14), (5.9, 0.1), (5.7, 0.19), (5.2, 0.32), (4.95, 0.38)], 0.09), 0.036, sx * 0.19, 0.008)
    boom.pin(5.7, 0, 0.25, 0.07)
    lug(boom, YELLOW, [(2.3, 0.95), (2.86, 0.92), (2.66, 1.24), (2.46, 1.26)], 0.13, 0.035, (2.55, 1.16), 0.045, 0.19)
    hoses(boom, -0.06, [(0.25, 0.36), (1.45, 0.92), (2.1, 1.07)], 0.017, 2, 0.05)
    hoses(boom, 0.13, [(0.25, 0.36), (1.45, 0.92), (2.3, 1.08), (3.1, 0.98), (4.3, 0.62), (5.1, 0.42), (5.45, 0.5)], 0.016, 2, 0.045)
    hoses(boom, -0.13, [(2.3, 1.08), (3.1, 0.98), (4.3, 0.62), (5.1, 0.42), (5.45, 0.5)], 0.016, 2, 0.045)
    boom.lamp((0.24, 0.84, 1.75), 0.12, 0.1)
    plate_text(boom, "MANDAT", 0.196, 0.5, 3.35, 0.27)

    stick_ = Part("stick", 1.0)
    L = a["B"]
    up = curve([(-0.86, 0.2), (-0.45, 0.3), (0.1, 0.3), (0.8, 0.25), (1.8, 0.18), (L + 0.02, 0.11)], 5)
    lo = curve([(-0.86, 0.03), (-0.45, -0.2), (0.1, -0.29), (0.8, -0.26), (1.8, -0.2), (L + 0.02, -0.11)], 5)
    boxed(stick_, YELLOW, up, lo, 0.32)
    boss(stick_, 0, 0, 0.17, 0.17)
    boss(stick_, L, 0, 0.19, 0.115)
    boss(stick_, L - 0.42, 0, 0.19, 0.1)
    lug(stick_, YELLOW, [(-0.45, 0.26), (-0.9, 0.0), (-0.86, 0.2), (-0.72, 0.26)], 0.13, 0.05, (-0.74, 0.12), 0.05, 0.19, 0.03)
    lug(stick_, YELLOW, [(0.1, 0.26), (0.85, 0.24), (0.56, 0.5), (0.34, 0.54)], 0.12, 0.035, (0.42, 0.44), 0.045, 0.18)
    hoses(stick_, 0.1, [(-0.35, 0.33), (0.2, 0.33), (1.0, 0.26), (1.8, 0.21)], 0.014, 2, 0.04)
    for sx in (1, -1):
        stick_.tube("rubber", BLACK, [(sx * 0.12, 0.33, -0.35), (sx * 0.14, 0.52, -0.52), (sx * 0.13, 0.5, -0.1), (sx * 0.1, 0.34, 0.2)], 0.016, 8, 0.2)

    T = D["TILT"]["shovel"]
    c = D["CABS"]["shovel"]
    cb, panes = cab(c["size"], YELLOW, COAL, 0.16, mirrors=(1,), rear=0.4, lights=2)
    interior(cb, c["size"], c)
    levers(cb, 0, 0.5)
    return [hull, sh, post, boom, stick_, *tilt(T), cb, panes, seat(), stick("joy"), *tools(D), *rams(D["RAMS"]["shovel"])]


def tools(D):
    """What hangs from an excavator."""
    g, ear = D["GEARS"], D["TILT"]["shovel"]["ear"]
    out = [
        digger("bucket", g["bucket"]["wide"], g["bucket"]["C"], 5, ear),
        digger("ditch", g["ditch"]["wide"], g["ditch"]["C"], 0, ear, deep=0.5, flat=True),
        digger("trench", g["trench"]["wide"], g["trench"]["C"], 3, ear, deep=0.52),
    ]
    head = lambda p: (lug(p, SHADE, [(-0.14, -0.1), (0.2, -0.16), (0.3, 0.3), (0.1, 0.56), (-0.16, 0.56), (-0.17, 0.1)], 0.24, 0.045, None, 0.05), p.pin(0, 0, 0.31, 0.05), p.pin(ear[0], ear[1], 0.3, 0.042))
    h = Part("hammer", 0.4)
    head(h)
    h.top("paint", COAL, fillet([(-0.3, 0.12), (0.3, 0.12), (0.3, 0.24), (-0.3, 0.24)], 0.03), 0.62, 0.18, 0.012)
    for sx in (1, -1):
        h.side("paint", YELLOW, fillet([(0.22, -0.16), (1.1, -0.14), (1.24, -0.02), (1.24, 0.3), (1.1, 0.42), (0.22, 0.46)], 0.08), 0.06, sx * 0.2, 0.012)
        for z in (0.4, 0.75, 1.08):
            for y in (-0.04, 0.32):
                h.rod("steel", BRIGHT, (sx * 0.22, y, z), (sx * 0.25, y, z), 0.035, n=6, r0=0.003)
    h.box("matte", DARK, (0, 0.14, 0.72), (0.34, 0.42, 1.0), 0.03)
    h.rod("steel", "#55595d", (0, 0.14, 1.2), (0, 0.14, 1.34), 0.14, 0.12, n=24)
    h.rod("steel", "#9a9fa3", (0, 0.14, 1.3), (0, 0.07, 1.84), 0.072, n=20)
    h.rod("steel", "#bfc3c6", (0, 0.07, 1.83), (0, 0.0, 2.0), 0.072, 0.014, n=20)
    plate_text(h, "HYDRO 1500", 0.232, 0.14, 0.74, 0.11)
    for y in (0.3, 0.4):
        h.tube("rubber", BLACK, [(0.18, y, 0.3), (0.26, y + 0.25, 0.1), (0.14, y + 0.2, -0.45)], 0.018, 8, 0.2)
    out.append(h)
    for name, c in (("grapple", SHADE), ("saw", "#c0392b")):
        b = Part(name, 0.4)
        head(b)
        b.rod("steel", IRON, (0, 0.05, 0.16), (0, 0.05, 0.34), 0.2, n=32)
        b.rod("paint", c, (0, 0.05, 0.32), (0, 0.05, 0.44), 0.27, n=32)
        for sx in (1, -1):
            b.side("paint", c, fillet([(0.34, -0.3), (0.62, -0.26), (0.62, 0.26), (0.34, 0.3)], 0.06), 0.04, sx * (0.3 if name == "grapple" else 0.17), 0.008)
        for y in (-0.2, 0.2):
            b.rod("steel", STEEL, (-0.33, y, 0.5), (0.33, y, 0.5), 0.04, n=18)
        b.box("matte", DARK, (0, 0, 0.48), (0.3, 0.2, 0.16), 0.03)
        if name == "saw":
            b.side("paint", c, fillet([(0.4, 0.24), (0.95, 0.3), (0.95, 0.42), (0.4, 0.44)], 0.05), 0.42, 0, 0.015)
            b.side("steel", STEEL, fillet([(0.84, -0.34), (0.98, -0.34), (0.98, 0.34), (0.84, 0.34)], 0.06), 0.02, 0.27, 0.003)
            b.box("matte", BLACK, (0, 0.5, 0.66), (0.2, 0.12, 0.3), 0.03)
        for y in (0.3, 0.4):
            b.tube("rubber", BLACK, [(0.16, y - 0.1, 0.36), (0.28, y + 0.2, 0.1), (0.14, y + 0.15, -0.42)], 0.016, 8, 0.2)
        out.append(b)
        # One claw, pinned at the origin, that closes towards -y.
        j = Part(name + "-jaw", 0.3)
        arc = curve([(-0.06, 0.1), (0.3, 0.3), (0.68, 0.24), (0.92, -0.02), (0.96, -0.22)], 4) if name == "grapple" else curve([(-0.05, 0.08), (0.2, 0.22), (0.42, 0.16), (0.55, -0.04), (0.56, -0.16)], 4)
        arc2 = curve([(0.9, -0.2), (0.82, 0.0), (0.62, 0.12), (0.32, 0.16), (0.0, -0.08)], 4) if name == "grapple" else curve([(0.5, -0.14), (0.47, -0.02), (0.36, 0.07), (0.2, 0.1), (0.0, -0.08)], 4)
        xs = (-0.36, -0.12, 0.12, 0.36) if name == "grapple" else (-0.1, 0.1)
        for x in xs:
            j.side("steel", "#50555a", arc + arc2, 0.05, x, 0.008)
            z1, y1 = arc[-1]
            j.loft("steel", "#a9adb0", [[(x - 0.04, y1 + 0.1, z1 - 0.07), (x + 0.04, y1 + 0.1, z1 - 0.07), (x + 0.04, y1 + 0.1, z1 + 0.02), (x - 0.04, y1 + 0.1, z1 + 0.02)], [(x - 0.03, y1 - 0.06, z1 - 0.05), (x + 0.03, y1 - 0.06, z1 - 0.05), (x + 0.03, y1 - 0.06, z1 - 0.03), (x - 0.03, y1 - 0.06, z1 - 0.03)]], r=0.004)
        X = xs[-1]
        for z, y in ((0.34, 0.22), (0.72, 0.13)) if name == "grapple" else ((0.3, 0.14),):
            j.rod("steel", "#50555a", (-X, y, z), (X, y, z), 0.04, n=16)
        j.pin(0, 0, X + 0.03, 0.045)
        out.append(j)
    return out


def dozer(D):
    s, f = D["SPECS"]["dozer"], D["SPECS"]["dozer"]["front"]
    t = {"x": 1.0, "l": 2.95, "r": 0.46, "w": 0.61}
    hull = Part("hull")
    hull.side("matte", COAL, fillet([(-1.9, 0.55), (-1.6, 0.42), (1.5, 0.42), (1.78, 0.66), (1.78, 1.08), (-1.9, 1.08)], 0.08), 1.24, 0, 0.02)
    for sx in (1, -1):
        crawler(hull, t, sx, SHADE, 2, 7)
    sh = shoe(t["w"], 0.2, "single")
    # Hood that falls towards the blade, and the radiator guard with its doors.
    hood = [(-0.04, 1.06), (1.5, 1.04), (1.5, 1.66), (0.9, 1.8), (-0.04, 1.96)]
    hull.side("paint", YELLOW, fillet(hood, 0.05), 1.06, 0, 0.05, seg=3)
    hull.side("paint", COAL, fillet([(1.46, 0.66), (1.82, 0.7), (1.86, 1.02), (1.835, 1.71), (1.76, 1.78), (1.46, 1.8)], 0.04), 1.16, 0, 0.03)
    hull.grille((0, 1.2, 1.862), 0.84, 0.72, 11)
    hull.box("paint", COAL, (0, 1.2, 1.87), (0.06, 0.74, 0.03), 0.008)
    hull.text("paint", YELLOW, "MANDAT", (0, 1.645, 1.83), 0.13, "front")
    for sx, fc in ((1, "left"), (-1, "right")):
        hull.grille((sx * 0.534, 1.42, 0.98), 0.72, 0.44, 8, fc)
        hull.tube("matte", BLACK, [(sx * 0.532, y, z) for y, z in ((1.14, 0.05), (1.84, 0.05), (1.74, 0.56), (1.14, 0.56), (1.14, 0.05))], 0.007, 6)
        hull.text("paint", BLACK, "D18", (sx * 0.533, 1.5, 0.3), 0.2, fc)
        # Mudguards one walks on, handrails, lamps on their posts.
        hull.box("paint", YELLOW, (sx * 0.99, 1.06, -0.62), (0.66, 0.05, 2.1), 0.014)
        hull.side("paint", YELLOW, fillet([(0.36, 1.085), (0.5, 1.085), (0.72, 0.96), (0.7, 0.93), (0.46, 1.035), (0.36, 1.035)], 0.01), 0.66, sx * 0.99, 0.006)
        hull.step((sx * 1.05, 1.1, 0.14), 0.42, 0.5)
        hull.side("paint", YELLOW, fillet([(-1.72, 1.08), (-0.1, 1.08), (-0.1, 1.38), (-1.72, 1.5)], 0.06), 0.34, sx * 0.9, 0.03)
        hull.step((sx * 1.36, 0.78, 0.12), 0.12, 0.34)
        hull.rail([(sx * 1.14, 1.1, 0.36), (sx * 1.14, 1.9, 0.34), (sx * 1.14, 1.9, -0.06), (sx * 1.14, 1.1, -0.08)], 0.018, DARK, 0.1)
        hull.tube("matte", DARK, [(sx * 0.5, 1.7, 1.5), (sx * 0.62, 1.98, 1.5)], 0.022, 8)
        hull.lamp((sx * 0.62, 2.02, 1.53), 0.17, 0.12)
        # Trunnion of the lift ram, and its hoses.
        hull.box("paint", COAL, (sx * 0.6, 1.72, 1.25), (0.07, 0.2, 0.26), 0.02)
        hull.rod("steel", IRON, (sx * 0.56, 1.75, 1.25), (sx * 0.74, 1.75, 1.25), 0.05, n=18)
        hull.tube("rubber", BLACK, [(sx * 0.66, 1.84, 1.22), (sx * 0.6, 2.0, 1.1), (sx * 0.5, 1.84, 0.85)], 0.016, 8, 0.15)
        tail_lamp(hull, sx * 1.1, 1.24, -1.74, 0.1, 0.14)
    exhaust(hull, 0.36, 1.84, 0.72, 0.9, 0.055)
    cleaner(hull, -0.34, 1.84, 0.62, 0.3, 0.1)
    # Tank behind the cab.
    hull.side("paint", YELLOW, fillet([(-1.95, 1.08), (-1.5, 1.08), (-1.5, 1.95), (-1.86, 1.9), (-1.95, 1.7)], 0.08), 1.5, 0, 0.04)
    hull.rod("steel", IRON, (0.5, 1.9, -1.66), (0.5, 1.97, -1.66), 0.08, n=20)
    hull.text("paint", BLACK, "18 T", (0.45, 1.62, -1.96), 0.18, "back")
    # Frame of the ripper, fixed to the axle housing.
    for x in (-0.42, 0.42):
        hull.side("paint", COAL, fillet([(-2.1, 0.5), (-1.85, 0.5), (-1.85, 1.0), (-2.06, 0.96)], 0.04), 0.1, x, 0.012)
    # Arms of the blade, from the track frames. Drawn from their pin, level.
    arms = Part("arms", 0.5)
    Lb = f["A"] - 0.32
    for sx in (1, -1):
        arms.side("paint", YELLOW, fillet([(-0.14, -0.11), (0.5, -0.14), (Lb - 0.2, -0.14), (Lb, -0.1), (Lb, 0.12), (Lb - 0.3, 0.14), (0.5, 0.14), (-0.14, 0.11)], 0.06), 0.17, sx * 1.44, 0.014)
        arms.rod("steel", IRON, (sx * 1.3, 0, 0), (sx * 1.56, 0, 0), 0.1, n=24)
        arms.rod("paint", COAL, (sx * 1.44, 0.1, Lb - 0.85), (sx * 1.44, 0.62, Lb + 0.3), 0.045, n=16)
    rip = Part("ripper", 0.6)
    rip.box("paint", COAL, (0, 0, 0), (1.9, 0.24, 0.24), 0.03)
    for x in (-0.42, 0.42):
        rip.side("paint", COAL, fillet([(-0.1, -0.1), (0.62, 0.02), (0.62, 0.16), (-0.1, 0.12)], 0.05), 0.1, x, 0.012)
    for x in (-0.82, 0, 0.82):
        rip.side("steel", "#55595d", fillet([(-0.2, 0.3), (-0.08, 0.3), (-0.04, -0.5), (0.18, -0.9), (0.06, -0.92), (-0.2, -0.56)], 0.05), 0.07, x, 0.008)
        rip.side("steel", "#a9adb0", [(0.02, -0.74), (0.14, -0.78), (0.26, -1.0), (0.1, -0.94)], 0.09, x, 0.006)
        rip.pin(-0.13, 0.05, 0.0, 0.03)
    c = D["CABS"]["dozer"]
    cb, panes = cab(c["size"], YELLOW, COAL, 0.14, mirrors=(), rear=0.3)
    interior(cb, c["size"], c)
    dash(cb, c["size"][2], 1.6, 0.42)
    return [hull, sh, arms, blade(f), rip, cb, panes, seat(), stick("joy"), *rams(D["RAMS"]["dozer"])]


def blade(f, c=YELLOW):
    """Blade: lip at the origin, curved sheet, bolted edges, ribs behind."""
    p = Part("scoop", 0.1)
    H, w = f["tall"], f["wide"]
    big = f["kind"] == "blade"
    face = [(-math.sin(i / 12 * math.pi) * H * 0.16 + i / 12 * 0.1, 0.12 + i / 12 * (H - 0.12)) for i in range(13)]
    p.side("steel", "#8b9094", face + [(z - 0.03, y) for z, y in face[::-1]], w, 0, 0.003)
    p.side("paint", c, [(z - 0.03, y) for z, y in face] + [(z - 0.055, y) for z, y in face[::-1]], w, 0, 0.004)
    p.side("steel", "#9ba0a4", [(0.0, -0.005), (0.03, 0.0), (-0.02, 0.2), (-0.05, 0.2)], w + 0.03, 0, 0.004)
    for i in range(round(w / 0.26)):
        x = ((i + 0.5) / round(w / 0.26) - 0.5) * w
        p.rod("steel", "#4d5155", (x, 0.13, -0.02), (x, 0.136, 0.004), 0.02, n=8, r0=0)
    # Upper beam, lower beam, closed ribs.
    b = [(z - 0.055, y) for z, y in face]
    p.side("paint", c, fillet([b[9], b[12], (b[12][0] - 0.1, H - 0.02), (b[9][0] - 0.14, b[9][1] + 0.02)], 0.02), w * 0.98, 0, 0.008)
    if big:
        p.side("paint", c, fillet([b[0], b[4], (b[4][0] - 0.16, b[4][1]), (b[0][0] - 0.3, 0.2)], 0.03), w * 0.98, 0, 0.012)
        for x in (-0.42, -0.29, -0.1, 0.1, 0.29, 0.42):
            p.side("paint", c, fillet([b[2], *b[5:9], b[10], (b[10][0] - 0.14, b[10][1]), (b[3][0] - 0.2, b[3][1])], 0.0), 0.05, x * w, 0.008)
        for sx in (1, -1):
            # End plates keep the earth in front; corner bits take the wear.
            p.side("paint", c, fillet([(-0.24, 0.12), (0.1, 0.1), (0.2, H * 0.45), (0.14, H * 0.98), (-0.2, H * 0.98)], 0.05), 0.05, sx * w / 2, 0.01)
            p.side("steel", "#9ba0a4", fillet([(-0.16, -0.01), (0.08, -0.01), (0.14, 0.24), (-0.14, 0.24)], 0.02), 0.045, sx * (w / 2 + 0.02), 0.006)
            p.side("paint", COAL, fillet([(-0.42, 0.42), (-0.24, 0.38), (-0.12, 0.72), (-0.3, 0.7)], 0.04), 0.2, sx * 0.66, 0.01)
            p.pin(-0.3, 0.55, 0.0, 0.03)
            p.rod("steel", IRON, (sx * 0.54, 0.55, -0.3), (sx * 0.78, 0.55, -0.3), 0.045, n=18)
            p.box("paint", COAL, (sx * 1.44, 0.34, -0.36), (0.28, 0.3, 0.2), 0.02)
    else:
        for sx in (1, -1):
            p.side("steel", "#9ba0a4", fillet([(-0.12, -0.005), (0.05, -0.005), (0.06, H * 0.5), (-0.1, H * 0.5)], 0.02), 0.03, sx * (w / 2 + 0.01), 0.005)
        # Rails it slides on, sideways.
        for y in (0.2, 0.46):
            p.rod("steel", BRIGHT, (-w * 0.38, y, -0.2), (w * 0.38, y, -0.2), 0.035, n=16)
        for x in (-0.38, 0.38):
            p.side("paint", COAL, fillet([(-0.26, 0.12), (-0.08, 0.1), (-0.08, 0.56), (-0.26, 0.54)], 0.03), 0.05, x * w, 0.006)
    return p


def wheeler(D):
    s, f = D["SPECS"]["wheeler"], D["SPECS"]["wheeler"]["front"]
    hull = Part("hull")
    # Rear half: frame, axle, engine under a falling hood, counterweight.
    hull.side("matte", COAL, fillet([(-2.5, 0.72), (-0.35, 0.72), (-0.1, 0.86), (-0.1, 1.2), (-0.35, 1.34), (-2.5, 1.2)], 0.06), 0.86, 0, 0.02)
    hull.rod("matte", DARK, (-0.72, 0.72, -1.55), (0.72, 0.72, -1.55), 0.15, n=20)
    hull.rod("matte", DARK, (0, 0.72, -1.82), (0, 0.72, -1.28), 0.26, 0.2, n=24)
    hood = [(-2.72, 1.16), (-1.12, 1.16), (-1.12, 2.2), (-1.6, 2.18), (-2.42, 1.98), (-2.68, 1.78)]
    hull.side("paint", YELLOW, fillet(hood, [0.03, 0.03, 0.05, 0.3, 0.2, 0.1]), 1.3, 0, 0.07, seg=3)
    hull.side("paint", COAL, fillet([(-2.98, 0.66), (-2.3, 0.62), (-2.3, 1.2), (-2.72, 1.3), (-2.98, 1.2)], 0.08), 2.1, 0, 0.05, seg=3)
    hull.grille((0, 1.5, -2.72), 0.92, 0.42, 7, "back")
    hull.text("paint", YELLOW, "MANDAT 30", (0, 0.97, -2.985), 0.17, "back")
    for sx, fc in ((1, "left"), (-1, "right")):
        hull.grille((sx * 0.654, 1.62, -2.1), 0.7, 0.4, 7, fc)
        hull.text("paint", BLACK, "W30", (sx * 0.652, 1.78, -1.42), 0.2, fc)
        tail_lamp(hull, sx * 0.9, 1.08, -2.985, 0.1, 0.13)
        guard(hull, YELLOW, -1.55, 0.72, 0.82, 0.62, sx * 1.02, 0.1, 0.78)
        # Platform and ladder in front of the rear wheel.
        hull.box("paint", COAL, (sx * 0.9, 1.46, -0.35), (0.66, 0.06, 1.1), 0.012)
        hull.step((sx * 1.02, 1.5, 0.02), 0.4, 0.3)
        steps(hull, sx * 1.06, (0.5, 0.82, 1.14), 0.02, 0.28, 0.36)
        hull.side("paint", YELLOW, fillet([(-0.62, 0.72), (-0.28, 0.72), (-0.28, 1.42), (-0.62, 1.42)], 0.05), 0.5, sx * 0.92, 0.03)
        hull.rail([(sx * 1.2, 0.95, 0.24), (sx * 1.22, 1.55, 0.24), (sx * 1.22, 2.45, 0.2), (sx * 0.8, 2.5, 0.2)], 0.018, DARK, 0.12)
        hull.rail([(sx * 1.2, 1.5, -0.84), (sx * 1.2, 2.3, -0.84), (sx * 0.72, 2.3, -0.9)], 0.018, DARK, 0.12)
        # Articulation: two forks around the pin.
        hull.rod("steel", IRON, (sx * 0.34, 0.9, -0.3), (sx * 0.3, 0.9, 0.2), 0.045, n=14)
    for y in (0.78, 1.26):
        hull.top("matte", COAL, fillet([(-0.3, -0.3), (0.3, -0.3), (0.16, 0.16), (-0.16, 0.16)], 0.1), 0.07, y, 0.012)
    hull.rod("steel", STEEL, (0, 0.7, 0), (0, 1.36, 0), 0.07, n=20)
    exhaust(hull, 0.42, 2.16, -1.42, 0.6, 0.055)
    cleaner(hull, -0.42, 2.16, -1.4, 0.28, 0.1)
    hull.box("paint", COAL, (0, 1.44, -0.38), (1.3, 0.12, 1.5), 0.02)

    nose = Part("nose")
    nose.side("matte", COAL, fillet([(-0.06, 0.9), (0.4, 0.72), (1.8, 0.7), (1.92, 0.82), (1.86, 1.0), (1.1, 1.06), (0.4, 1.3), (-0.06, 1.14)], 0.06), 0.66, 0, 0.02)
    nose.rod("matte", DARK, (-0.72, 0.72, 1.55), (0.72, 0.72, 1.55), 0.15, n=20)
    nose.rod("matte", DARK, (0, 0.72, 1.3), (0, 0.72, 1.82), 0.2, 0.26, n=24)
    A = f["pz"], f["py"]
    # Tower of the arms: two plates, tied by a wall.
    for sx in (1, -1):
        nose.side("paint", YELLOW, fillet([(0.28, 0.95), (1.2, 0.92), (1.06, 1.5), (1.0, 2.1), (0.94, 2.34), (0.74, 2.34), (A[0] - 0.16, A[1] - 0.05), (0.4, 1.35)], 0.07), 0.06, sx * 0.34, 0.01)
        nose.rod("steel", STEEL, (sx * 0.3, A[1], A[0]), (sx * 0.62, A[1], A[0]), 0.07, n=20)
        nose.rod("steel", IRON, (sx * 0.3, 1.27, 0.57), (sx * 0.6, 1.27, 0.57), 0.055, n=18)
        guard(nose, YELLOW, 1.55, 0.72, 0.82, 0.62, sx * 1.02, 0.16, 0.9)
        nose.box("paint", COAL, (sx * 0.68, 1.4, 1.0), (0.7, 0.06, 0.1), 0.012)
        nose.tube("matte", DARK, [(sx * 1.05, 1.5, 1.05), (sx * 1.05, 1.86, 1.05)], 0.024, 8)
        nose.lamp((sx * 1.05, 1.92, 1.09), 0.2, 0.14)
        nose.box("lamp", AMBER, (sx * 1.2, 1.92, 1.06), (0.06, 0.12, 0.05), 0.012)
    nose.box("paint", YELLOW, (0, 1.72, 0.6), (0.66, 0.9, 0.05), 0.012)
    nose.pin(0.86, 2.2, 0.37, 0.055)
    for x in (-0.16, 0.16):
        nose.tube("rubber", BLACK, [(x, 1.5, 0.68), (x, 2.15, 0.62), (x * 0.5, 2.34, 0.86)], 0.02, 8, 0.15)
        nose.tube("rubber", BLACK, [(x, 1.1, -0.4), (x * 1.4, 1.5, 0.1), (x, 1.5, 0.62)], 0.024, 8, 0.3)

    arms = Part("arms", 1.2)
    up = curve([(-0.14, 0.13), (0.5, 0.3), (1.2, 0.36), (1.8, 0.28), (2.2, 0.14), (f["A"] + 0.1, 0.1)], 5)
    lo = curve([(-0.14, -0.13), (0.5, -0.06), (1.2, 0.0), (1.8, -0.06), (2.2, -0.16), (f["A"] + 0.1, -0.1)], 5)
    for sx in (1, -1):
        arms.at = Matrix.Translation((sx * 0.5, 0, 0))
        boxed(arms, YELLOW, up, lo, 0.13, flange=0.02)
        boss(arms, 0, 0, 0.085, 0.14)
        boss(arms, f["A"], 0, 0.08, 0.12)
        arms.side("paint", YELLOW, fillet([(1.2, 0.04), (1.6, 0.04), (1.5, -0.2), (1.32, -0.2)], 0.06), 0.13, 0, 0.01)
        arms.pin(1.4, -0.12, 0.11, 0.05)
    arms.at = Matrix()
    arms.rod("paint", YELLOW, (-0.5, 0.1, 1.72), (0.5, 0.1, 1.72), 0.14, n=28)
    plate_text(arms, "MANDAT", 0.568, 0.17, 0.95, 0.17)

    sc = scoop(f, 9)
    ears(sc, COAL, [(0.5, "pin"), (-0.5, "pin")], (0, 0), (0, 0), 0.05, 0.055)
    ears(sc, COAL, [(0, "ear")], (0, 0), (-0.05, 0.5), 0.05, 0.055)
    c = D["CABS"]["wheeler"]
    cb, panes = cab(c["size"], YELLOW, COAL, 0.16, rear=0.36)
    interior(cb, c["size"], c)
    armrests(cb, 0.33, 0.06)
    w = s["wheels"][0]
    return [hull, nose, arms, sc, cb, panes, seat(), helm(), wheel("wheel0", w["r"], w["w"]), *rams(D["RAMS"]["wheeler"])]


def loader(D):
    s, f, a = (D["SPECS"]["loader"][k] for k in ("wheels", "front", "arm"))
    hull = Part("hull")
    # Chassis, axles, engine.
    for sx in (1, -1):
        hull.side("matte", COAL, fillet([(-1.62, 0.5), (1.7, 0.56), (1.86, 0.66), (1.86, 0.92), (0.5, 0.98), (-1.62, 1.0)], 0.05), 0.09, sx * 0.34, 0.012)
    hull.box("matte", DARK, (0, 0.8, 0.5), (0.6, 0.36, 2.2), 0.04)
    hull.rod("matte", DARK, (-0.72, 0.46, 1.35), (0.72, 0.46, 1.35), 0.085, n=18)
    hull.rod("matte", DARK, (0, 0.46, 1.16), (0, 0.46, 1.5), 0.15, 0.17, n=22)
    hull.rod("matte", DARK, (-0.62, 0.72, -0.82), (0.62, 0.72, -0.82), 0.13, n=20)
    hull.rod("matte", DARK, (0, 0.72, -1.05), (0, 0.72, -0.5), 0.2, 0.16, n=22)
    hull.rod("steel", IRON, (0, 0.6, -0.5), (0, 0.5, 1.2), 0.035, n=12)
    bonnet = [(0.16, 1.0), (1.84, 0.96), (1.9, 1.1), (1.88, 1.32), (1.74, 1.47), (1.1, 1.58), (0.16, 1.68)]
    hull.side("paint", YELLOW, fillet(bonnet, [0.02, 0.06, 0.1, 0.12, 0.25, 0.4, 0.02]), 0.8, 0, 0.07, seg=3)
    hull.side("paint", COAL, fillet([(1.72, 0.6), (1.94, 0.64), (1.97, 0.94), (1.88, 1.0), (1.72, 1.0)], 0.05), 0.94, 0, 0.03)
    hull.grille((0, 1.19, 1.885), 0.56, 0.28, 6)
    for sx, fc in ((1, "left"), (-1, "right")):
        hull.grille((sx * 0.404, 1.22, 1.34), 0.66, 0.26, 5, fc)
        hull.text("paint", BLACK, "TP 8", (sx * 0.403, 1.38, 0.72), 0.17, fc)
        hull.lamp((sx * 0.31, 1.4, 1.84), 0.13, 0.08, tilt=-0.5)
        # Tower of the front arms, outside the bonnet.
        for x, t in ((0.455, 0.035), (0.605, 0.03)):
            hull.side("paint", COAL, fillet([(0.0, 0.58), (0.62, 0.58), (0.58, 1.0), (0.52, 1.5), (0.42, 1.52), (0.2, 1.46), (0.06, 1.0)], 0.06), t, sx * x, 0.007)
        hull.side("paint", COAL, fillet([(0.16, 1.3), (0.46, 1.3), (0.4, 1.74), (0.22, 1.74)], 0.06), 0.03, sx * 0.595, 0.007)
        hull.rod("steel", IRON, (sx * 0.57, 1.64, 0.3), (sx * 0.7, 1.64, 0.3), 0.032, n=16)
        hull.box("matte", COAL, (sx * 0.46, 0.66, 0.3), (0.3, 0.16, 0.5), 0.02)
        for z, y in ((0.35, 1.35), (0.195, 0.77)):
            hull.rod("steel", IRON, (sx * 0.43, y, z), (sx * 0.63, y, z), 0.045, n=18)
        # Mudguards, tank and steps.
        guard(hull, YELLOW, -0.82, 0.72, 0.8, 0.5, sx * 0.88, 0.06, 0.86)
        guard(hull, COAL, 1.35, 0.46, 0.53, 0.3, sx * 0.93, 0.22, 0.78, 0.018, 0.03)
        hull.rod("matte", DARK, (sx * 0.7, 0.62, 1.32), (sx * 0.9, 0.98, 1.34), 0.018, n=10)
        hull.side("paint", YELLOW if sx < 0 else COAL, fillet([(-0.02, 0.56), (0.02, 0.5), (0.62, 0.5), (0.68, 0.56), (0.66, 0.9), (0.04, 0.9)], 0.05), 0.36, sx * 0.82, 0.03)
        hull.step((sx * 0.84, 0.92, 0.3), 0.34, 0.48)
        hull.step((sx * 1.04, 0.42, 0.3), 0.14, 0.4)
        for z in (0.14, 0.46):
            hull.tube("steel", COAL, [(sx * 0.98, 0.56, z), (sx * 1.04, 0.43, z)], 0.014, 8)
        tail_lamp(hull, sx * 1.02, 1.26, -1.55, 0.08, 0.16)
    exhaust(hull, 0.27, 1.56, 0.62, 0.66, 0.036)
    cleaner(hull, -0.2, 1.58, 0.62, 0.2, 0.07)
    hull.box("matte", DARK, (0, 1.03, -0.62), (1.1, 0.1, 1.5), 0.02)
    # Frame of the digging arm, across the back.
    hull.box("paint", YELLOW, (0, 0.74, -1.5), (2.2, 0.5, 0.14), 0.03)
    hull.box("paint", COAL, (0, 0.5, -1.5), (1.9, 0.1, 0.22), 0.02)
    hull.box("paint", COAL, (0, 1.02, -1.5), (1.9, 0.08, 0.2), 0.02)
    hull.stripes((0.86, 0.75, -1.573), 0.42, 0.3, 4).stripes((-0.86, 0.75, -1.573), 0.42, 0.3, 4)
    for y in (0.48, 0.98):
        hull.top("paint", COAL, fillet([(-0.24, -1.5), (0.24, -1.5), (0.15, -1.86), (-0.15, -1.86)], 0.1), 0.07, y, 0.012)
    q = D["FEET"]
    for sx in (1, -1):
        for z in (-0.1, 0.1):
            hull.front("paint", COAL, fillet([(sx * 0.36, 0.28), (sx * 0.56, 0.26), (sx * 0.62, 0.72), (sx * 0.54, 0.86), (sx * 0.38, 0.84)], 0.05), 0.035, q["z"] + z, 0.006)
        hull.box("paint", COAL, (sx * 0.46, 0.62, -1.7), (0.22, 0.44, 0.34), 0.02)
        for x, y in ((q["x"], q["y"]), q["ram"]):
            hull.rod("steel", IRON, (sx * x, y, q["z"] - 0.14), (sx * x, y, q["z"] + 0.14), 0.035, n=16)

    # Foot: leg drawn from its pin along +z, and the pad that stays flat.
    foot = Part("foot", 0.6)
    L = q["long"]
    foot.side("paint", YELLOW, fillet([(-0.08, -0.09), (0.3, -0.1), (L - 0.05, -0.06), (L + 0.05, 0.0), (L - 0.05, 0.06), (0.3, 0.1), (-0.08, 0.09)], 0.05), 0.14, 0, 0.014)
    foot.pin(0, 0, 0.09, 0.035)
    foot.pin(L, 0, 0.1, 0.03)
    foot.at = Matrix.Translation((0, 0, 0))
    pad = Part("pad", 0.1)
    for z in (-0.095, 0.095):
        pad.front("paint", COAL, fillet([(-0.13, -0.1), (0.13, -0.1), (0.05, 0.06), (-0.05, 0.06)], 0.04), 0.03, z, 0.006)
    pad.top("steel", "#4b5054", fillet([(-0.24, -0.2), (0.24, -0.2), (0.24, 0.2), (-0.24, 0.2)], 0.06), 0.03, -0.1, 0.008)
    for x in (-0.16, 0, 0.16):
        pad.box("steel", IRON, (x, -0.125, 0), (0.02, 0.03, 0.34), 0.004)

    post = Part("post")
    z0, y0 = a["pz"], a["py"]
    post.rod("steel", STEEL, (0, 0.42, 0), (0, 1.05, 0), 0.06, n=20)
    post.side("paint", COAL, fillet([(-0.1, 0.55), (0.12, 0.5), (0.3, 0.52), (0.3, 0.72), (0.16, 0.84), (0.16, 0.92), (-0.1, 0.92)], 0.05), 0.26, 0, 0.02)
    for sx in (1, -1):
        post.side("paint", COAL, fillet([(-0.1, 0.5), (0.3, 0.5), (0.31, 0.7), (z0 + 0.13, y0 + 0.02), (z0 + 0.06, y0 + 0.13), (z0 - 0.1, y0 + 0.12), (-0.1, 0.92)], 0.06), 0.034, sx * 0.135, 0.007)
    post.pin(z0, y0, 0.18, 0.05)
    post.pin(0.21, 0.6, 0.18, 0.04)

    boom = Part("boom", 1.4)
    A = a["A"]
    up = curve([(-0.08, 0.1), (0.3, 0.24), (0.85, 0.41), (1.25, 0.42), (1.8, 0.32), (A - 0.3, 0.17)], 5)
    lo = curve([(-0.08, -0.1), (0.3, -0.02), (0.85, 0.05), (1.25, 0.09), (1.8, 0.06), (A - 0.3, -0.08)], 5)
    boxed(boom, YELLOW, up, lo, 0.2, 0.016, 0.02, 0.008)
    boss(boom, 0, 0, 0.115, 0.11)
    lug(boom, YELLOW, [(0.84, 0.08), (1.24, 0.1), (1.12, -0.2), (0.96, -0.2)], 0.085, 0.028, (1.04, -0.15), 0.036, 0.13, 0.04)
    lug(boom, YELLOW, [(0.84, 0.38), (1.2, 0.38), (1.08, 0.56), (0.92, 0.56)], 0.08, 0.028, (1.0, 0.5), 0.034, 0.12, 0.04)
    for sx in (1, -1):
        boom.side("paint", YELLOW, fillet([(A - 0.48, -0.05), (A + 0.02, -0.1), (A + 0.1, 0.0), (A + 0.02, 0.1), (A - 0.48, 0.2)], 0.05), 0.024, sx * 0.098, 0.006)
    boom.pin(A, 0, 0.14, 0.045)
    hoses(boom, 0.065, [(0.15, 0.22), (0.85, 0.45), (1.25, 0.46), (1.8, 0.36), (A - 0.4, 0.24), (A - 0.15, 0.28)], 0.011, 2, 0.03)
    hoses(boom, -0.065, [(0.15, 0.22), (0.85, 0.45), (1.25, 0.46), (1.8, 0.36), (A - 0.4, 0.24), (A - 0.15, 0.28)], 0.011, 2, 0.03)
    plate_text(boom, "MANDAT", 0.097, 0.2, 1.75, 0.13)

    st = Part("stick", 1.0)
    B = a["B"]
    boxed(st, YELLOW, curve([(-0.48, 0.12), (-0.25, 0.17), (0.05, 0.18), (0.5, 0.15), (B + 0.01, 0.07)], 5), curve([(-0.48, 0.03), (-0.25, -0.1), (0.05, -0.16), (0.5, -0.14), (B + 0.01, -0.07)], 5), 0.16, 0.014, 0.016, 0.008)
    boss(st, 0, 0, 0.085, 0.1)
    boss(st, B, 0, 0.1, 0.07)
    boss(st, B - 0.26, 0, 0.1, 0.06)
    lug(st, YELLOW, [(-0.28, 0.14), (-0.5, -0.02), (-0.5, 0.12), (-0.4, 0.17)], 0.07, 0.028, (-0.4, 0.08), 0.034, 0.1, 0.02)
    lug(st, YELLOW, [(0.06, 0.15), (0.5, 0.13), (0.32, 0.32), (0.18, 0.33)], 0.072, 0.024, (0.24, 0.27), 0.03, 0.11, 0.03)
    for sx in (1, -1):
        st.tube("rubber", BLACK, [(sx * 0.06, 0.2, -0.22), (sx * 0.08, 0.33, -0.3), (sx * 0.07, 0.3, -0.04), (sx * 0.05, 0.19, 0.12)], 0.011, 8, 0.1)

    k, g = 0.62, D["GEARS"]
    T = D["TILT"]["loader"]
    tl = [digger(n, g[n]["wide"] * 0.5, g[n]["C"] * k, nt, T["ear"], deep=0.56, k=k, flat=n == "ditch") for n, nt in (("bucket", 4), ("ditch", 0), ("trench", 2))]

    arms = Part("arms", 0.9)
    A = f["A"]
    up = curve([(-0.1, 0.09), (0.4, 0.22), (1.0, 0.33), (1.5, 0.29), (1.9, 0.12), (A + 0.08, 0.07)], 5)
    lo = curve([(-0.1, -0.09), (0.4, -0.01), (1.0, 0.07), (1.5, 0.04), (1.85, -0.1), (A + 0.08, -0.07)], 5)
    for sx in (1, -1):
        arms.at = Matrix.Translation((sx * 0.53, 0, 0))
        boxed(arms, YELLOW, up, lo, 0.1, 0.014, 0.016, 0.008)
        boss(arms, 0, 0, 0.06, 0.1)
        boss(arms, A, 0, 0.06, 0.085)
        lug(arms, YELLOW, [(0.86, 0.06), (1.26, 0.08), (1.14, -0.12), (0.98, -0.12)], 0.062, 0.02, (1.05, -0.05), 0.032, 0.09, 0.04)
    arms.at = Matrix()
    arms.rod("paint", YELLOW, (-0.53, 0.0, 1.9), (0.53, 0.0, 1.9), 0.07, n=22)

    sc = scoop(f, 8)
    ears(sc, COAL, [(0.53, "pin"), (-0.53, "pin")], (0, 0), (0, 0), 0.03, 0.04)
    for sx in (1, -1):
        sc.side("paint", COAL, fillet([(-0.12, 0.34), (0.1, 0.22), (0.12, 0.55), (-0.08, 0.5)], 0.04), 0.03, sx * 0.72, 0.006)
        sc.rod("steel", IRON, (sx * 0.58, 0.42, -0.05), (sx * 0.75, 0.42, -0.05), 0.03, n=16)
    c = D["CABS"]["loader"]
    w, h, l = c["size"]
    zc = -0.82 - c["at"][2]
    cb, panes = cab(c["size"], YELLOW, COAL, 0.08, rear=0.3, arch=(zc, 0.72 - c["at"][1], 0.83, 1.16))
    interior(cb, c["size"], c, 0)
    fw, rw = s[0], s[2]
    return [hull, foot, pad, post, boom, st, *tilt(T, k, 0.115), *tl, arms, sc, cb, panes, seat(), helm(), stick("joy"),
            wheel("wheel0", fw["r"], fw["w"], lugs=18), wheel("wheel1", rw["r"], rw["w"], kind="farm", lugs=20),
            *rams(D["RAMS"]["loader"] + [{"id": "foot", "r": 0.042, "tube": q["tube"]}])]
