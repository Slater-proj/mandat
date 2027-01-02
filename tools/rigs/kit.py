"""The workshop: sheet steel with soft edges, turned parts, hoses, lettering. Run inside Blender, see README.md.

Everything is drawn in the frame of the game and in metres: x to the left of the machine, y up, z forward. A `Part` is
what moves as one piece; its origin is the joint it turns around.
"""
import json
import math
import struct

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

STUFF = ["paint", "steel", "matte", "rubber", "glass", "lamp", "chrome", "cloth", "mirror"]
# Livery: a warm yellow, charcoal, and nothing that belongs to a real brand.
YELLOW, SHADE, COAL, DARK, BLACK = "#f2a50c", "#c98306", "#2c3034", "#1d2023", "#111315"
IRON, STEEL, BRIGHT, WHITE = "#5d6266", "#8f959a", "#c9ced2", "#e8e9e6"
GLASS, AMBER, RED, LIGHT = "#a9c4cc", "#ff8a1c", "#c3241a", "#fff4d8"


def V(p):
    return Vector(p)


def ring(n, r, start=0.0):
    return [(math.cos(start + i / n * math.tau) * r, math.sin(start + i / n * math.tau) * r) for i in range(n)]


def fillet(pts, r, seg=4):
    """Rounds the corners of a polygon. `r`: one radius, or one per corner."""
    n, out = len(pts), []
    rs = r if isinstance(r, (list, tuple)) else [r] * n
    for i, p in enumerate(pts):
        p, a, b = Vector(p), Vector(pts[i - 1]), Vector(pts[(i + 1) % n])
        u, v, q = a - p, b - p, rs[i]
        if q <= 0 or u.length < 1e-6 or v.length < 1e-6:
            out.append(tuple(p))
            continue
        half = u.angle(v) / 2
        if half > math.pi / 2 - 0.05:
            out.append(tuple(p))
            continue
        d = min(q / math.tan(half), u.length * 0.48, v.length * 0.48)
        q = d * math.tan(half)
        s, e = p + u.normalized() * d, p + v.normalized() * d
        c = p + (u.normalized() + v.normalized()).normalized() * (q / math.sin(half))
        k = max(1, round(seg * (math.pi - 2 * half) / (math.pi / 2)))
        x, y = s - c, e - c
        w = x.angle(y) if x.length > 1e-9 and y.length > 1e-9 else 0
        for j in range(k + 1):
            t = j / k
            m = (x * math.sin((1 - t) * w) + y * math.sin(t * w)) / math.sin(w) if w > 1e-4 else x
            out.append(tuple(c + m))
    return out


def smooth_path(pts, r=0.08, seg=5):
    """A bent tube: straight runs, and round elbows of radius `r`."""
    P, out = [Vector(p) for p in pts], []
    for i, p in enumerate(P):
        if i in (0, len(P) - 1):
            out.append(p)
            continue
        u, v = P[i - 1] - p, P[i + 1] - p
        d = min(r, u.length * 0.49, v.length * 0.49)
        a, b = p + u.normalized() * d, p + v.normalized() * d
        for j in range(seg + 1):
            t = j / seg
            out.append(a * (1 - t) ** 2 + p * 2 * t * (1 - t) + b * t * t)
    return out


def hose_path(a, b, sag, side=(0, 0, 0), n=10):
    """A hose that hangs between two points."""
    a, b, s = Vector(a), Vector(b), Vector(side)
    m = (a + b) / 2 + Vector((0, -sag, 0)) + s
    return [a * (1 - t) ** 2 + m * 2 * t * (1 - t) + b * t * t for t in [i / n for i in range(n + 1)]]


