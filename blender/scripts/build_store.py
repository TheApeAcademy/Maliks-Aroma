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

import zb  # noqa: E402

ROOT = HERE.parent.parent
COL = {"zb_collider": True}
SIMPLE_BOTTLE = {"kind": "round", "r": 0.035, "h": 0.16, "shoulder": 0.72, "cap": "black"}
SIMPLE_BOX_BOTTLE = {"kind": "box", "w": 0.065, "d": 0.045, "h": 0.15, "cap": "black"}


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

    def bottle(self, name, shape, pos, zone, extra=None):
        import build_stand  # reuse the stand's bottle builder

        bm = bmesh.new()
        build_stand.add_bottle(bm, shape, pos)
        m = self.mats
        obj = zb.to_object(name, bm, [m["placeholder_bottle"], m["bronze"], m["placeholder_cap"]], self.products,
                           {"zb_type": "product-slot", "zone": zone, **(extra or {})})
        self.slot_count += 1
        return obj

    def bottle_row(self, zone, start, direction, length, z, spacing=0.17, shape=SIMPLE_BOTTLE, prefix=None):
        n = max(1, int(length // spacing))
        pad = (length - (n - 1) * spacing) / 2
        for i in range(n):
            d = pad + i * spacing
            p = (start[0] + direction[0] * d, start[1] + direction[1] * d, z)
            self.bottle(f"Product_{prefix or zone}_{z:.2f}_{i + 1:02d}", shape if i % 3 else SIMPLE_BOX_BOTTLE, p, zone, {"slot_index": i + 1})

    # ----------------------------------------------------------------- shell

    def floor(self):
        m, W, D = self.mats, self.W, self.D
        zb.box("Floor", (W + 1.2, D, 0.05), (0, 0, -0.025), m["travertine_floor"], self.shell, {"zb_walkable": True})
        for river in self.cfg["floor_rivers"]:
            bm = bmesh.new()
            zb.ribbon(bm, zb.catmull_rom(river["points"], 16), river["width"], 0.002)
            zb.to_object(f"FloorRiver_{river['id']}", bm, m["burgundy_marble"], self.shell, {"zb_walkable": True})

    def walls_and_alcoves(self):
        m, W, D, H = self.mats, self.W, self.D, self.H
        st, bt = self.cfg["room"]["side_wall_thickness"], self.cfg["room"]["back_wall_thickness"]
        west = zb.box("Wall_West", (st, D, H), (-W / 2 - st / 2, 0, H / 2), m["travertine"], self.shell, COL)
        east = zb.box("Wall_East", (st, D, H), (W / 2 + st / 2, 0, H / 2), m["travertine"], self.shell, COL)
        cutters = {"west": [], "east": []}

        for a in self.cfg["side_alcoves"]:
            wall = self.wall_at(a["wall"], a["center_y"])
            outline = zb.arch_outline(a["width"], a["height"] - a["width"] / 2, a["height"])
            bm = bmesh.new()
            zb.prism_on_wall(bm, outline, wall, 0.02, -a["depth"])
            interior = m["burgundy"] if a.get("porthole") else m["plaster"]
            cutters[a["wall"]].append(zb.to_object(f"cut_{a['id']}", bm, interior, self.shell))

            # Back panel glow (backlit alcoves), shelves, trim, products.
            hw = a["width"] / 2
            if a.get("porthole"):
                ph = a["porthole"]
                r = ph["diameter"] / 2
                ring = [(r * math.cos(2 * math.pi * i / 48), ph["center_z"] + r * math.sin(2 * math.pi * i / 48)) for i in range(48)]
                bm = bmesh.new()
                zb.prism_on_wall(bm, ring, wall, -a["depth"] + 0.004, -a["depth"] + 0.012)
                zb.to_object(f"Glow_{a['id']}", bm, m["glow_gold"], self.lighting)
                bm = bmesh.new()
                zb.tube_on_wall(bm, ring + [ring[0]], wall, 0, 0.05, -a["depth"] + 0.01, -a["depth"] + 0.06)
                zb.to_object(f"Trim_{a['id']}_porthole", bm, m["bronze"], self.fixtures)
                shelf_w = lambda z: 2 * math.sqrt(max(r * r - (z - ph["center_z"]) ** 2, 0)) - 0.04  # noqa: E731
            else:
                bm = bmesh.new()
                zb.prism_on_wall(bm, zb.arch_outline(a["width"] - 0.04, a["height"] - a["width"] / 2, a["height"] - 0.03),
                                 wall, -a["depth"] + 0.004, -a["depth"] + 0.01)
                zb.to_object(f"Glow_{a['id']}", bm, m["glow_gold"], self.lighting)
                shelf_w = lambda z: a["width"] - 0.02  # noqa: E731

            n = a["shelves"]
            for k in range(n):
                z = a["shelf_from"] + (a["shelf_to"] - a["shelf_from"]) * k / max(n - 1, 1)
                sw = shelf_w(z)
                if sw < 0.25:
                    continue
                cx, cy, _ = zb.place_on_wall(0, z, wall, -a["depth"] / 2 + 0.01)
                along_x = a["wall"] == "north"
                size = (sw, a["depth"] - 0.02, 0.03) if along_x else (a["depth"] - 0.02, sw, 0.03)
                zb.box(f"Shelf_{a['id']}_{k + 1}", size, (cx, cy, z - 0.015),
                       m["lacquer"] if a.get("porthole") else m["shelf_white"], self.fixtures)
                ux, uy = wall["u_dir"]
                sx, sy, _ = zb.place_on_wall(-sw / 2 + 0.03, z, wall, -a["depth"] / 2 + 0.01)
                self.bottle_row(a["id"], (sx, sy), (ux, uy), sw - 0.06, z, prefix=f"{a['id']}_s{k + 1}")

            if a.get("bronze_trim"):
                bm = bmesh.new()
                path = zb.arch_curve(a["width"] + 0.05, a["height"] - a["width"] / 2, a["height"] + 0.025)
                zb.tube_on_wall(bm, path, wall, 0, 0.05, -0.02, 0.025)
                zb.to_object(f"Trim_{a['id']}", bm, m["bronze"], self.fixtures)

        zb.boolean_difference(west, cutters["west"])
        zb.boolean_difference(east, cutters["east"])

    def feature_wall(self):
        m, W, D, H = self.mats, self.W, self.D, self.H
        f = self.cfg["feature_wall"]
        bt = self.cfg["room"]["back_wall_thickness"]
        back = zb.box("Wall_North", (W + 1.0, bt, H), (0, D / 2 + bt / 2, H / 2), m["travertine"], self.shell, COL)

        # Backlit arch: a shallow recess with a glowing reveal.
        arch = f["arch"]
        wall = self.wall_at("north", arch["center_x"])
        bm = bmesh.new()
        zb.prism_on_wall(bm, zb.arch_outline(arch["width"], arch["spring"], arch["height"]), wall, 0.02, -arch["recess"])
        cut = zb.to_object("cut_arch", bm, m["travertine"], self.shell)
        zb.boolean_difference(back, [cut])
        bm = bmesh.new()
        zb.tube_on_wall(bm, zb.arch_curve(arch["width"] - 0.05, arch["spring"], arch["height"] - 0.025), wall, 0, 0.035,
                        -arch["recess"] + 0.002, -arch["recess"] + 0.012)
        zb.to_object("Glow_FeatureArch", bm, m["glow_warm"], self.lighting)

        # Sign (placeholder lettering until the real logo arrives).
        s = f["sign"]
        sign = zb.text_mesh("Sign_MaliksAroma", s["text"], s["size"], s["depth"], m["bronze"], self.fixtures)
        sign.rotation_euler = (math.radians(90), 0, 0)
        sign.location = (s["center"][0], D / 2 - arch["recess"] - s["depth"] / 2, s["center"][1])
        sign["zb_type"] = "sign"

        # Lacquered wave headboard.
        wv = f["wave"]
        top = zb.catmull_rom(wv["top_profile"], 10)
        pts = [(wv["top_profile"][0][0], wv["bottom"])] + [(p.x, p.y) for p in top] + [(wv["top_profile"][-1][0], wv["bottom"])]
        bm = bmesh.new()
        zb.extrude_profile(bm, pts, wv["thickness"], plane="XZ", offset=wv["y"] - wv["thickness"] / 2)
        zb.to_object("Wave", bm, m["lacquer"], self.fixtures, COL)

        # Fluted burgundy arch, back left.
        fa = f["fluted_arch_left"]
        cx = (fa["x"][0] + fa["x"][1]) / 2
        width = fa["x"][1] - fa["x"][0]
        wall = self.wall_at("north", cx)
        bm = bmesh.new()
        zb.prism_on_wall(bm, zb.arch_outline(width, fa["height"] - width / 2, fa["height"]), wall, 0, fa["proud"] * 0.5)
        zb.flutes(bm, width - 0.02, fa["height"] - width / 2, 0.045, fa["proud"] * 0.5,
                  (fa["x"][0] + 0.01, D / 2 - fa["proud"] * 0.5), (1, 0), (0, -1))
        zb.to_object("FlutedArch_Left", bm, m["burgundy"], self.fixtures)

        # Signature trio column with three round backlit niches.
        tc = f["trio_column"]
        cx = (tc["x"][0] + tc["x"][1]) / 2
        width = tc["x"][1] - tc["x"][0]
        wall = self.wall_at("north", cx)
        bm = bmesh.new()
        zb.prism_on_wall(bm, zb.arch_outline(width, tc["height"] - width / 2, tc["height"]), wall, 0, tc["proud"])
        column = zb.to_object("TrioColumn", bm, m["burgundy"], self.fixtures, COL)
        cutters = []
        for i, z in enumerate(tc["niche_z"]):
            bm = bmesh.new()
            zb.add_cylinder(bm, tc["niche_diameter"] / 2, tc["niche_depth"] * 2, (0, 0, 0), segments=48)
            bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, "X"), verts=bm.verts)
            bmesh.ops.translate(bm, vec=Vector((tc["niche_x"], D / 2 - tc["proud"], z)), verts=bm.verts)
            cutters.append(zb.to_object(f"cut_niche_{i}", bm, m["glow_gold"], self.shell))
        zb.boolean_difference(column, cutters)
        # Flutes on the column face, skipping the circles the niches occupy.
        r = tc["niche_diameter"] / 2 + 0.03
        fw = 0.045
        n = int((width - 0.02) // fw)
        x0 = tc["x"][0] + (width - n * fw) / 2
        top = tc["height"] - width / 2
        bands = sorted([(z - r, z + r) for z in tc["niche_z"]])
        bm = bmesh.new()
        for k in range(n):
            x = x0 + k * fw
            xc = x + fw / 2
            cuts = [(lo, hi) for lo, hi in bands if abs(xc - tc["niche_x"]) < r]
            spans, z = [], 0.0
            for lo, hi in cuts:
                dz = math.sqrt(max(r * r - (xc - tc["niche_x"]) ** 2, 0))
                zc = (lo + hi) / 2
                spans.append((z, zc - dz))
                z = zc + dz
            spans.append((z, top))
            for a, b in spans:
                if b - a > 0.02:
                    zb.flutes(bm, fw, b - a, fw, 0.02, (x, D / 2 - tc["proud"]), (1, 0), (0, -1), z0=a)
        zb.to_object("TrioColumn_Flutes", bm, m["burgundy"], self.fixtures)
        for i, z in enumerate(tc["niche_z"]):
            floor_z = z - tc["niche_diameter"] / 2 + 0.06
            y = D / 2 - tc["proud"] + tc["niche_depth"] / 2
            zb.box(f"TrioNicheBase_{i + 1}", (tc["niche_diameter"] * 0.8, tc["niche_depth"] - 0.02, 0.02),
                   (tc["niche_x"], y, floor_z - 0.01), m["travertine"], self.fixtures)
            self.bottle(f"Product_signature-trio_{i + 1}", {"kind": "round", "r": 0.05, "h": 0.2, "shoulder": 0.7, "cap": "black"},
                        (tc["niche_x"], y, floor_z), "signature-trio", {"slot_index": i + 1})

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
        zb.to_object("Counter_Travertine", bm, m["travertine"], self.fixtures, COL)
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
        g = c["glass_case"]
        top = c["travertine"]["height"]
        gx = (g["x"][0] + g["x"][1]) / 2
        zb.box("Counter_GlassCase", (g["x"][1] - g["x"][0], g["depth"], g["height"]), (gx, cyc, top + g["height"] / 2), m["glass"], self.fixtures,
               {"zb_type": "glass-case"})
        zb.box("Counter_GlassCaseBase", (g["x"][1] - g["x"][0] + 0.02, g["depth"] + 0.02, 0.02), (gx, cyc, top + 0.01), m["bronze"], self.fixtures)
        self.bottle_row("counter-discovery", (g["x"][0] + 0.08, cyc), (1, 0), g["x"][1] - g["x"][0] - 0.16, top + 0.02, spacing=0.22)

        # Vase with dried branches.
        v = c["vase"]
        bm = bmesh.new()
        r = v["max_radius"]
        prof = [(r * 0.45, 0), (r * 0.8, 0.07), (r, 0.24), (r * 0.88, 0.4), (r * 0.5, 0.5), (r * 0.45, v["height"])]
        zb.lathe(bm, prof, segments=32, center=(v["x"], cyc, top))
        zb.to_object("Vase", bm, m["vase"], self.fixtures, smooth=True)
        bm = bmesh.new()
        for i in range(9):
            ang = 2 * math.pi * i / 9
            tilt = math.radians(18 + 14 * (i % 3))
            length = v["branches"] * (0.7 + 0.1 * (i % 4))
            verts = zb.add_cylinder(bm, 0.006, length, (0, 0, length / 2), segments=6, radius2=0.002)
            rot = Matrix.Rotation(ang, 3, "Z") @ Matrix.Rotation(tilt, 3, "X")
            bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=rot, verts=verts)
            bmesh.ops.translate(bm, vec=Vector((v["x"], cyc, top + v["height"])), verts=verts)
            tip = rot @ Vector((0, 0, length)) + Vector((v["x"], cyc, top + v["height"]))
            zb.add_sphere(bm, 0.07, tip, u=8, v=6)
        zb.to_object("Vase_Branches", bm, m["branch"], self.fixtures)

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
        self.bottle_row("glass-counter", ((x0 + x1) / 2 + 0.05, y0 + 0.1), (0, 1), y1 - y0 - 0.2, bh + 0.025, spacing=0.2)

    def ceiling(self):
        m, W, D, H = self.mats, self.W, self.D, self.H
        c = self.cfg["ceiling"]
        tray, dome = c["tray"], c["dome"]
        center = tray["center"]
        bm = bmesh.new()
        zb.annulus(bm, center, zb.rect_fn(*center, -W / 2, W / 2, -D / 2, D / 2), zb.ellipse_fn(*tray["radii"]), H)
        zb.to_object("Ceiling", bm, m["plaster"], self.shell)
        bm = bmesh.new()
        zb.wall_band(bm, center, zb.ellipse_fn(*tray["radii"]), H, tray["height"])
        zb.to_object("Ceiling_TrayCove", bm, m["glow_warm"], self.lighting)
        bm = bmesh.new()
        zb.annulus(bm, center, zb.ellipse_fn(*tray["radii"]), zb.ellipse_fn(*dome["radii"]), tray["height"])
        zb.to_object("Ceiling_Tray", bm, m["plaster"], self.shell)
        bm = bmesh.new()
        zb.wall_band(bm, dome["center"], zb.ellipse_fn(*dome["radii"]), tray["height"], dome["height"])
        zb.to_object("Ceiling_DomeCove", bm, m["glow_warm"], self.lighting)
        bm = bmesh.new()
        zb.annulus(bm, dome["center"], zb.ellipse_fn(*dome["radii"]), zb.ellipse_fn(0.001, 0.001), dome["height"])
        zb.to_object("Ceiling_Dome", bm, m["plaster"], self.shell)
        bm = bmesh.new()
        for x, y in c["downlights"]:
            zb.add_cylinder(bm, 0.045, 0.01, (x, y, H - 0.004), segments=20)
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
            "signature-trio": {"position": v(tc["niche_x"] - 0.35, 1.7, 1.75), "target": v(tc["niche_x"], D / 2 - 0.3, 2.3)},
            "left-wall": {"position": v(0.3, 1.9, 1.6), "target": v(-2.65, 2.4, 1.6)},
            "right-wall": {"position": v(-0.4, 1.6, 1.6), "target": v(2.65, 2.4, 1.6)},
        }
        return {
            "zb_spawn": {"position": v(sp["position"][0], sp["position"][1], eye), "look_at": v(sp["look_at"][0], sp["look_at"][1], eye), "eye_height": eye},
            "zb_views": views,
            "zb_stand": {"position": v(st["position"][0], st["position"][1], 0), "rotation_deg": st["rotation_deg"]},
        }


