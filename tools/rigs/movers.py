"""Machines that carry, flatten, lift and build roads: lorries, tractor and its tools, roller, grader, crane, paver, marker."""
import math

from mathutils import Matrix

from common import *  # noqa: F403
from diggers import blade, interior, turntable
from kit import *  # noqa: F403

GREEN, GREEN2, CREAM, LORRY = "#2f7a3c", "#245f2f", "#d9d2bd", "#e6e8e6"
REDDISH, REDDISH2 = "#b5392b", "#8f2c21"


# --- Lorries --------------------------------------------------------------------------------
def lorry(p, g, D, c=LORRY, tail=-3.86):
    """Chassis and hollow cab, whatever it carries. `g`: its panes, drawn from the floor of the cab."""
    for sx in (1, -1):
        p.side("matte", COAL, fillet([(tail, 0.78), (3.3, 0.74), (3.3, 0.98), (1.7, 1.04), (tail, 1.04)], 0.03), 0.07, sx * 0.4, 0.008)
    for z in (-3.7, -1.9, 0.2, 1.5, 3.1):
        p.box("matte", COAL, (0, 0.9, z), (0.78, 0.2, 0.07), 0.01)
    p.rod("matte", DARK, (-0.95, 0.52, 2.45), (0.95, 0.52, 2.45), 0.06, n=16)
    for z in (-1.2, -2.55):
        p.rod("matte", DARK, (-0.8, 0.52, z), (0.8, 0.52, z), 0.095, n=18)
        p.lathe("matte", DARK, [(0.001, -0.2), (0.16, -0.19), (0.23, -0.06), (0.23, 0.06), (0.16, 0.19), (0.001, 0.2)], "z", (0, 0.52, z), 22)
        for sx in (1, -1):
            # Leaf springs.
            for i in range(4):
                q = 0.62 - i * 0.13
                p.tube("steel", IRON, [(sx * 0.55, 0.68 - i * 0.028 + 0.06, z - q), (sx * 0.55, 0.64 - i * 0.028, z), (sx * 0.55, 0.68 - i * 0.028 + 0.06, z + q)], 0.016, 6, 0.3)
    p.rod("steel", IRON, (0, 0.72, 1.4), (0, 0.56, -1.05), 0.05, n=14)
    p.box("matte", DARK, (0, 0.82, 2.3), (0.66, 0.5, 1.4), 0.05)
    W, Y, B = 1.225, 1.02, 1.86
    arc = [(2.45 + math.cos(q) * 0.66, 0.52 + math.sin(q) * 0.66) for q in [lerp(math.pi - 0.72, 0.72, i / 12) for i in range(13)]]
    shape = [(B, 0.86)] + [(z, max(0.86, y)) for z, y in arc] + [(3.66, 0.86), (3.74, 1.2), (3.74, 1.98), (3.47, 3.0), (3.36, 3.1), (B, 3.1)]
    win = fillet([(2.06, 2.0), (3.5, 1.92), (3.57, 2.02), (3.35, 2.9), (2.06, 2.9)], 0.07)
    at = D["CABS"]["truck"]["at"]
    g.at = Matrix.Translation((-at[0], -at[1], -at[2]))
    for sx, f in ((1, "left"), (-1, "right")):
        p.side("paint", c, shape, 0.05, sx * (W - 0.025), 0.014, holes=[win])
        g.side("glass", GLASS, win, 0.008, sx * (W - 0.03), 0)
        # Door: seam, handle, steps, flared arch.
        p.tube("matte", BLACK, [(sx * (W + 0.001), y, z) for z, y in ((2.02, 1.24), (2.0, 1.5), (2.0, 2.97), (3.38, 2.97), (3.66, 1.95), (3.66, 1.24), (3.12, 1.04))], 0.008, 6)
        p.box("matte", BLACK, (sx * (W + 0.012), 1.78, 2.16), (0.03, 0.06, 0.2), 0.012)
        p.side("matte", DARK, arch_pts(2.45, 0.52, 0.64, 0.05, 0.16, 0.84), 0.09, sx * (W - 0.02), 0.012)
        p.side("matte", DARK, arch_pts(2.45, 0.52, 0.6, 0.03, 0.05, 0.95), 0.42, sx * 1.03, 0.006)
        p.box("paint", c, (sx * 1.13, 0.66, 3.42), (0.2, 0.4, 0.5), 0.04)
        p.step((sx * 1.15, 0.5, 3.36), 0.16, 0.34).step((sx * 1.17, 0.82, 3.3), 0.12, 0.3)
        p.rail([(sx * (W + 0.005), 1.3, 1.92), (sx * (W + 0.05), 1.35, 1.92), (sx * (W + 0.05), 2.4, 1.92), (sx * (W + 0.005), 2.45, 1.92)], 0.013, DARK, 0.04)
        # Mirrors on their bow.
        p.tube("matte", BLACK, [(sx * W, 2.86, 3.36), (sx * (W + 0.24), 2.84, 3.5), (sx * (W + 0.24), 1.98, 3.64), (sx * W, 1.96, 3.64)], 0.014, 8, 0.07)
        m = Matrix.Translation((sx * (W + 0.24), 2.42, 3.55)) @ Matrix.Rotation(sx * -0.2, 4, "Y")
        p.placed(m, lambda: p.box("matte", BLACK, (0, 0, 0), (0.22, 0.58, 0.1), 0.035).box("mirror", "#ffffff", (0, 0.07, -0.052), (0.18, 0.36, 0.004), 0).box("mirror", "#ffffff", (0, -0.2, -0.052), (0.18, 0.12, 0.004), 0))
        # Headlamp block in the bumper, side lamps.
        p.box("matte", BLACK, (sx * 0.96, 0.78, 3.72), (0.42, 0.2, 0.1), 0.03)
        p.box("lamp", LIGHT, (sx * 0.9, 0.78, 3.772), (0.2, 0.13, 0.014), 0.006)
        p.box("lamp", AMBER, (sx * 1.09, 0.78, 3.765), (0.1, 0.13, 0.014), 0.006)
        for z in (1.3, -0.3, -3.3):
            p.box("lamp", AMBER, (sx * (0.45 if z != 1.3 else 1.0), 0.9, z), (0.02, 0.05, 0.1), 0.004)
        # Rear mudguards, one over each twin wheel.
        for z in (-1.2, -2.55):
            p.side("matte", DARK, arch_pts(z, 0.52, 0.57, 0.02, 0.2, 0.8), 0.62, sx * 0.97, 0.004)
        p.box("rubber", BLACK, (sx * 0.97, 0.5, -3.2), (0.56, 0.5, 0.014), 0.004)
        tail_lamp(p, sx * 0.92, 0.86, tail - 0.02, 0.3, 0.12)
    # Front: grille, badge, bumper, windscreen frame, visor.
    p.box("paint", c, (0, 1.42, 3.72), (2.42, 1.12, 0.07), 0.03)
    p.grille((0, 1.34, 3.762), 1.7, 0.62, 7)
    p.box("steel", BRIGHT, (0, 1.72, 3.775), (1.7, 0.02, 0.012), 0.003)
    p.text("paint", BLACK, "MANDAT", (0, 1.84, 3.76), 0.13, "front")
    p.box("paint", COAL, (0, 0.72, 3.68), (2.44, 0.34, 0.16), 0.05, seg=3)
    p.text("paint", BLACK, "MA 26 TP", (0, 0.66, 3.765), 0.07, "front")
    wz = lambda y: lerp(3.74, 3.47, (y - 1.98) / 1.02)
    for sx in (1, -1):
        p.loft("paint", c, [[(sx * (W - 0.1 * k), y, wz(y) - 0.05 * j) for k, j in ((0, 0), (1, 0), (1, 1), (0, 1))] for y in (1.96, 3.02)], r=0.01)
    p.box("paint", c, (0, 3.02, 3.43), (2.4, 0.12, 0.08), 0.02)
    g.side("glass", GLASS, [(wz(1.98) - 0.03, 1.98), (wz(1.98) - 0.02, 1.98), (wz(2.97) - 0.02, 2.97), (wz(2.97) - 0.03, 2.97)], 2.26, 0, 0)
    for x in (-0.5, 0.35):
        p.rod("matte", BLACK, (x, 2.0, 3.755), (x + 0.5, 2.06, 3.74), 0.009, n=8)
    p.side("matte", "#22272b", fillet([(3.42, 2.98), (3.78, 2.84), (3.79, 2.87), (3.44, 3.02)], 0.01), 2.3, 0, 0.004)
    # Roof, back wall with its window, air deflector, floor.
    rows = []
    for y, k in ((3.06, 1.0), (3.12, 0.99), (3.19, 0.95), (3.225, 0.86)):
        rows.append([(x * k, y, (z - 2.66) * k + 2.66) for x, z in fillet([(-W, B), (W, B), (W, 3.48), (-W, 3.48)], 0.14)])
    p.loft("paint", c, rows)
    p.front("paint", c, [(-W + 0.02, 0.9), (W - 0.02, 0.9), (W - 0.02, 3.1), (-W + 0.02, 3.1)], 0.05, B + 0.02, 0.01, holes=[fillet([(-0.7, 2.1), (0.7, 2.1), (0.7, 2.8), (-0.7, 2.8)], 0.07)])
    g.front("glass", GLASS, fillet([(-0.7, 2.1), (0.7, 2.1), (0.7, 2.8), (-0.7, 2.8)], 0.07), 0.008, B + 0.02, 0)
    p.box("matte", "#34393d", (0, 1.06, 2.7), (2.36, 0.06, 1.64), 0.01)
    p.box("matte", "#c6c9c8", (0, 3.03, 2.64), (2.3, 0.02, 1.4), 0.006)
    p.box("matte", "#2c3135", (0, 1.24, 2.3), (0.56, 0.36, 1.0), 0.05)
    for i in range(4):
        p.lamp((lerp(-0.75, 0.75, i / 3), 3.27, 3.26), 0.16, 0.08)
    # Intake behind the cab, tanks and batteries on the chassis.
    p.rod("matte", DARK, (-1.02, 1.1, 1.66), (-1.02, 3.0, 1.66), 0.1, n=20)
    p.lathe("matte", BLACK, [(0.1, 0), (0.17, 0.03), (0.17, 0.2), (0.1, 0.25), (0.001, 0.25)], "y", (-1.02, 2.98, 1.66), 22)
    p.side("steel", "#a5abaf", fillet([(0.05, 0.48), (1.15, 0.48), (1.15, 1.0), (0.05, 1.0)], 0.13), 0.52, 0.88, 0.02, seg=3)
    for z in (0.3, 0.9):
        p.box("steel", COAL, (0.88, 0.74, z), (0.54, 0.55, 0.05), 0.02)
    p.rod("steel", IRON, (0.98, 0.98, 0.6), (0.98, 1.05, 0.6), 0.06, n=18)
    p.box("matte", DARK, (-0.86, 0.74, 0.85), (0.5, 0.44, 0.6), 0.04)
    for z in (0.18, 0.42):
        p.rod("steel", "#8a9095", (-1.05, 0.7, z), (-0.6, 0.7, z), 0.1, n=20)
    exhaust(p, 1.0, 1.05, 1.62, 2.1, 0.06)


