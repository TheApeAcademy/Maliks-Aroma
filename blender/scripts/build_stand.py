"""
Malik's Aroma: prestige stand (tree trunk) builder, blockout stage.

    blender -b -P blender/scripts/build_stand.py -- --out build/stand.raw.glb --render build/stand_preview.png

Builds the stump, the twisting trunk with root flares and the face knots (two eyes, mouth),
the round slab shelves, the branch arms that hold them up, and placeholder bottles in every
position measured from reference/prestige-stand.jpg. Everything hangs off one root empty,
"PrestigeStand", so the web app can spin the whole stand.

Stage 3 replaces the trunk surface detail with the photo projection; positions stay.
"""

import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "lib"))

import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Matrix, Vector, noise  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import zb  # noqa: E402

ROOT = HERE.parent.parent


def polar(radius, azimuth_deg):
    """Stand-local XY for a radius/azimuth. 0 = front (toward the visitor, -Y), +90 = visitor's right (+X)."""
    a = math.radians(azimuth_deg)
    return radius * math.sin(a), -radius * math.cos(a)


def interp(profile, h):
    if h <= profile[0][0]:
        return profile[0][1]
    for (h0, r0), (h1, r1) in zip(profile, profile[1:]):
        if h <= h1:
            t = (h - h0) / (h1 - h0)
            return r0 + (r1 - r0) * t
    return profile[-1][1]


def angdiff(a, b):
    return (a - b + math.pi) % (2 * math.pi) - math.pi


# --------------------------------------------------------------------------- trunk


def surface_radius(cfg, phi, h):
    """Trunk surface radius at angle phi and height h (stand-local, h from the stump top)."""
    t = cfg["trunk"]
    prof = t["radius_profile"]
    top = prof[-1][0]
    base_r = interp(prof, max(h, 0))
    twist = math.radians(t["twist_deg"]) * (h / top)
    r = base_r
    if h < 0.35:  # root flares spreading onto the stump
        fl = max(0.0, math.cos(t["root_flares"] * (phi + twist + 0.4))) ** 6
        r += 0.12 * ((0.35 - max(h, 0)) / 0.35) ** 2.6 * fl
    r += t["lumpiness"] * noise.noise(Vector((math.sin(phi) * 3, math.cos(phi) * 3, h * 6)))
    for kt in cfg["knots"]:
        sx, sy = kt["size"]
        du = angdiff(phi, math.radians(kt["azimuth"])) * base_r / sx
        dv = (h - kt["height"]) / sy
        rho = math.sqrt(du * du + dv * dv)
        r -= kt["depth"] * math.exp(-rho * rho * 2.2)                     # hollow, or a lump when depth < 0
        r += kt.get("rim", 0.0) * math.exp(-((rho - 1.05) / 0.22) ** 2)  # raised growth ring
    return r


