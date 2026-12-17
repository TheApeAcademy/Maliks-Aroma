"""
Stage 4: the light rig and the lightmap bake.

The rig is built from store.json "lighting" and from the glowing geometry the store already has:
every LED strip, cove and back glow (the LightFixtures objects) is turned into a row of small
lights, so what glows in the model is what lights the room. Downlights, cove washes, pendant
bulbs and niche lights are added from the measured positions.

The bake renders the room's light (direct and bounced, without surface colour) into lightmap
atlases on a second UV set. The web app multiplies them back onto the materials, so the browser
shows Cycles lighting without computing any of it.
"""

import math
from pathlib import Path

import bpy  # noqa: F401
import numpy as np
from mathutils import Vector

import zb


def kelvin_rgb(k):
    """Approximate linear RGB of a black-body light (good enough for 2200 to 6500 K)."""
    t = k / 100.0
    r = 255.0 if t <= 66 else 329.7 * (t - 60) ** -0.1332
    g = 99.47 * math.log(t) - 161.12 if t <= 66 else 288.12 * (t - 60) ** -0.0755
    b = 255.0 if t >= 66 else (0.0 if t <= 19 else 138.52 * math.log(t - 10) - 305.04)
    c = [min(255.0, max(0.0, v)) / 255.0 for v in (r, g, b)]
    return [((v + 0.055) / 1.055) ** 2.4 for v in c]


def light(coll, name, kind, loc, power, color, radius=0.02, rot=(0, 0, 0), **kw):
    data = bpy.data.lights.new(name, type=kind)
    data.energy = power
    data.color = color
    if kind in ("POINT", "SPOT"):
        data.shadow_soft_size = radius
    for k, v in kw.items():
        setattr(data, k, v)
    obj = bpy.data.objects.new(name, data)
    obj.location = loc
    obj.rotation_euler = rot
    coll.objects.link(obj)
    if hasattr(obj, "visible_camera"):
        obj.visible_camera = False
    return obj


def strip_points(obj, spacing):
    """Sample a glowing strip of any shape (straight LED, arch, ring) into points `spacing` apart."""
    mw = obj.matrix_world
    pts = [mw @ v.co for v in obj.data.vertices]
    cells = {}
    for p in pts:
        key = (round(p.x / spacing), round(p.y / spacing), round(p.z / spacing))
        cells.setdefault(key, []).append(p)
    return [sum(c, Vector()) / len(c) for c in cells.values()]