def dashboard(D):
    """What the driver of a lorry has before them."""
    p = Part("cab")
    z = D["CABS"]["truck"]
    X = z["at"][0]
    p.side("matte", "#272b2f", fillet([(0.42, 0.5), (0.9, 0.46), (0.9, 0.84), (0.72, 0.9), (0.5, 0.82)], 0.06), 2.3, -X, 0.03, seg=3)
    p.side("matte", "#1d2023", fillet([(0.4, 0.68), (0.62, 0.76), (0.64, 0.98), (0.56, 1.0)], 0.03), 0.52, 0, 0.02)
    for x in (-0.5, -0.72):
        p.rod("matte", BLACK, (x, 0.74, 0.47), (x, 0.74, 0.5), 0.05, n=18)
    p.rod("matte", DARK, (0, 0.1, 0.6), (0, 0.78, 0.36), 0.035, n=14)
    pedal(p, 0.66, 3)
    armrests(p, 0.31, -0.12)
    return p


def tipper(name, W, L, H, c=YELLOW, roof=True, base=1.2):
    """Tipping bed, hinged at the origin: floor, leaning sides with their ribs, tailgate on its chains."""
    p = Part(name, base)
    w = W / 2
    for sx in (1, -1):
        p.box("matte", COAL, (sx * 0.34, -0.03, L / 2), (0.09, 0.14, L - 0.1), 0.01)
    p.box("steel", "#5c6165", (0, 0.07, L / 2), (W - 0.02, 0.05, L), 0.006)
    for i in range(round(L / 0.5)):
        p.box("paint", c, (0, 0.0, (i + 0.5) * L / round(L / 0.5)), (W - 0.1, 0.08, 0.07), 0.01)
    for sx in (1, -1):
        p.box("paint", c, (sx * (w - 0.02), 0.05 + H / 2, L / 2), (0.04, H, L), 0.008)
        p.box("steel", "#6a6f73", (sx * (w - 0.043), 0.05 + H / 2, L / 2), (0.006, H - 0.04, L - 0.04), 0)
        p.box("paint", c, (sx * (w + 0.02), 0.05 + H, L / 2), (0.13, 0.11, L), 0.02)
        p.box("paint", c, (sx * (w + 0.01), 0.1, L / 2), (0.1, 0.12, L), 0.015)
        n = round(L / 0.62)
        for i in range(n + 1):
            p.top("paint", c, fillet([(sx * (w - 0.01), -0.06 + lerp(0.08, L - 0.08, i / n)), (sx * (w + 0.065), -0.035 + lerp(0.08, L - 0.08, i / n)), (sx * (w + 0.065), 0.035 + lerp(0.08, L - 0.08, i / n)), (sx * (w - 0.01), 0.06 + lerp(0.08, L - 0.08, i / n))], 0.01), H - 0.1, 0.1 + H / 2, 0.006)
        p.rod("steel", IRON, (sx * (w - 0.1), 0.06 + H, -0.03), (sx * (w + 0.1), 0.06 + H, -0.03), 0.045, n=16)
        p.rod("steel", STEEL, (sx * 0.5, -0.04, 0), (sx * 0.2, -0.04, 0), 0.05, n=16)
    # Tailgate, hung from above.
    p.box("paint", c, (0, 0.07 + H / 2, -0.03), (W - 0.03, H - 0.04, 0.045), 0.012)
    for x in (-0.66, -0.22, 0.22, 0.66):
        p.box("paint", c, (x * w * 1.3, 0.07 + H / 2, -0.07), (0.08, H - 0.1, 0.05), 0.012)
    for y in (0.16, H - 0.05):
        p.box("paint", c, (0, y, -0.065), (W - 0.06, 0.09, 0.06), 0.012)
    # Front wall, and the canopy over the cab.
    p.box("paint", c, (0, 0.05 + H * 0.56, L), (W, H * 1.12, 0.05), 0.012)
    for x in (-0.7, 0.7):
        p.box("paint", c, (x * w, 0.05 + H * 0.56, L + 0.05), (0.09, H * 1.1, 0.07), 0.012)
    if roof:
        p.side("paint", c, fillet([(L - 0.02, H * 1.12), (L + 0.2, H * 1.34), (L + 1.05, H * 1.38), (L + 1.05, H * 1.33), (L + 0.24, H * 1.28), (L + 0.04, H * 1.1)], 0.03), W - 0.06, 0, 0.006)
        for x in (-0.95, 0, 0.95):
            p.side("paint", c, fillet([(L, H * 1.0), (L + 0.22, H * 1.28), (L + 0.95, H * 1.34), (L + 0.95, H * 1.3), (L + 0.28, H * 1.16), (L + 0.06, H * 0.8)], 0.02), 0.04, x * w, 0.006)
        # Trunnion of the hoist.
        for sx in (1, -1):
            p.side("paint", COAL, fillet([(L, 0.78), (L + 0.2, 0.86), (L + 0.2, 1.04), (L, 1.12)], 0.05), 0.04, sx * 0.17, 0.008)
        p.pin(5.22, 0.95, 0.22, 0.045)
    return p


def truck(D):
    s = D["SPECS"]["truck"]
    b = s["bed"]
    hull, panes = Part("hull"), Part("panes")
    lorry(hull, panes, D)
    hull.box("matte", COAL, (0, 0.9, 1.3), (0.8, 0.24, 0.3), 0.03)
    hull.pin(1.3, 0.92, 0.3, 0.05)
    for sx in (1, -1):
        hull.side("matte", COAL, fillet([(-4.0, 0.98), (-3.7, 0.98), (-3.78, 1.24), (-4.0, 1.24)], 0.05), 0.07, sx * 0.34, 0.01)
    hull.pin(-3.9, 1.14, 0.5, 0.05)
    hull.stripes((0, 0.66, -3.94), 2.3, 0.14, 12, a="#e8e9e6", b="#c3241a")
    bed = tipper("bed", b["w"] * 2, b["l"] * 2, 1.15)
    w = s["wheels"]
    return [hull, dashboard(D), panes, bed, seat(), helm(0.21), wheel("wheel0", w[0]["r"], w[0]["w"], "#c9ced1", "road"),
            wheel("wheel1", w[2]["r"], w[2]["w"], "#c9ced1", "road", twin=True), *rams(D["RAMS"]["truck"])]


