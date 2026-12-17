"""
Shared Blender helpers for the Malik's Aroma build scripts.

Every builder makes geometry with bmesh (no viewport, no operators that need a UI),
so scripts run identically in the Blender app, headless `blender -b`, or the pip `bpy` module.

Tags written as custom properties end up in glTF "extras" (three.js userData):
    zb_collider = True   visitor cannot walk through it
    zb_walkable = True   floor the visitor can click to walk on
    zb_type     = "product-slot" | "stand" | ...
"""

import argparse
import json
import math
import sys
from pathlib import Path

import bpy  # must be imported before bmesh/mathutils when running as the pip `bpy` module
import bmesh
from mathutils import Matrix, Vector

# --------------------------------------------------------------------------- setup


def parse_args(default_config, default_out, extra=None):
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    elif Path(argv[0]).name.lower().startswith("blender"):
        argv = []
    else:
        argv = argv[1:]
    p = argparse.ArgumentParser()
    p.add_argument("--config", default=str(default_config))
    p.add_argument("--out", default=str(default_out), help="GLB output path")
    p.add_argument("--blend", default=None, help="Also save a .blend file here")
    p.add_argument("--render", default=None, help="Also render a preview PNG from the reference camera")
    p.add_argument("--samples", type=int, default=48, help="Cycles samples for --render")
    p.add_argument("--res", type=int, default=900, help="Longest side in pixels for --render")
    for args, kwargs in extra or []:
        p.add_argument(*args, **kwargs)
    return p.parse_args(argv)


def load_config(path):
    return json.loads(Path(path).read_text())


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"


def collection(name, parent=None):
    coll = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(coll)
    return coll


# --------------------------------------------------------------------------- materials


TEXTURE_DIR = Path(__file__).resolve().parents[2] / "build" / "textures"


# Same curve as three.js NeutralToneMapping, so the browser matches the Blender previews.
VIEW_TRANSFORM = "Khronos PBR Neutral"


def make_material(name, spec):
    mat = bpy.data.materials.new(name)
    if hasattr(mat, "use_nodes") and not mat.use_nodes:
        mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    color = (*spec["color"], 1.0)
    bsdf.inputs["Base Color"].default_value = color
    if spec.get("image"):  # a fixed image on the mesh's own UVs (the label atlas)
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(spec["image"]), check_existing=True)
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if spec.get("texture"):
        # Tileable procedural texture (blender/lib/textures.py) on box-projected UVs (apply_box_uvs).
        import textures

        col_p, nrm_p = textures.ensure(spec["texture"], TEXTURE_DIR)
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(col_p), check_existing=True)
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        if nrm_p and spec.get("normal_strength", 1.0) > 0:
            ntex = nt.nodes.new("ShaderNodeTexImage")
            ntex.image = bpy.data.images.load(str(nrm_p), check_existing=True)
            ntex.image.colorspace_settings.name = "Non-Color"
            nmap = nt.nodes.new("ShaderNodeNormalMap")
            nmap.inputs["Strength"].default_value = spec.get("normal_strength", 1.0)
            nt.links.new(ntex.outputs["Color"], nmap.inputs["Color"])
            nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
        mat["zb_tile"] = spec.get("tile", 1.0)
    bsdf.inputs["Roughness"].default_value = spec.get("roughness", 0.6)
    bsdf.inputs["Metallic"].default_value = spec.get("metallic", 0.0)
    if spec.get("transmission"):
        bsdf.inputs["Transmission Weight"].default_value = spec["transmission"]
        bsdf.inputs["IOR"].default_value = 1.5
    if spec.get("coat"):  # lacquer / polish: exported as KHR_materials_clearcoat
        bsdf.inputs["Coat Weight"].default_value = spec["coat"]
        bsdf.inputs["Coat Roughness"].default_value = spec.get("coat_roughness", 0.05)
    if spec.get("emission"):
        bsdf.inputs["Emission Color"].default_value = (*spec.get("emission_color", spec["color"]), 1.0)
        bsdf.inputs["Emission Strength"].default_value = spec["emission"]
        mat["zb_emission"] = spec["emission"]  # the web reads it: a node-driven strength does not export
        mat["zb_emission_falloff"] = spec.get("emission_falloff", 0.0)
        if spec.get("emission_falloff"):
            # Frosted globe: brightest where it faces the eye, dimmer towards the rim.
            lw = nt.nodes.new("ShaderNodeLayerWeight")
            lw.inputs["Blend"].default_value = 0.5
            mp = nt.nodes.new("ShaderNodeMapRange")
            mp.inputs["To Min"].default_value = spec["emission"]
            mp.inputs["To Max"].default_value = spec["emission"] * (1 - spec["emission_falloff"])
            nt.links.new(lw.outputs["Facing"], mp.inputs["Value"])
            nt.links.new(mp.outputs["Result"], bsdf.inputs["Emission Strength"])
    mat.diffuse_color = color
    return mat


