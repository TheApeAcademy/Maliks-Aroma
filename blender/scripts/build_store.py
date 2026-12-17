"""
Malik's Aroma: boutique interior builder, blockout stage.

    blender -b -P blender/scripts/build_store.py -- --out build/store.raw.glb --render build/store_preview.png

Builds the whole shop from blender/config/store.json: floor with the burgundy marble rivers,
walls with arched alcoves, the backlit feature arch with the sign, the lacquered wave,
the fluted arch, the signature-trio column with its three round niches, the reception counter
with glass case and vase, the right-hand glass counter, the tray-and-dome ceiling with coves,
downlights, globe pendants, the glazed entrance, and placeholder bottles in every display.

With --render it also builds the prestige stand into the scene (from stand.json) and renders
the view the reference image was taken from, for side-by-side comparison.
"""

import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "lib"))
sys.path.insert(0, str(HERE))

import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import catalogue  # noqa: E402
import zb  # noqa: E402

ROOT = HERE.parent.parent
COL = {"zb_collider": True}
SIMPLE_BOTTLE = {"kind": "round", "r": 0.035, "h": 0.16, "shoulder": 0.72, "cap": "black"}
SIMPLE_BOX_BOTTLE = {"kind": "box", "w": 0.065, "d": 0.045, "h": 0.15, "cap": "black"}


def face_down(bm):
    """Point every face of a ceiling piece down into the room. The bake lights a face on its normal's
    side only, so an upward-facing ceiling bakes its hidden top (dark) instead of the side we see."""
    bm.normal_update()
    for f in bm.faces:
        if f.normal.z > 0:
            f.normal_flip()


def m_or(mats, name, fallback="branch"):
    return mats.get(name) or mats[fallback]