def build_trunk(cfg, mats, coll, z0):
    prof = cfg["trunk"]["radius_profile"]
    top = prof[-1][0]
    segs, step = 112, 0.009
    bm = bmesh.new()
    rings = []
    n_rings = int(top / step) + 1
    for k in range(-2, n_rings + 1):
        h = min(k * step, top)
        ring = []
        for i in range(segs):
            phi = 2 * math.pi * i / segs
            r = surface_radius(cfg, phi, h)
            ring.append(bm.verts.new((math.sin(phi) * r, -math.cos(phi) * r, z0 + h)))
        rings.append(ring)
    for a in range(len(rings) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new((rings[a][i], rings[a][j], rings[a + 1][j], rings[a + 1][i]))
    bm.faces.new(rings[-1])
    bvh = BVHTree.FromBMesh(bm)
    obj = zb.to_object("Trunk", bm, mats["pine"], coll, {"zb_type": "stand-trunk"}, smooth=True)

    def on_surface(phi, h, lift):
        """Point on the actual (faceted) trunk mesh at angle phi and height h, lifted off it."""
        out = Vector((math.sin(phi), -math.cos(phi), 0.0))
        hit = bvh.ray_cast(out * 0.8 + Vector((0, 0, z0 + h)), -out, 1.0)
        if hit[0] is None:
            r = surface_radius(cfg, phi, h)
            return Vector((out.x * r, out.y * r, z0 + h)) + out * lift
        return hit[0] + out * lift

    # Knot colouring as thin conforming patches with smooth elliptical edges: the dark heart of each
    # hollow, and the darker growth ring round it.
    hearts, rings_bm = bmesh.new(), bmesh.new()
    for kt in cfg["knots"]:
        sx, sy = kt["size"]
        bands = []
        if kt.get("kind") == "hollow":
            bands.append((hearts, 0.0, kt.get("heart", 0.6)))
        if not kt.get("plain") and (kt.get("rim", 0) > 0 or kt.get("kind") == "bulge"):
            bands.append((rings_bm, kt.get("ring", [0.8, 1.25])[0], kt.get("ring", [0.8, 1.25])[1]))
        for target, r0, r1 in bands:
            nr, na = 6, 40
            grid = []
            for ir in range(nr + 1):
                rho = r0 + (r1 - r0) * ir / nr
                row = []
                for ia in range(na):
                    th = 2 * math.pi * ia / na
                    h = kt["height"] + rho * math.cos(th) * sy
                    base_r = interp(prof, max(h, 0))
                    phi = math.radians(kt["azimuth"]) + rho * math.sin(th) * sx / base_r
                    row.append(target.verts.new(on_surface(phi, h, 0.0015)))
                grid.append(row)
            for ir in range(nr):
                for ia in range(na):
                    ja = (ia + 1) % na
                    if r0 == 0 and ir == 0:
                        continue
                    target.faces.new((grid[ir][ia], grid[ir][ja], grid[ir + 1][ja], grid[ir + 1][ia]))
            if r0 == 0:  # close the centre with a fan from the first ring
                ctr = grid[0][0]
                for ia in range(na):
                    ja = (ia + 1) % na
                    a, b = grid[1][ia], grid[1][ja]
                    if len({ctr, a, b}) == 3:
                        target.faces.new((ctr, a, b))
    for target in (hearts, rings_bm):
        bmesh.ops.recalc_face_normals(target, faces=target.faces[:])
        # make sure normals point outward (away from the trunk axis)
        for f in target.faces:
            c = f.calc_center_median()
            if f.normal.dot(Vector((c.x, c.y, 0))) < 0:
                f.normal_flip()
    h_obj = zb.to_object("Trunk_KnotHearts", hearts, mats["knot"], coll, smooth=True)
    r_obj = zb.to_object("Trunk_KnotRings", rings_bm, mats["knot_ring"], coll, smooth=True)
    return obj, [h_obj, r_obj]


def trunk_radius(cfg, h):
    return interp(cfg["trunk"]["radius_profile"], h)


# --------------------------------------------------------------------------- shelves and branches


def sweep(bm, path, r0, r1, segs=12):
    rings = []
    n = len(path)
    for i, p in enumerate(path):
        tan = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        side = tan.cross(Vector((0, 0, 1)))
        if side.length < 1e-4:
            side = Vector((1, 0, 0))
        side.normalize()
        up = side.cross(tan).normalized()
        r = r0 + (r1 - r0) * i / (n - 1)
        ring = []
        for s in range(segs):
            a = 2 * math.pi * s / segs
            ring.append(bm.verts.new(p + side * math.cos(a) * r + up * math.sin(a) * r))
        rings.append(ring)
    for a in range(n - 1):
        for s in range(segs):
            t = (s + 1) % segs
            bm.faces.new((rings[a][s], rings[a][t], rings[a + 1][t], rings[a + 1][s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])


def build_shelves(cfg, mats, coll, z0, root):
    th = cfg["shelf_thickness"]
    br = cfg["branch"]
    dh = cfg.get("dowel_holes")
    out = {}
    holes = bmesh.new()
    for s in cfg["shelves"]:
        cx, cy = polar(s["offset"], s["azimuth"])
        top = z0 + s["height"]
        bm = bmesh.new()
        zb.add_cylinder(bm, s["diameter"] / 2, th, (cx, cy, top - th / 2), segments=72)
        for f in bm.faces:  # live edge round the rim in the darker end-grain tone
            f.material_index = 1 if abs(f.normal.z) < 0.5 else 0
        props = {"zb_type": "stand-shelf", "shelf_id": s["id"]}
        if s.get("inferred"):
            props["inferred"] = True
        obj = zb.to_object(f"Shelf_{s['id']}", bm, [mats["pine"], mats["pine_end"]], coll, props)
        obj.parent = root
        out[s["id"]] = (Vector((cx, cy, top)), s)
        if dh:
            # Dowel hole under the rim, on the side facing outward from the trunk.
            ox, oy = polar(1.0, s["azimuth"]) if s["offset"] else (0.0, -1.0)
            rr = s["diameter"] / 2 - dh["inset"]
            zb.add_cylinder(holes, dh["radius"], 0.004, (cx + ox * rr, cy + oy * rr, top - th - 0.0015), segments=12)

        if s["id"] in cfg.get("unsupported_shelves", []):
            continue
        # Branch arm: leaves the trunk below the shelf and curves up into its underside.
        h0 = s["height"] - br["drop"]
        rt = trunk_radius(cfg, h0) * 0.7
        dx, dy = polar(1.0, s["azimuth"])
        p0 = Vector((dx * rt, dy * rt, z0 + h0))
        p2 = Vector((cx * 0.95, cy * 0.95, top - th))
        p1 = Vector((dx * (rt + 0.06), dy * (rt + 0.06), z0 + h0 + 0.02))
        path = [(1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t * t * p2 for t in (i / 14 for i in range(15))]
        bm = bmesh.new()
        sweep(bm, path, br["radius"], br.get("tip_radius", br["radius"] * 0.75))
        arm = zb.to_object(f"Branch_{s['id']}", bm, mats["pine"], coll, {"zb_type": "stand-branch"}, smooth=True)
        arm.parent = root
    if dh:
        obj = zb.to_object("Shelf_DowelHoles", holes, mats["knot"], coll)
        obj.parent = root
    return out


# --------------------------------------------------------------------------- bottles


def add_bottle(bm, shape, base):
    """Placeholder bottle at `base` (x, y, z of its bottom). Body faces use material 0, cap material 1/2."""
    bx, by, bz = base
    before = set(bm.faces)
    h = shape["h"]
    if shape["kind"] == "box":
        bh = h * 0.8
        zb.add_box(bm, (shape["w"], shape["d"], bh), (bx, by, bz + bh / 2))
        neck_r = min(shape["w"], shape["d"]) * 0.18
        zb.add_cylinder(bm, neck_r, h * 0.08, (bx, by, bz + bh + h * 0.04), segments=16)
        neck_top = bz + bh + h * 0.08
    else:
        r = shape["r"]
        sh = h * shape["shoulder"]
        nr = r * 0.32
        prof = [(r * 0.92, 0), (r, 0.01), (r, sh), (r * 0.8, sh + h * 0.05), (nr * 1.3, sh + h * 0.1), (nr, sh + h * 0.12), (nr, h * 0.88)]
        zb.lathe(bm, prof, segments=24, center=(bx, by, bz))
        neck_r = nr
        neck_top = bz + h * 0.88
    body_faces = set(bm.faces) - before
    for f in body_faces:
        f.material_index = 0
    before = set(bm.faces)
    cap = shape.get("cap", "black")
    cap_h = h * 0.11
    cap_r = neck_r * (1.25 if cap == "cork" else 1.45)
    if cap == "glass":
        zb.add_sphere(bm, neck_r * 1.6, (bx, by, neck_top + neck_r * 1.2), u=16, v=8)
    else:
        zb.add_cylinder(bm, cap_r, cap_h, (bx, by, neck_top + cap_h / 2), segments=16)
    for f in set(bm.faces) - before:
        f.material_index = {"cork": 1, "black": 2, "glass": 0}[cap]


def place_bottle(name, shape_name, shapes, pos, mats, coll, root, props):
    bm = bmesh.new()
    add_bottle(bm, shapes[shape_name], pos)
    obj = zb.to_object(name, bm, [mats["placeholder_bottle"], mats["cork"], mats["black_cap"]], coll,
                       {"zb_type": "product-slot", "zone": "prestige-stand", "shape": shape_name, **props})
    obj.parent = root
    return obj


def build_bottles(cfg, shelves, mats, coll, z0, root):
    b = cfg["bottles"]
    shapes = b["shapes"]
    count = 0
    for shelf_id, names in b["placements"].items():
        if shelf_id == "stump_ring":
            continue
        if not names:
            continue
        center, s = shelves[shelf_id]
        k = len(names)
        if s["offset"] == 0:  # top cap: bottles stand on a ring around the trunk, facing front
            for i, nm in enumerate(names):
                az = (i - (k - 1) / 2) * 38
                x, y = polar(0.165, az)
                place_bottle(f"Bottle_{shelf_id}_{i + 1}", nm, shapes, (x, y, center.z), mats, coll, root, {"shelf_id": shelf_id, "slot_index": i + 1})
                count += 1
            continue
        radial = Vector((center.x, center.y, 0)).normalized()
        tangent = Vector((-radial.y, radial.x, 0))
        spacing = min(0.12, (s["diameter"] * 0.8) / max(k, 1))
        for i, nm in enumerate(names):
            p = center + radial * 0.06 + tangent * spacing * (i - (k - 1) / 2)
            place_bottle(f"Bottle_{shelf_id}_{i + 1}", nm, shapes, (p.x, p.y, center.z), mats, coll, root, {"shelf_id": shelf_id, "slot_index": i + 1})
            count += 1
    ring = b["placements"]["stump_ring"]
    for i in range(ring["count"]):
        az = 360 * i / ring["count"]
        x, y = polar(ring["radius"], az)
        nm = ring["cycle"][i % len(ring["cycle"])]
        place_bottle(f"Bottle_Stump_{i + 1:02d}", nm, shapes, (x, y, z0), mats, coll, root, {"shelf_id": "stump", "slot_index": i + 1})
        count += 1
    return count


# --------------------------------------------------------------------------- entry points


def build_stand(cfg, coll, location=(0, 0, 0), rotation_deg=0.0):
    """Build the whole stand under a root empty. Returns the root."""
    mats = zb.make_materials(cfg["materials"], "Stand")
    root = bpy.data.objects.new("PrestigeStand", None)
    root.empty_display_type = "CIRCLE"
    root["zb_type"] = "stand"
    coll.objects.link(root)

    stump = cfg["stump"]
    z0 = stump["height"]
    bm = bmesh.new()
    zb.add_cylinder(bm, stump["diameter"] / 2, stump["height"], (0, 0, stump["height"] / 2), segments=72)
    s = zb.to_object("Stump", bm, mats["pine"], coll, {"zb_type": "stand-stump", "zb_collider": True})
    s.parent = root
    trunk, knot_patches = build_trunk(cfg, mats, coll, z0)
    trunk.parent = root
    for o in knot_patches:
        o.parent = root
    shelves = build_shelves(cfg, mats, coll, z0, root)
    n = build_bottles(cfg, shelves, mats, coll, z0, root)

    root.location = location
    root.rotation_euler = (0, 0, math.radians(rotation_deg))
    return root, n


def add_stand_preview_lights(coll, target=(0, 0, 1.4)):
    key = bpy.data.lights.new("StandKey", type="SPOT")
    key.energy = 260
    key.spot_size = math.radians(55)
    key.spot_blend = 0.6
    key.color = (1.0, 0.82, 0.6)
    k = bpy.data.objects.new("StandKey", key)
    k.location = (1.2, -3.5, 3.4)
    k.rotation_euler = (Vector(target) - k.location).to_track_quat("-Z", "Y").to_euler()
    coll.objects.link(k)
    fill = bpy.data.lights.new("StandFill", type="AREA")
    fill.energy = 40
    fill.size = 2.0
    fill.color = (1.0, 0.9, 0.8)
    f = bpy.data.objects.new("StandFill", fill)
    f.location = (-1.5, -1.2, 1.4)
    f.rotation_euler = (Vector(target) - f.location).to_track_quat("-Z", "Y").to_euler()
    coll.objects.link(f)


def main():
    args = zb.parse_args(ROOT / "blender/config/stand.json", ROOT / "build/stand.raw.glb")
    cfg = zb.load_config(args.config)
    zb.reset_scene()
    coll = zb.collection("PrestigeStand")
    root, n = build_stand(cfg, coll)

    if args.blend:
        zb.save_blend(args.blend)
    stand_objs = [root] + list(root.children_recursive)
    out = zb.export_glb(args.out, selection=stand_objs)
    print(f"[stand] {len(stand_objs)} objects, {n} bottle slots -> {out} ({out.stat().st_size} bytes)")

    if args.render:
        preview = zb.collection("PreviewOnly")
        add_stand_preview_lights(preview)
        pc = cfg["preview_camera"]
        cam = zb.add_camera("Ref_StandPhoto", pc["position"], pc["look_at"], preview, lens_mm=pc["lens_mm"])
        zb.render_preview(cam, args.render, samples=args.samples, res=args.res, aspect=(1167, 1778))
        print(f"[stand] preview -> {args.render}")


if __name__ == "__main__":
    main()