def add_rig(cfg, coll):
    L = cfg["lighting"]
    warm = kelvin_rgb(L["kelvin"])
    n = 0
    ceil = cfg["room"]["ceiling"]
    c = cfg["ceiling"]

    # Downlights: narrow-ish spots straight down from every can in the ceiling.
    d = L["downlight"]
    fill = kelvin_rgb(d.get("kelvin", L["kelvin"]))
    for i, (x, y) in enumerate(c["downlights"] + c["downlights_inferred"]):
        light(coll, f"Downlight_{i}", "SPOT", (x, y, ceil - 0.02), d["power"], fill, radius=0.03,
              spot_size=math.radians(d["spot_deg"]), spot_blend=d["blend"])
        n += 1
    for i, (x, y) in enumerate(c["tray_downlights"]):
        light(coll, f"TrayDownlight_{i}", "SPOT", (x, y, c["tray"]["height"] - 0.02), d["power"], fill, radius=0.03,
              spot_size=math.radians(d["spot_deg"]), spot_blend=d["blend"])
        n += 1

    # Cove washes: a ring of small lights hidden just inside each cove edge, so the light grazes
    # out across the ceiling and fades towards the middle, as in the reference.
    for key, ring in (("tray_cove", c["tray"]), ("dome_cove", c["dome"])):
        cv = L[key]
        z = (ceil if key == "tray_cove" else c["tray"]["height"]) + 0.03
        (cx, cy), (rx, ry) = ring["center"], ring["radii"]
        k = cv.get("count", 32)
        for i in range(k):
            a = 2 * math.pi * i / k
            p = (cx + rx * cv.get("scale", 0.95) * math.cos(a), cy + ry * cv.get("scale", 0.95) * math.sin(a), z)
            light(coll, f"Cove_{key}_{i}", "POINT", p, cv["power"] / k, kelvin_rgb(cv.get("kelvin", L["kelvin"])), radius=0.07)
            n += 1

    # Pendant bulbs: a light inside each globe; the globe itself is skipped by shadow rays.
    for i, p in enumerate(cfg["pendants"]):
        light(coll, f"PendantBulb_{i + 1}", "POINT", (*p["position"], p["z"]), L["pendant"]["power"], kelvin_rgb(L["pendant"]["kelvin"]),
              radius=p["radius"] * 0.7)
        g = bpy.data.objects.get(f"Pendant_{i + 1}_Globe")
        if g is not None and hasattr(g, "visible_shadow"):
            g.visible_shadow = False
        n += 1

    # Every glowing strip becomes a row of small lights, pulled a little out of its recess.
    for e in L["strips"]:
        for obj in [o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith(e["match"])]:
            pts = strip_points(obj, e.get("spacing", L["strip_spacing"]))
            power = e["w_per_m"] * e.get("spacing", L["strip_spacing"])
            off = Vector(e.get("offset", (0, 0, 0)))
            col = kelvin_rgb(e.get("kelvin", L["kelvin"]))
            for k, p in enumerate(pts):
                light(coll, f"Strip_{obj.name}_{k}", "POINT", p + off, power, col, radius=e.get("radius", 0.03))
                n += 1

    # Spot lights placed by hand (niches, the fluted arch's own downlight).
    for s in L.get("spots", []):
        kind = s.get("type", "POINT")
        extra = {}
        if kind == "SPOT":
            extra = {"spot_size": math.radians(s.get("spot_deg", 70)), "spot_blend": s.get("blend", 0.6)}
        light(coll, s["name"], kind, s["position"], s["power"], kelvin_rgb(s.get("kelvin", L["kelvin"])),
              radius=s.get("radius", 0.03), rot=tuple(math.radians(a) for a in s.get("rotation_deg", (0, 0, 0))), **extra)
        n += 1

    # Key lights: big soft area lights standing in for daylight from the open front left, so the
    # room has a direction to its light (bright side, shadow side) instead of an even wash.
    for kl in L.get("keys", []):
        pos, tgt = Vector(kl["position"]), Vector(kl["target"])
        rot = (tgt - pos).to_track_quat("-Z", "Y").to_euler()
        light(coll, kl["name"], "AREA", pos, kl["power"], kelvin_rgb(kl.get("kelvin", 5000)), rot=tuple(rot),
              shape="DISK", size=kl.get("size", 1.5))
        n += 1

    world = bpy.context.scene.world or bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (*L["world"], 1)
    bg.inputs["Strength"].default_value = L["world_strength"]
    return n


# --------------------------------------------------------------------------- lightmaps


def bakeable(obj):
    """Static, opaque, non-glowing geometry: what gets a lightmap. Glass, emitters and products don't."""
    if obj.type != "MESH" or obj.get("zb_type") == "product-slot":
        return False
    mats = [m for m in obj.data.materials if m]
    if not mats:
        return False
    # Skip what a lightmap cannot help: specks under 1 dm2, swarms of loose pieces (leaves, stems),
    # whose island margins would eat the atlas, and pure metal, which has no diffuse light to map.
    area = sum(p.area for p in obj.data.polygons)
    if area < 0.01:
        return False
    parts = loose_parts(obj.data)
    if parts > 200 and area / parts < 0.002:
        return False

    def metal(m):
        b = m.node_tree.nodes.get("Principled BSDF") if m.node_tree else None
        return b is not None and b.inputs["Metallic"].default_value > 0.5

    if all(metal(m) for m in mats):
        return False

    def emits_or_glass(m):
        b = m.node_tree.nodes.get("Principled BSDF") if m.node_tree else None
        if b is None:
            return False
        return b.inputs["Transmission Weight"].default_value > 0 or (
            b.inputs["Emission Strength"].default_value > 0 and max(b.inputs["Emission Color"].default_value[:3]) > 0)

    return not all(emits_or_glass(m) for m in mats) and not any(
        b and b.inputs["Transmission Weight"].default_value > 0
        for b in (m.node_tree.nodes.get("Principled BSDF") for m in mats if m.node_tree))


def loose_parts(me):
    """Number of connected pieces in a mesh (union-find over its edges)."""
    parent = np.arange(len(me.vertices))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for e in me.edges:
        a, b = find(e.vertices[0]), find(e.vertices[1])
        if a != b:
            parent[a] = b
    return len({find(i) for i in range(len(me.vertices))})