def poler(D):
    s = D["SPECS"]["poler"]
    hull, panes = Part("hull"), Part("panes")
    lorry(hull, panes, D, YELLOW)
    hull.box("paint", COAL, (0, 1.08, -1.05), (2.44, 0.1, 5.5), 0.02)
    hull.box("steel", "#5c6165", (0, 1.14, -1.05), (2.38, 0.03, 5.4), 0.006)
    for i in range(18):
        for x in (-0.9, -0.45, 0, 0.45, 0.9):
            hull.box("steel", IRON, (x, 1.158, 1.5 - i * 0.3), (0.3, 0.008, 0.02), 0, (0, 0.6 if i % 2 else -0.6, 0))
    turntable_at = Matrix.Translation((0, 0, -2.35))
    hull.placed(turntable_at, lambda: turntable(hull, 0.36, 1.15, 1.27, 16))
    hull.rod("paint", YELLOW, (0, 1.27, -2.35), (0, 1.9, -2.35), 0.25, 0.21, n=28)
    for sx, f in ((1, "left"), (-1, "right")):
        hull.side("paint", YELLOW, fillet([(-2.55, 1.9), (-2.15, 1.9), (-2.18, 2.2), (-2.28, 2.3), (-2.44, 2.3), (-2.52, 2.2)], 0.05), 0.05, sx * 0.21, 0.01)
        # Lockers along the deck.
        hull.box("paint", YELLOW, (sx * 1.1, 1.46, 0.2), (0.24, 0.6, 2.6), 0.03)
        for i in range(3):
            z = -0.65 + i * 0.85
            hull.tube("matte", BLACK, [(sx * 1.222, y, q) for y, q in ((1.24, z - 0.36), (1.7, z - 0.36), (1.7, z + 0.36), (1.24, z + 0.36), (1.24, z - 0.36))], 0.007, 6)
            hull.box("steel", BRIGHT, (sx * 1.228, 1.62, z), (0.014, 0.035, 0.14), 0.005)
        for z in (1.62, -3.4):
            # Trestles for the poles.
            hull.box("paint", COAL, (sx * 1.02, 2.25, z), (0.1, 2.2, 0.12), 0.015)
            hull.rod("paint", COAL, (sx * 1.02, 2.2, z), (sx * 0.55, 3.34, z), 0.035, n=12)
            hull.box("paint", COAL, (sx * 0.8, 3.38, z), (0.76, 0.1, 0.16), 0.015)
            hull.rod("steel", STEEL, (sx * 1.14, 3.4, z), (sx * 1.14, 3.86, z), 0.028, n=12)
            hull.rod("steel", STEEL, (sx * 0.47, 3.4, z), (sx * 0.47, 3.66, z), 0.022, n=12)
        hull.box("paint", COAL, (sx * 0.9, 0.72, -3.5), (0.3, 0.5, 0.24), 0.03)
        hull.rod("chrome", "#e6e9eb", (sx * 0.9, 0.5, -3.5), (sx * 0.9, 0.36, -3.5), 0.05, n=18)
        hull.rod("steel", IRON, (sx * 0.9, 0.36, -3.5), (sx * 0.9, 0.32, -3.5), 0.16, n=22)
    hull.pin(-2.35, 2.15, 0.26, 0.06)
    hull.stripes((0, 0.66, -3.9), 2.3, 0.14, 12, a="#e8e9e6", b="#c3241a")
    arm = Part("derrick", 2.1)
    arm.side("paint", YELLOW, fillet([(-0.2, -0.16), (0.3, -0.2), (3.0, -0.13), (3.0, 0.11), (0.3, 0.19), (-0.2, 0.14)], 0.05), 0.28, 0, 0.02)
    arm.box("paint", COAL, (0, 0, 2.95), (0.34, 0.32, 0.2), 0.03)
    for sx in (1, -1):
        arm.side("paint", COAL, fillet([(2.9, -0.16), (3.2, -0.14), (3.24, 0.1), (2.9, 0.16)], 0.06), 0.04, sx * 0.14, 0.008)
    arm.rod("matte", DARK, (-0.1, -0.03, 3.1), (0.1, -0.03, 3.1), 0.12, n=22)
    arm.rod("paint", COAL, (0, -0.32, 0.5), (0, -0.28, 1.5), 0.07, n=18).rod("chrome", "#e6e9eb", (0, -0.28, 1.5), (0, -0.25, 2.1), 0.042, n=16)
    arm.box("paint", YELLOW, (0, -0.2, 2.1), (0.12, 0.16, 0.16), 0.02).box("paint", YELLOW, (0, -0.24, 0.5), (0.14, 0.2, 0.16), 0.02)
    hoses(arm, 0.09, [(0.1, 0.2), (0.6, 0.2), (2.9, 0.14)], 0.014, 3, 0.035)
    arm.text("paint", BLACK, "MANDAT", (0.142, 0, 1.7), 0.15, "left").text("paint", BLACK, "MANDAT", (-0.142, 0, 1.7), 0.15, "right")
    w = s["wheels"]
    rod = Part("kelly", 1.5)
    rod.box("steel", STEEL, (0, 0.5, 0), (0.07, 1.0, 0.07), 0.006)
    return [hull, dashboard(D), panes, arm, auger(1.9, 0.27), rod, seat(), helm(0.21),
            wheel("wheel0", w[0]["r"], w[0]["w"], "#c9ced1", "road"), wheel("wheel1", w[2]["r"], w[2]["w"], "#c9ced1", "road", twin=True)]


def auger(L, r):
    """An earth screw, its tip at the origin."""
    p = Part("auger", 0.3)
    n = round(L * 34)
    rows = []
    for i in range(n + 1):
        a, y = i * 0.46, i / n * L
        R = r * min(1, 0.45 + y * 1.4)
        rows.append([(math.sin(a) * q, y + d, math.cos(a) * q) for q, d in ((0.03, 0), (R, 0), (R, 0.018), (0.03, 0.018))])
    p.loft("steel", "#8d9297", rows)
    p.rod("steel", IRON, (0, 0.02, 0), (0, L, 0), 0.05, n=16)
    p.rod("steel", BRIGHT, (0, -0.12, 0), (0, 0.05, 0), 0.006, 0.05, n=12)
    for a in (0, math.pi):
        p.box("steel", BRIGHT, (math.sin(a) * r * 0.35, 0.02, math.cos(a) * r * 0.35), (0.05, 0.1, 0.07), 0.008, (0.3, a, 0))
    return p


# --- Tractor --------------------------------------------------------------------------------
def tractor(D):
    s = D["SPECS"]["tractor"]
    hull = Part("hull")
    hull.side("matte", COAL, fillet([(-1.6, 0.66), (-0.9, 0.56), (1.9, 0.62), (2.1, 0.74), (2.1, 1.0), (-1.6, 1.24)], 0.06), 0.5, 0, 0.03)
    hull.rod("matte", DARK, (-0.72, 0.67, 1.45), (0.72, 0.67, 1.45), 0.085, n=18).rod("matte", DARK, (0, 0.67, 1.2), (0, 0.67, 1.66), 0.14, n=20)
    hull.rod("matte", DARK, (-0.62, 0.94, -1.25), (0.62, 0.94, -1.25), 0.15, n=22).box("matte", DARK, (0, 0.92, -1.2), (0.7, 0.56, 0.9), 0.06)
    # A bonnet that falls towards the nose, with its spine.
    rows = []
    for z, w, lo, hi in ((0.02, 0.4, 1.02, 1.86), (0.6, 0.4, 1.02, 1.82), (1.2, 0.385, 1.0, 1.73), (1.75, 0.36, 0.98, 1.58), (2.05, 0.33, 0.98, 1.44), (2.18, 0.28, 1.02, 1.3)):
        rows.append([(x, y, z) for x, y in fillet([(-w, lo), (w, lo), (w, hi - 0.12), (w * 0.55, hi), (-w * 0.55, hi), (-w, hi - 0.12)], [0.02, 0.02, 0.06, 0.08, 0.08, 0.06], 3)])
    hull.loft("paint", GREEN, rows)
    hull.side("paint", GREEN2, fillet([(0.05, 1.84), (1.15, 1.72), (1.8, 1.54), (1.8, 1.58), (1.15, 1.78), (0.05, 1.9)], 0.02), 0.26, 0, 0.014)
    hull.grille((0, 1.16, 2.18), 0.42, 0.2, 5)
    for sx, f in ((1, "left"), (-1, "right")):
        hull.grille((sx * 0.388, 1.28, 1.25), 0.8, 0.34, 6, f)
        hull.text("paint", "#f3efe2", "MANDAT 170", (sx * 0.404, 1.62, 0.55), 0.11, f)
        hull.lamp((sx * 0.17, 1.37, 2.1), 0.17, 0.09, tilt=-0.5)
        guard(hull, GREEN, -1.25, 0.94, 1.02, 0.62, sx * 0.93, 0.08, 0.82)
        guard(hull, GREEN, 1.45, 0.67, 0.75, 0.46, sx * 0.93, 0.22, 0.8, 0.02, 0.03)
        hull.rod("matte", DARK, (sx * 0.62, 0.72, 1.42), (sx * 0.84, 1.44, 1.42), 0.022, n=10)
        hull.side("paint", COAL, fillet([(-0.3, 0.55), (0.62, 0.55), (0.66, 1.0), (-0.2, 1.0)], 0.07), 0.3, sx * 0.44, 0.03)
        steps(hull, sx * 0.76, (0.45, 0.72, 0.99), 0.12, 0.3, 0.32)
        tail_lamp(hull, sx * 1.02, 1.62, -2.13, 0.12, 0.16)
        # Arms and rods of the three-point hitch.
        hull.side("steel", "#4b5055", fillet([(-1.55, 0.6), (-2.2, 0.5), (-2.22, 0.58), (-1.5, 0.72)], 0.03), 0.05, sx * 0.42, 0.008)
        hull.rod("steel", IRON, (sx * 0.42, 0.6, -1.85), (sx * 0.34, 1.3, -1.7), 0.022, n=12)
        hull.side("paint", COAL, fillet([(-1.5, 1.24), (-1.76, 1.26), (-1.74, 1.36), (-1.5, 1.38)], 0.03), 0.06, sx * 0.34, 0.01)
        hull.rod("steel", BRIGHT, (sx * 0.38, 0.54, -2.18), (sx * 0.46, 0.54, -2.18), 0.05, n=14)
    exhaust(hull, -0.5, 1.28, 0.28, 1.55, 0.045)
    hull.box("matte", "#383d42", (0, 0.72, 2.28), (0.7, 0.44, 0.3), 0.05, seg=3)
    for i in range(3):
        hull.box("matte", BLACK, (-0.16 + i * 0.16, 0.72, 2.43), (0.02, 0.36, 0.02), 0.004)
    hull.rod("steel", BRIGHT, (0, 0.68, -1.62), (0, 0.68, -1.84), 0.03, n=8).rod("matte", "#e0b020", (0, 0.68, -1.64), (0, 0.68, -1.7), 0.1, n=18)
    hull.rod("steel", IRON, (0, 1.14, -1.62), (0, 1.14, -2.16), 0.024, n=12)
    hull.box("steel", COAL, (0, 0.42, -1.85), (0.1, 0.05, 0.6), 0.01)
    c = D["CABS"]["tractor"]
    at = c["at"]
    cb, panes = cab(c["size"], GREEN, COAL, 0.1, rear=0.34, roof=GREEN, arch=(-1.25 - at[2], 0.94 - at[1], 1.05, 1.12))
    interior(cb, c["size"], c)
    armrests(cb, 0.33, 0.02)
    w = s["wheels"]
    return [hull, cb, panes, seat(), helm(), wheel("wheel0", w[0]["r"], w[0]["w"], CREAM, "farm", 20), wheel("wheel1", w[2]["r"], w[2]["w"], CREAM, "farm", 22),
            *implements(D), *trailer(D)]