def apply_box_uvs(objects, force=False):
    """Box-project UVs for every polygon that uses a textured material (one with zb_tile): each face
    takes the two world axes across its dominant normal, divided by the material's tile size in
    metres. Side faces get (horizontal, height), so travertine beds run level and pine grain runs up."""
    for obj in objects:
        if obj.type != "MESH" or not (force or any(m and "zb_tile" in m for m in obj.data.materials)):
            continue
        if force and "zb_tile" not in "".join(k for m in obj.data.materials if m for k in m.keys()) and obj.data.uv_layers:
            continue  # untextured but already has UVs (e.g. printed labels)
        me = obj.data
        tiles = [m["zb_tile"] if (m and "zb_tile" in m) else 1.0 for m in me.materials]
        uv = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers[0]
        if uv.name == "Lightmap":
            continue
        mw = obj.matrix_world
        rot = mw.to_3x3()
        for poly in me.polygons:
            n = rot @ poly.normal
            ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
            t = tiles[poly.material_index] if poly.material_index < len(tiles) else 1.0
            for li in poly.loop_indices:
                co = mw @ me.vertices[me.loops[li].vertex_index].co
                if az >= ax and az >= ay:
                    u, v = co.x, co.y
                elif ax >= ay:
                    u, v = co.y, co.z
                else:
                    u, v = co.x, co.z
                uv.data[li].uv = (u / t, v / t)


def make_materials(specs, prefix):
    return {name: make_material(f"{prefix}_{name}", spec) for name, spec in specs.items()}


# --------------------------------------------------------------------------- mesh primitives


def to_object(name, bm, mat, coll, props=None, smooth=False):
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    if isinstance(mat, (list, tuple)):
        for m in mat:
            mesh.materials.append(m)
    else:
        mesh.materials.append(mat)
    if smooth:
        for poly in mesh.polygons:
            poly.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    for k, v in (props or {}).items():
        obj[k] = v
    return obj


def add_box(bm, size, center, rot_z=0.0):
    geom = bmesh.ops.create_cube(bm, size=1.0)
    verts = geom["verts"]
    bmesh.ops.scale(bm, vec=Vector(size), verts=verts)
    if rot_z:
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(rot_z, 3, "Z"), verts=verts)
    bmesh.ops.translate(bm, vec=Vector(center), verts=verts)
    return verts


def box(name, size, center, mat, coll, props=None):
    bm = bmesh.new()
    add_box(bm, size, center)
    return to_object(name, bm, mat, coll, props)


def add_cylinder(bm, radius, depth, center, segments=32, radius2=None):
    geom = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segments,
        radius1=radius, radius2=radius if radius2 is None else radius2, depth=depth,
    )
    bmesh.ops.translate(bm, vec=Vector(center), verts=geom["verts"])
    return geom["verts"]


def add_sphere(bm, radius, center, u=32, v=16):
    geom = bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=radius)
    bmesh.ops.translate(bm, vec=Vector(center), verts=geom["verts"])
    return geom["verts"]