def unwrap(objs, margin):
    """One shared lightmap UV set ("Lightmap", index 1) for a group of objects, packed together."""
    for o in objs:
        me = o.data
        if not me.uv_layers:
            me.uv_layers.new(name="UVMap")
        lm = me.uv_layers.get("Lightmap") or me.uv_layers.new(name="Lightmap")
        me.uv_layers.active = lm
        me.uv_layers[0].active_render = True
    vl = bpy.context.view_layer
    for o in vl.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    vl.objects.active = objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=margin, rotate=True)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake_group(name, objs, size, samples, out_dir):
    """Bake light (no surface colour) into one atlas; returns (png path, intensity scale)."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    img = bpy.data.images.new(f"LM_{name}", size, size, float_buffer=True, alpha=True)
    nodes = []
    for m in {m for o in objs for m in o.data.materials if m}:
        node = m.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = img
        m.node_tree.nodes.active = node
        nodes.append((m, node))
    vl = bpy.context.view_layer
    for o in vl.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    vl.objects.active = objs[0]
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True, margin=6, margin_type="EXTEND")
    for m, node in nodes:
        m.node_tree.nodes.remove(node)

    px = np.empty(size * size * 4, np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(size, size, 4)
    rgb, cover = px[..., :3], (px[..., :3].max(-1) > 0).astype(np.float32)
    rgb = denoise(rgb, cover)
    scale = float(np.quantile(rgb.max(-1)[cover > 0], 0.99)) or 1.0
    enc = np.clip(rgb / scale, 0, 1)
    enc = np.where(enc <= 0.0031308, enc * 12.92, 1.055 * np.power(enc, 1 / 2.4) - 0.055)  # sRGB, decoded by the GPU
    out = Path(out_dir) / f"lightmap_{name}.png"
    save_png(enc, out)
    bpy.data.images.remove(img)
    return out, scale


def denoise(rgb, cover, sigma=1.4):
    """Masked Gaussian: smooths sampling noise without bleeding between atlas islands."""
    r = int(3 * sigma)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()

    def blur(a):
        for axis in (0, 1):
            a = sum(np.roll(a, s, axis=axis) * w for s, w in zip(range(-r, r + 1), k))
        return a

    w = blur(cover)
    out = blur(rgb * cover[..., None]) / np.maximum(w, 1e-6)[..., None]
    return np.where(cover[..., None] > 0, out, rgb)


def save_png(rgb01, path):
    h, w, _ = rgb01.shape
    path.parent.mkdir(parents=True, exist_ok=True)
    img = bpy.data.images.new(path.stem, w, h, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    rgba = np.concatenate([rgb01.astype(np.float32), np.ones((h, w, 1), np.float32)], -1)
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = str(path)
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def render_environment(position, out, coll, size=1024, samples=64):
    """An equirectangular HDR panorama from inside the store, for reflections on glass and metal."""
    scene = bpy.context.scene
    cam_data = bpy.data.cameras.new("EnvProbe")
    cam_data.type = "PANO"
    cam_data.panorama_type = "EQUIRECTANGULAR"
    cam = bpy.data.objects.new("EnvProbe", cam_data)
    cam.location = position
    cam.rotation_euler = (math.pi / 2, 0, 0)  # level, looking down +Y
    coll.objects.link(cam)
    prev = (scene.camera, scene.render.resolution_x, scene.render.resolution_y, scene.render.image_settings.file_format, scene.cycles.samples)
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = size, size // 2
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "HDR"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    out = Path(out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(out)
    bpy.ops.render.render(write_still=True)
    scene.camera, scene.render.resolution_x, scene.render.resolution_y, scene.render.image_settings.file_format, scene.cycles.samples = prev
    bpy.data.objects.remove(cam, do_unlink=True)
    return out


def web_environment(hdr, out, width):
    """The probe as shipped: scaled to `width` and stored as half-float EXR with DWAA compression
    (lossy, invisible in blurred reflections, about a fifth of the HDR's size). Stays scene-linear."""
    img = bpy.data.images.load(str(hdr))
    img.scale(width, width // 2)
    s = bpy.context.scene.render.image_settings
    prev = (s.file_format, s.color_depth, s.exr_codec)
    s.file_format, s.color_depth, s.exr_codec = "OPEN_EXR", "16", "DWAA"
    out = Path(out).resolve()
    img.save_render(str(out), scene=bpy.context.scene)
    s.file_format, s.color_depth, s.exr_codec = prev
    bpy.data.images.remove(img)
    return out