def trailer(D):
    h = D["HITCHES"]["trailer"]
    f = Part("trailer")
    for sx in (1, -1):
        f.side("matte", COAL, fillet([(-2.1, 0.72), (2.6, 0.72), (2.6, 0.92), (-2.1, 0.92)], 0.02), 0.08, sx * 0.34, 0.01)
        f.side("paint", GREEN, fillet([(2.5, 0.7), (3.72, 0.5), (3.72, 0.62), (2.5, 0.94)], 0.03), 0.07, sx * 0.1, 0.012)
        tail_lamp(f, sx * 0.9, 0.8, -2.18, 0.26, 0.12)
    for z in (-2.0, -0.5, 1.0, 2.5):
        f.box("matte", COAL, (0, 0.82, z), (0.7, 0.16, 0.07), 0.01)
    for z in (-1.1, 0.1):
        f.rod("matte", DARK, (-0.85, 0.5, z), (0.85, 0.5, z), 0.06, n=16)
    f.lathe("steel", STEEL, [(0.07 + 0.025 * math.cos(q), 0.025 * math.sin(q)) for q in [i / 8 * math.tau for i in range(8)]], "y", (0, 0.52, 3.78), 22, closed=True)
    f.rod("steel", IRON, (0.22, 0.95, 3.1), (0.22, 0.28, 3.1), 0.035, n=14).rod("steel", IRON, (0.22, 0.28, 3.1), (0.22, 0.25, 3.1), 0.12, n=18)
    f.box("matte", COAL, (0, 0.8, -2.14), (2.2, 0.12, 0.06), 0.01)
    bed = tipper("trailerbed", 2.3, 4.5, 0.95, GREEN, False)
    return [f, bed, wheel("wheelT", 0.5, 0.4, "#c9ced1", "road")]


def hitch(p, z):
    """Frame that takes the three points of the tractor."""
    p.box("paint", REDDISH, (0, 0.58, -2.24), (1.04, 0.12, 0.12), 0.02)
    for sx in (1, -1):
        p.side("paint", REDDISH2, fillet([(-2.1, 0.48), (-2.32, 0.46), (-2.32, 0.7), (-2.12, 0.68)], 0.04), 0.03, sx * 0.48, 0.006)
        p.rod("paint", REDDISH, (sx * 0.44, 0.6, -2.24), (sx * 0.07, 1.16, -2.3), 0.04, n=14)
        p.rod("paint", REDDISH, (sx * 0.07, 1.14, -2.3), (sx * 0.22, 0.52, z + 0.05), 0.032, n=14)
        p.side("paint", REDDISH2, fillet([(-2.2, 1.06), (-2.36, 1.04), (-2.36, 1.24), (-2.2, 1.24)], 0.04), 0.025, sx * 0.07, 0.005)
    p.pin(-2.24, 1.15, 0.12, 0.025)


def mouldboard(p, x, z, lo, hi, c):
    """Part of a mouldboard between two heights: upright at the share, then it leans and turns the slice over."""
    def at(u, v, back):
        y = lo + (hi - lo) * v
        lean = (y / 0.56) ** 1.7 * (0.06 + u * 0.3)
        return (x - 0.02 - u * 0.36 - lean + math.sin(u * math.pi) * 0.03 + back * 0.018, y + u * 0.05, z + 0.3 - u * 0.78 - v * 0.05 - back * 0.012)

    p.loft("steel", c, [[at(i / 10, j / 5, 0) for j in range(6)] + [at(i / 10, j / 5, 1) for j in range(5, -1, -1)] for i in range(11)])


def shaft(p, z):
    """Drive shaft in its yellow guard."""
    p.rod("matte", "#e0b020", (0, 0.66, -1.92), (0, 0.62, z + 0.36), 0.05, n=18)
    p.rod("rubber", BLACK, (0, 0.66, -1.84), (0, 0.655, -2.0), 0.1, 0.055, n=20).rod("rubber", BLACK, (0, 0.625, z + 0.42), (0, 0.62, z + 0.18), 0.055, 0.1, n=20)


def implements(D):
    H = D["HITCHES"]
    out = []
    # Plough: a slanting beam, four bodies, a wheel that keeps the depth.
    z, p = H["plough"]["z"], Part("plough", 0.1)
    hitch(p, z + 0.8)
    m = Matrix.Translation((0, 0.74, z - 0.05)) @ Matrix.Rotation(0.72, 4, "Y")
    p.placed(m, lambda: p.box("paint", REDDISH, (0, 0, 0), (0.17, 0.17, 2.5), 0.025))
    p.rod("paint", REDDISH2, (-0.5, 0.72, -2.42), (0.66, 0.72, -2.42), 0.05, n=16)
    for i in range(4):
        x, q = 0.66 - i * 0.44, z + 0.8 - i * 0.5
        p.side("paint", REDDISH2, fillet([(q - 0.06, 0.14), (q + 0.12, 0.14), (q + 0.02, 0.62), (q - 0.08, 0.84), (q - 0.24, 0.8), (q - 0.16, 0.6)], 0.05), 0.045, x, 0.01)
        mouldboard(p, x, q, 0.02, 0.18, "#b4b9bc")
        mouldboard(p, x, q, 0.185, 0.56, "#8b9296")
        p.side("steel", IRON, fillet([(q - 0.5, 0.02), (q + 0.16, 0.02), (q + 0.16, 0.09), (q - 0.5, 0.13)], 0.01), 0.03, x + 0.05, 0.005)
        p.bolts([(x - 0.02, 0.1, q + 0.1), (x - 0.02, 0.3, q + 0.06)], (-1, 0, 0), 0.014, IRON)
        if i == 3:
            p.lathe("steel", "#a9adb0", [(0.001, -0.02), (0.06, -0.02), (0.2, -0.008), (0.24, 0), (0.2, 0.008), (0.06, 0.02), (0.001, 0.02)], "x", (x + 0.06, 0.2, q + 0.5), 30)
            p.tube("paint", REDDISH, [(x + 0.1, 0.2, q + 0.5), (x + 0.1, 0.55, q + 0.46), (x + 0.02, 0.74, q + 0.3)], 0.022, 8, 0.1)
    p.lathe("rubber", RUBBER, [(0.16, -0.07), (0.26, -0.075), (0.285, -0.04), (0.285, 0.04), (0.26, 0.075), (0.16, 0.07)], "x", (-0.95, 0.29, z - 0.1), 28, closed=True)
    p.lathe("paint", CREAM, [(0.17, -0.05), (0.1, 0.0), (0.001, 0.0)], "x", (-0.95, 0.29, z - 0.1), 22).lathe("paint", CREAM, [(0.17, 0.05), (0.1, 0.02), (0.001, 0.02)], "x", (-0.95, 0.29, z - 0.1), 22)
    p.tube("paint", REDDISH, [(-0.84, 0.29, z - 0.1), (-0.78, 0.5, z - 0.18), (-0.5, 0.74, z - 0.3)], 0.03, 10, 0.1)
    out.append(p)
    # Rotary harrow: gearbox across, pairs of tines, a toothed roller behind.
    z, p = H["harrow"]["z"], Part("harrow", 0.1)
    hitch(p, z)
    p.side("paint", REDDISH, fillet([(z - 0.24, 0.26), (z + 0.24, 0.26), (z + 0.24, 0.4), (z + 0.1, 0.5), (z - 0.1, 0.5), (z - 0.24, 0.4)], 0.03), 3.0, 0, 0.015)
    p.box("matte", DARK, (0, 0.58, z), (0.36, 0.18, 0.32), 0.03).rod("steel", STEEL, (0, 0.66, z), (0, 0.71, z), 0.09, n=20)
    for i in range(12):
        x, a = ((i + 0.5) / 12 - 0.5) * 2.86, i * 0.8
        p.rod("steel", IRON, (x, 0.18, z), (x, 0.27, z), 0.08, n=16)
        p.bolts([(x, 0.5, z + 0.05)], (0, 1, 0), 0.016)
        for e in (1, -1):
            u, w = math.cos(a) * 0.085 * e, math.sin(a) * 0.085 * e
            p.loft("steel", "#8d9297", [[(x + u * k + dx * t, y, z + w * k + dz * t - b) for dx, dz in ((1, 0.4), (-0.4, 1), (-1, -0.4), (0.4, -1))] for y, k, t, b in ((0.22, 1, 0.022, 0), (0.1, 1.08, 0.018, 0.01), (0.0, 1.15, 0.006, 0.035))])
    b = z - 0.62
    p.rod("steel", "#55595d", (-1.45, 0.24, b), (1.45, 0.24, b), 0.15, n=26)
    for i in range(15):
        x = (i / 14 - 0.5) * 2.8
        pts = [(b + math.cos(q / 24 * math.tau) * (0.235 if q % 2 else 0.2), 0.24 + math.sin(q / 24 * math.tau) * (0.235 if q % 2 else 0.2)) for q in range(24)]
        p.side("steel", STEEL, pts, 0.03, x, 0.003)
    for e in (1, -1):
        p.side("paint", REDDISH2, fillet([(b - 0.1, 0.16), (b + 0.1, 0.14), (z + 0.3, 0.16), (z + 0.3, 0.44), (z - 0.1, 0.48), (b - 0.1, 0.36)], 0.04), 0.04, e * 1.52, 0.008)
    p.rod("paint", REDDISH, (-1.5, 0.54, b + 0.05), (1.5, 0.54, b + 0.05), 0.04, n=14)
    shaft(p, z)
    out.append(p)
    # Mower: a low hood of folded sheet, skids, rubber skirts, warning plates.
    z, p = H["mower"]["z"], Part("mower", 0.1)
    hitch(p, z)
    p.side("paint", REDDISH, fillet([(z + 0.62, 0.17), (z + 0.62, 0.25), (z + 0.42, 0.36), (z - 0.42, 0.36), (z - 0.62, 0.27), (z - 0.62, 0.17)], 0.03), 2.72, 0, 0.012)
    p.side("paint", REDDISH2, fillet([(z + 0.3, 0.35), (z - 0.3, 0.35), (z - 0.2, 0.44), (z + 0.2, 0.44)], 0.02), 1.9, 0, 0.01)
    p.box("matte", DARK, (0, 0.54, z), (0.32, 0.2, 0.36), 0.03).rod("steel", STEEL, (0, 0.63, z), (0, 0.68, z), 0.1, n=18)
    for x in (-0.72, 0.72):
        p.rod("matte", DARK, (x, 0.43, z), (x, 0.49, z), 0.17, 0.15, n=22).rod("steel", STEEL, (x, 0.48, z), (x, 0.53, z), 0.05, n=14)
    for e in (1, -1):
        p.side("steel", IRON, fillet([(z - 0.62, 0.03), (z + 0.5, 0.03), (z + 0.7, 0.14), (z + 0.62, 0.3), (z - 0.62, 0.27)], 0.03), 0.035, e * 1.38, 0.006)
        p.stripes((e * 1.14, 0.54, z - 0.6), 0.28, 0.28, 2, a="#f1ede4", b="#c4302b")
        p.box("steel", IRON, (e * 1.14, 0.35, z - 0.59), (0.04, 0.16, 0.02), 0.004)
    for i in range(20):
        for e in (1, -1):
            p.box("rubber", BLACK, (((i + 0.5) / 20 - 0.5) * 2.7, 0.11, z + e * 0.605), (0.128, 0.16, 0.012), 0.002)
    p.rod("steel", STEEL, (-1.3, 0.09, z - 0.76), (1.3, 0.09, z - 0.76), 0.08, n=22)
    for e in (1, -1):
        p.side("paint", REDDISH2, fillet([(z - 0.84, 0.05), (z - 0.5, 0.1), (z - 0.5, 0.24), (z - 0.84, 0.15)], 0.03), 0.03, e * 1.32, 0.006)
    shaft(p, z)
    out.append(p)
    return out


