"""
The demo product catalogue (blender/config/catalogue.json) and the bottle builder shared by the
store and the prestige stand.

Every bottle is one object with five material slots:
    0 glass body   1 cork cap   2 black cap   3 liquid (product colour)   4 label (product colour)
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
        self._cycles = {}
        self._mats = {}

    # ---------------------------------------------------------------- materials

    def _mat(self, name, spec):
        if name not in self._mats:
            self._mats[name] = bpy.data.materials.get(name) or zb.make_material(name, spec)
        return self._mats[name]

    def materials_for(self, product):
        pal = self.data["palette"]
        liquid = [srgb_to_linear(v) for v in pal["liquids"][product["liquid"]]]
        label = [srgb_to_linear(v) for v in pal["labels"][product["label"]]]
        return [
            self._mat("Bottle_glass", {"color": [0.96, 0.97, 0.97], "roughness": 0.03, "transmission": 1.0}),
            self._mat("Bottle_cork", {"color": [0.42, 0.24, 0.11], "roughness": 0.8}),
            self._mat("Bottle_black_cap", {"color": [0.02, 0.02, 0.02], "roughness": 0.3}),
            self._mat(f"Liquid_{product['liquid']}", {"color": liquid, "roughness": 0.05, "transmission": 0.85}),
            self._mat(f"Label_{product['label']}", {"color": label, "roughness": 0.55}),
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
        match = [p for p in pool if p["shape"] == shape] or [p for p in self.data["products"] if p["shape"] == shape]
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
        bm = bmesh.new()
        add_bottle(bm, self.shapes[product["shape"]], base, scale=self.scale(zone), face=face)
        return zb.to_object(name, bm, self.materials_for(product), coll, {**self.props(product, zone), **(extra or {})})


# --------------------------------------------------------------------------- the bottle


def add_bottle(bm, shape, base, scale=1.0, face=0.0):
    """A bottle standing at `base` (x, y, z of its bottom), label facing local -Y rotated by `face`
    radians about Z. Shapes follow the bottles in the stand photo: square flasks, apothecary rounds,
    tall rectangles, decanters with glass stoppers, slim and big rounds."""
    bx, by, bz = base
    start = set(bm.verts)
    s = scale
    h = shape["h"] * s
    wall = 0.004 * s
    fill = shape.get("fill", 0.82)

    def tag(faces, idx):
        for f in faces:
            f.material_index = idx

    before = set(bm.faces)
    if shape["kind"] == "box":
        w, d = shape["w"] * s, shape["d"] * s
        bh = h * 0.8
        zb.add_box(bm, (w, d, bh), (bx, by, bz + bh / 2))
        neck_r = min(w, d) * 0.18
        zb.add_cylinder(bm, neck_r, h * 0.08, (bx, by, bz + bh + h * 0.04), segments=16)
        neck_top = bz + bh + h * 0.08
        tag(set(bm.faces) - before, 0)
        before = set(bm.faces)
        lh = bh * fill - wall
        zb.add_box(bm, (w - 2 * wall, d - 2 * wall, lh), (bx, by, bz + wall + lh / 2))
        tag(set(bm.faces) - before, 3)
        before = set(bm.faces)
        zb.add_box(bm, (w * 0.78, 0.0015, bh * 0.42), (bx, by - d / 2 - 0.0008, bz + bh * 0.42))
        tag(set(bm.faces) - before, 4)
    else:
        r = shape["r"] * s
        sh = h * shape["shoulder"]
        nr = r * 0.32
        prof = [(r * 0.92, 0), (r, 0.01 * s), (r, sh), (r * 0.8, sh + h * 0.05), (nr * 1.3, sh + h * 0.1), (nr, sh + h * 0.12), (nr, h * 0.88)]
        zb.lathe(bm, prof, segments=28, center=(bx, by, bz))
        neck_r = nr
        neck_top = bz + h * 0.88
        tag(set(bm.faces) - before, 0)
        before = set(bm.faces)
        ri = r - wall
        lh = sh * fill
        zb.lathe(bm, [(ri * 0.95, wall), (ri, wall + 0.004 * s), (ri, lh)], segments=28, center=(bx, by, bz))
        tag(set(bm.faces) - before, 3)
        before = set(bm.faces)
        # Label: a curved band round the front of the body.
        z0, z1 = bz + sh * 0.22, bz + sh * 0.68
        rl = r + 0.0008
        arc = [math.radians(-55 + 110 * i / 12) for i in range(13)]
        lo = [bm.verts.new((bx + math.sin(a) * rl, by - math.cos(a) * rl, z0)) for a in arc]
        hi = [bm.verts.new((bx + math.sin(a) * rl, by - math.cos(a) * rl, z1)) for a in arc]
        for i in range(12):
            bm.faces.new((lo[i], lo[i + 1], hi[i + 1], hi[i]))
        tag(set(bm.faces) - before, 4)

    before = set(bm.faces)
    cap = shape.get("cap", "black")
    cap_h = h * 0.11
    cap_r = neck_r * (1.25 if cap == "cork" else 1.45)
    if cap == "glass":
        zb.add_sphere(bm, neck_r * 1.6, (bx, by, neck_top + neck_r * 1.2), u=16, v=8)
    else:
        zb.add_cylinder(bm, cap_r, cap_h, (bx, by, neck_top + cap_h / 2), segments=16)
    tag(set(bm.faces) - before, {"cork": 1, "black": 2, "glass": 0}[cap])

    if face:
        verts = [v for v in bm.verts if v not in start]
        bmesh.ops.rotate(bm, cent=(bx, by, bz), matrix=Matrix.Rotation(face, 3, "Z"), verts=verts)


def face_towards(nx, ny):
    """Rotation (radians about Z) that turns a bottle's label from -Y to face direction (nx, ny)."""
    return math.atan2(nx, -ny)
