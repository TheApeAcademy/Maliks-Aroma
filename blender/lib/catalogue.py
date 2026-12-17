"""
The demo product catalogue (blender/config/catalogue.json) and the bottle builder shared by the
store and the prestige stand.

Every bottle is one object with five material slots:
    0 glass   1 cap   2 accent metal (collars)   3 liquid   4 label
Each product has its own bottle design in catalogue.json ("bottle"): a cross-section, a silhouette,
a glass, a cap and a label, so no two products on the shelves look alike.
and carries its product in custom properties (glTF extras), so the web app can show the name,
collection and notes when a visitor picks it up.
"""

import itertools
import json
import math
from pathlib import Path

import bpy  # noqa: F401  (must be imported before bmesh/mathutils for the pip bpy module)
import bmesh
from mathutils import Matrix, Vector

import zb


def srgb_to_linear(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


class Catalogue:
    def __init__(self, path, shapes):
        self.data = json.loads(Path(path).read_text())
        self.shapes = shapes
        self.products = {p["id"]: p for p in self.data["products"]}
        self.index = {p["id"]: i for i, p in enumerate(self.data["products"])}
        self.atlas = Path(path).resolve().parents[1] / "textures" / "labels.png"
        self._cycles = {}
        self._mats = {}
        self._meshes = {}

    # ---------------------------------------------------------------- materials

    def _mat(self, name, spec):
        if name not in self._mats:
            self._mats[name] = bpy.data.materials.get(name) or zb.make_material(name, spec)
        return self._mats[name]

    def _spec(self, table, key):
        spec = dict(self.data["palette"][table][key])
        spec["color"] = [srgb_to_linear(v) for v in spec["color"]]
        return spec

    def materials_for(self, product):
        pal = self.data["palette"]
        b = product["bottle"]
        liquid = [srgb_to_linear(v) for v in pal["liquids"][product["liquid"]]]
        lc = b["label_color"]
        if lc in pal["labels"]:
            label = {"color": [srgb_to_linear(v) for v in pal["labels"][lc]], "roughness": 0.6}
        else:  # metallic plate colours come from the cap metals
            label = self._spec("caps", lc)
        if b["label"] == "gold_plate" and lc in ("gold", "rose_gold", "silver"):
            label = self._spec("caps", lc)
        label_name = f"Label_{b['label']}_{lc}"
        if b["label"] == "paper":  # printed label from the atlas (blender/tools/make_labels.py)
            label, label_name = {"color": [1, 1, 1], "roughness": 0.6, "image": self.atlas}, "Label_printed"
        return [
            self._mat(f"Glass_{b['glass']}", self._spec("glass", b["glass"])),
            self._mat(f"Cap_{b['cap_material']}", self._spec("caps", b["cap_material"])),
            self._mat("Accent_gold", self._spec("caps", "gold")),
            self._mat(f"Liquid_{product['liquid']}", {"color": liquid, "roughness": 0.04, "transmission": 0.9}),
            self._mat(label_name, label),
        ]

    # ---------------------------------------------------------------- assignment

    def next_product(self, zone):
        """Products for a zone, cycling through its list (the discovery set cycles the whole range)."""
        if zone not in self._cycles:
            ids = self.data["zones"][zone]["products"]
            if ids == "all":
                ids = [p["id"] for p in self.data["products"] if p["collection"] != "discovery"]
            self._cycles[zone] = itertools.cycle(ids)
        return self.products[next(self._cycles[zone])]

    def product_for_shape(self, zone, shape):
        """A product from the zone in the given bottle shape (the stand keeps the photo's shapes)."""
        ids = self.data["zones"][zone]["products"]
        pool = [self.products[i] for i in (ids if ids != "all" else self.products)]
        match = [p for p in pool if p["bottle"].get("family") == shape] or [p for p in self.data["products"] if p["bottle"].get("family") == shape]
        key = (zone, shape)
        if key not in self._cycles:
            self._cycles[key] = itertools.cycle(match)
        return next(self._cycles[key])

    def scale(self, zone):
        return self.data["zones"][zone].get("scale", 1.0)

    def props(self, product, zone):
        col = self.data["collections"][product["collection"]]
        n = product["notes"]
        return {
            "zb_type": "product-slot", "zone": zone, "product_id": product["id"], "product_name": product["name"],
            "collection": col["name"], "size_ml": product["size_ml"],
            "notes_top": n["top"], "notes_heart": n["heart"], "notes_base": n["base"], "demo_product": True,
        }

    def place(self, name, zone, base, coll, face=0.0, extra=None, product=None):
        product = product or self.next_product(zone)
        style = dict(product["bottle"])
        fam = self.shapes.get(style.get("family", ""))
        if zone == "prestige-stand" and fam:  # the stand keeps the photo's bottle sizes
            if fam["kind"] == "box":
                style["w"], style["d"] = fam["w"], fam["d"]
            else:
                aspect = style["d"] / style["w"]
                style["w"], style["d"] = 2 * fam["r"], 2 * fam["r"] * aspect
            style["h"] = fam["h"]
        i = self.index[product["id"]]
        cols, rows = 8, 5
        u0, v1 = (i % cols) / cols, 1 - (i // cols) / rows
        style["label_uv"] = (u0 + 0.004, v1 - 1 / rows + 0.004, u0 + 1 / cols - 0.004, v1 - 0.004)
        # One mesh per design, built at the origin; every slot is an object placed and turned onto it.
        # The export then stores each design once, and the browser can draw all copies of it together.
        props = {**self.props(product, zone), **(extra or {})}
        key = (product["id"], zone == "prestige-stand" and bool(fam), self.scale(zone))
        mesh = self._meshes.get(key)
        if mesh is None:
            bm = bmesh.new()
            add_bottle(bm, style, (0.0, 0.0, 0.0), scale=self.scale(zone))
            obj = zb.to_object(name, bm, self.materials_for(product), coll, props)
            obj.data.name = f"Bottle_{product['id']}{'_stand' if key[1] else ''}"
            self._meshes[key] = obj.data
        else:
            obj = bpy.data.objects.new(name, mesh)
            coll.objects.link(obj)
            for k, v in props.items():
                obj[k] = v
        obj.location = base
        obj.rotation_euler = (0.0, 0.0, face)
        return obj


# --------------------------------------------------------------------------- the bottle

# Silhouettes: (t, s) with t up the body (0 base, 1 top of shoulder) and s the section scale.
# Every profile ends at s = 0.3, where the body meets a round neck.
PROFILES = {
    "column":        [(0, .95), (.02, 1), (.86, 1), (.93, .86), (.97, .6), (1, .3)],
    "flat_shoulder": [(0, .96), (.015, 1), (.95, 1), (.975, .97), (.99, .7), (1, .3)],
    "apothecary":    [(0, .95), (.02, 1), (.66, 1), (.76, .93), (.86, .7), (.94, .45), (1, .3)],
    "sphere":        [(0, .55), (.03, .76), (.12, .9), (.3, .99), (.45, 1), (.62, .96), (.78, .82), (.9, .58), (1, .3)],
    "teardrop":      [(0, .8), (.03, .93), (.18, 1), (.38, .97), (.6, .8), (.8, .54), (.93, .37), (1, .3)],
    "decanter":      [(0, .93), (.02, 1), (.42, 1), (.55, .93), (.68, .7), (.82, .45), (1, .3)],
    "taper_up":      [(0, .76), (.02, .8), (.88, 1), (.94, .88), (.98, .6), (1, .3)],
    "taper_down":    [(0, .96), (.02, 1), (.86, .8), (.93, .66), (.97, .48), (1, .3)],
    "waisted":       [(0, .95), (.02, 1), (.28, .95), (.5, .8), (.72, .95), (.86, 1), (.93, .82), (.98, .55), (1, .3)],
}
NECK = {"decanter": .1, "teardrop": .08}

# Caps: (height as a fraction of the bottle, width as a fraction of the narrow side, section, faceted, collar)
CAPS = {
    "cork":          (.1, None, "round", False, False),
    "wood_ball":     (.17, .56, "round", False, True),
    "wood_block":    (.15, .62, "square", False, True),
    "crystal_facet": (.22, .78, "oct", True, False),
    "gold_dome":     (.1, .5, "round", False, False),
    "gold_disc":     (.07, .72, "round", False, False),
    "obelisk":       (.27, .46, "square", True, True),
    "black_cube":    (.14, .56, "square", False, True),
    "tall_cylinder": (.21, .4, "round", False, True),
    "pebble":        (.1, .7, "oval", False, False),
}


def unit_section(kind, phi):
    """A point on a cross-section of half-width 1 at angle phi (front of the bottle is phi = -pi/2)."""
    c, s = math.cos(phi), math.sin(phi)
    if kind in ("round", "oval"):
        return c, s
    if kind in ("square", "rect"):  # rounded rectangle (superellipse)
        n = 9.0
        return math.copysign(abs(c) ** (2 / n), c), math.copysign(abs(s) ** (2 / n), s)
    if kind in ("hex", "oct"):  # flat face to the front
        k = 6 if kind == "hex" else 8
        seg = 2 * math.pi / k
        a = (phi + math.pi / 2 + seg / 2) % seg - seg / 2
        r = 1 / math.cos(a)
        return r * c, r * s
    if kind == "ribbed":
        r = 1 - 0.045 * (0.5 - 0.5 * math.cos(12 * (phi + math.pi / 2)))
        return r * c, r * s
    raise ValueError(kind)


def smoothstep(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def interp(points, t):
    for (t0, s0), (t1, s1) in zip(points, points[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0) if t1 > t0 else 0
            u = 0.5 - 0.5 * math.cos(math.pi * u)  # ease, so the silhouette has no kinks
            return s0 + (s1 - s0) * u
    return points[-1][1]


class Body:
    """The lofted body: section(phi) * profile(t), easing into a round neck at the shoulder."""

    def __init__(self, section, profile, w, d, hb, base):
        self.section, self.profile = section, PROFILES[profile]
        self.hx, self.hy, self.R = w / 2, d / 2, min(w, d) / 2
        self.hb, self.base = hb, base

    def point(self, phi, t, inset=0.0, lift=0.0):
        s = interp(self.profile, t)
        rho = smoothstep((0.92 - s) / 0.55)
        ux, uy = unit_section(self.section, phi)
        x = s * ((1 - rho) * ux * self.hx + rho * math.cos(phi) * self.R)
        y = s * ((1 - rho) * uy * self.hy + rho * math.sin(phi) * self.R)
        n = math.hypot(x, y) or 1.0
        k = (n - inset + lift) / n
        bx, by, bz = self.base
        return (bx + x * k, by + y * k, bz + t * self.hb)

    def shoulder(self):
        """The last t at which the body is still near full width."""
        ts = [t for t, s in self.profile if s >= 0.9]
        return max(ts) if ts else 0.5


def rings_between(bm, rings, close_bottom=False, close_top=False, smooth=True, mat=0, wrap=True):
    faces = []
    for a, b in zip(rings, rings[1:]):
        n = len(a)
        for i in range(n if wrap else n - 1):
            j = (i + 1) % n
            faces.append(bm.faces.new((a[i], a[j], b[j], b[i])))
    if close_bottom:
        faces.append(bm.faces.new(list(reversed(rings[0]))))
    if close_top:
        faces.append(bm.faces.new(rings[-1]))
    for f in faces:
        f.smooth = smooth
        f.material_index = mat
    return faces


def ring(bm, center, r, z, n, section="round", rx=None, ry=None, phase=-math.pi / 2):
    cx, cy = center
    rx, ry = rx or r, ry or r
    out = []
    for i in range(n):
        phi = phase + 2 * math.pi * i / n
        ux, uy = unit_section(section, phi)
        out.append(bm.verts.new((cx + ux * rx, cy + uy * ry, z)))
    return out


def add_bottle(bm, style, base, scale=1.0, face=0.0):
    """A bottle standing at `base` with its label facing local -Y, then turned by `face` about Z."""
    bx, by, bz = base
    start = set(bm.verts)
    s = scale
    w, d, h = style["w"] * s, style["d"] * s, style["h"] * s
    section, profile = style["section"], style["profile"]
    cap = style["cap"]
    cap_hf, cap_wf, cap_sec, cap_facet, collar = CAPS[cap]
    cap_h = h * cap_hf
    hn = h * NECK.get(profile, .055)
    hb = h - hn - cap_h * (0.35 if cap == "cork" else 0.85)
    nr = 0.3 * min(w, d) / 2
    N = 32 if s > 0.5 else 20  # segments round; enough for a bottle seen from a step away
    faceted = section in ("hex", "oct")

    # Glass body.
    body = Body(section, profile, w, d, hb, base)
    ts = sorted(set([t for t, _ in body.profile] + [i / 12 for i in range(13)]))
    rings = [[bm.verts.new(body.point(-math.pi / 2 + 2 * math.pi * i / N, t)) for i in range(N)] for t in ts]
    rings_between(bm, rings, close_bottom=True, smooth=not faceted, mat=0)
    # Neck and lip, continuing from the shoulder ring.
    zt = bz + hb
    neck = [ring(bm, (bx, by), nr, zt + hn * f, N) for f in (0.0, 0.75)]
    lip = [ring(bm, (bx, by), nr * 1.18, zt + hn * f, N) for f in (0.78, 1.0)]
    top = [ring(bm, (bx, by), nr * 0.8, zt + hn, N)]
    rings_between(bm, [rings[-1]] + neck + lip + top, close_top=True, mat=0)
    neck_top = zt + hn

    # Liquid: an inset copy of the body up to the fill line, over a thick glass base.
    if style["glass"] != "black":
        wall = 0.0035 * s
        t0 = 0.055
        t1 = body.shoulder() * 0.86 if profile not in ("sphere", "teardrop") else 0.62
        lts = [t for t in ts if t0 < t < t1]
        lts = [t0] + lts + [t1]
        lr = [[bm.verts.new(body.point(-math.pi / 2 + 2 * math.pi * i / N, t, inset=wall)) for i in range(N)] for t in lts]
        rings_between(bm, lr, close_bottom=True, close_top=True, smooth=not faceted, mat=3)

    # Label, conformed to the front of the body.
    lab = style["label"]
    tsh = body.shoulder()
    if lab in ("paper", "gold_plate"):
        half_w = (0.33 if lab == "paper" else 0.2) * w
        t_lo, t_hi = ((0.2, 0.62) if lab == "paper" else (0.36, 0.52))
        t_lo, t_hi = t_lo * tsh + 0.03, t_hi * tsh + 0.03
        lo, hi = 0.0, math.pi / 2  # half angle whose point sits half_w to the side of the front
        for _ in range(30):
            mid = (lo + hi) / 2
            x, _, _ = body.point(-math.pi / 2 + mid, (t_lo + t_hi) / 2)
            lo, hi = (mid, hi) if x - bx < half_w else (lo, mid)
        a = (lo + hi) / 2
        cols = 10
        rows = [[bm.verts.new(body.point(-math.pi / 2 - a + 2 * a * j / cols, t_lo + (t_hi - t_lo) * k / 4, lift=0.0007 * s))
                 for j in range(cols + 1)] for k in range(5)]
        faces = rings_between(bm, rows, smooth=not faceted, mat=4, wrap=False)
        if lab == "paper" and style.get("label_uv"):
            u0, v0, u1, v1 = style["label_uv"]
            uv = bm.loops.layers.uv.verify()
            grid = {}
            for k, row in enumerate(rows):  # u by arc length, so print is not stretched on flat faces
                acc = [0.0]
                for va, vb in zip(row, row[1:]):
                    acc.append(acc[-1] + (vb.co - va.co).length)
                for j, v in enumerate(row):
                    grid[v] = (acc[j] / acc[-1], k / 4)
            for f in faces:
                for loop in f.loops:
                    fu, fv = grid[loop.vert]
                    loop[uv].uv = (u0 + (u1 - u0) * fu, v0 + (v1 - v0) * fv)
    elif lab == "band":
        t_lo, t_hi = 0.5 * tsh, 0.57 * tsh
        rows = [[bm.verts.new(body.point(-math.pi / 2 + 2 * math.pi * i / N, t, lift=0.0009 * s)) for i in range(N)] for t in (t_lo, t_hi)]
        rings_between(bm, rows, smooth=not faceted, mat=4)

    # Collar: a thin metal ring at the neck under the cap.
    if collar:
        cz = neck_top - hn * 0.35
        rings_between(bm, [ring(bm, (bx, by), nr * 1.32, cz + dz, N) for dz in (0, h * 0.018)], close_bottom=True, close_top=True, mat=2)

    # Cap.
    cw = (cap_wf or 0) * min(w, d) / 2  # cap half width
    z0 = neck_top - (cap_h * 0.35 if cap == "cork" else hn * 0.15)
    cn = 8 if cap_sec == "oct" else (4 if cap == "obelisk" else N)
    phase = -math.pi / 2 if cap != "obelisk" else -math.pi / 4
    sec = {"oct": "round", "square": "square", "oval": "round"}.get(cap_sec, "round")
    if cap == "obelisk":
        sec = "round"
    prof = {
        "cork": [(nr * 1.02, 0), (nr * 1.08, 1)],
        "wood_ball": [(nr * .9, 0), (cw * .55, .06), (cw * .9, .22), (cw, .5), (cw * .9, .78), (cw * .55, .94), (cw * .12, 1)],
        "wood_block": [(cw * .97, 0), (cw, .05), (cw, .95), (cw * .97, 1)],
        "crystal_facet": [(nr * .9, 0), (nr * .9, .12), (cw * .55, .26), (cw, .5), (cw * .92, .78), (cw * .5, .97), (cw * .2, 1)],
        "gold_dome": [(cw * .96, 0), (cw, .1), (cw, .4), (cw * .8, .8), (cw * .45, .97), (cw * .1, 1)],
        "gold_disc": [(nr * 1.2, 0), (nr * 1.2, .35), (cw, .42), (cw, .9), (cw * .94, 1)],
        "obelisk": [(cw * 1.0, 0), (cw * .95, .12), (cw * .62, .85), (cw * .05, 1)],
        "black_cube": [(cw * .97, 0), (cw, .04), (cw, .96), (cw * .97, 1)],
        "tall_cylinder": [(cw * .98, 0), (cw, .03), (cw, .97), (cw * .96, 1)],
        "pebble": [(cw * .6, 0), (cw * .92, .25), (cw, .5), (cw * .9, .78), (cw * .55, .96), (cw * .1, 1)],
    }[cap]
    sq = 1.0 if cap not in ("obelisk",) else 1.0
    crings = []
    for r, f in prof:
        if cap == "obelisk":
            crings.append(ring(bm, (bx, by), r * math.sqrt(2) * sq, z0 + cap_h * f, 4, phase=phase))
        elif cap == "pebble":
            crings.append(ring(bm, (bx, by), r, z0 + cap_h * f, cn, rx=r, ry=r * 0.7))
        else:
            crings.append(ring(bm, (bx, by), r, z0 + cap_h * f, cn, section=sec, phase=phase))
    rings_between(bm, crings, close_bottom=True, close_top=True, smooth=not cap_facet, mat=1)

    if face:
        verts = [v for v in bm.verts if v not in start]
        bmesh.ops.rotate(bm, cent=(bx, by, bz), matrix=Matrix.Rotation(face, 3, "Z"), verts=verts)


def face_towards(nx, ny):
    """Rotation (radians about Z) that turns a bottle's label from -Y to face direction (nx, ny)."""
    return math.atan2(nx, -ny)