# --- Flattening -----------------------------------------------------------------------------
def roller(D):
    s = D["SPECS"]["roller"]
    hull, nose = Part("hull"), Part("nose")
    hull.side("matte", COAL, fillet([(-2.3, 0.72), (-0.12, 0.72), (-0.12, 1.1), (-2.3, 1.1)], 0.05), 0.8, 0, 0.02)
    hull.rod("matte", DARK, (-0.6, 0.74, -1.45), (0.6, 0.74, -1.45), 0.14, n=20)
    hood = [(-2.66, 0.98), (-1.28, 0.98), (-1.28, 1.98), (-1.7, 1.96), (-2.4, 1.74), (-2.62, 1.5)]
    hull.side("paint", YELLOW, fillet(hood, [0.05, 0.02, 0.05, 0.3, 0.2, 0.1]), 1.24, 0, 0.06, seg=3)
    hull.side("paint", COAL, fillet([(-2.72, 0.7), (-2.3, 0.66), (-2.3, 1.02), (-2.72, 1.04)], 0.06), 1.5, 0, 0.03)
    hull.grille((0, 1.24, -2.645), 0.9, 0.36, 6, "back")
    for sx, f in ((1, "left"), (-1, "right")):
        hull.grille((sx * 0.624, 1.42, -2.05), 0.62, 0.36, 6, f)
        hull.text("paint", BLACK, "C12", (sx * 0.623, 1.7, -1.52), 0.16, f)
        guard(hull, YELLOW, -1.45, 0.74, 0.84, 0.58, sx * 0.8, 0.14, 0.82)
        steps(hull, sx * 0.92, (0.5, 0.84, 1.14), -0.22, 0.3, 0.34)
        tail_lamp(hull, sx * 0.62, 0.86, -2.74, 0.12, 0.13)
        hull.rail([(sx * 0.98, 1.2, 0.06), (sx * 0.98, 2.1, 0.06), (sx * 0.78, 2.14, 0.06)], 0.018, DARK, 0.1)
        hull.rod("steel", IRON, (sx * 0.3, 0.86, -0.35), (sx * 0.28, 0.86, 0.16), 0.04, n=14)
    exhaust(hull, 0.38, 1.92, -1.6, 0.55, 0.045)
    cleaner(hull, -0.36, 1.92, -1.6, 0.24, 0.08)
    hull.box("paint", COAL, (0, 1.3, -0.56), (1.86, 0.14, 1.4), 0.025)
    for y in (0.66, 1.14):
        hull.top("matte", COAL, fillet([(-0.3, -0.3), (0.3, -0.3), (0.15, 0.15), (-0.15, 0.15)], 0.09), 0.07, y, 0.012)
    hull.rod("steel", STEEL, (0, 0.6, 0), (0, 1.22, 0), 0.065, n=20)
    # Yoke around the drum.
    nose.box("matte", COAL, (0, 0.9, 0.2), (0.6, 0.34, 0.55), 0.04)
    nose.side("paint", YELLOW, fillet([(0.36, 0.72), (0.62, 0.72), (0.62, 1.08), (0.36, 1.08)], 0.04), 2.44, 0, 0.02)
    nose.side("paint", YELLOW, fillet([(2.36, 0.72), (2.6, 0.72), (2.6, 1.06), (2.36, 1.06)], 0.05), 2.44, 0, 0.025)
    for sx in (1, -1):
        nose.side("paint", YELLOW, fillet([(0.36, 0.72), (1.24, 0.56), (1.76, 0.56), (2.6, 0.72), (2.6, 1.02), (1.76, 0.96), (1.24, 0.96), (0.36, 1.06)], 0.06), 0.09, sx * 1.18, 0.014)
        nose.rod("paint", COAL, (sx * 1.1, 0.75, 1.5), (sx * 1.25, 0.75, 1.5), 0.2, n=28)
        nose.rod("steel", IRON, (sx * 1.25, 0.75, 1.5), (sx * 1.28, 0.75, 1.5), 0.13, n=22)
        for i in range(8):
            a = i / 8 * math.tau
            nose.rod("steel", BRIGHT, (sx * 1.25, 0.75 + math.cos(a) * 0.165, 1.5 + math.sin(a) * 0.165), (sx * 1.265, 0.75 + math.cos(a) * 0.165, 1.5 + math.sin(a) * 0.165), 0.014, n=6, r0=0)
        nose.lamp((sx * 0.85, 1.16, 2.52), 0.2, 0.13)
    # Scrapers before and behind the drum.
    nose.side("rubber", BLACK, [(2.18, 1.02), (2.36, 1.1), (2.36, 1.14), (2.17, 1.06)], 2.1, 0, 0.003)
    nose.side("rubber", BLACK, [(0.82, 1.0), (0.62, 1.1), (0.62, 1.14), (0.83, 1.04)], 2.1, 0, 0.003)
    nose.stripes((0, 0.89, 2.604), 1.3, 0.16, 8, "front")
    for x in (-0.12, 0.12):
        nose.tube("rubber", BLACK, [(x, 1.0, -0.4), (x * 2, 1.16, 0.0), (x * 3, 1.05, 0.4)], 0.022, 8, 0.25)
    d = Part("drum", 0.75)
    d.lathe("steel", "#8d9297", [(0.001, -1.0), (0.66, -1.0), (0.7, -1.07), (0.744, -1.075), (0.75, -1.06), (0.75, 1.06), (0.744, 1.075), (0.7, 1.07), (0.66, 1.0), (0.001, 1.0)], n=96)
    for sx in (1, -1):
        for i in range(6):
            a = i / 6 * math.tau
            d.box("steel", IRON, (sx * 1.02, math.cos(a) * 0.42, math.sin(a) * 0.42), (0.05, 0.44, 0.03), 0.006, (a, 0, 0))
            d.rod("rubber", BLACK, (sx * 1.0, math.cos(a + 0.5) * 0.5, math.sin(a + 0.5) * 0.5), (sx * 1.06, math.cos(a + 0.5) * 0.5, math.sin(a + 0.5) * 0.5), 0.06, n=14)
    c = D["CABS"]["roller"]
    cb, panes = cab(c["size"], YELLOW, COAL, 0.14, rear=0.34)
    interior(cb, c["size"], c)
    armrests(cb, 0.33, 0.04)
    w = s["wheels"][2]
    return [hull, nose, d, cb, panes, seat(), helm(), wheel("wheel0", w["r"], w["w"])]