class Store:
    def __init__(self, cfg):
        self.cfg = cfg
        r = cfg["room"]
        self.W, self.D, self.H = r["width"], r["depth"], r["ceiling"]
        self.mats = zb.make_materials(cfg["materials"], "Store")
        self.shell = zb.collection("Shell")
        self.fixtures = zb.collection("Fixtures")
        self.lighting = zb.collection("LightFixtures")
        self.products = zb.collection("Products")
        self.slot_count = 0
        stand_shapes = zb.load_config(ROOT / "blender/config/stand.json")["bottles"]["shapes"]
        self.cat = catalogue.Catalogue(ROOT / "blender/config/catalogue.json", stand_shapes)
        hw, hd = self.W / 2, self.D / 2
        # Inner wall faces, as wall-local frames: u runs along the wall, normal points into the room.
        self.walls = {
            "west": {"origin": (-hw, 0.0), "u_dir": (0.0, 1.0), "normal": (1.0, 0.0)},
            "east": {"origin": (hw, 0.0), "u_dir": (0.0, -1.0), "normal": (-1.0, 0.0)},
            "north": {"origin": (0.0, hd), "u_dir": (1.0, 0.0), "normal": (0.0, -1.0)},
        }

    def wall_at(self, name, u_center):
        """Wall frame re-centred at a position along the wall (u measured in world X or Y)."""
        w = dict(self.walls[name])
        ox, oy = w["origin"]
        ux, uy = w["u_dir"]
        if name == "north":
            w["origin"] = (u_center, oy)
        else:
            w["origin"] = (ox, u_center)
        return w

    # ----------------------------------------------------------------- products

    def bottle(self, name, shape, pos, zone, extra=None, face=0.0):
        """One product bottle; the catalogue picks the product (and so the bottle shape) for the zone."""
        self.slot_count += 1
        return self.cat.place(name, zone, pos, self.products, face=face, extra=extra)

    def bottle_row(self, zone, start, direction, length, z, spacing=0.17, shape=None, prefix=None, face=None):
        n = max(1, int(length // spacing))
        pad = (length - (n - 1) * spacing) / 2
        if face is None:  # labels face out of the wall the row runs along
            face = catalogue.face_towards(direction[1], -direction[0])
        for i in range(n):
            d = pad + i * spacing
            p = (start[0] + direction[0] * d, start[1] + direction[1] * d, z)
            self.bottle(f"Product_{prefix or zone}_{z:.2f}_{i + 1:02d}", shape, p, zone, {"slot_index": i + 1}, face=face)

    # ----------------------------------------------------------------- shell

    def floor(self):
        m, W, D = self.mats, self.W, self.D
        zb.box("Floor", (W + 1.2, D, 0.05), (0, 0, -0.025), m["travertine_floor"], self.shell, {"zb_walkable": True})
        for river in self.cfg["floor_rivers"]:
            pts = river["points"]
            spline = zb.catmull_rom([p[:2] for p in pts], 16)
            widths = zb.resample([p[2] for p in pts], len(spline))
            bm = bmesh.new()
            zb.ribbon(bm, spline, widths, 0.002)
            zb.to_object(f"FloorRiver_{river['id']}", bm, m["burgundy_marble"], self.shell, {"zb_walkable": True})

    def fluted_face(self, bm, wall, u0, u1, v0, top_fn, w, holes=(), flute_w=0.045, depth=0.02):
        """Vertical flutes over a wall-local panel from u0 to u1, bottom v0, top given by top_fn(u),
        standing proud of the plane w, skipping elliptical holes (uc, vc, ru, rv)."""
        n = max(1, int((u1 - u0) // flute_w))
        fw = (u1 - u0) / n
        for k in range(n):
            uc = u0 + (k + 0.5) * fw
            top = top_fn(uc)
            spans, v = [], v0
            for hu, hv, ru, rv in sorted(holes, key=lambda h: h[1]):
                if abs(uc - hu) < ru:
                    dv = rv * math.sqrt(max(1 - ((uc - hu) / ru) ** 2, 0))
                    spans.append((v, hv - dv))
                    v = hv + dv
            spans.append((v, top))
            for a, b in spans:
                if b - a > 0.02:
                    ox, oy, _ = zb.place_on_wall(u0 + k * fw, 0, wall, w)
                    zb.flutes(bm, fw, b - a, fw, depth, (ox, oy), wall["u_dir"], wall["normal"], z0=a)

    def walls_and_alcoves(self):
        m, W, D, H = self.mats, self.W, self.D, self.H
        st = self.cfg["room"]["side_wall_thickness"]
        west = zb.box("Wall_West", (st, D, H), (-W / 2 - st / 2, 0, H / 2), m["travertine"], self.shell, COL)
        east = zb.box("Wall_East", (st, D, H), (W / 2 + st / 2, 0, H / 2), m["travertine"], self.shell, COL)
        cutters = {"west": [], "east": []}
        reveal = {"burgundy_fluted": m["burgundy"], "travertine_lit": m["travertine"], "bronze_lit": m["bronze_dark"]}

        for a in self.cfg["side_alcoves"]:
            wall = self.wall_at(a["wall"], a["center_y"])
            aid, hw, dep = a["id"], a["width"] / 2, a["depth"]
            bottom = a.get("bottom", 0.0)
            spring = a["height"] - hw

            def arch_half(u, inset=0.0, hw=hw, spring=spring):
                """Height of the (semicircular-headed) arch opening at wall-local u, less an inset."""
                return spring + math.sqrt(max(hw * hw - u * u, 0.0)) - inset

            outline = [(u, v + bottom) for u, v in zb.arch_outline(a["width"], spring - bottom, a["height"] - bottom)]
            bm = bmesh.new()
            zb.prism_on_wall(bm, outline, wall, 0.02, -dep)
            cutters[a["wall"]].append(zb.to_object(f"cut_{aid}", bm, reveal[a["interior"]], self.shell))

            if a.get("porthole"):
                # Fluted burgundy back panel with a tall backlit oval opening and dark lacquer shelves.
                ph = a["porthole"]
                ow, oh, oz = ph["width"], ph["height"], ph["center_z"]
                bm = bmesh.new()
                zb.prism_on_wall(bm, zb.ellipse_outline(ow, oh, oz), wall, -dep + 0.01, -dep - ph["depth"])
                cutters[a["wall"]].append(zb.to_object(f"cut_{aid}_oval", bm, m["travertine"], self.shell))
                bm = bmesh.new()
                zb.prism_on_wall(bm, zb.ellipse_outline(ow, oh, oz), wall, -dep - ph["depth"] + 0.004, -dep - ph["depth"] + 0.012)
                # Backlit cream panel, as in the reference: the oval reads as a bright window in the flutes.
                zb.to_object(f"Glow_{aid}", bm, m_or(m, "glow_cream", "glow_gold"), self.lighting)
                bm = bmesh.new()
                ring = zb.ellipse_outline(ow, oh, oz)
                zb.tube_on_wall(bm, ring + [ring[0]], wall, 0, 0.035, -dep - 0.005, -dep + 0.02)
                zb.to_object(f"Trim_{aid}_oval", bm, m["bronze"], self.fixtures)
                bm = bmesh.new()
                self.fluted_face(bm, wall, -hw + 0.005, hw - 0.005, 0.0, lambda u: arch_half(u, 0.01), -dep,
                                 holes=[(0.0, oz, ow / 2 + 0.035, oh / 2 + 0.035)], flute_w=0.05, depth=0.018)
                zb.to_object(f"Flutes_{aid}", bm, m["burgundy"], self.fixtures)
                shelf_d = ph["depth"] - 0.01
                w_mid = -dep - ph["depth"] / 2
                shelf_w = lambda z: 2 * (ow / 2) * math.sqrt(max(1 - ((z - oz) / (oh / 2)) ** 2, 0)) - 0.02  # noqa: E731
                shelf_mat = m["lacquer"]
            else:
                # Lit back panel, shelves clipped to the arch.
                bm = bmesh.new()
                inner = [(u, v + bottom) for u, v in zb.arch_outline(a["width"] - 0.004, spring - bottom, a["height"] - bottom - 0.002)]
                zb.prism_on_wall(bm, inner, wall, -dep + 0.004, -dep + 0.012)
                zb.to_object(f"Glow_{aid}", bm, m["glow_gold"], self.lighting)
                shelf_d = dep - 0.03
                w_mid = -dep / 2 - 0.005
                shelf_w = lambda z, hw=hw, spring=spring, h=a["height"]: (  # noqa: E731
                    2 * hw - 0.02 if z <= spring else 2 * hw * math.sqrt(max(1 - ((z - spring) / (h - spring)) ** 2, 0)) - 0.06)
                shelf_mat = m["shelf_white"] if a["interior"] == "bronze_lit" else m["lacquer"]
                if bottom > 0:
                    cx, cy, _ = zb.place_on_wall(0, bottom, wall, -dep / 2)
                    along = a["wall"] == "north"
                    size = (a["width"], dep, 0.04) if along else (dep, a["width"], 0.04)
                    zb.box(f"Sill_{aid}", size, (cx, cy, bottom + 0.02), m["travertine"], self.fixtures)

            n = a["shelves"]
            along_x = a["wall"] == "north"
            ux, uy = wall["u_dir"]
            for k in range(n):
                z = a["shelf_from"] + (a["shelf_to"] - a["shelf_from"]) * k / max(n - 1, 1)
                sw = shelf_w(z)
                if sw < 0.2:
                    continue
                thick = 0.045 if shelf_mat is m["shelf_white"] else 0.025
                cx, cy, _ = zb.place_on_wall(0, z, wall, w_mid)
                size = (sw, shelf_d, thick) if along_x else (shelf_d, sw, thick)
                zb.box(f"Shelf_{aid}_{k + 1}", size, (cx, cy, z - thick / 2), shelf_mat, self.fixtures)
                if a.get("shelf_led"):
                    lx, ly, _ = zb.place_on_wall(0, z, wall, w_mid + shelf_d / 2 - 0.02)
                    lsize = (sw - 0.04, 0.012, 0.006) if along_x else (0.012, sw - 0.04, 0.006)
                    zb.box(f"ShelfLED_{aid}_{k + 1}", lsize, (lx, ly, z - thick - 0.003), m["glow_warm"], self.lighting)
                sx, sy, _ = zb.place_on_wall(-sw / 2 + 0.03, z, wall, w_mid)
                self.bottle_row(aid, (sx, sy), (ux, uy), sw - 0.06, z, prefix=f"{aid}_s{k + 1}")

            fr = a.get("frame")
            if fr:
                bm = bmesh.new()
                fw_ = fr["width"]
                path = [(u, v + bottom) for u, v in zb.arch_curve(a["width"] + fw_, spring - bottom, a["height"] - bottom + fw_ / 2)]
                zb.tube_on_wall(bm, path, wall, 0, fw_, -0.01, fr["proud"])
                zb.to_object(f"Frame_{aid}", bm, m[fr["material"]], self.fixtures)

        zb.boolean_difference(west, cutters["west"])
        zb.boolean_difference(east, cutters["east"])

    def feature_wall(self):
        m, W, D, H = self.mats, self.W, self.D, self.H
        f = self.cfg["feature_wall"]
        bt = self.cfg["room"]["back_wall_thickness"]
        back = zb.box("Wall_North", (W + 1.0, bt, H), (0, D / 2 + bt / 2, H / 2), m["travertine"], self.shell, COL)
        cutters = []

        # Backlit arch: a shallow recess with a glowing reveal.
        arch = f["arch"]
        wall = self.wall_at("north", arch["center_x"])
        bm = bmesh.new()
        zb.prism_on_wall(bm, zb.arch_outline(arch["width"], arch["spring"], arch["height"]), wall, 0.02, -arch["recess"])
        cutters.append(zb.to_object("cut_arch", bm, m["travertine"], self.shell))
        bm = bmesh.new()
        zb.tube_on_wall(bm, zb.arch_curve(arch["width"] - 0.05, arch["spring"], arch["height"] - 0.025), wall, 0, 0.035,
                        -arch["recess"] + 0.002, -arch["recess"] + 0.012)
        zb.to_object("Glow_FeatureArch", bm, m["glow_warm"], self.lighting)

        # Sign: two centred lines in a classical serif, laid out like the reference lettering.
        s = f["sign"]
        font = ROOT / s["font"]
        for i, line in enumerate(s["lines"]):
            t = zb.text_mesh(f"Sign_{line['text'].replace(chr(39), '')}", line["text"], 0.2, s["depth"], m[s.get("material", "bronze")],
                             self.fixtures, font=font, cap_height=line["cap_height"], width=line.get("width"), spacing=line.get("spacing", 1.0))
            t.rotation_euler = (math.radians(90), 0, 0)
            t.location = (s["center_x"], D / 2 + arch["recess"] - s["depth"] / 2, line["z"])
            t["zb_type"] = "sign"

        # Lacquered wave headboard with a rounded, pillowy front edge.
        wv = f["wave"]
        top = zb.catmull_rom(wv["top_profile"], 10)
        pts = [(wv["top_profile"][0][0], wv["bottom"])] + [(p.x, p.y) for p in top] + [(wv["top_profile"][-1][0], wv["bottom"])]
        pts = list(reversed(pts))  # counter-clockwise in (x, z)
        bm = bmesh.new()
        zb.pillow_extrude(bm, pts, wv["y_back"], wv["y_back"] - wv["thickness"], wv["round_radius"], steps=6)
        zb.to_object("Wave", bm, m["lacquer"], self.fixtures, COL, smooth=True)

        # Fluted burgundy arch, back left: a recess lined with flutes and lit from its crown.
        fa = f["fluted_arch_left"]
        cx = (fa["x"][0] + fa["x"][1]) / 2
        width = fa["x"][1] - fa["x"][0]
        spring = fa["height"] - width / 2
        wall = self.wall_at("north", cx)
        bm = bmesh.new()
        zb.prism_on_wall(bm, zb.arch_outline(width, spring, fa["height"]), wall, 0.02, -fa["recess"])
        cutters.append(zb.to_object("cut_fluted_arch", bm, m["burgundy"], self.shell))
        bm = bmesh.new()
        hw = width / 2
        self.fluted_face(bm, wall, -hw + 0.005, hw - 0.005, 0.0, lambda u: spring + math.sqrt(max(hw * hw - u * u, 0)) - 0.015,
                         -fa["recess"], flute_w=0.04, depth=0.016)
        zb.to_object("FlutedArch_Left_Flutes", bm, m["burgundy"], self.fixtures)
        if fa.get("downlight"):
            bm = bmesh.new()
            zb.add_sphere(bm, 0.028, zb.place_on_wall(0, fa["height"] - 0.34, wall, -fa["recess"] + 0.03), u=16, v=8)
            zb.to_object("FlutedArch_Left_Light", bm, m["glow_warm"], self.lighting)

        # Narrow travertine arch niche in the back-left corner, softly lit.
        cn = f["corner_niche_left"]
        cx = (cn["x"][0] + cn["x"][1]) / 2
        width = cn["x"][1] - cn["x"][0]
        spring = cn["height"] - width / 2
        wall = self.wall_at("north", cx)
        bm = bmesh.new()
        zb.prism_on_wall(bm, zb.arch_outline(width, spring, cn["height"]), wall, 0.02, -cn["recess"])
        cutters.append(zb.to_object("cut_corner_niche", bm, m["travertine"], self.shell))
        bm = bmesh.new()
        zb.tube_on_wall(bm, zb.arch_curve(width - 0.03, spring, cn["height"] - 0.015), wall, 0, 0.02, -cn["recess"] + 0.002, -cn["recess"] + 0.01)
        zb.to_object("Glow_CornerNiche", bm, m["glow_gold"], self.lighting)

        # Signature trio column: square top-left, rounded top-right, three hemispherical lit bowls.
        tc = f["trio_column"]
        cx = (tc["x"][0] + tc["x"][1]) / 2
        width = tc["x"][1] - tc["x"][0]
        wall = self.wall_at("north", cx)
        bm = bmesh.new()
        zb.prism_on_wall(bm, zb.rounded_outline(width, tc["height"], (0.0, tc["corner_radius"])), wall, 0.0, tc["proud"])
        column = zb.to_object("TrioColumn", bm, m["burgundy"], self.fixtures, COL)
        face_y = D / 2 - tc["proud"]
        col_cutters, wall_cutters = [], []
        for i, n in enumerate(tc["niches"]):
            for bucket, tag in ((col_cutters, "col"), (wall_cutters, "wall")):
                bm = bmesh.new()
                zb.add_sphere(bm, n["diameter"] / 2, (n["x"], face_y, n["z"]), u=48, v=24)
                bucket.append(zb.to_object(f"cut_niche_{tag}_{i}", bm, m["glow_gold"], self.shell))
        zb.boolean_difference(column, col_cutters)
        cutters += wall_cutters
        bm = bmesh.new()
        top_r = tc["corner_radius"]
        x1 = tc["x"][1]

        def col_top(x):
            dx = x - (x1 - top_r)
            if dx <= 0:
                return tc["height"]
            return tc["height"] - top_r + math.sqrt(max(top_r * top_r - dx * dx, 0))

        self.fluted_face(bm, {"origin": (0.0, face_y), "u_dir": (1.0, 0.0), "normal": (0.0, -1.0)}, tc["x"][0] + 0.01, x1 - 0.01, 0.0,
                         lambda x: col_top(x) - 0.012, 0.0,
                         holes=[(n["x"], n["z"], n["diameter"] / 2 + 0.025, n["diameter"] / 2 + 0.025) for n in tc["niches"]],
                         flute_w=0.03, depth=0.012)
        zb.to_object("TrioColumn_Flutes", bm, m["burgundy"], self.fixtures)
        for i, n in enumerate(tc["niches"]):
            r = n["diameter"] / 2
            zf = n["z"] - 0.62 * r
            rr = math.sqrt(r * r - (0.62 * r) ** 2)
            bm = bmesh.new()
            ring = [bm.verts.new((n["x"] + rr * math.cos(math.pi * k / 24), face_y + rr * math.sin(math.pi * k / 24), zf)) for k in range(25)]
            bm.faces.new(ring)
            ext = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
            bmesh.ops.translate(bm, vec=Vector((0, 0, -0.015)), verts=[e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)])
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
            zb.to_object(f"TrioNicheBase_{i + 1}", bm, m["travertine"], self.fixtures)
            self.bottle(f"Product_signature-trio_{i + 1}", {"kind": "round", "r": 0.045, "h": 0.18, "shoulder": 0.7, "cap": "black"},
                        (n["x"], face_y + rr * 0.45, zf), "signature-trio", {"slot_index": i + 1})

        zb.boolean_difference(back, cutters)

    def counter(self):
        m, D = self.mats, self.D
        c = self.cfg["counter"]
        y0, y1 = c["front_y"], c["front_y"] + c["depth"]
        rad = c["depth"] / 2
        cyc = (y0 + y1) / 2
        x_left, x_mid, x_right = c["x"][0], c["travertine"]["x_to"], c["x"][1]
        ph = c["plinth"]["height"]

        def plan(xl, xr, round_left, round_right, inset=0.0):
            """Counter-clockwise outline: front edge, right end, back edge, left end."""
            r = rad - inset
            fy, by = y0 + inset, y1 - inset
            pts = [(xl + rad if round_left else xl + inset, fy), (xr - rad if round_right else xr - inset, fy)]
            if round_right:
                cx = xr - rad
                pts += [(cx + r * math.cos(-math.pi / 2 + math.pi * i / 16), cyc + r * math.sin(-math.pi / 2 + math.pi * i / 16)) for i in range(1, 16)]
            pts += [(xr - rad if round_right else xr - inset, by), (xl + rad if round_left else xl + inset, by)]
            if round_left:
                cx = xl + rad
                pts += [(cx + r * math.cos(math.pi / 2 + math.pi * i / 16), cyc + r * math.sin(math.pi / 2 + math.pi * i / 16)) for i in range(1, 16)]
            return pts

        # Travertine body (rounded left end) and fluted burgundy block (rounded right end).
        bm = bmesh.new()
        zb.extrude_profile(bm, plan(x_left, x_mid, True, False), c["travertine"]["height"] - ph, plane="XY", offset=ph)
        body = zb.to_object("Counter_Travertine", bm, m["travertine"], self.fixtures, COL)
        # The raised podium on the left sweeps down in an S-curve to the lower top under the vitrine.
        g = c["glass_case"]
        top, low = c["travertine"]["height"], g["z0"]
        sx0, sx1 = c["podium"]["step_x"]
        cut = [(sx0 + (sx1 - sx0) * i / 16, low + (top - low) * (0.5 + 0.5 * math.cos(math.pi * i / 16))) for i in range(17)]
        cut += [(x_mid + 0.02, low), (x_mid + 0.02, top + 0.2), (sx0, top + 0.2)]
        bm = bmesh.new()
        zb.extrude_profile(bm, cut, c["depth"] + 0.2, plane="XZ", offset=y0 - 0.1)
        cutter = zb.to_object("cut_podium", bm, m["travertine"], self.fixtures)
        zb.boolean_difference(body, [cutter])
        bm = bmesh.new()
        zb.extrude_profile(bm, plan(x_mid, x_right, False, True), c["fluted"]["height"] - ph, plane="XY", offset=ph)
        zb.flutes(bm, x_right - rad - x_mid, c["fluted"]["height"] - ph - 0.02, 0.04, 0.012, (x_mid, y0), (1, 0), (0, -1), z0=ph)
        for i in range(12):  # flutes around the rounded end
            a = -math.pi / 2 + math.pi * (i + 0.5) / 12
            px, py = x_right - rad + rad * math.cos(a), cyc + rad * math.sin(a)
            tx, ty = -math.sin(a), math.cos(a)
            zb.flutes(bm, 0.04, c["fluted"]["height"] - ph - 0.02, 0.04, 0.012, (px - tx * 0.02, py - ty * 0.02), (tx, ty), (math.cos(a), math.sin(a)), z0=ph)
        zb.to_object("Counter_Fluted", bm, m["burgundy"], self.fixtures, COL)

        # Recessed plinth with LED strip.
        bm = bmesh.new()
        zb.extrude_profile(bm, plan(x_left, x_right, True, True, inset=c["plinth"]["inset"]), ph, plane="XY", offset=0)
        zb.to_object("Counter_Plinth", bm, m["burgundy"], self.fixtures)
        zb.box("Counter_LED", (x_right - x_left - 2 * rad, 0.015, 0.012), ((x_left + x_right) / 2, y0 + c["plinth"]["inset"] - 0.01, 0.01),
               m["glow_warm"], self.lighting)

        # Bronze trim band and glass case.
        tz = c["travertine"]["trim_z"]
        zb.box("Counter_Trim", (x_right - x_left - 2 * rad, 0.012, 0.025), ((x_left + x_right) / 2, y0 - 0.006, tz), m["bronze"], self.fixtures)
        top = c["travertine"]["height"]
        gx0, gx1 = g["x"]
        gx = (gx0 + gx1) / 2
        gy0, gy1 = cyc - g["depth"] / 2, cyc + g["depth"] / 2
        gz0, gh = g["z0"], g["height"]
        # Frameless vitrine: glass walls and lid, a slim bronze edge on top, LED along the lid's front edge.
        zb.box("Counter_GlassCase", (gx1 - gx0, g["depth"], gh), (gx, cyc, gz0 + gh / 2), m["glass"], self.fixtures, {"zb_type": "glass-case"})
        bm = bmesh.new()
        for y in (gy0, gy1):
            zb.add_box(bm, (gx1 - gx0, 0.006, 0.006), (gx, y, gz0 + gh))
        for x in (gx0, gx1):
            zb.add_box(bm, (0.006, g["depth"], 0.006), (x, cyc, gz0 + gh))
        zb.to_object("Counter_GlassCaseEdge", bm, m["bronze"], self.fixtures)
        zb.box("Counter_GlassCaseLED", (gx1 - gx0 - 0.02, 0.008, 0.005), (gx, gy0 + 0.012, gz0 + gh - 0.012), m["glow_warm"], self.lighting)
        zb.box("Counter_GlassCaseBaseLED", (gx1 - gx0 - 0.02, 0.008, 0.005), (gx, gy0 + 0.012, gz0 + 0.004), m["glow_warm"], self.lighting)
        # Four glass riser stands: a lit glass box with bottles inside and a rimmed glass tray on top.
        bx0, bx1 = g["bays_x"]
        bays, gap = 4, g["bay_gap"]
        bay_w = (bx1 - bx0 - gap * (bays - 1)) / bays
        rh, rd, rim = g["riser_height"], g["riser_depth"], g["tray_rim"]
        glass, rims, glow = bmesh.new(), bmesh.new(), bmesh.new()
        for k in range(bays):
            bx = bx0 + bay_w / 2 + k * (bay_w + gap)
            ry = cyc + 0.02
            zb.add_box(glass, (bay_w, rd, rh), (bx, ry, gz0 + rh / 2))
            zb.add_box(glow, (bay_w - 0.02, rd - 0.02, 0.004), (bx, ry, gz0 + 0.003))
            tz = gz0 + rh
            zb.add_box(glass, (bay_w, rd, 0.008), (bx, ry, tz + 0.004))
            zb.add_box(glow, (bay_w - 0.03, rd - 0.03, 0.003), (bx, ry, tz + 0.0095))
            for dy in (-1, 1):
                zb.add_box(glass, (bay_w, 0.006, rim), (bx, ry + dy * rd / 2, tz + rim / 2))
                zb.add_box(rims, (bay_w + 0.004, 0.008, 0.004), (bx, ry + dy * rd / 2, tz + rim))
            for dx in (-1, 1):
                zb.add_box(glass, (0.006, rd, rim), (bx + dx * bay_w / 2, ry, tz + rim / 2))
                zb.add_box(rims, (0.008, rd + 0.004, 0.004), (bx + dx * bay_w / 2, ry, tz + rim))
            for t, z in enumerate((gz0 + 0.006, tz + 0.011)):
                for row, dy in enumerate((-0.07, 0.06)):
                    self.bottle_row("counter-discovery", (bx - bay_w / 2 + 0.03, ry + dy), (1, 0), bay_w - 0.06, z, spacing=0.07,
                                    prefix=f"counter-discovery_b{k + 1}_t{t + 1}_r{row + 1}", face=0.0)
        zb.to_object("Counter_Risers", glass, m["glass"], self.fixtures)
        zb.to_object("Counter_RiserRims", rims, m["bronze"], self.fixtures)
        zb.to_object("Counter_RiserGlow", glow, m["glow_gold"], self.lighting)
        # Gift box on the fluted end, where the reference has its single display box.
        fx = x_right - rad
        zb.box("Counter_GiftBox", (0.16, 0.12, 0.09), (fx - 0.05, cyc, c["fluted"]["height"] + 0.045), m["burgundy"], self.fixtures)
        zb.box("Counter_GiftBoxLid", (0.165, 0.125, 0.015), (fx - 0.05, cyc, c["fluted"]["height"] + 0.09), m["bronze"], self.fixtures)
        self.bottle("Product_counter-feature_1", {"kind": "box", "w": 0.06, "d": 0.04, "h": 0.12, "cap": "black"},
                    (fx + 0.08, cyc, c["fluted"]["height"]), "counter-feature", {"slot_index": 1})

        # Bronze trim band wrapping round the fluted end at the same height as the front trim.
        bm = bmesh.new()
        cxr = x_right - rad
        ring = [(cxr + (rad + 0.012) * math.cos(-math.pi / 2 + math.pi * i / 24), cyc + (rad + 0.012) * math.sin(-math.pi / 2 + math.pi * i / 24)) for i in range(25)]
        for (ax, ay), (bx, by) in zip(ring, ring[1:]):
            mx, my = (ax + bx) / 2, (ay + by) / 2
            ln = math.hypot(bx - ax, by - ay)
            zb.add_box(bm, (ln + 0.004, 0.012, 0.03), (mx, my, tz), rot_z=math.atan2(by - ay, bx - ax))
        zb.to_object("Counter_TrimWrap", bm, m["bronze"], self.fixtures)

        # Vase with a loose spray of rust-coloured foliage.
        v = c["vase"]
        bm = bmesh.new()
        r = v["max_radius"]
        h = v["height"]
        # Ovoid urn measured from the reference: narrow foot, widest just under half height, short neck, rolled lip.
        prof = [(r * 0.62, 0), (r * 0.7, 0.01 * h), (r * 0.86, 0.12 * h), (r * 0.97, 0.3 * h), (r, 0.45 * h), (r * 0.95, 0.6 * h),
                (r * 0.78, 0.75 * h), (r * 0.55, 0.86 * h), (r * 0.44, 0.92 * h), (r * 0.45, 0.97 * h), (r * 0.52, h), (r * 0.42, h)]
        zb.lathe(bm, prof, segments=48, center=(v["x"], cyc, top))
        zb.to_object("Vase", bm, m["vase"], self.fixtures, smooth=True)
        self.foliage(Vector((v["x"], cyc, top + v["height"] - 0.03)), v)

    def foliage(self, base, v):
        """An airy fan of dried branches: stems that fork, each twig carrying small heads (single quads) in rust and dusty pink."""
        import random

        rnd = random.Random(7)
        stems, leaves, leaves_light = bmesh.new(), bmesh.new(), bmesh.new()
        spread = v.get("spread", 1.2)

        def stem(p0, d, length, radius, depth):
            pts = [p0]
            bend = Vector((rnd.uniform(-0.25, 0.25), rnd.uniform(-0.1, 0.1), 0))
            for k in range(1, 6):
                t = k / 5
                pts.append(p0 + d * (length * t) + bend * (length * t * t) + Vector((0, 0, -0.08 * length * t * t)))
            for a, b in zip(pts, pts[1:]):
                seg = b - a
                verts = zb.add_cylinder(stems, radius, seg.length, (0, 0, 0), segments=4)
                bmesh.ops.rotate(stems, cent=(0, 0, 0), matrix=seg.to_track_quat("Z", "Y").to_matrix(), verts=verts)
                bmesh.ops.translate(stems, vec=(a + b) / 2, verts=verts)
            for k in range(1, 6):
                for _ in range(10 if depth < 2 else 3):
                    p = pts[k] + Vector((rnd.uniform(-0.05, 0.05), rnd.uniform(-0.045, 0.045), rnd.uniform(-0.03, 0.045)))
                    sz = rnd.uniform(0.011, 0.022)
                    tgt = leaves_light if rnd.random() < 0.45 else leaves
                    q = [Vector((0, -sz * 0.45, 0)), Vector((sz, 0, 0.002)), Vector((0, sz * 0.45, 0)), Vector((-sz * 0.6, 0, 0))]
                    rot = Matrix.Rotation(rnd.uniform(0, 2 * math.pi), 3, "Z") @ Matrix.Rotation(rnd.uniform(-1.1, 1.1), 3, "X")
                    tgt.faces.new([tgt.verts.new(p + rot @ c) for c in q])
            if depth:
                for k in ((2, 3, 4) if depth > 1 else (3, 4)):
                    side = Vector((d.y, -d.x, 0)).normalized() * rnd.choice((-1, 1))
                    nd = (d + side * rnd.uniform(0.4, 0.8) + Vector((0, 0, rnd.uniform(0.0, 0.3)))).normalized()
                    stem(pts[k], nd, length * rnd.uniform(0.3, 0.45), radius * 0.6, depth - 1)

        n = 26
        for i in range(n):
            # A fan, wide left to right and shallow front to back, as in the reference.
            ang = math.pi * (i + 0.5) / n + rnd.uniform(-0.06, 0.06)
            tilt = rnd.uniform(0.15, 0.95) * (0.5 + 0.5 * abs(math.cos(ang)))
            d = Vector((math.cos(ang) * math.sin(tilt + 0.25) * spread / 1.2, rnd.uniform(-0.25, 0.25) * math.sin(tilt), math.cos(tilt)))
            d.normalize()
            stem(base, d, v["branches"] * rnd.uniform(0.6, 1.0), 0.003, 2)
        zb.to_object("Vase_Stems", stems, m_or(self.mats, "branch"), self.fixtures)
        zb.to_object("Vase_Foliage", leaves, m_or(self.mats, "foliage"), self.fixtures)
        # Paler, dusty-pink heads mixed through the spray, like the dried flowers in the reference.
        zb.to_object("Vase_FoliageLight", leaves_light, m_or(self.mats, "foliage_light", "foliage"), self.fixtures)

    def glass_counter(self):
        m = self.mats
        g = self.cfg["glass_counter"]
        (x0, x1), (y0, y1) = g["x"], g["y"]
        bh, gh = g["base_height"], g["glass_height"]
        ph = 0.08
        zb.box("GlassCounter_Base", (x1 - x0, y1 - y0, bh - ph), ((x0 + x1) / 2, (y0 + y1) / 2, ph + (bh - ph) / 2), m["burgundy"], self.fixtures, COL)
        bm = bmesh.new()
        zb.flutes(bm, y1 - y0, bh - ph - 0.03, 0.045, 0.014, (x0, y1), (0, -1), (-1, 0), z0=ph)
        zb.to_object("GlassCounter_Flutes", bm, m["burgundy"], self.fixtures)
        zb.box("GlassCounter_Plinth", (x1 - x0 - 0.06, y1 - y0, ph), ((x0 + x1) / 2 + 0.03, (y0 + y1) / 2, ph / 2), m["burgundy"], self.fixtures)
        zb.box("GlassCounter_LED", (0.015, y1 - y0, 0.012), (x0 + 0.05, (y0 + y1) / 2, 0.01), m["glow_warm"], self.lighting)
        zb.box("GlassCounter_Trim", (x1 - x0 + 0.02, y1 - y0 + 0.02, 0.025), ((x0 + x1) / 2, (y0 + y1) / 2, bh + 0.0125), m["bronze"], self.fixtures)
        # Curved glass hood: a quarter-ellipse sweep along the counter.
        prof = [(x0 + 0.02, bh + 0.025), (x1 - 0.02, bh + 0.025), (x1 - 0.02, bh + gh)]
        for i in range(13):
            a = math.pi / 2 * i / 12
            prof.append((x1 - 0.25 - (x1 - 0.27 - x0) * math.sin(a), bh + 0.025 + (gh - 0.025) * math.cos(a)))
        bm = bmesh.new()
        zb.extrude_profile(bm, prof, y1 - y0, plane="XZ", offset=y0)
        zb.to_object("GlassCounter_Glass", bm, m["glass"], self.fixtures, {"zb_type": "glass-case"})
        # Bronze ribs following the glass profile, a top rail and a front sill rail.
        curve = prof[2:]
        bm = bmesh.new()
        ribs = max(2, int(round((y1 - y0) / 0.55)))
        for k in range(ribs + 1):
            y = y0 + (y1 - y0) * k / ribs
            for (ax, az), (bx, bz) in zip(curve, curve[1:]):
                seg = Vector((bx - ax, 0, bz - az))
                verts = zb.add_cylinder(bm, 0.008, seg.length, (0, 0, 0), segments=6)
                bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=seg.to_track_quat("Z", "Y").to_matrix(), verts=verts)
                bmesh.ops.translate(bm, vec=Vector(((ax + bx) / 2, y, (az + bz) / 2)), verts=verts)
        zb.add_box(bm, (0.03, y1 - y0, 0.02), (x1 - 0.03, (y0 + y1) / 2, bh + gh))
        zb.add_box(bm, (0.025, y1 - y0, 0.03), (prof[-1][0], (y0 + y1) / 2, bh + 0.04))
        zb.to_object("GlassCounter_Ribs", bm, m["bronze"], self.fixtures)
        zb.box("GlassCounter_Tray", (x1 - x0 - 0.12, y1 - y0 - 0.04, 0.015), ((x0 + x1) / 2 + 0.03, (y0 + y1) / 2, bh + 0.035), m["travertine"], self.fixtures)
        self.bottle_row("glass-counter", ((x0 + x1) / 2 - 0.08, y0 + 0.1), (0, 1), y1 - y0 - 0.2, bh + 0.043, spacing=0.16, prefix="glass-counter_front", face=catalogue.face_towards(-1, 0))
        self.bottle_row("glass-counter", ((x0 + x1) / 2 + 0.14, y0 + 0.18), (0, 1), y1 - y0 - 0.3, bh + 0.043, spacing=0.16, prefix="glass-counter_back", face=catalogue.face_towards(-1, 0))

    def ceiling(self):
        m, W, D, H = self.mats, self.W, self.D, self.H
        c = self.cfg["ceiling"]
        tray, dome = c["tray"], c["dome"]
        center = tray["center"]
        bm = bmesh.new()
        zb.annulus(bm, center, zb.rect_fn(*center, -W / 2, W / 2, -D / 2, D / 2), zb.ellipse_fn(*tray["radii"]), H)
        face_down(bm)
        zb.to_object("Ceiling", bm, m["plaster"], self.shell)
        bm = bmesh.new()
        zb.wall_band(bm, center, zb.ellipse_fn(*tray["radii"]), H, tray["height"])
        zb.to_object("Ceiling_TrayCove", bm, m["glow_warm"], self.lighting)
        bm = bmesh.new()
        zb.annulus(bm, center, zb.ellipse_fn(*tray["radii"]), zb.ellipse_fn(*dome["radii"]), tray["height"])
        face_down(bm)
        zb.to_object("Ceiling_Tray", bm, m["plaster"], self.shell)
        bm = bmesh.new()
        zb.wall_band(bm, dome["center"], zb.ellipse_fn(*dome["radii"]), tray["height"], dome["height"])
        zb.to_object("Ceiling_DomeCove", bm, m["glow_warm"], self.lighting)
        bm = bmesh.new()
        zb.annulus(bm, dome["center"], zb.ellipse_fn(*dome["radii"]), zb.ellipse_fn(0.001, 0.001), dome["height"])
        face_down(bm)
        zb.to_object("Ceiling_Dome", bm, m["plaster"], self.shell)
        bm = bmesh.new()
        for x, y in c["downlights"] + c.get("downlights_inferred", []):
            zb.add_cylinder(bm, 0.04, 0.01, (x, y, H - 0.004), segments=20)
        for x, y in c.get("tray_downlights", []):
            zb.add_cylinder(bm, 0.035, 0.01, (x, y, tray["height"] - 0.004), segments=20)
        zb.to_object("Downlights", bm, m["glow_warm"], self.lighting)

        for i, p in enumerate(self.cfg["pendants"]):
            x, y = p["position"]
            inside_tray = ((x - center[0]) / tray["radii"][0]) ** 2 + ((y - center[1]) / tray["radii"][1]) ** 2 < 1
            top = tray["height"] if inside_tray else H
            bm = bmesh.new()
            zb.add_cylinder(bm, 0.005, top - p["z"] - p["radius"], (x, y, (top + p["z"] + p["radius"]) / 2), segments=8)
            zb.add_cylinder(bm, 0.05, 0.02, (x, y, top - 0.01), segments=20)
            zb.add_cylinder(bm, 0.025, 0.04, (x, y, p["z"] + p["radius"] + 0.01), segments=16)
            zb.to_object(f"Pendant_{i + 1}_Rod", bm, m["bronze"], self.fixtures)
            bm = bmesh.new()
            zb.add_sphere(bm, p["radius"], (x, y, p["z"]))
            zb.to_object(f"Pendant_{i + 1}_Globe", bm, m["globe"], self.lighting, smooth=True)

    def entrance(self):
        m, W, H = self.mats, self.W, self.H
        e = self.cfg["entrance"]
        y = e["wall_y"]
        t = 0.3
        front = zb.box("Wall_South", (W + 1.0, t, H), (0, y - t / 2, H / 2), m["travertine"], self.shell, COL)
        gw = W - 1.0
        bm = bmesh.new()
        zb.add_box(bm, (gw, t + 0.2, e["glazing_height"]), (0, y - t / 2, e["glazing_height"] / 2 - 0.01))
        cut = zb.to_object("cut_glazing", bm, m["bronze"], self.shell)
        zb.boolean_difference(front, [cut])
        zb.box("Shopfront_Glass", (gw, 0.02, e["glazing_height"]), (0, y - t / 2, e["glazing_height"] / 2), m["glass"], self.fixtures)
        dw, dh = e["door_width"], e["door_height"]
        bm = bmesh.new()
        for x in (-dw / 2, 0, dw / 2):
            zb.add_box(bm, (0.04, 0.06, dh), (x, y - t / 2, dh / 2))
        zb.add_box(bm, (dw + 0.04, 0.06, 0.04), (0, y - t / 2, dh))
        for x in (-gw / 2, gw / 2):
            zb.add_box(bm, (0.05, 0.08, e["glazing_height"]), (x, y - t / 2, e["glazing_height"] / 2))
        zb.to_object("Shopfront_Frame", bm, m["bronze"], self.fixtures)

    def build(self):
        self.floor()
        self.walls_and_alcoves()
        self.feature_wall()
        self.counter()
        self.glass_counter()
        self.ceiling()
        self.entrance()

    def scene_extras(self):
        cfg = self.cfg
        sp = cfg["spawn"]
        eye = sp["eye_height"]
        st = cfg["prestige_stand"]
        tc = cfg["feature_wall"]["trio_column"]
        D = self.D

        def v(x, y, z):
            return zb.to_yup((x, y, z))

        views = {
            "entrance": {"position": v(sp["position"][0], sp["position"][1], eye), "target": v(sp["look_at"][0], sp["look_at"][1], 1.9)},
            "prestige-stand": {"position": v(st["position"][0] + 0.4, st["position"][1] - 2.3, 1.55), "target": v(*st["position"], 1.35)},
            "counter": {"position": v(-0.2, 1.0, 1.55), "target": v(-0.2, 3.1, 1.25)},
            "signature-trio": {"position": v(tc["niches"][1]["x"] - 0.4, 1.4, 1.75), "target": v(tc["niches"][1]["x"], D / 2 - 0.1, 2.3)},
            "left-wall": {"position": v(0.3, 1.9, 1.6), "target": v(-2.65, 2.4, 1.6)},
            "right-wall": {"position": v(-0.4, 1.6, 1.6), "target": v(2.65, 2.4, 1.6)},
        }
        return {
            "zb_spawn": {"position": v(sp["position"][0], sp["position"][1], eye), "look_at": v(sp["look_at"][0], sp["look_at"][1], eye), "eye_height": eye},
            "zb_views": views,
            "zb_stand": {"position": v(st["position"][0], st["position"][1], 0), "rotation_deg": st["rotation_deg"]},
        }


def bevel_edges(objs, width, segments, angle_deg, max_verts):
    """Bevel the sharp edges of static meshes. Skipped: products, glowing strips (their vertices place the
    strip lights), organic swarms of loose pieces such as stems and leaves, and smooth-shaded meshes, which
    already carry rounded edges whose highlights hardened normals would flatten (the lacquered wave)."""
    import lighting

    def glows(m):
        b = m.node_tree.nodes.get("Principled BSDF") if m and m.node_tree else None
        return b is not None and b.inputs["Emission Strength"].default_value > 0 and max(b.inputs["Emission Color"].default_value[:3]) > 0

    count = 0
    for o in objs:
        if o.type != "MESH" or o.get("zb_type") == "product-slot" or len(o.data.vertices) > max_verts:
            continue
        if not o.data.polygons or any(glows(m) for m in o.data.materials) or lighting.loose_parts(o.data) > 40:
            continue
        if sum(p.use_smooth for p in o.data.polygons) > len(o.data.polygons) / 2:
            continue
        mod = o.modifiers.new("ZB_Bevel", "BEVEL")
        mod.width = width
        mod.segments = segments
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(angle_deg)
        mod.harden_normals = True
        mod.miter_outer = "MITER_ARC"
        mod.use_clamp_overlap = True
        with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
            bpy.ops.object.modifier_apply(modifier=mod.name)
        count += 1
    return count


def main():
    args = zb.parse_args(ROOT / "blender/config/store.json", ROOT / "build/store.raw.glb",
                         extra=[(("--stand-config",), {"default": str(ROOT / "blender/config/stand.json")}),
                                (("--stand-out",), {"default": str(ROOT / "build/stand.raw.glb")}),
                                (("--lightmaps",), {"default": "final", "choices": ["final", "draft", "none"]})])
    import build_stand
    import lighting

    cfg = zb.load_config(args.config)
    L = cfg["lighting"]
    zb.reset_scene()
    store = Store(cfg)
    store.build()
    store_objs = list(bpy.context.scene.objects)

    # The stand stands in the store while the light is baked, so each lights and shadows the other.
    stand_cfg = zb.load_config(args.stand_config)
    st = cfg["prestige_stand"]
    stand_root, _ = build_stand.build_stand(stand_cfg, zb.collection("PrestigeStand"), (*st["position"], 0), st["rotation_deg"])
    stand_objs = [stand_root] + list(stand_root.children_recursive)
    bpy.context.view_layer.update()

    # Real objects never have razor edges: a few millimetres of bevel lets every edge catch a line of light.
    bv = cfg.get("bevel")
    if bv:
        n = bevel_edges(store_objs + stand_objs, bv["width"], bv["segments"], bv["angle_deg"], bv["max_verts"])
        print(f"[bevel] {n} objects bevelled ({bv['width'] * 1000:.0f} mm)")

    rig = zb.collection("Lights")
    print(f"[light] {lighting.add_rig(cfg, rig)} lights")

    extras = store.scene_extras()
    stand_extras = {}
    if args.lightmaps != "none":
        q = L["lightmap"][args.lightmaps]
        out_dir = ROOT / "build/lightmaps"
        groups = {"store": [o for o in store_objs if lighting.bakeable(o)],
                  "stand": [o for o in stand_objs if lighting.bakeable(o)]}
        zb.apply_box_uvs([o for g in groups.values() for o in g], force=True)
        for name, objs in groups.items():
            size = q["size"] if name == "store" else int(q["size"] * L["lightmap"]["stand_ratio"])
            lighting.unwrap(objs, L["lightmap"]["margin"])
            path, scale = lighting.bake_group(name, objs, size, q["samples"], out_dir)
            info = {"file": f"lightmap_{name}.webp", "intensity": round(math.pi * scale, 4), "objects": len(objs)}
            (extras if name == "store" else stand_extras)["zb_lightmap"] = info
            print(f"[bake] {name}: {len(objs)} objects, {size}px, {q['samples']} samples -> {path} (scale {scale:.3f})")
    extras["zb_exposure"] = L["exposure"]
    zb.apply_box_uvs(list(bpy.data.objects))

    out = zb.export_glb(args.out, selection=store_objs, scene_extras=extras)
    print(f"[store] {len(store_objs)} objects, {store.slot_count} product slots -> {out} ({out.stat().st_size} bytes)")
    # The stand ships at the origin; the web app places it from zb_stand.
    loc, rot = stand_root.location.copy(), stand_root.rotation_euler.copy()
    stand_root.location, stand_root.rotation_euler = (0, 0, 0), (0, 0, 0)
    for k in list(bpy.context.scene.keys()):
        if k.startswith("zb_"):
            del bpy.context.scene[k]
    sout = zb.export_glb(args.stand_out, selection=stand_objs, scene_extras=stand_extras)
    stand_root.location, stand_root.rotation_euler = loc, rot
    print(f"[stand] {len(stand_objs)} objects -> {sout} ({sout.stat().st_size} bytes)")

    if args.lightmaps != "none":
        env = L["environment"]
        probe = lighting.render_environment(env["position"], ROOT / "build/lightmaps/store_env.hdr", rig, env["size"], env["samples"])
        print(f"[light] environment -> {probe}")
        web = lighting.web_environment(probe, probe.with_suffix(".exr"), env.get("web_size", 1536))
        print(f"[light] web environment -> {web} ({web.stat().st_size} bytes)")

    if args.blend:
        zb.save_blend(args.blend)
    if args.render:
        preview = zb.collection("PreviewOnly")
        world = dict(world_color=tuple(L["world"]), world_strength=L["world_strength"], exposure=L["exposure"])
        stand_root.hide_render = True  # the reference image has no stand in it
        for o in stand_root.children_recursive:
            o.hide_render = True
        rc = cfg["reference_camera"]
        cam = zb.add_camera("Ref_StoreRender", rc["position"], rc["look_at"], preview, hfov_deg=rc["horizontal_fov_deg"], shift=(0.0, rc.get("shift_y", 0.0)))
        zb.render_preview(cam, args.render, samples=args.samples, res=args.res, aspect=(1, 1), **world)
        print(f"[store] reference-view preview (no stand) -> {args.render}")
        for o in [stand_root] + list(stand_root.children_recursive):
            o.hide_render = False
        cam2 = zb.add_camera("EntranceView", (0.12, -3.3, 1.6), (0.0, 3.6, 1.7), preview, hfov_deg=80)
        alt = str(Path(args.render).with_name(Path(args.render).stem + "_entrance.png"))
        zb.render_preview(cam2, alt, samples=args.samples, res=args.res, aspect=(16, 10), **world)
        print(f"[store] entrance preview -> {alt}")


if __name__ == "__main__":
    main()