def extrude_profile(bm, pts2d, thickness, plane="XZ", offset=0.0):
    """Extrude a closed 2D polygon. plane XZ: profile in X/Z, extruded along +Y from `offset`.
    plane XY: profile in X/Y, extruded along +Z from `offset`."""
    if plane == "XZ":
        verts = [bm.verts.new((x, offset, z)) for x, z in pts2d]
        direction = Vector((0, thickness, 0))
    else:
        verts = [bm.verts.new((x, y, offset)) for x, y in pts2d]
        direction = Vector((0, 0, thickness))
    face = bm.faces.new(verts)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    moved = [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=direction, verts=moved)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return verts + moved


def lathe(bm, profile, segments=32, center=(0, 0, 0)):
    """Revolve a list of (radius, z) points (bottom to top) around Z. Caps the ends."""
    cx, cy, cz = center
    rings = []
    for r, z in profile:
        ring = []
        for i in range(segments):
            a = 2 * math.pi * i / segments
            ring.append(bm.verts.new((cx + r * math.cos(a), cy + r * math.sin(a), cz + z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if profile[0][0] > 1e-4:
        bm.faces.new(list(reversed(rings[0])))
    if profile[-1][0] > 1e-4:
        bm.faces.new(rings[-1])
    return rings


# --------------------------------------------------------------------------- curves and outlines


def catmull_rom(points, samples_per_seg=12):
    pts = [Vector((p[0], p[1], 0)) for p in points]
    pts = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        for s in range(samples_per_seg):
            t = s / samples_per_seg
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(pts[-2])
    return out


def ribbon(bm, centerline, width, z):
    """Flat strip following a 2D polyline (floor inlays). `width` is a number, or a list with
    one width per centerline point (the reference rivers taper as they recede)."""
    widths = width if isinstance(width, (list, tuple)) else [width] * len(centerline)
    left, right = [], []
    for i, p in enumerate(centerline):
        a = centerline[max(i - 1, 0)]
        b = centerline[min(i + 1, len(centerline) - 1)]
        t = (b - a).normalized()
        n = Vector((-t.y, t.x, 0)) * (widths[i] / 2)
        left.append(bm.verts.new((p.x + n.x, p.y + n.y, z)))
        right.append(bm.verts.new((p.x - n.x, p.y - n.y, z)))
    for i in range(len(centerline) - 1):
        bm.faces.new((right[i], right[i + 1], left[i + 1], left[i]))


def resample(values, n_out):
    """Linearly resample a list of numbers to n_out values (widths along a spline)."""
    if len(values) == 1:
        return values * n_out
    out = []
    for i in range(n_out):
        t = i / (n_out - 1) * (len(values) - 1)
        k = min(int(t), len(values) - 2)
        f = t - k
        out.append(values[k] * (1 - f) + values[k + 1] * f)
    return out


def offset_polygon(pts, d):
    """Inset (d > 0) a counter-clockwise closed 2D polygon by d with mitred corners."""
    n = len(pts)
    out = []
    for i in range(n):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        e0, e1 = (p1 - p0).normalized(), (p2 - p1).normalized()
        n0, n1 = Vector((-e0.y, e0.x)), Vector((-e1.y, e1.x))  # inward normals for CCW
        m = n0 + n1
        if m.length < 1e-6:
            m = n0
        m.normalize()
        cos_half = max(m.dot(n1), 0.35)
        q = p1 + m * (d / cos_half)
        out.append((q.x, q.y))
    return out


def pillow_extrude(bm, pts, y_back, y_front, radius, steps=6):
    """Extrude a closed CCW outline (x, z) from y_back toward y_front (y_front < y_back, i.e. toward
    the room) with the front edge rounded over by `radius`, like an upholstered or lacquered headboard."""
    rings = []
    body = y_back - y_front - radius
    rings.append([bm.verts.new((x, y_back, z)) for x, z in pts])
    for k in range(steps + 1):
        a = (math.pi / 2) * k / steps
        inset = radius * (1 - math.cos(a))
        y = y_back - body - radius * math.sin(a)
        ring = offset_polygon(pts, inset) if inset > 1e-6 else pts
        rings.append([bm.verts.new((x, y, z)) for x, z in ring])
    n = len(pts)
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])


def rounded_outline(width, height, radii, segments=10):
    """Counter-clockwise wall-local outline (u, v) of a panel with optional rounded top corners.
    radii = (top_left, top_right)."""
    hw = width / 2
    rl, rr = radii
    pts = [(-hw, 0.0), (hw, 0.0)]
    if rr > 0:
        pts += [(hw - rr + rr * math.cos(math.pi / 2 * i / segments), height - rr + rr * math.sin(math.pi / 2 * i / segments)) for i in range(segments + 1)]
    else:
        pts.append((hw, height))
    if rl > 0:
        pts += [(-hw + rl - rl * math.sin(math.pi / 2 * i / segments), height - rl + rl * math.cos(math.pi / 2 * i / segments)) for i in range(segments + 1)]
    else:
        pts.append((-hw, height))
    return pts


def ellipse_outline(width, height, center_v, segments=64):
    """Counter-clockwise wall-local ellipse outline (u, v)."""
    return [(width / 2 * math.cos(2 * math.pi * i / segments), center_v + height / 2 * math.sin(2 * math.pi * i / segments)) for i in range(segments)]


def arch_outline(width, spring, height, segments=24):
    """Closed outline (u, v) of an arch: vertical sides up to `spring`, elliptical top to `height`."""
    hw = width / 2
    rise = height - spring
    pts = [(-hw, 0.0), (hw, 0.0), (hw, spring)]
    for i in range(1, segments):
        a = math.pi * i / segments
        pts.append((hw * math.cos(a), spring + rise * math.sin(a)))
    pts.append((-hw, spring))
    return pts


def arch_curve(width, spring, height, segments=32):
    """Open path of an arch outline from bottom-left, over the top, to bottom-right."""
    hw = width / 2
    rise = height - spring
    pts = [(-hw, 0.0), (-hw, spring)]
    for i in range(1, segments):
        a = math.pi - math.pi * i / segments
        pts.append((hw * math.cos(a), spring + rise * math.sin(a)))
    pts += [(hw, spring), (hw, 0.0)]
    return pts


def place_on_wall(u, v, wall, w_offset=0.0):
    """Map wall-local (u along wall, v up, w out of wall into room) to world, for a wall spec
    {"origin": (x, y), "u_dir": (ux, uy), "normal": (nx, ny)}."""
    ox, oy = wall["origin"]
    ux, uy = wall["u_dir"]
    nx, ny = wall["normal"]
    return (ox + ux * u + nx * w_offset, oy + uy * u + ny * w_offset, v)


def prism_on_wall(bm, outline, wall, w_from, w_to):
    """Extrude a wall-local 2D outline between two distances from the wall face."""
    a = [bm.verts.new(place_on_wall(u, v, wall, w_from)) for u, v in outline]
    b = [bm.verts.new(place_on_wall(u, v, wall, w_to)) for u, v in outline]
    n = len(outline)
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])