def grader(D):
    s, f = D["SPECS"]["grader"], D["SPECS"]["grader"]["front"]
    hull = Part("hull")
    hull.side("matte", COAL, fillet([(-4.3, 0.84), (-1.1, 0.84), (-1.1, 1.24), (-4.3, 1.24)], 0.05), 0.84, 0, 0.02)
    hood = [(-4.3, 1.2), (-1.7, 1.2), (-1.7, 2.14), (-2.2, 2.12), (-3.9, 1.94), (-4.24, 1.74)]
    hull.side("paint", YELLOW, fillet(hood, [0.03, 0.02, 0.05, 0.3, 0.2, 0.1]), 1.2, 0, 0.06, seg=3)
    hull.side("paint", COAL, fillet([(-4.52, 0.86), (-4.2, 0.86), (-4.2, 1.34), (-4.52, 1.3)], 0.06), 1.9, 0, 0.04)
    hull.grille((0, 1.56, -4.31), 0.86, 0.36, 6, "back")
    for sx, fc in ((1, "left"), (-1, "right")):
        for z in (-3.5, -2.5):
            hull.grille((sx * 0.604, 1.58, z), 0.72, 0.4, 7, fc)
        hull.text("paint", BLACK, "G16", (sx * 0.603, 1.86, -1.98), 0.18, fc)
        # Tandem cases that link the two rear wheels of a side.
        hull.side("paint", COAL, fillet([(-3.62, 0.5), (-1.48, 0.5), (-1.48, 0.82), (-2.3, 0.94), (-2.8, 0.94), (-3.62, 0.82)], 0.14), 0.2, sx * 0.72, 0.03)
        hull.rod("matte", DARK, (sx * 0.4, 0.84, -2.55), (sx * 0.72, 0.74, -2.55), 0.16, n=22)
        for z in (-1.8, -3.3):
            hull.side("paint", YELLOW, arch_pts(z, 0.66, 0.74, 0.02, 0.24, 0.76), 0.4, sx * 1.05, 0.006)
        steps(hull, sx * 0.9, (0.55, 0.9, 1.22), -0.92, 0.3, 0.34)
        tail_lamp(hull, sx * 0.8, 1.1, -4.54, 0.12, 0.13)
        hull.rail([(sx * 0.98, 1.3, -0.1), (sx * 0.98, 2.3, -0.12), (sx * 0.78, 2.36, -0.14)], 0.018, DARK, 0.1)
        # Saddle that carries the lift rams of the circle.
        hull.side("paint", COAL, fillet([(0.78, 1.98), (1.12, 1.94), (1.08, 2.24), (0.84, 2.26)], 0.06), 0.06, sx * 0.54, 0.01)
        hull.rod("steel", IRON, (sx * 0.5, 2.1, 0.95), (sx * 0.72, 2.1, 0.95), 0.045, n=18)
        hull.box("paint", COAL, (sx * 0.36, 2.06, 0.95), (0.36, 0.14, 0.2), 0.03)
        # Front axle, and the knuckles of its wheels.
        hull.side("matte", COAL, fillet([(3.44, 0.48), (3.66, 0.48), (3.66, 0.82), (3.44, 0.82)], 0.04), 0.1, sx * 0.78, 0.012)
        hull.lamp((sx * 0.34, 1.52, 4.1), 0.18, 0.12)
        hull.rod("matte", DARK, (sx * 0.34, 1.4, 3.95), (sx * 0.34, 1.52, 4.05), 0.02, n=10)
    hull.front("matte", COAL, fillet([(-0.84, 0.54), (0.84, 0.54), (0.84, 0.72), (0.3, 0.92), (-0.3, 0.92), (-0.84, 0.72)], 0.05), 0.2, 3.55, 0.02)
    # The long neck, from the cab to the front axle.
    up = curve([(-0.2, 1.74), (0.5, 2.14), (1.2, 2.22), (2.4, 1.92), (3.4, 1.46), (4.02, 1.3)], 5)
    lo = curve([(-0.2, 1.3), (0.5, 1.76), (1.2, 1.86), (2.4, 1.56), (3.4, 1.06), (4.02, 0.92)], 5)
    boxed(hull, YELLOW, up, lo, 0.34)
    hull.box("paint", COAL, (0, 1.04, 4.0), (0.9, 0.42, 0.16), 0.03).stripes((0, 1.04, 4.085), 0.8, 0.16, 6, "front")
    for x in (-0.07, 0.07):
        hull.tube("rubber", BLACK, [(x, y + 0.02, z) for z, y in up[1:-4:3]], 0.014, 8, 0.1)
    exhaust(hull, 0.36, 2.06, -2.5, 0.6, 0.055)
    cleaner(hull, -0.34, 2.06, -2.5, 0.28, 0.1)
    hull.box("paint", COAL, (0, 1.4, -0.82), (1.7, 0.14, 1.66), 0.025)
    # Drawbar: from the front axle back to the circle.
    bar = Part("arms", 1.0)
    for sx in (1, -1):
        m = Matrix.Rotation(sx * 0.27, 4, "Y")
        bar.placed(m, lambda: bar.box("paint", COAL, (0, 0, -0.9), (0.12, 0.16, 1.8), 0.02))
    bar.lathe("steel", STEEL, [(0.001, -0.1), (0.06, -0.09), (0.1, 0), (0.06, 0.09), (0.001, 0.1)], "y", (0, 0, 0), 20)
    bar.box("paint", COAL, (0, 0.02, -1.45), (0.96, 0.12, 0.14), 0.02)
    ringp = Part("circle", 0.9)
    teeth = [(math.cos(i / 128 * math.tau) * (0.62 if i % 2 else 0.59), math.sin(i / 128 * math.tau) * (0.62 if i % 2 else 0.59)) for i in range(128)]
    ringp.top("steel", "#62676b", teeth, 0.09, 0, 0.003, holes=[ring(48, 0.49)])
    ringp.lathe("paint", YELLOW, [(0.47, -0.05), (0.66, -0.05), (0.66, -0.1), (0.47, -0.1)], "y", n=48, closed=True)
    for sx in (1, -1):
        ringp.side("paint", YELLOW, fillet([(-0.2, -0.06), (0.14, -0.06), (0.06, -0.62), (-0.1, -0.62)], 0.05), 0.07, sx * 0.56, 0.01)
    c = D["CABS"]["grader"]
    cb, panes = cab(c["size"], YELLOW, COAL, 0.12, rear=0.34)
    interior(cb, c["size"], c)
    w = s["wheels"]
    return [hull, bar, ringp, blade(f), cb, panes, seat(), helm(), stick("joy"), wheel("wheel0", w[0]["r"], w[0]["w"]), wheel("wheel1", w[2]["r"], w[2]["w"]), *rams(D["RAMS"]["grader"])]