def add_store_preview_lights(cfg, coll):
    """Blender-only fill light standing in for the bounce light the Stage 4 bake will add."""
    tray = cfg["ceiling"]["tray"]
    for name, loc, size, energy in (("PreviewTray", (*tray["center"], cfg["room"]["ceiling"] - 0.05), 3.0, 160),
                                     ("PreviewFront", (0.0, -2.2, cfg["room"]["ceiling"] - 0.05), 3.0, 90)):
        data = bpy.data.lights.new(name, type="AREA")
        data.energy = energy
        data.size = size
        data.color = (1.0, 0.86, 0.7)
        obj = bpy.data.objects.new(name, data)
        obj.location = loc
        coll.objects.link(obj)


def main():
    args = zb.parse_args(ROOT / "blender/config/store.json", ROOT / "build/store.raw.glb",
                         extra=[(("--stand-config",), {"default": str(ROOT / "blender/config/stand.json")})])
    cfg = zb.load_config(args.config)
    zb.reset_scene()
    store = Store(cfg)
    store.build()

    store_objs = [o for o in bpy.context.scene.objects]
    out = zb.export_glb(args.out, selection=store_objs, scene_extras=store.scene_extras())
    print(f"[store] {len(store_objs)} objects, {store.slot_count} product slots -> {out} ({out.stat().st_size} bytes)")

    preview = None
    if args.render:
        preview = zb.collection("PreviewOnly")
        add_store_preview_lights(cfg, preview)
        rc = cfg["reference_camera"]
        cam = zb.add_camera("Ref_StoreRender", rc["position"], rc["look_at"], preview, hfov_deg=rc["horizontal_fov_deg"])
        zb.render_preview(cam, args.render, samples=args.samples, res=args.res, aspect=(1, 1))
        print(f"[store] reference-view preview (no stand) -> {args.render}")

    if args.blend or args.render:
        import build_stand

        stand_cfg = zb.load_config(args.stand_config)
        st = cfg["prestige_stand"]
        build_stand.build_stand(stand_cfg, zb.collection("PrestigeStand"), (*st["position"], 0), st["rotation_deg"])
    if args.blend:
        zb.save_blend(args.blend)
    if args.render:
        cam2 = zb.add_camera("EntranceView", (0.12, -3.3, 1.6), (0.0, 3.6, 1.7), preview, hfov_deg=80)
        alt = str(Path(args.render).with_name(Path(args.render).stem + "_entrance.png"))
        zb.render_preview(cam2, alt, samples=args.samples, res=args.res, aspect=(16, 10))
        print(f"[store] entrance preview -> {alt}")


if __name__ == "__main__":
    main()