def tube_on_wall(bm, path, wall, radius_w, thickness, w_from, w_to):
    """Flat band (width `thickness`) following an open wall-local path, between two wall depths.
    Used for arch trims and glow strips."""
    def offset_path(path, d):
        out = []
        for i, (u, v) in enumerate(path):
            pu, pv = path[max(i - 1, 0)]
            nu, nv = path[min(i + 1, len(path) - 1)]
            tu, tv = nu - pu, nv - pv
            ln = math.hypot(tu, tv) or 1
            out.append((u + (-tv / ln) * d, v + (tu / ln) * d))
        return out

    inner = offset_path(path, -thickness / 2)
    outer = offset_path(path, thickness / 2)
    for w0, w1 in ((w_from, w_to),):
        ia = [bm.verts.new(place_on_wall(u, v, wall, w0)) for u, v in inner]
        oa = [bm.verts.new(place_on_wall(u, v, wall, w0)) for u, v in outer]
        ib = [bm.verts.new(place_on_wall(u, v, wall, w1)) for u, v in inner]
        ob = [bm.verts.new(place_on_wall(u, v, wall, w1)) for u, v in outer]
        for i in range(len(path) - 1):
            bm.faces.new((ib[i], ob[i], ob[i + 1], ib[i + 1]))  # front
            bm.faces.new((ia[i], ia[i + 1], oa[i + 1], oa[i]))  # back
            bm.faces.new((oa[i], oa[i + 1], ob[i + 1], ob[i]))  # outer side
            bm.faces.new((ia[i], ib[i], ib[i + 1], ia[i + 1]))  # inner side
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])