# --- Crane ----------------------------------------------------------------------------------
def crane(D):
    s, k = D["SPECS"]["crane"], D["SPECS"]["crane"]["crane"]
    hull = Part("hull")
    for sx in (1, -1):
        hull.side("matte", COAL, fillet([(-3.0, 0.88), (3.0, 0.88), (3.0, 1.3), (-3.0, 1.3)], 0.05), 0.12, sx * 0.44, 0.015)
    for z in (1.9, -1.9):
        hull.rod("matte", DARK, (-0.72, 0.76, z), (0.72, 0.76, z), 0.14, n=20)
        hull.lathe("matte", DARK, [(0.001, -0.3), (0.18, -0.26), (0.28, -0.08), (0.28, 0.08), (0.18, 0.26), (0.001, 0.3)], "z", (0, 0.76, z), 24)
    # Deck with rounded ends, tread plate, mudguards.
    hull.side("paint", YELLOW, fillet([(-3.12, 1.18), (3.12, 1.18), (3.12, 1.44), (-3.12, 1.44)], 0.09), 1.44, 0, 0.03)
    for z in (1.85, -1.95):
        hull.box("steel", "#5c6165", (0, 1.452, z), (1.3, 0.02, 2.0), 0.005)
        for i in range(12):
            for x in (-0.45, -0.15, 0.15, 0.45):
                hull.box("steel", IRON, (x, 1.466, z - 0.9 + i * 0.165), (0.16, 0.008, 0.016), 0, (0, 0.6 if i % 2 else -0.6, 0))
    turntable(hull, 0.86, 1.44, 1.62, 28)
    for sx, f in ((1, "left"), (-1, "right")):
        for z in (1.9, -1.9):
            guard(hull, YELLOW, z, 0.76, 0.86, 0.6, sx * 1.02, 0.12, 0.88)
        hull.box("paint", YELLOW, (sx * 0.98, 1.08, 0), (0.5, 0.66, 1.7), 0.04)
        hull.tube("matte", BLACK, [(sx * 1.232, y, z) for y, z in ((0.82, -0.72), (1.34, -0.72), (1.34, -0.04), (0.82, -0.04), (0.82, -0.72))], 0.007, 6)
        hull.tube("matte", BLACK, [(sx * 1.232, y, z) for y, z in ((0.82, 0.04), (1.34, 0.04), (1.34, 0.72), (0.82, 0.72), (0.82, 0.04))], 0.007, 6)
        for z in (-0.38, 0.38):
            hull.box("steel", BRIGHT, (sx * 1.238, 1.22, z), (0.014, 0.04, 0.15), 0.005)
        steps(hull, sx * 1.16, (0.5, 0.8), 0.0, 0.2, 0.4)
        for z, fc, c in ((3.14, "front", LIGHT), (-3.14, "back", RED)):
            hull.lamp((sx * 0.98, 1.24, z + (0.02 if z > 0 else -0.02)), 0.26, 0.12, fc, c)
    for z in (k["legs"][1], -k["legs"][1]):
        # Cases the outriggers slide in.
        hull.box("paint", COAL, (0, 0.87, z), (2.44, 0.34, 0.34), 0.03)
        hull.stripes((0, 0.87, z + (0.172 if z > 0 else -0.172)), 2.3, 0.2, 12, "front" if z > 0 else "back", a="#e8e9e6", b="#c3241a")
    foot = Part("foot", 0.9)
    foot.box("paint", YELLOW, (-1.0, 0, 0), (2.02, 0.22, 0.22), 0.02)
    foot.rod("paint", YELLOW, (0, -0.3, 0), (0, 0.42, 0), 0.1, n=24).rod("steel", IRON, (0, 0.42, 0), (0, 0.45, 0), 0.07, n=18)
    pad = Part("pad", 0.1)
    pad.rod("chrome", "#e6e9eb", (0, 0.08, 0), (0, 0.95, 0), 0.068, n=22, r0=0)
    pad.lathe("steel", "#4f5458", [(0.001, 0), (0.33, 0), (0.34, 0.02), (0.32, 0.045), (0.16, 0.06), (0.13, 0.12), (0.001, 0.14)], "y", n=32)
    post = Part("post", 0)
    y0, z0 = k["py"], k["pz"]
    post.top("paint", COAL, fillet([(-1.1, 0.95), (1.1, 0.95), (1.1, -2.2), (-1.1, -2.2)], 0.15), 0.16, 1.72, 0.02)
    for sx in (1, -1):
        post.side("paint", YELLOW, fillet([(-2.1, 1.8), (1.05, 1.8), (1.05, 2.02), (0.7, 2.1), (0.0, 2.1), (z0 + 0.2, y0 + 0.12), (z0 + 0.02, y0 + 0.24), (z0 - 0.18, y0 + 0.2), (-2.1, 2.24)], 0.08), 0.07, sx * 0.4, 0.014)
        post.rod("paint", YELLOW, (sx * 0.36, y0, z0), (sx * 0.5, y0, z0), 0.17, n=28)
        tail_lamp(post, sx * 0.92, 2.36, -2.79, 0.16, 0.12)
        post.stripes((sx * 0.72, 1.98, -2.776), 0.62, 0.3, 4, a="#e8e9e6", b="#c3241a")
    post.pin(z0, y0, 0.53, 0.075)
    post.pin(0.9, 1.95, 0.46, 0.06)
    # Engine on the side away from the cab, counterweight behind, two winches between the cheeks.
    post.side("paint", YELLOW, fillet([(-2.0, 1.8), (0.75, 1.8), (0.8, 2.1), (0.66, 2.5), (0.42, 2.66), (-2.0, 2.66)], 0.07), 0.62, -0.78, 0.04)
    post.grille((-1.094, 2.24, -0.3), 1.0, 0.5, 8, "right").grille((-1.094, 2.24, -1.4), 0.8, 0.5, 8, "right")
    exhaust(post, -0.78, 2.62, 0.05, 0.55, 0.045)
    cleaner(post, -0.78, 2.64, -0.6, 0.24, 0.08)
    post.side("paint", "#474d53", fillet([(-2.76, 1.72), (-2.1, 1.66), (-2.1, 2.72), (-2.6, 2.72), (-2.76, 2.5)], 0.1), 2.3, 0, 0.05, seg=3)
    post.text("paint", YELLOW, "MANDAT 30 T", (0, 2.34, -2.765), 0.18, "back")
    for z in (-1.5, -1.92):
        post.rod("steel", "#3a3d40", (-0.33, 2.52, z), (0.33, 2.52, z), 0.12, n=24)
        for i in range(11):
            post.lathe("steel", "#6f7579", [(0.13, -0.02), (0.165, 0), (0.13, 0.02)], "x", (-0.25 + i * 0.05, 2.52, z), 26)
        for sx in (1, -1):
            post.rod("steel", IRON, (sx * 0.29, 2.52, z), (sx * 0.33, 2.52, z), 0.23, n=28)
            post.side("paint", YELLOW, fillet([(z - 0.16, 2.2), (z + 0.16, 2.2), (z + 0.08, 2.6), (z - 0.08, 2.6)], 0.05), 0.04, sx * 0.36, 0.008)
    post.rail([(-1.04, 2.66, 0.4), (-1.04, 3.1, 0.3), (-1.04, 3.1, -1.85), (-1.04, 2.66, -1.95)], 0.017, DARK, 0.1)
    out = [hull, foot, pad, post]
    # Sections of the boom, one inside the other: flat on top, folded underneath, a collar at each end.
    L0 = k["long"][0]
    for i in range(4):
        w = 0.6 - i * 0.085
        h, L, c = w * 1.24, L0 * 0.98, "#e4e1d8" if i else YELLOW
        b = Part(f"boom{i}", 2.4)
        sec = lambda g: fillet([(x * (w + g), y * (h + g)) for x, y in ((-0.5, 0.46), (-0.46, 0.5), (0.46, 0.5), (0.5, 0.46), (0.5, -0.12), (0.36, -0.38), (0.15, -0.5), (-0.15, -0.5), (-0.36, -0.38), (-0.5, -0.12))], 0.02, 2)
        b.front("paint", c, sec(0), L, L / 2, 0.004)
        b.front("paint", SHADE if not i else "#cfcbc0", sec(0.07), 0.24, L - 0.12, 0.01)
        if not i:
            b.pin(0, 0, 0.35, 0.08)
            b.side("paint", YELLOW, fillet([(3.8, -h * 0.4), (4.6, -h * 0.4), (4.36, -0.5), (4.04, -0.5)], 0.06), 0.3, 0, 0.015)
            b.pin(4.2, -0.36, 0.24, 0.06)
            plate_text(b, "MANDAT", w / 2 + 0.002, 0.06, 5.6, 0.34)
            b.rod("steel", IRON, (w / 2 + 0.01, 0.02, 1.1), (w / 2 + 0.12, 0.02, 1.1), 0.26, n=30)
            b.rod("rubber", BLACK, (w / 2 + 0.03, 0.02, 1.1), (w / 2 + 0.1, 0.02, 1.1), 0.23, n=30)
        if i == 3:
            for sx in (1, -1):
                b.side("paint", "#cfcbc0", fillet([(L - 0.2, 0.26), (L + 0.28, 0.2), (L + 0.36, -0.34), (L + 0.1, -0.5), (L - 0.2, -0.24)], 0.08), 0.04, sx * 0.17, 0.008)
            for y, z, r in ((0.08, L + 0.1, 0.16), (-0.3, L + 0.14, 0.18)):
                for x in (-0.07, 0, 0.07):
                    b.lathe("steel", STEEL, [(0.03, -0.028), (r, -0.028), (r - 0.03, -0.006), (r - 0.03, 0.006), (r, 0.028), (0.03, 0.028)], "x", (x, y, z), 28, closed=True)
                b.pin(z, y, 0.22, 0.03)
        out.append(b)
    hook = Part("hook", 1.0)
    for sx in (1, -1):
        hook.side("paint", YELLOW, fillet([(-0.22, 0.2), (-0.12, -0.06), (0.12, -0.06), (0.22, 0.2), (0.22, 0.36), (0.1, 0.52), (-0.1, 0.52), (-0.22, 0.36)], 0.06), 0.04, sx * 0.12, 0.01)
        hook.stripes((sx * 0.142, 0.2, 0), 0.26, 0.2, 3, "left" if sx > 0 else "right")
    for x in (-0.05, 0.05):
        hook.lathe("steel", STEEL, [(0.03, -0.03), (0.19, -0.03), (0.16, -0.006), (0.16, 0.006), (0.19, 0.03), (0.03, 0.03)], "x", (x, 0.24, 0), 30, closed=True)
    hook.pin(0, 0.24, 0.17, 0.035)
    hook.rod("steel", IRON, (0, 0.0, 0), (0, -0.2, 0), 0.05, n=18)
    pts = [(math.cos(a) * 0.16, -0.38 + math.sin(a) * 0.16) for a in [lerp(math.pi / 2, -math.pi * 0.95, i / 18) for i in range(19)]]
    rows = []
    for i, (x, y) in enumerate(pts):
        q = lerp(math.pi / 2, -math.pi * 0.95, i / 18)
        r = 0.05 * (1.15 if 5 < i < 13 else 0.95) * (1 if i < 15 else 1 - (i - 14) * 0.17)
        rows.append([(x + math.cos(q) * u * r, y + math.sin(q) * u * r, v * r) for u, v in ring(12, 1)])
    hook.loft("steel", IRON, rows)
    hook.rod("steel", BRIGHT, (-0.17, -0.34, 0), (0.0, -0.24, 0), 0.012, n=8)
    out.append(hook)
    c = D["CABS"]["crane"]
    cb, panes = cab(c["size"], YELLOW, COAL, 0.18, mirrors=(1,), rear=0.4, lights=2)
    interior(cb, c["size"], c)
    dash(cb, c["size"][2], 1.6, 0.4)
    w = s["wheels"][0]
    return [*out, cb, panes, seat(), stick("joy"), wheel("wheel0", w["r"], w["w"]), *rams(D["RAMS"]["crane"])]