class Part:
    """Collects polygons, each with its matter and its colour."""

    def __init__(self, name, base=0.0):
        """`base`: height of its origin above the ground when the machine rests, in metres. Mud gathers low."""
        self.name, self.base = name, base
        self.v, self.f = [], []  # points; (indices, stuff, colour, smoothing group)
        self.group = 0
        self.at = Matrix()

    # --- Building blocks ---
    def _take(self, bm, k, c, m=None):
        if m is not None:
            bm.transform(m)
        bm.transform(self.at)
        if self.at.determinant() < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        o = len(self.v)
        self.group += 1
        bm.verts.index_update()
        self.v += [v.co.copy() for v in bm.verts]
        for f in bm.faces:
            self.f.append(([v.index + o for v in f.verts], k, c, self.group))
        bm.free()
        return self

    def _bevel(self, bm, r, seg=2, angle=0.5):
        if r <= 0:
            return
        e = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > angle]
        if e:
            bmesh.ops.bevel(
                bm, geom=e, offset=r, offset_type="OFFSET", segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True
            )

    def box(self, k, c, at, size, r=0.012, rot=(0, 0, 0), seg=2):
        """`at`: its middle."""
        bm = bmesh.new()
        seg = 1 if min(size) < 0.07 else seg
        bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((*size, 1)))
        self._bevel(bm, min(r, min(size) * 0.45), seg)
        m = Matrix.Translation(at) @ Matrix.Rotation(rot[1], 4, "Y") @ Matrix.Rotation(rot[0], 4, "X") @ Matrix.Rotation(rot[2], 4, "Z")
        return self._take(bm, k, c, m)

    def _extrude(self, loops, a, b, place):
        """Closed outlines (the first one outside, the others holes) between the depths `a` and `b`."""
        bm = bmesh.new()
        flat = [[Vector((p[0], p[1], 0)) for p in l] for l in loops]
        area = lambda l: sum(l[i - 1][0] * l[i][1] - l[i][0] * l[i - 1][1] for i in range(len(l)))
        for i, l in enumerate(flat):
            if (area(l) > 0) != (i == 0):
                l.reverse()
        lo = [[bm.verts.new(place(p[0], p[1], a)) for p in l] for l in flat]
        hi = [[bm.verts.new(place(p[0], p[1], b)) for p in l] for l in flat]
        for L, H in zip(lo, hi):
            for i in range(len(L)):
                bm.faces.new((L[i - 1], L[i], H[i], H[i - 1]))
        if len(flat) == 1:
            bm.faces.new(list(reversed(lo[0])))
            bm.faces.new(hi[0])
        else:
            low, high = [v for l in lo for v in l], [v for l in hi for v in l]
            for t in tessellate_polygon(flat):
                i, j, m = t
                P = [p for l in flat for p in l]
                up = (P[j] - P[i]).cross(P[m] - P[i]).z > 0
                i, j, m = (i, j, m) if up else (m, j, i)
                try:
                    bm.faces.new((high[i], high[j], high[m]))
                    bm.faces.new((low[m], low[j], low[i]))
                except ValueError:
                    pass
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        return bm

    def side(self, k, c, pts, w, x=0.0, r=0.01, round_=0.0, holes=(), seg=2):
        """A side view, points (z, y), pulled out over the width `w` around `x`. `round_`: radius of its corners."""
        loops = [fillet(pts, round_) if round_ else pts, *holes]
        bm = self._extrude(loops, x - w / 2, x + w / 2, lambda z, y, d: (d, y, z))
        self._bevel(bm, min(r, w * 0.45), seg)
        return self._take(bm, k, c)

    def front(self, k, c, pts, d, z=0.0, r=0.01, round_=0.0, holes=(), seg=2):
        """A front view, points (x, y), `d` deep around `z`."""
        loops = [fillet(pts, round_) if round_ else pts, *holes]
        bm = self._extrude(loops, z - d / 2, z + d / 2, lambda x, y, q: (x, y, q))
        self._bevel(bm, min(r, d * 0.45), seg)
        return self._take(bm, k, c)

    def top(self, k, c, pts, h, y=0.0, r=0.01, round_=0.0, holes=(), seg=2):
        """A plan, points (x, z), `h` thick around `y`."""
        loops = [fillet(pts, round_) if round_ else pts, *holes]
        bm = self._extrude(loops, y - h / 2, y + h / 2, lambda x, z, q: (x, q, z))
        self._bevel(bm, min(r, h * 0.45), seg)
        return self._take(bm, k, c)

    def rod(self, k, c, a, b, r, r2=None, n=20, r0=0.004):
        """A turned bar from `a` to `b`."""
        a, b = Vector(a), Vector(b)
        d, r2 = b - a, r if r2 is None else r2
        n = min(n, 10 if max(r, r2) < 0.03 else 14 if max(r, r2) < 0.055 else n)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=max(r2, 1e-4), depth=d.length)
        if r0 > 0:
            e = [e for e in bm.edges if len(e.link_faces) == 2 and any(len(f.verts) > 4 for f in e.link_faces)]
            bmesh.ops.bevel(bm, geom=e, offset=min(r0, r * 0.4, d.length * 0.4), segments=1, affect="EDGES", clamp_overlap=True)
        m = Matrix.Translation((a + b) / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        return self._take(bm, k, c, m)

    def tube(self, k, c, pts, r, n=8, bend=0.0, caps=True):
        """A round bar that follows a path."""
        P = [Vector(p) for p in (smooth_path(pts, bend) if bend else pts)]
        bm, rows = bmesh.new(), []
        T = [(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized() for i in range(len(P))]
        u = T[0].orthogonal().normalized()
        for p, t in zip(P, T):
            u = (u - t * u.dot(t)).normalized()
            w = t.cross(u)
            rows.append([bm.verts.new(p + u * x * r + w * y * r) for x, y in ring(n, 1)])
        for A, B in zip(rows, rows[1:]):
            for i in range(n):
                bm.faces.new((A[i - 1], A[i], B[i], B[i - 1]))
        if caps:
            bm.faces.new(list(reversed(rows[0])))
            bm.faces.new(rows[-1])
        return self._take(bm, k, c)

    def lathe(self, k, c, prof, axis="x", at=(0, 0, 0), n=32, closed=False):
        """A profile (radius, place along the axis) turned around."""
        bm, rows = bmesh.new(), []
        m = {"x": lambda u, v, w: (w, u, v), "y": lambda u, v, w: (v, w, u), "z": lambda u, v, w: (u, v, w)}[axis]
        for r, w in prof:
            if r < 1e-5:
                rows.append([bm.verts.new(m(0, 0, w))] * n)
            else:
                rows.append([bm.verts.new(m(x, y, w)) for x, y in ring(n, r)])
        pairs = list(zip(rows, rows[1:])) + ([(rows[-1], rows[0])] if closed else [])
        for A, B in pairs:
            for i in range(n):
                q = []
                for v in (A[i - 1], A[i], B[i], B[i - 1]):
                    if v not in q:
                        q.append(v)
                if len(q) > 2:
                    bm.faces.new(q)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        return self._take(bm, k, c, Matrix.Translation(at))

    def loft(self, k, c, rows, caps=True, r=0.0):
        """A skin over sections that all have as many points. Each section: a list of (x, y, z)."""
        bm = bmesh.new()
        R = [[bm.verts.new(p) for p in s] for s in rows]
        n = len(R[0])
        for A, B in zip(R, R[1:]):
            for i in range(n):
                bm.faces.new((A[i - 1], A[i], B[i], B[i - 1]))
        if caps:
            bm.faces.new(list(reversed(R[0])))
            bm.faces.new(R[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        self._bevel(bm, r)
        return self._take(bm, k, c)

    def text(self, k, c, s, at, size, face="left", deep=0.003, bold=True):
        """Lettering stuck on a panel. `face`: the side it is read from: left, right, front, back, top."""
        cu = bpy.data.curves.new("t", "FONT")
        cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y = s, size, deep / 2, "CENTER", "CENTER"
        cu.resolution_u = 2
        cu.offset = size * 0.018 if bold else 0
        o = bpy.data.objects.new("t", cu)
        bpy.context.collection.objects.link(o)
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(o)
        bm = bmesh.new()
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        # Letters are drawn towards +x, up +y, and looked at from +z.
        turn = {"front": 0, "left": math.pi / 2, "back": math.pi, "right": -math.pi / 2}
        m = Matrix.Rotation(turn[face], 4, "Y") if face in turn else Matrix.Rotation(-math.pi / 2, 4, "X") @ Matrix.Rotation(math.pi, 4, "Z")
        return self._take(bm, k, c, Matrix.Translation(at) @ m)

    # --- Small things found on every machine ---
    def bolts(self, l, d, r=0.014, c=STEEL):
        """Heads of bolts at these points, standing out along `d`."""
        for p in l:
            p = Vector(p)
            self.rod("steel", c, p, p + Vector(d) * r * 1.1, r, n=6, r0=0.0)
        return self

    def pin(self, z, y, half, r, x=0.0, c=STEEL):
        """A pin across the machine, with a collar and a grease nipple at each end."""
        self.rod("steel", c, (x - half, y, z), (x + half, y, z), r)
        for s in (-1, 1):
            self.rod("steel", IRON, (x + s * (half - 0.012), y, z), (x + s * (half + 0.006), y, z), r * 1.35)
            self.rod("steel", BRIGHT, (x + s * half, y, z), (x + s * (half + 0.02), y, z), r * 0.3, n=8)
        return self

    def rail(self, pts, r=0.017, c=DARK, bend=0.07, n=8):
        return self.tube("paint", c, pts, r, n, bend)

    def grille(self, at, w, h, n=8, face="front", c=BLACK, slat=COAL):
        """A frame and its slats, looked at from `face`."""
        m = self.at
        turn = {"front": 0, "left": math.pi / 2, "back": math.pi, "right": -math.pi / 2}[face]
        self.at = m @ Matrix.Translation(at) @ Matrix.Rotation(turn, 4, "Y")
        self.box("matte", c, (0, 0, -0.01), (w, h, 0.02), 0.004)
        for i in range(n):
            y = ((i + 0.5) / n - 0.5) * (h - 0.03)
            self.box("matte", slat, (0, y, 0.006), (w - 0.03, h / n * 0.38, 0.022), 0.004, (0.45, 0, 0))
        self.at = m
        return self

    def lamp(self, at, w=0.2, h=0.13, face="front", c=LIGHT, body=BLACK, tilt=0.0):
        m = self.at
        turn = {"front": 0, "left": math.pi / 2, "back": math.pi, "right": -math.pi / 2}[face]
        self.at = m @ Matrix.Translation(at) @ Matrix.Rotation(turn, 4, "Y") @ Matrix.Rotation(tilt, 4, "X")
        self.box("matte", body, (0, 0, -0.03), (w + 0.035, h + 0.035, 0.07), 0.016)
        self.box("lamp", c, (0, 0, 0.004), (w, h, 0.016), 0.007)
        self.at = m
        return self

    def stripes(self, at, w, h, n=6, face="back", a="#f4c20d", b=BLACK, deep=0.004):
        """Black and yellow slanted stripes on a plate."""
        m = self.at
        turn = {"front": 0, "left": math.pi / 2, "back": math.pi, "right": -math.pi / 2}[face]
        self.at = m @ Matrix.Translation(at) @ Matrix.Rotation(turn, 4, "Y")
        self.box("paint", a, (0, 0, 0), (w, h, deep), 0.0)
        s = w / n
        for i in range(-1, n + 1):
            x0 = -w / 2 + i * s
            q = [(x0, -h / 2), (x0 + s / 2, -h / 2), (x0 + s / 2 + h * 0.6, h / 2), (x0 + h * 0.6, h / 2)]
            q = clip(q, -w / 2, w / 2)
            if len(q) > 2:
                self.front("paint", b, q, deep, deep * 0.5, 0)
        self.at = m
        return self

    def step(self, at, w, d, c=COAL):
        """A tread plate one climbs on, with its teeth."""
        x, y, z = at
        self.box("steel", c, at, (w, 0.03, d), 0.006)
        for i in range(max(2, round(d / 0.06))):
            self.box("steel", IRON, (x, y + 0.019, z - d / 2 + (i + 0.5) * d / max(2, round(d / 0.06))), (w * 0.92, 0.012, 0.014), 0.0)
        return self

    def both(self, f):
        """The same on the left (1) and on the right (-1)."""
        for s in (1, -1):
            f(s)
        return self

    def placed(self, m, f):
        was = self.at
        self.at = was @ m
        f()
        self.at = was
        return self


def clip(q, lo, hi):
    """Polygon between two vertical lines."""
    for lim, sign in ((lo, 1), (hi, -1)):
        out = []
        for i, b in enumerate(q):
            a = q[i - 1]
            A, B = (a[0] - lim) * sign, (b[0] - lim) * sign
            if (A < 0) != (B < 0):
                t = A / (A - B)
                out.append((lim, a[1] + (b[1] - a[1]) * t))
            if B >= 0:
                out.append(b)
        q = out
    return q


# --- From polygons to what the game reads ---------------------------------------------------
def solid(part, fine=0.42):
    """Triangles, normals that keep flat sheets flat, and how far each corner stands out."""
    bm = bmesh.new()
    face = bm.faces.layers.int.new("of")
    vs = [bm.verts.new(v) for v in part.v]
    for i, f in enumerate(part.f):
        try:
            bm.faces.new([vs[j] for j in f[0]])[face] = i
        except ValueError:
            pass
    # A large sheet gets points in its middle: light is only known at the points.
    if fine:
        # New faces have no normal yet: without this their margin is as wide as zero.
        bm.normal_update()
        # A narrow margin first, so that the shade of an edge stays near that edge.
        for f in [f for f in bm.faces if f.calc_area() > 0.03 and part.f[f[face]][1] != "glass"]:
            wide = min(0.04, 0.5 * f.calc_area() / f.calc_perimeter())
            bmesh.ops.inset_individual(bm, faces=[f], thickness=wide, use_even_offset=False)
            # In a corner rounder than the margin is wide, its points cross one another: they become one.
            bmesh.ops.remove_doubles(bm, verts=f.verts[:], dist=wide * 0.5)
        bmesh.ops.triangulate(bm, faces=bm.faces[:], ngon_method="BEAUTY")
        for _ in range(4):
            e = [e for e in bm.edges if e.calc_length() > fine and all(part.f[f[face]][1] != "glass" for f in e.link_faces)]
            if not e:
                break
            bmesh.ops.subdivide_edges(bm, edges=e, cuts=1)
            bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    me = bpy.data.meshes.new(part.name)
    src = [f[face] for f in bm.faces]
    bm.to_mesh(me)
    bm.free()
    me.calc_loop_triangles()
    n = len(me.vertices)
    co = np.array([tuple(v.co) for v in me.vertices], np.float64)
    tri = np.array([t.vertices[:] for t in me.loop_triangles], np.int64)
    of = np.array([src[t.polygon_index] for t in me.loop_triangles], np.int64)
    a, b, c = co[tri[:, 0]], co[tri[:, 1]], co[tri[:, 2]]
    cr = np.cross(b - a, c - a)
    area = np.linalg.norm(cr, axis=1)
    ok = area > 1e-10
    tri, of, cr, area = tri[ok], of[ok], cr[ok], area[ok]
    nor = cr / area[:, None]
    # Faces around each point: those that turn little share their light, the largest counting most.
    flat = tri.ravel()
    order = np.argsort(flat, kind="stable")
    cuts = np.flatnonzero(np.diff(flat[order])) + 1
    N = np.zeros((len(flat), 3))
    for c in np.split(order, cuts):
        f = c // 3
        q = (nor[f] @ nor[f].T > 0.58) @ cr[f]
        d = np.linalg.norm(q, axis=1)
        N[c] = np.where(d[:, None] > 1e-12, q / np.maximum(d, 1e-12)[:, None], nor[f])
    N = N.reshape(-1, 3, 3)
    # Edges that stick out lose their paint first.
    out = np.zeros(n)
    cnt = np.zeros(n)
    mean = np.zeros((n, 3))
    for k in range(3):
        np.add.at(mean, tri[:, k], cr)
    mean /= np.maximum(np.linalg.norm(mean, axis=1), 1e-9)[:, None]
    for k in range(3):
        p, q = tri[:, k], tri[:, (k + 1) % 3]
        d = co[p] - co[q]
        L = np.maximum(np.linalg.norm(d, axis=1), 1e-9)
        np.add.at(out, p, np.einsum("ij,ij->i", mean[p], d) / L)
        np.add.at(cnt, p, 1)
        np.add.at(out, q, -np.einsum("ij,ij->i", mean[q], d) / L)
        np.add.at(cnt, q, 1)
    out = np.clip(out / np.maximum(cnt, 1) * 1.6, 0, 1)
    return me, co, tri, of, N, out


def shade(obj, me, rays=160, far=0.7):
    """Light that reaches each corner, by Cycles: hollows are darker. One value per point of the mesh."""
    sc = bpy.context.scene
    a = me.color_attributes.new("ao", "FLOAT_COLOR", "POINT")
    me.color_attributes.active_color = a
    sc.world.light_settings.distance = far
    sc.cycles.samples = rays
    for o in bpy.context.selected_objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
    v = np.zeros(len(me.vertices) * 4, np.float32)
    a.data.foreach_get("color", v)
    v = np.clip(v.reshape(-1, 4)[:, 0].astype(np.float64), 0, 1)
    # A corner buried in another sheet sees nothing: it takes the light of its neighbours, or it would darken a whole panel.
    e = np.zeros(len(me.edges) * 2, np.int64)
    me.edges.foreach_get("vertices", e)
    a, b = e[::2], e[1::2]
    lost = v < 0.1
    for turn in range(8):
        n, s = np.zeros(len(v)), np.zeros(len(v))
        for i, j in ((a, b), (b, a)):
            w = ~lost[j]
            np.add.at(n, i, w)
            np.add.at(s, i, w * v[j])
        new = lost & (n > 0)
        v[new] = (s / np.maximum(n, 1))[new]
        if not new.any():
            break
        lost &= ~new
    return v


def ready():
    """An empty scene with Cycles on the graphics card."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.world = bpy.data.worlds.new("w")
    sc.render.engine = "CYCLES"
    try:
        p = bpy.context.preferences.addons["cycles"].preferences
        p.compute_device_type = "OPTIX"
        p.get_devices()
        for d in p.devices:
            d.use = d.type == "OPTIX"
        sc.cycles.device = "GPU"
    except Exception as e:  # noqa: BLE001
        print("on the processor:", e)


def srgb(c):
    return [int(c[i : i + 2], 16) for i in (1, 3, 5)]


def pack(parts, path, floor=1.3):
    """`floor`: height of the floor of the cab. One file per machine: a header in JSON, then the arrays it lists. Read by view/garage.ts."""
    pal, P, I, head = [], [], [], {}
    at = 0
    for part in parts:
        if part.name in ("cab", "panes", "chair", "helm", "joy"):
            part.base = floor
        me, co, tri, of, N, out = solid(part)
        obj = bpy.data.objects.new(part.name, me)
        bpy.context.collection.objects.link(obj)
        ao = shade(obj, me)
        bpy.data.objects.remove(obj)
        bpy.data.meshes.remove(me)
        half = max(np.abs(co).max(), 0.01)
        for f in part.f:
            if f[2] not in pal:
                pal.append(f[2])
        hue = np.array([pal.index(f[2]) for f in part.f])[of]
        kind = np.array([STUFF.index(f[1]) for f in part.f])[of]
        high = np.clip((co[:, 1] + part.base) / 3, 0, 1)
        # One row per corner; equal corners become one point.
        rows = np.concatenate([np.round(co[tri.ravel()] / half * 32767), np.round(N.reshape(-1, 3) * 32767),
                               np.round(np.stack([ao, out, high], 1)[tri.ravel()] * 255), np.repeat(hue, 3)[:, None]], 1).astype(np.int64)
        info = {"half": round(float(half), 5), "of": {}}
        for k in np.unique(kind):
            u, inv = np.unique(rows[np.repeat(kind == k, 3)], axis=0, return_inverse=True)
            info["of"][STUFF[k]] = [at, len(u), sum(map(len, I)), inv.size]
            P.append(u)
            I.append(inv.ravel())
            at += len(u)
        head[part.name] = info
    P, I = np.concatenate(P), np.concatenate(I)
    arrays, blob = {}, b""
    for name, t, a in (
        ("pos", "Int16Array", P[:, 0:3].astype(np.int16)),
        ("idx", "Uint16Array" if I.max() < 65536 else "Uint32Array", I.astype(np.uint16 if I.max() < 65536 else np.uint32)),
        ("nor", "Int16Array", P[:, 3:6].astype(np.int16)),
        ("wear", "Uint8Array", P[:, 6:9].astype(np.uint8)),
        ("hue", "Uint8Array", P[:, 9].astype(np.uint8)),
    ):
        b = a.tobytes()
        arrays[name] = [t, len(blob), a.size]
        blob += b + b"\0" * (-len(b) % 4)
    h = json.dumps({"parts": head, "palette": pal, "arrays": arrays}, separators=(",", ":")).encode()
    h += b" " * (-len(h) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<I", len(h)) + h + blob)
    print(f"{path}: {at} points, {len(I) // 3} triangles, {(len(h) + len(blob)) // 1024} KB")