def annulus(bm, center, outer_fn, inner_fn, z, segments=96):
    """Flat ring between two closed shapes given as angle -> (x, y) offset functions."""
    cx, cy = center
    o = [bm.verts.new((cx + outer_fn(2 * math.pi * i / segments)[0], cy + outer_fn(2 * math.pi * i / segments)[1], z)) for i in range(segments)]
    n = [bm.verts.new((cx + inner_fn(2 * math.pi * i / segments)[0], cy + inner_fn(2 * math.pi * i / segments)[1], z)) for i in range(segments)]
    for i in range(segments):
        j = (i + 1) % segments
        bm.faces.new((o[i], o[j], n[j], n[i]))


def ellipse_fn(rx, ry):
    return lambda a: (rx * math.cos(a), ry * math.sin(a))


def rect_fn(cx, cy, xmin, xmax, ymin, ymax):
    """Ray from (cx, cy) at angle a to the rectangle boundary, as an offset."""
    def f(a):
        dx, dy = math.cos(a), math.sin(a)
        ts = []
        if dx > 1e-9: ts.append((xmax - cx) / dx)
        if dx < -1e-9: ts.append((xmin - cx) / dx)
        if dy > 1e-9: ts.append((ymax - cy) / dy)
        if dy < -1e-9: ts.append((ymin - cy) / dy)
        t = min(ts)
        return (dx * t, dy * t)
    return f


def wall_band(bm, center, shape_fn, z0, z1, segments=96):
    """Vertical band following a closed shape (ceiling coves)."""
    cx, cy = center
    lo = [bm.verts.new((cx + shape_fn(2 * math.pi * i / segments)[0], cy + shape_fn(2 * math.pi * i / segments)[1], z0)) for i in range(segments)]
    hi = [bm.verts.new((v.co.x, v.co.y, z1)) for v in lo]
    for i in range(segments):
        j = (i + 1) % segments
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))


def flutes(bm, length, height, flute_w, depth, origin, u_dir, normal, z0=0.0, segments=6):
    """Row of vertical half-round flutes standing proud of a surface.
    origin = start point (x, y) on the surface, u_dir = run direction, normal = outward."""
    n = max(1, int(round(length / flute_w)))
    fw = length / n
    ux, uy = u_dir
    nx, ny = normal
    for k in range(n):
        cu = (k + 0.5) * fw
        ring_lo, ring_hi = [], []
        for s in range(segments + 1):
            a = math.pi * s / segments
            du = -math.cos(a) * fw / 2
            dw = math.sin(a) * depth
            x = origin[0] + ux * (cu + du) + nx * dw
            y = origin[1] + uy * (cu + du) + ny * dw
            ring_lo.append(bm.verts.new((x, y, z0)))
            ring_hi.append(bm.verts.new((x, y, z0 + height)))
        for s in range(segments):
            bm.faces.new((ring_lo[s], ring_lo[s + 1], ring_hi[s + 1], ring_hi[s]))


# --------------------------------------------------------------------------- operations


def boolean_difference(target, cutters):
    for c in cutters:
        mod = target.modifiers.new(f"cut_{c.name}", "BOOLEAN")
        mod.operation = "DIFFERENCE"
        mod.solver = "EXACT"
        mod.object = c
        if hasattr(mod, "material_mode"):
            mod.material_mode = "TRANSFER"  # cut faces take the cutter's material
    deps = bpy.context.evaluated_depsgraph_get()
    evaluated = target.evaluated_get(deps)
    mesh = bpy.data.meshes.new_from_object(evaluated)
    old = target.data
    target.modifiers.clear()
    target.data = mesh
    bpy.data.meshes.remove(old)
    for c in cutters:
        bpy.data.objects.remove(c, do_unlink=True)