# --- Roads ----------------------------------------------------------------------------------
def paver(D):
    t = {"x": 0.98, "l": 2.7, "r": 0.36, "w": 0.32}
    hull = Part("hull")
    hull.side("matte", COAL, fillet([(-1.95, 0.4), (1.9, 0.4), (1.9, 0.66), (1.0, 0.92), (-1.95, 0.92)], 0.05), 1.5, 0, 0.02)
    for sx in (1, -1):
        crawler(hull, t, sx, COAL, 2, 7)
    # Hopper: sloping floor, chain conveyor, leaning wings, rollers that push the lorry.
    hull.side("steel", "#55595d", [(1.0, 0.68), (2.95, 0.62), (2.95, 0.58), (1.0, 0.62)], 1.9, 0, 0.004)
    for i in range(12):
        hull.box("steel", "#7c8186", (0, 0.685 - i * 0.005, 1.1 + i * 0.155), (1.2, 0.02, 0.03), 0.003)
    hull.box("paint", YELLOW, (0, 1.06, 1.0), (2.5, 0.8, 0.06), 0.014)
    for sx, f in ((1, "left"), (-1, "right")):
        m = Matrix.Translation((sx * 1.1, 0.98, 1.98)) @ Matrix.Rotation(sx * -0.34, 4, "Z")
        hull.placed(m, lambda: hull.box("paint", YELLOW, (0, 0, 0), (0.05, 0.84, 1.95), 0.012).box("steel", "#6a6f73", (-sx * 0.028, 0, 0), (0.006, 0.8, 1.9), 0).box("paint", YELLOW, (sx * 0.03, 0.4, 0), (0.1, 0.07, 1.97), 0.015))
        for z in (1.3, 1.98, 2.66):
            hull.placed(m, lambda z=z: hull.box("paint", YELLOW, (sx * 0.04, 0, z - 1.98), (0.06, 0.78, 0.06), 0.012))
        hull.rod("paint", COAL, (sx * 0.72, 0.56, 1.55), (sx * 0.9, 0.68, 1.55), 0.05, n=16).rod("chrome", "#e6e9eb", (sx * 0.9, 0.68, 1.55), (sx * 1.12, 0.84, 1.55), 0.03, n=14)
        for x in (0.3, 0.8):
            hull.rod("steel", STEEL, (sx * x - 0.18, 0.46, 3.08), (sx * x + 0.18, 0.46, 3.08), 0.09, n=22)
        hull.box("paint", COAL, (sx * 0.55, 0.46, 2.94), (1.1, 0.14, 0.12), 0.02)
        # Engine bay and its doors.
        hull.grille((sx * 1.164, 1.3, 0.3), 0.8, 0.44, 8, f)
        hull.text("paint", BLACK, "F6", (sx * 1.163, 1.34, -0.32), 0.2, f)
        hull.side("paint", COAL, fillet([(-2.5, 0.42), (0.25, 0.5), (0.25, 0.7), (-2.3, 0.66)], 0.05), 0.08, sx * 1.22, 0.012)
        hull.rod("paint", COAL, (sx * 1.22, 1.3, -1.7), (sx * 1.22, 0.9, -1.95), 0.05, n=16).rod("chrome", "#e6e9eb", (sx * 1.22, 0.9, -1.95), (sx * 1.22, 0.6, -2.12), 0.03, n=14)
        hull.step((sx * 0.98, 0.9, -2.02), 0.44, 0.3).step((sx * 0.98, 1.22, -1.9), 0.44, 0.24)
        # Posts of the canopy, rails.
        for z in (-1.8, 0.02):
            hull.rod("paint", COAL, (sx * 1.1, 1.56, z), (sx * 1.1, 3.04, z), 0.035, n=14)
        hull.rail([(sx * 1.17, 1.6, -0.1), (sx * 1.17, 2.4, -0.1), (sx * 1.17, 2.4, -1.72), (sx * 1.17, 1.6, -1.72)], 0.018, DARK, 0.1)
        hull.rail([(sx * 1.17, 2.0, -0.1), (sx * 1.17, 2.0, -1.72)], 0.012, DARK)
        hull.lamp((sx * 0.9, 2.99, 0.2), 0.2, 0.1)
        hull.lamp((sx * 0.9, 2.99, -2.0), 0.2, 0.1, "back")
    hull.side("paint", YELLOW, fillet([(-0.56, 0.9), (0.95, 0.9), (0.95, 1.5), (0.78, 1.68), (-0.4, 1.72), (-0.56, 1.64)], 0.06), 2.32, 0, 0.04, seg=3)
    hull.grille((0.3, 1.24, 0.955), 1.2, 0.36, 6)
    exhaust(hull, -0.85, 1.66, 0.6, 1.0, 0.055)
    hull.box("paint", COAL, (0, 1.53, -1.2), (2.4, 0.1, 1.34), 0.02).box("steel", "#5c6165", (0, 1.586, -1.2), (2.34, 0.016, 1.28), 0.004)
    hull.box("paint", YELLOW, (0, 1.2, -1.42), (2.1, 0.56, 0.84), 0.04)
    hull.side("matte", "#272b2f", fillet([(-0.52, 1.6), (-0.3, 1.6), (-0.24, 2.3), (-0.34, 2.46), (-0.56, 2.28)], 0.06), 1.9, 0, 0.03)
    rows = []
    for y, k in ((3.0, 0.985), (3.05, 1.0), (3.1, 0.98), (3.14, 0.88)):
        rows.append([(x * k, y, z * k - 0.9) for x, z in fillet([(-1.24, -1.12), (1.24, -1.12), (1.24, 1.12), (-1.24, 1.12)], 0.14)])
    hull.loft("paint", LORRY, rows)
    # Screws that spread the mix before the screed.
    hull.rod("steel", IRON, (-1.25, 0.32, -2.42), (1.25, 0.32, -2.42), 0.045, n=14)
    for sx in (1, -1):
        rows = []
        for i in range(61):
            a, x = i * 0.42 * sx, sx * (0.06 + i * 0.0195)
            rows.append([(x + d, 0.32 + math.sin(a) * q, -2.42 + math.cos(a) * q) for q, d in ((0.04, 0), (0.17, 0), (0.17, 0.014), (0.04, 0.014))])
        hull.loft("steel", "#7c8186", rows)
    # The screed rides on its own, on the mat.
    p = Part("screed", 0)
    p.box("steel", "#3d4247", (0, 0.045, 0), (2.72, 0.09, 0.56), 0.012)
    p.side("paint", YELLOW, fillet([(-0.24, 0.09), (0.24, 0.09), (0.24, 0.3), (0.12, 0.42), (-0.18, 0.42), (-0.24, 0.34)], 0.04), 2.7, 0, 0.02)
    for i in range(6):
        p.box("paint", COAL, ((i / 5 - 0.5) * 2.4, 0.44, 0.0), (0.3, 0.05, 0.22), 0.012)
    p.box("steel", "#5c6165", (0, 0.22, -0.42), (2.66, 0.03, 0.34), 0.006)
    for i in range(14):
        p.box("steel", IRON, ((i + 0.5) / 14 * 2.6 - 1.3, 0.24, -0.42), (0.02, 0.012, 0.3), 0)
    for sx in (1, -1):
        p.box("paint", COAL, (sx * 1.36, 0.24, 0.1), (0.05, 0.48, 1.05), 0.014)
        p.rail([(sx * 1.3, 0.24, -0.56), (sx * 1.3, 1.1, -0.56), (sx * 0.9, 1.1, -0.56), (sx * 0.9, 0.24, -0.56)], 0.016, DARK, 0.08)
        p.rod("steel", STEEL, (sx * 1.3, 0.48, 0.34), (sx * 1.3, 0.92, 0.34), 0.022, n=12)
        p.box("matte", DARK, (sx * 1.3, 1.0, 0.34), (0.2, 0.16, 0.12), 0.03).box("lamp", "#57d08a", (sx * 1.3, 1.02, 0.278), (0.1, 0.05, 0.006), 0)
    p.stripes((0, 0.13, -0.6), 2.5, 0.1, 14)
    c = Part("cab")
    dash(c, 1.2, 1.5, 0.46)
    armrests(c, 0.33, 0.0)
    return [hull, shoe(t["w"], 0.16, "flat"), p, c, seat(), helm()]


def marker(D):
    s = D["SPECS"]["marker"]
    hull = Part("hull")
    hull.box("paint", COAL, (0, 0.42, 0.02), (0.6, 0.12, 1.96), 0.02)
    hull.side("paint", YELLOW, fillet([(-1.12, 0.48), (-0.5, 0.48), (-0.5, 0.94), (-0.62, 1.0), (-1.04, 1.0), (-1.12, 0.9)], 0.06), 0.84, 0, 0.03, seg=3)
    hull.grille((0, 0.74, -1.125), 0.6, 0.3, 6, "back")
    hull.box("steel", "#5c6165", (0, 0.515, 0.02), (0.86, 0.03, 0.9), 0.006)
    for i in range(7):
        hull.box("rubber", "#26292c", (0, 0.536, 0.36 - i * 0.07), (0.6, 0.01, 0.024), 0.002)
    # Pressure tanks across the front: one of paint, one of glass beads.
    hull.lathe("paint", WHITE, [(0.001, -0.46), (0.12, -0.45), (0.22, -0.41), (0.265, -0.34), (0.265, 0.34), (0.22, 0.41), (0.12, 0.45), (0.001, 0.46)], "x", (0, 0.88, 0.7), 36)
    for x in (-0.24, 0.24):
        hull.lathe("steel", COAL, [(0.268, -0.025), (0.276, -0.025), (0.276, 0.025), (0.268, 0.025)], "x", (x, 0.88, 0.7), 36, closed=True)
        hull.box("paint", COAL, (x, 0.58, 0.7), (0.06, 0.2, 0.36), 0.014)
    hull.rod("steel", IRON, (0.1, 1.12, 0.7), (0.1, 1.2, 0.7), 0.085, n=22)
    for a in range(6):
        hull.rod("steel", BRIGHT, (0.1 + math.cos(a * 1.047) * 0.068, 1.2, 0.7 + math.sin(a * 1.047) * 0.068), (0.1 + math.cos(a * 1.047) * 0.068, 1.215, 0.7 + math.sin(a * 1.047) * 0.068), 0.011, n=6, r0=0)
    hull.rod("steel", STEEL, (-0.18, 1.1, 0.64), (-0.18, 1.2, 0.6), 0.014, n=10).rod("lamp", "#eef2f0", (-0.18, 1.2, 0.6), (-0.18, 1.21, 0.57), 0.05, n=20)
    hull.text("paint", BLACK, "PEINTURE", (0, 0.88, 0.968), 0.09, "front")
    for sx in (1, -1):
        guard(hull, YELLOW, 0.72, 0.24, 0.3, 0.2, sx * 0.47, 0.06, 0.94, 0.016, 0.02)
        guard(hull, YELLOW, -0.68, 0.26, 0.33, 0.24, sx * 0.48, 0.06, 0.94, 0.016, 0.02)
        hull.lamp((sx * 0.3, 0.52, 1.04), 0.13, 0.09)
        tail_lamp(hull, sx * 0.36, 0.56, -1.13, 0.07, 0.1)
    hull.rail([(0.4, 0.98, -1.0), (0.4, 1.9, -1.0), (-0.4, 1.9, -1.0), (-0.4, 0.98, -1.0)], 0.025, DARK, 0.1)
    hull.box("matte", DARK, (0, 1.9, -0.98), (0.2, 0.03, 0.14), 0.008)
    exhaust(hull, 0.3, 0.98, -0.94, 0.36, 0.022)
    g = Part("gun", 0.2)
    x, z = 0.72, -0.1
    g.box("steel", STEEL, (x - 0.24, 0.44, z), (0.56, 0.05, 0.06), 0.01)
    g.box("paint", COAL, (x, 0.42, z), (0.09, 0.12, 0.1), 0.014)
    g.rod("paint", "#c23b22", (x, 0.36, z), (x, 0.24, z), 0.045, 0.036, n=18).rod("steel", IRON, (x, 0.24, z), (x, 0.11, z), 0.028, 0.012, n=16)
    for sx in (1, -1):
        g.lathe("steel", "#8d9297", [(0.001, -0.004), (0.09, -0.003), (0.095, 0), (0.09, 0.003), (0.001, 0.004)], "x", (x + sx * 0.077, 0.1, z), 28)
        g.rod("steel", IRON, (x + sx * 0.077, 0.1, z), (x + sx * 0.05, 0.4, z), 0.009, n=8)
    g.tube("rubber", BLACK, [(x, 0.44, z), (x - 0.08, 0.66, z + 0.1), (0.42, 0.68, 0.36), (0.3, 0.72, 0.52)], 0.014, 8, 0.12)
    c = Part("cab")
    dash(c, 1.0, 1.3, 0.34)
    w = s["wheels"]
    return [hull, g, c, seat(), helm(0.16), wheel("wheel0", w[0]["r"], w[0]["w"], kind="small"), wheel("wheel1", w[2]["r"], w[2]["w"], kind="small")]