def text_mesh(name, body, size, depth, mat, coll, align="CENTER", font=None, spacing=1.0, cap_height=None, width=None):
    """Lettering as a mesh. With cap_height the size is solved so capitals are exactly that tall;
    with width the letter spacing is solved so the line is exactly that wide."""
    def build(sz, sp):
        curve = bpy.data.curves.new(name, "FONT")
        if font:
            curve.font = bpy.data.fonts.load(str(font), check_existing=True)
        curve.body = body
        curve.size = sz
        curve.space_character = sp
        curve.extrude = depth / 2
        curve.align_x = align
        curve.align_y = "CENTER"
        tmp = bpy.data.objects.new(name + "_tmp", curve)
        bpy.context.scene.collection.objects.link(tmp)
        deps = bpy.context.evaluated_depsgraph_get()
        mesh = bpy.data.meshes.new_from_object(tmp.evaluated_get(deps))
        bpy.data.objects.remove(tmp, do_unlink=True)
        bpy.data.curves.remove(curve)
        xs = [v.co.x for v in mesh.vertices]
        ys = [v.co.y for v in mesh.vertices]
        return mesh, max(xs) - min(xs), max(ys) - min(ys)

    mesh, w, h = build(size, spacing)
    if cap_height:
        size = size * cap_height / h
        bpy.data.meshes.remove(mesh)
        mesh, w, h = build(size, spacing)
    if width and len(body) > 1:
        # Width grows linearly with spacing: probe once, then solve.
        mesh2, w2, _ = build(size, spacing + 0.5)
        bpy.data.meshes.remove(mesh2)
        spacing = spacing + 0.5 * (width - w) / (w2 - w)
        bpy.data.meshes.remove(mesh)
        mesh, w, h = build(size, spacing)
    mesh.materials.clear()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    return obj


def to_yup(v):
    return [round(v[0], 5), round(v[2], 5), round(-v[1], 5)]


# --------------------------------------------------------------------------- output


def export_glb(out, selection=None, scene_extras=None):
    out = Path(out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    for k, v in (scene_extras or {}).items():
        bpy.context.scene[k] = v
    kwargs = dict(
        filepath=str(out), export_format="GLB", export_extras=True, export_yup=True,
        export_apply=True, export_lights=False, export_cameras=False,
    )
    if selection is not None:
        for o in bpy.context.scene.objects:
            o.select_set(o in selection)
        kwargs["use_selection"] = True
    bpy.ops.export_scene.gltf(**kwargs)
    return out


def save_blend(path):
    path = Path(path).resolve()
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(path))


def add_camera(name, position, look_at, coll, hfov_deg=None, lens_mm=None, shift=(0.0, 0.0)):
    data = bpy.data.cameras.new(name)
    data.shift_x, data.shift_y = shift
    if hfov_deg:
        data.sensor_fit = "HORIZONTAL"
        data.angle = math.radians(hfov_deg)
    if lens_mm:
        data.sensor_fit = "HORIZONTAL"
        data.sensor_width = 36
        data.lens = lens_mm
    cam = bpy.data.objects.new(name, data)
    cam.location = position
    direction = Vector(look_at) - Vector(position)
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    coll.objects.link(cam)
    return cam


def render_preview(camera, out, samples=48, res=900, aspect=(1, 1), world_color=(0.02, 0.018, 0.016), world_strength=1.0, exposure=0.0):
    scene = bpy.context.scene
    scene.camera = camera
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.view_settings.view_transform = VIEW_TRANSFORM
    scene.view_settings.exposure = exposure
    w, h = aspect
    scale = res / max(w, h)
    scene.render.resolution_x = int(w * scale)
    scene.render.resolution_y = int(h * scale)
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    if scene.world is None:
        scene.world = bpy.data.worlds.new("World")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (*world_color, 1)
    bg.inputs["Strength"].default_value = world_strength
    out = Path(out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(out)
    bpy.ops.render.render(write_still=True)
    return out
