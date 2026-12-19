"""
Malik's Aroma: the real 12ml bottle, modelled from the owner's photos and rendered in Cycles.

Measured from the top-down photo (body 26mm across the flats):
  gold octagon foot 8mm, glass body 44.5mm with softened edges and shoulder, thick glass base,
  polished gold collar 19mm wide x 12mm tall, embossed gold dome cap 29mm wide x 14mm tall.
  Crown and MALIKS AROMA printed down the front face. Bright yellow gold, pale clear gold oil.

Usage (pip bpy or blender -b -P):
  python build_malik_bottle.py --mode review --out DIR        full and half bottle on a studio backdrop
  python build_malik_bottle.py --mode turn --out DIR          24 transparent turntable frames for the site
  python build_malik_bottle.py --mode fill --out DIR          12 transparent fill frames for the site
  python build_malik_bottle.py --mode glb --out FILE.glb
"""

import argparse
import json
import math
import os
import sys

import bpy
import bmesh
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))

W = 0.026  # glass across flats (B)
FOOT_W, FOOT_H = 0.0248, 0.0052  # gold foot a touch narrower than the glass, 0.2B tall
TAPER = 0.0032  # eight sloped facets chamfer the glass in to the foot
GLASS_TOP = FOOT_H + 0.0400  # 1.54B of glass above the foot
SHOULDER = 0.0045  # big soft shoulder
WALL = 0.0019
CAV_BOT = FOOT_H + 0.0036  # solid clear glass under the oil
CAV_TOP = GLASS_TOP - 0.0034
LOBE_R, LOBE_END = 0.0056, 0.0042  # the cavity is eight rounded lobes with arched ends
NECK_R, NECK_IN = 0.0068, 0.0040
COLLAR_R, COLLAR_Z0 = 0.0094, GLASS_TOP - 0.0008  # 0.72B wide
COLLAR_Z1 = COLLAR_Z0 + 0.0088  # 0.34B tall
CAP_R, CAP_H = 0.0131, 0.0166  # drum cap, 1.0B wide, 0.59B tall
CAP_RB, CAP_RT, CAP_DOME = 0.0045, 0.0056, 0.0009  # rounded bottom edge, rounded top edge, top rise
CAP_TOP = COLLAR_Z1 + CAP_H
BAND0 = COLLAR_Z1 + CAP_RB  # straight side band of the cap
BAND1 = CAP_TOP - CAP_DOME - CAP_RT
OIL_FULL = CAV_TOP - 0.0022
TOTAL = CAP_TOP

FW, FH = 506, 1100  # site frame layout: bottle 86..1025 of 1100
PX_TOP, PX_BOT = 86, 1025

GOLD = (1.0, 0.68, 0.13, 1)  # yellow gold, a touch softer, as in his photos (linear)
GOLD_TINT = (1.0, 0.90, 0.55, 1)


def args():
    a = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    p = argparse.ArgumentParser()
    p.add_argument("--mode", default="review")
    p.add_argument("--out", required=True)
    p.add_argument("--frames", default="")
    p.add_argument("--samples", type=int, default=0)
    p.add_argument("--scale", type=float, default=1.0)
    return p.parse_args(a)


def frames(spec, n):
    if not spec:
        return list(range(n))
    out = []
    for part in spec.split(","):
        if "-" in part:
            a, b = part.split("-")
            out += range(int(a), int(b) + 1)
        else:
            out.append(int(part))
    return out


# --------------------------------------------------------------------------- geometry


def oct_ring(bm, across, z, sag=0.0, sub=6):
    """Octagon with a flat facing -y; every panel split in `sub` and bowed inwards by `sag`."""
    r = across / 2 / math.cos(math.pi / 8)
    out = []
    for i in range(8):
        a0 = math.pi / 8 + i * math.pi / 4 - math.pi / 2
        a1 = a0 + math.pi / 4
        p0 = Vector((r * math.cos(a0), r * math.sin(a0), z))
        p1 = Vector((r * math.cos(a1), r * math.sin(a1), z))
        nrm = Vector((math.cos((a0 + a1) / 2), math.sin((a0 + a1) / 2), 0))
        for k in range(sub):
            t = k / sub
            out.append(bm.verts.new(p0.lerp(p1, t) - nrm * sag * math.sin(math.pi * t)))
    return out


def loft(bm, rings, cap_lo=True, cap_hi=True):
    for lo, hi in zip(rings, rings[1:]):
        n = len(lo)
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    if cap_lo:
        bm.faces.new(list(reversed(rings[0])))
    if cap_hi:
        bm.faces.new(rings[-1])


def circ_ring(bm, r, z, seg=96):
    return [bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)]


def lathe(bm, prof, seg=192):
    rings = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) if r > 1e-7 else None for r, z in prof])
    pole = {k: bm.verts.new((0, 0, z)) for k, (r, z) in enumerate(prof) if r <= 1e-7}
    for i in range(seg):
        j = (i + 1) % seg
        for k in range(len(prof) - 1):
            vs = []
            for v in (rings[i][k] or pole[k], rings[j][k] or pole[k], rings[j][k + 1] or pole[k + 1], rings[i][k + 1] or pole[k + 1]):
                if v not in vs:
                    vs.append(v)
            if len(vs) >= 3:
                bm.faces.new(vs)


def capsule(bm, cx, cy, r, rz, z0, z1, seg=40, ends=10):
    """Vertical rounded lobe: cylinder of radius r from z0 to z1 with ellipsoid ends of height rz."""
    prof = [(0.0, z0)]
    for i in range(1, ends + 1):
        a = -math.pi / 2 + (math.pi / 2) * i / ends
        prof.append((r * math.cos(a), z0 + rz + rz * math.sin(a)))
    for i in range(0, ends + 1):
        a = (math.pi / 2) * i / ends
        prof.append((r * math.cos(a), z1 - rz + rz * math.sin(a)))
    prof[-1] = (0.0, z1)
    start = len(bm.verts)
    lathe(bm, prof, seg)
    bm.verts.ensure_lookup_table()
    for v in bm.verts[start:]:
        v.co.x += cx
        v.co.y += cy


def new_obj(name, build, mat):
    bm = bmesh.new()
    build(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    return ob


def bevel(ob, width, seg=5, angle=30):
    m = ob.modifiers.new("bevel", "BEVEL")
    m.width, m.segments, m.limit_method = width, seg, "ANGLE"
    m.angle_limit = math.radians(angle)
    m.profile = 0.6
    ob.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = True


def apply_all(ob):
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.selected_objects:
        o.select_set(False)
    ob.select_set(True)
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def boolean(ob, cutter, op="DIFFERENCE"):
    apply_all(cutter)
    m = ob.modifiers.new("bool", "BOOLEAN")
    m.object, m.operation, m.solver = cutter, op, "EXACT"
    apply_all(ob)
    bpy.data.objects.remove(cutter)


# --------------------------------------------------------------------------- materials


class Nodes:
    """Tiny helper so shader math reads like maths."""

    def __init__(self, mat):
        mat.use_nodes = True
        self.nt = mat.node_tree
        for n in list(self.nt.nodes):
            if n.type != "OUTPUT_MATERIAL":
                self.nt.nodes.remove(n)
        self.out = self.nt.nodes["Material Output"]

    def n(self, kind, **inputs):
        node = self.nt.nodes.new(kind)
        for k, v in inputs.items():
            self.set(node.inputs[k], v)
        return node

    def set(self, sock, v):
        if hasattr(v, "is_output") or hasattr(v, "links"):
            self.nt.links.new(v, sock)
        else:
            sock.default_value = v

    def vm(self, op):
        node = self.nt.nodes.new("ShaderNodeVectorMath")
        node.operation = op
        return node

    def m(self, op, a, b=0.0, c=0.0):
        node = self.nt.nodes.new("ShaderNodeMath")
        node.operation = op
        for k, v in enumerate((a, b, c)):
            self.set(node.inputs[k], v)
        return node.outputs[0]

    def ss(self, x, a, b):  # smoothstep from a to b
        node = self.nt.nodes.new("ShaderNodeMapRange")
        node.interpolation_type = "SMOOTHSTEP"
        self.set(node.inputs["Value"], x)
        node.inputs["From Min"].default_value, node.inputs["From Max"].default_value = a, b
        return node.outputs[0]

    def band(self, x, centre, half, soft):  # 1 inside |x - centre| < half
        return self.m("SUBTRACT", 1.0, self.ss(self.m("ABSOLUTE", self.m("SUBTRACT", x, centre)), half, half + soft))


def m_gold(name, rough):
    mat = bpy.data.materials.new(name)
    g = Nodes(mat)
    b = g.n("ShaderNodeBsdfPrincipled", **{"Base Color": GOLD, "Metallic": 1.0, "Roughness": rough, "Specular Tint": GOLD_TINT})
    g.set(g.out.inputs["Surface"], b.outputs[0])
    return mat


def m_cap():
    """Embossed like his cap: a zigzag band of diamonds round the side, a small diamond lattice over the top,
    thin border ridges, all raised and polished over a stippled ground, with glinting facets."""
    mat = bpy.data.materials.new("cap")
    g = Nodes(mat)
    m = g.m
    tc = g.n("ShaderNodeTexCoord")
    sep = g.n("ShaderNodeSeparateXYZ", Vector=tc.outputs["Object"])
    x, y, z = sep.outputs
    phi = m("ARCTAN2", y, x)
    rho = m("SQRT", m("ADD", m("MULTIPLY", x, x), m("MULTIPLY", y, y)))
    vb = m("DIVIDE", m("SUBTRACT", z, COLLAR_Z1), CAP_H)  # 0 at the collar, 1 at the top

    # his cap: one big zigzag of six teeth round the side, drawn as a band of little beaded loops with a
    # thin second line beside it; a dot flower in each upper triangle, a cross-hatched patch in each lower one;
    # a row of loops under the rim; everything else densely granulated
    u6 = m("MULTIPLY", phi, 5 / (2 * math.pi))
    fu = m("MULTIPLY", m("ABSOLUTE", m("SUBTRACT", m("FRACT", u6), 0.5)), 2.0)  # 0 mid tooth, 1 between teeth
    vz = m("ADD", 0.28, m("MULTIPLY", fu, 0.46))
    dz = m("SUBTRACT", vb, vz)
    s_ = m("MULTIPLY", u6, 16.0)  # position along the zigzag for the loops
    bx = m("SUBTRACT", m("FRACT", s_), 0.5)
    by = m("DIVIDE", dz, 0.085)
    loops = m("MULTIPLY", g.band(m("SQRT", m("ADD", m("MULTIPLY", bx, bx), m("MULTIPLY", by, by))), 0.32, 0.09, 0.05), g.band(dz, 0.0, 0.10, 0.01))
    second = m("MAXIMUM", g.band(dz, -0.12, 0.016, 0.012), g.band(dz, 0.12, 0.016, 0.012))
    # dot flower centred in each upper triangle (between teeth, high up)
    ax = m("MULTIPLY", m("SUBTRACT", 1.0, fu), 1.9)
    ay = m("DIVIDE", m("SUBTRACT", vb, 0.62), 0.13)
    rr = m("SQRT", m("ADD", m("MULTIPLY", ax, ax), m("MULTIPLY", ay, ay)))
    ang = m("ARCTAN2", ay, ax)
    petals = m("MULTIPLY", g.band(rr, 0.62, 0.22, 0.08), g.ss(m("COSINE", m("MULTIPLY", ang, 6.0)), 0.2, 0.7))
    flower = m("MAXIMUM", petals, m("SUBTRACT", 1.0, g.ss(rr, 0.20, 0.30)))
    # cross-hatched patch in each lower triangle (mid tooth, low down)
    cx_ = m("MULTIPLY", fu, 1.6)
    cy_ = m("DIVIDE", m("SUBTRACT", vb, 0.42), 0.17)
    inpatch = m("SUBTRACT", 1.0, g.ss(m("ADD", m("ABSOLUTE", cx_), m("ABSOLUTE", cy_)), 0.85, 0.95))
    hx = m("ABSOLUTE", m("SUBTRACT", m("FRACT", m("MULTIPLY", m("ADD", cx_, cy_), 3.0)), 0.5))
    hy = m("ABSOLUTE", m("SUBTRACT", m("FRACT", m("MULTIPLY", m("SUBTRACT", cx_, cy_), 3.0)), 0.5))
    hatch = m("MULTIPLY", g.ss(m("MAXIMUM", hx, hy), 0.36, 0.44), inpatch)
    # loops under the rim
    ul = m("SUBTRACT", m("FRACT", m("MULTIPLY", phi, 40 / (2 * math.pi))), 0.5)
    uy = m("DIVIDE", m("SUBTRACT", vb, 0.10), 0.05)
    under = g.band(m("SQRT", m("ADD", m("MULTIPLY", ul, ul), m("MULTIPLY", uy, uy))), 0.30, 0.07, 0.05)
    gx = m("SUBTRACT", m("FRACT", m("MULTIPLY", phi, 150 / (2 * math.pi))), 0.5)
    gy = m("SUBTRACT", m("FRACT", m("DIVIDE", z, 0.00055)), 0.5)
    beads = m("MULTIPLY", m("SUBTRACT", 1.0, g.ss(m("SQRT", m("ADD", m("MULTIPLY", gx, gx), m("MULTIPLY", gy, gy))), 0.18, 0.34)), 0.55)
    band = m("MAXIMUM", m("MAXIMUM", m("MAXIMUM", loops, second), m("MAXIMUM", m("MAXIMUM", flower, hatch), under)), beads)
    lattice = m("MULTIPLY", 0.0, vb)
    relief = m("MAXIMUM", band, lattice)
    vor = g.n("ShaderNodeTexVoronoi", Vector=tc.outputs["Object"], Scale=3000.0)
    stipple = m("SUBTRACT", 1.0, g.ss(vor.outputs["Distance"], 0.0, 0.55))
    height = m("ADD", relief, m("MULTIPLY", stipple, m("MULTIPLY", m("SUBTRACT", 1.0, relief), 0.55)))
    bump = g.n("ShaderNodeBump", Strength=1.0, Distance=0.00050, Height=height)
    gl = g.n("ShaderNodeTexVoronoi", Vector=tc.outputs["Object"], Scale=6500.0)
    jit = g.vm("SUBTRACT")
    g.nt.links.new(gl.outputs["Color"], jit.inputs[0])
    jit.inputs[1].default_value = (0.5, 0.5, 0.5)
    sc_ = g.vm("SCALE")
    g.nt.links.new(jit.outputs[0], sc_.inputs[0])
    sc_.inputs["Scale"].default_value = 0.32
    add = g.vm("ADD")
    g.nt.links.new(bump.outputs[0], add.inputs[0])
    g.nt.links.new(sc_.outputs[0], add.inputs[1])
    nrm = g.vm("NORMALIZE")
    g.nt.links.new(add.outputs[0], nrm.inputs[0])
    rough = g.n("ShaderNodeMapRange", Value=relief, **{"To Min": 0.14, "To Max": 0.10})
    # recesses darker and warmer, like real embossed gold that holds a little shadow in the stipple
    tone = g.n("ShaderNodeMapRange", Value=height, **{"To Min": 0.22, "To Max": 1.0})
    col = g.n("ShaderNodeCombineColor", Red=tone.outputs[0], Green=m("POWER", tone.outputs[0], 1.08), Blue=m("POWER", tone.outputs[0], 1.6))
    base = g.n("ShaderNodeMix")
    base.data_type, base.blend_type = "RGBA", "MULTIPLY"
    base.inputs["Factor"].default_value = 1.0
    base.inputs["A"].default_value = (0.98, 0.72, 0.10, 1)  # the cap is a deeper gold than the collar
    g.nt.links.new(col.outputs[0], base.inputs["B"])
    b = g.n("ShaderNodeBsdfPrincipled", **{"Base Color": base.outputs[2], "Metallic": 1.0, "Specular Tint": GOLD_TINT,
                                             "Roughness": rough.outputs[0], "Normal": nrm.outputs[0]})
    disp = g.n("ShaderNodeDisplacement", Height=relief, Midlevel=0.0, Scale=0.00045)
    g.set(g.out.inputs["Surface"], b.outputs[0])
    g.set(g.out.inputs["Displacement"], disp.outputs[0])
    mat.displacement_method = "BOTH"
    return mat


def m_glass():
    mat = bpy.data.materials.new("glass")
    g = Nodes(mat)
    b = g.n("ShaderNodeBsdfPrincipled", **{"Base Color": (0.96, 0.99, 0.98, 1), "Transmission Weight": 1.0, "Roughness": 0.0, "IOR": 1.52})
    g.set(g.out.inputs["Surface"], b.outputs[0])
    return mat


def m_oil():
    """Pale clear gold oil, physically refracting, coloured by absorption through its depth."""
    mat = bpy.data.materials.new("oil")
    g = Nodes(mat)
    b = g.n("ShaderNodeBsdfPrincipled", **{"Base Color": (1.0, 0.97, 0.88, 1), "Transmission Weight": 1.0, "Roughness": 0.0, "IOR": 1.47})
    v = g.n("ShaderNodeVolumeAbsorption", Color=(0.97, 0.93, 0.30, 1), Density=30.0)
    g.set(g.out.inputs["Surface"], b.outputs[0])
    g.set(g.out.inputs["Volume"], v.outputs[0])
    return mat


def m_glass_site():
    """For transparent site frames: clear glass that keeps its alpha honest on black and on white.
    See-through in the faces, glossy reflections everywhere, a soft rim where the glass turns away."""
    mat = bpy.data.materials.new("glass_site")
    g = Nodes(mat)
    lw = g.n("ShaderNodeLayerWeight", Blend=0.12)
    fr = g.n("ShaderNodeFresnel", IOR=1.52)
    gl = g.n("ShaderNodeBsdfGlossy", Roughness=0.02)
    rim = g.n("ShaderNodeEmission", Color=(0.80, 0.82, 0.82, 1), Strength=0.35)
    tr = g.n("ShaderNodeBsdfTransparent")
    edge = g.m("MULTIPLY", lw.outputs["Facing"], 0.32)
    a = g.n("ShaderNodeMixShader", Fac=edge)
    g.nt.links.new(tr.outputs[0], a.inputs[1])
    g.nt.links.new(rim.outputs[0], a.inputs[2])
    b = g.n("ShaderNodeMixShader", Fac=g.m("MINIMUM", g.m("MULTIPLY", fr.outputs[0], 1.6), 1.0))
    g.nt.links.new(a.outputs[0], b.inputs[1])
    g.nt.links.new(gl.outputs[0], b.inputs[2])
    g.set(g.out.inputs["Surface"], b.outputs[0])
    return mat


def m_oil_site():
    """For transparent site frames: his soft lemon oil as a translucent glowing body with a glossy skin."""
    mat = bpy.data.materials.new("oil_site")
    g = Nodes(mat)
    lw = g.n("ShaderNodeLayerWeight", Blend=0.3)
    tc = g.n("ShaderNodeTexCoord")
    sep = g.n("ShaderNodeSeparateXYZ", Vector=tc.outputs["Object"])
    hz = g.n("ShaderNodeMapRange", Value=sep.outputs[2], **{"From Min": CAV_BOT, "From Max": OIL_FULL})
    col = g.n("ShaderNodeMix")
    col.data_type = "RGBA"
    g.nt.links.new(hz.outputs[0], col.inputs["Factor"])
    col.inputs["A"].default_value = (1.0, 0.70, 0.07, 1)  # deeper at the bottom
    col.inputs["B"].default_value = (1.0, 0.86, 0.24, 1)  # lighter towards the surface
    em = g.n("ShaderNodeEmission", Color=col.outputs[2], Strength=0.95)
    tr = g.n("ShaderNodeBsdfTransparent")
    body = g.n("ShaderNodeMixShader", Fac=g.m("ADD", 0.62, g.m("MULTIPLY", lw.outputs["Facing"], 0.3)))
    g.nt.links.new(tr.outputs[0], body.inputs[1])
    g.nt.links.new(em.outputs[0], body.inputs[2])
    gl = g.n("ShaderNodeBsdfGlossy", Roughness=0.03)
    fr = g.n("ShaderNodeFresnel", IOR=1.47)
    skin = g.n("ShaderNodeMixShader", Fac=fr.outputs[0])
    g.nt.links.new(body.outputs[0], skin.inputs[1])
    g.nt.links.new(gl.outputs[0], skin.inputs[2])
    g.set(g.out.inputs["Surface"], skin.outputs[0])
    return mat


LAB_LEN, LAB_W = 0.0272, 0.0080  # printed area on a panel, along the bottle x across the panel


def print_images(out_dir):
    from PIL import Image, ImageDraw, ImageFont

    W_, H_ = 2720, 800  # drawn lying down, cap end on the left, then turned to run down the panel
    name = Image.new("RGBA", (W_, H_), (0, 0, 0, 0))
    d = ImageDraw.Draw(name)
    font = ImageFont.truetype("/usr/share/fonts/opentype/inter/Inter-Light.otf", 300)  # his print is a thin sans
    d.text((W_ / 2, H_ / 2), "MALIKS AROMA", font=font, fill=(214, 172, 74, 255), anchor="mm")  # printed in gold, like the crown
    p_name = os.path.join(out_dir, "_name.png")
    name.rotate(-90, expand=True).save(p_name)

    crown = Image.new("RGBA", (W_, H_), (0, 0, 0, 0))
    d = ImageDraw.Draw(crown)
    shapes = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "crownShape.json")))["shapes"]
    cw, cx, cy = 760, W_ * 0.36, H_ / 2  # crown alone, a little below the middle of its panel
    for s in shapes:
        pts = lambda ring: [(cx + px * cw / 1.55, cy - py * cw / 1.55) for px, py in ring]
        d.polygon(pts(s["outer"]), fill=(214, 172, 74, 255))
        for h in s.get("holes", []):
            d.polygon(pts(h), fill=(0, 0, 0, 0))
    p_crown = os.path.join(out_dir, "_crown.png")
    crown.rotate(-90, expand=True).save(p_crown)
    return p_name, p_crown


def m_label(img_path):
    mat = bpy.data.materials.new("label")
    g = Nodes(mat)
    tex = g.n("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(img_path)
    tex.interpolation = "Cubic"
    sep = g.n("ShaderNodeSeparateColor", Color=tex.outputs["Color"])
    metal = g.n("ShaderNodeMapRange", Value=sep.outputs[0], **{"From Min": 0.2, "From Max": 0.6})
    b = g.n("ShaderNodeBsdfPrincipled", **{"Base Color": tex.outputs["Color"], "Metallic": metal.outputs[0], "Roughness": 0.6, "Specular IOR Level": 0.1})
    tr = g.n("ShaderNodeBsdfTransparent")
    mix = g.n("ShaderNodeMixShader", Fac=tex.outputs["Alpha"])
    g.nt.links.new(tr.outputs[0], mix.inputs[1])
    g.nt.links.new(b.outputs[0], mix.inputs[2])
    g.set(g.out.inputs["Surface"], mix.outputs[0])
    return mat


# --------------------------------------------------------------------------- the bottle


def build(out_dir, oil_level=1.0):
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob)
    root = bpy.data.objects.new("bottle", None)
    bpy.context.scene.collection.objects.link(root)
    glass = m_glass()
    parts = {}

    # short gold octagon cup, narrower than the glass
    foot = new_obj("foot", lambda bm: loft(bm, [oct_ring(bm, FOOT_W, 0.0), oct_ring(bm, FOOT_W, FOOT_H)]), m_gold("gold_foot", 0.10))
    bevel(foot, 0.0005)
    parts["foot"] = foot

    # glass outside: plain octagon, well rounded corners, flat panels, big soft shoulder,
    # chamfered in at the bottom through eight sloped facets to sit in the foot
    gin = FOOT_W - 0.0008

    def body_shape(bm):
        rings = [oct_ring(bm, FOOT_W - 0.0008, 0.0003), oct_ring(bm, FOOT_W - 0.0008, FOOT_H), oct_ring(bm, W, FOOT_H + 0.0010),
                 oct_ring(bm, W, GLASS_TOP - SHOULDER), oct_ring(bm, W - 0.0012, GLASS_TOP - SHOULDER * 0.45),
                 oct_ring(bm, W - 0.0042, GLASS_TOP - SHOULDER * 0.12), oct_ring(bm, 2 * COLLAR_R - 0.0002, GLASS_TOP)]
        loft(bm, rings)

    body = new_obj("glass", body_shape, glass)
    bevel(body, 0.0014, seg=6, angle=24)
    apply_all(body)
    neck = new_obj("neck", lambda bm: loft(bm, [circ_ring(bm, NECK_R, GLASS_TOP - 0.002), circ_ring(bm, NECK_R, COLLAR_Z1 - 0.001)]), glass)
    boolean(body, neck, "UNION")

    # inside: an octagon whose corners are rounded off by a cylinder with domed ends, so every panel
    # ends in an arch top and bottom and the oil sits in eight rounded petals at the base
    cw = W - 2 * WALL

    def lobed(name, shrink, mat):
        prism = new_obj(name, lambda bm: loft(bm, [oct_ring(bm, cw - 2 * shrink, CAV_BOT - 0.004), oct_ring(bm, cw - 2 * shrink, CAV_TOP + 0.004)]), mat)
        cyl = new_obj("cyl", lambda bm: capsule(bm, 0, 0, cw / 2 * 1.055 - shrink, LOBE_END, CAV_BOT + shrink, CAV_TOP - shrink, 96, 14), mat)
        boolean(prism, cyl, "INTERSECT")
        return prism

    cav = lobed("cav", 0.0, glass)
    boolean(body, cav)
    bore = new_obj("bore", lambda bm: loft(bm, [circ_ring(bm, NECK_IN, CAV_TOP - 0.002), circ_ring(bm, NECK_IN, COLLAR_Z1 + 0.001)]), glass)
    boolean(body, bore)
    parts["glass"] = body

    def make_oil(frac, tilt=0.0, mat=None):
        ob = lobed("oil", 0.00025, mat or m_oil())
        level = CAV_BOT + 0.0003 + (OIL_FULL - CAV_BOT - 0.0003) * frac
        box = new_obj("cut", lambda bm: loft(bm, [oct_ring(bm, 0.06, -0.05), oct_ring(bm, 0.06, 0.0)]), glass)
        box.rotation_euler.y = math.radians(tilt)  # surface leans in the picture plane about its own centre
        box.location.z = level
        boolean(ob, box, "INTERSECT")
        ob.parent = root
        return ob

    oil = make_oil(oil_level)
    parts["oil"] = oil
    parts["make_oil"] = make_oil

    cap = bpy.data.objects.new("cap", None)
    bpy.context.scene.collection.objects.link(cap)
    collar = new_obj("collar", lambda bm: loft(bm, [circ_ring(bm, COLLAR_R, COLLAR_Z0, 160), circ_ring(bm, COLLAR_R, COLLAR_Z1, 160)]), m_gold("gold_collar", 0.17))
    bevel(collar, 0.0004, seg=4)
    zc = COLLAR_Z1 + CAP_H * 0.40
    hb, ht, n = CAP_H * 0.40 + 0.0004, CAP_H * 0.60, 2.5
    prof = []
    for i in range(0, 61):
        th = -math.pi / 2 + math.pi * i / 60
        c, sn = math.cos(th), math.sin(th)
        r = CAP_R * abs(c) ** (2 / n)
        zz = zc + (ht if sn > 0 else hb) * math.copysign(abs(sn) ** (2 / n), sn)
        prof.append((max(r, COLLAR_R - 0.0006) if sn < 0 else r, zz))
    prof[0] = (COLLAR_R - 0.0006, COLLAR_Z1 - 0.0002)
    prof[-1] = (0.0, CAP_TOP)
    dome = new_obj("dome", lambda bm: lathe(bm, prof), m_cap())
    sub = dome.modifiers.new("sub", "SUBSURF")
    sub.levels, sub.render_levels = 1, 2
    for ob in (collar, dome):
        ob.parent = cap
    parts["cap"] = cap

    os.makedirs(out_dir, exist_ok=True)
    p_name, p_crown = print_images(out_dir)
    zc = (FOOT_H + TAPER + GLASS_TOP - SHOULDER) / 2  # middle of the straight glass

    def decal(side):
        def mk(bm):
            yv = side * (W / 2 + 0.00005)
            xs = (-LAB_W / 2, LAB_W / 2) if side < 0 else (LAB_W / 2, -LAB_W / 2)  # reads right way round from its own side
            z0, z1 = zc - LAB_LEN / 2, zc + LAB_LEN / 2
            vs = [bm.verts.new(p) for p in ((xs[0], yv, z0), (xs[1], yv, z0), (xs[1], yv, z1), (xs[0], yv, z1))]
            f = bm.faces.new(vs)
            uv = bm.loops.layers.uv.new()
            for l, t in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
                l[uv].uv = t
        return mk

    parts["name"] = new_obj("name", decal(-1), m_label(p_name))
    parts["crown"] = new_obj("crown", decal(1), m_label(p_crown))
    for ob in parts.values():
        ob.parent = root
    return root, parts


# --------------------------------------------------------------------------- lighting and cameras


def area(name, loc, size, power, look_at=(0, 0, 0.04), color=(1, 1, 1), cam=False):
    sc = bpy.context.scene
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape = "RECTANGLE"
    ld.size, ld.size_y = size
    ld.energy, ld.color = power, color
    ob = bpy.data.objects.new(name, ld)
    sc.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector(look_at) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    ob.visible_camera = cam
    ob.visible_transmission = False
    return ob


def world(color):
    sc = bpy.context.scene
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = color


def studio_review():
    """Product photography set: graduated backdrop so the clear glass has something to refract,
    strip lights for clean vertical highlights down the facets, soft key for the gold."""
    world((0.004, 0.004, 0.005, 1))
    mat = bpy.data.materials.new("backdrop")
    g = Nodes(mat)
    tc = g.n("ShaderNodeTexCoord")
    sep = g.n("ShaderNodeSeparateXYZ", Vector=tc.outputs["Generated"])
    d = g.m("SQRT", g.m("ADD", g.m("POWER", g.m("SUBTRACT", sep.outputs[0], 0.5), 2.0), g.m("POWER", g.m("MULTIPLY", g.m("SUBTRACT", sep.outputs[1], 0.45), 0.8), 2.0)))
    glow = g.m("MULTIPLY", g.m("SUBTRACT", 1.0, g.ss(d, 0.0, 0.5)), 0.75)
    em = g.n("ShaderNodeEmission", Color=(1.0, 0.97, 0.92, 1), Strength=glow)
    g.set(g.out.inputs["Surface"], em.outputs[0])
    bd = new_obj("backdrop", lambda bm: bm.faces.new([bm.verts.new(p) for p in ((-0.25, 0.12, -0.12), (0.25, 0.12, -0.12), (0.25, 0.12, 0.25), (-0.25, 0.12, 0.25))]), mat)
    floor_m = bpy.data.materials.new("floor")
    gf = Nodes(floor_m)
    bf = gf.n("ShaderNodeBsdfPrincipled", **{"Base Color": (0.55, 0.55, 0.55, 1), "Roughness": 0.25})
    gf.set(gf.out.inputs["Surface"], bf.outputs[0])
    new_obj("floor", lambda bm: bm.faces.new([bm.verts.new(p) for p in ((-0.3, -0.3, 0), (0.3, -0.3, 0), (0.3, 0.12, 0), (-0.3, 0.12, 0))]), floor_m)
    area("stripL", (-0.12, 0.02, 0.05), (0.012, 0.20), 1.2)
    area("stripR", (0.12, 0.02, 0.05), (0.012, 0.20), 1.2)
    area("key", (-0.18, -0.22, 0.17), (0.16, 0.20), 1.6, color=(1, 0.97, 0.92))
    area("kick", (0.16, -0.14, 0.13), (0.04, 0.04), 1.6)
    area("top", (0.0, 0.0, 0.26), (0.10, 0.10), 0.35)


def studio_site():
    world((0.05, 0.05, 0.05, 1))  # something soft for the metal to reflect; the film stays transparent
    area("stripL", (-0.12, 0.02, 0.05), (0.012, 0.20), 2.2)
    area("stripR", (0.12, 0.02, 0.05), (0.012, 0.20), 2.2)
    area("key", (-0.18, -0.22, 0.17), (0.16, 0.20), 5.5, color=(1, 0.97, 0.92))
    area("kick", (0.16, -0.14, 0.13), (0.04, 0.04), 3.0)
    area("top", (0.0, 0.0, 0.26), (0.10, 0.10), 1.2)


def camera_review():
    sc = bpy.context.scene
    cd = bpy.data.cameras.new("cam")
    cd.lens = 105
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = 11
    cam = bpy.data.objects.new("cam", cd)
    sc.collection.objects.link(cam)
    target = Vector((0, 0, TOTAL * 0.5))
    cam.location = target + Vector((0, -0.30, 0.045))
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    cd.dof.focus_distance = (target - cam.location).length
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = 1000, 1500


def camera_site(fill=False):
    sc = bpy.context.scene
    cd = bpy.data.cameras.new("cam")
    cd.type = "ORTHO"
    px = TOTAL / (PX_BOT - PX_TOP)
    h = FH * (1.5 if fill else 1.0)
    cd.ortho_scale = h * px
    cam = bpy.data.objects.new("cam", cd)
    sc.collection.objects.link(cam)
    tilt = math.radians(5)
    centre_px = (PX_TOP + PX_BOT) / 2 + (550 if fill else 0)
    z_mid = TOTAL / 2 + (centre_px - h / 2) * px
    cam.location = (0, -math.cos(tilt), z_mid + math.sin(tilt))
    cam.rotation_euler = (math.pi / 2 - tilt, 0, 0)
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = FW, int(h)


def render_setup(samples, scale, transparent):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    cy = sc.cycles
    cy.device = "CPU"
    cy.samples = samples
    cy.use_denoising = True
    cy.max_bounces, cy.transmission_bounces, cy.glossy_bounces, cy.transparent_max_bounces = 32, 24, 12, 16
    cy.volume_bounces = 2
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    cy.blur_glossy = 0.5
    sc.render.film_transparent = transparent
    cy.film_transparent_glass = transparent
    sc.render.resolution_percentage = int(scale * 100)
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"


def shot(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


REST = 0.90  # site oil level: almost full, room for the slosh to show
TURN0 = -25  # turntable frame 00 angle, 15 degree steps (the site expects this)


def stream_mat(top_z):
    mat = m_oil_site()
    mat.name = "stream"
    g = Nodes.__new__(Nodes)
    g.nt, g.out = mat.node_tree, mat.node_tree.nodes["Material Output"]
    surf = g.out.inputs["Surface"].links[0].from_socket
    tc = g.n("ShaderNodeTexCoord")
    sep = g.n("ShaderNodeSeparateXYZ", Vector=tc.outputs["Object"])
    fade = g.ss(sep.outputs[2], top_z - 0.016, top_z - 0.002)  # dissolves into the top of the frame
    tr = g.n("ShaderNodeBsdfTransparent")
    mix = g.n("ShaderNodeMixShader", Fac=fade)
    g.nt.links.new(surf, mix.inputs[1])
    g.nt.links.new(tr.outputs[0], mix.inputs[2])
    g.set(g.out.inputs["Surface"], mix.outputs[0])
    return mat


def site(out, samples, scale, only):
    """Layered frames for the site, all 506 x 1650 with the bottle in the bottom 1100:
    body/  24 turntable frames, everything but the oil
    oil/   24 matching frames of the oil alone at rest
    slosh/ 13 frames of the resting oil with its surface leaning -15..+15 degrees (06 is level)
    hero/  open.png (no cap, no oil), cap_00..07 (cap seating), pour_00..39 (stream and rising oil)"""
    root, parts = build(out, REST)
    studio_site()
    camera_site(True)
    render_setup(samples, scale, True)
    bpy.context.scene.view_settings.view_transform = "Standard"  # keep his lemon oil and the gold saturated
    bpy.context.scene.view_settings.look = "None"
    osite = m_oil_site()
    parts["oil"].data.materials[0] = osite
    parts["glass"].data.materials[0] = m_glass_site()
    body = [parts["foot"], parts["glass"], parts["name"], parts["crown"]]
    capobs = [o for o in bpy.data.objects if o.parent == parts["cap"]]

    def show(objs):
        keep = set(objs)
        for o in bpy.data.objects:
            if o.type == "MESH":
                o.hide_render = o not in keep

    def go(sub, name):
        os.makedirs(os.path.join(out, sub), exist_ok=True)
        shot(os.path.join(out, sub, name))

    px = TOTAL / (PX_BOT - PX_TOP)
    frame_top = TOTAL / 2 + ((PX_TOP + PX_BOT) / 2 + 550) * px
    want = lambda k: not only or k in only.split(",")

    if want("body"):
        show(body + capobs)
        for f in range(24):
            root.rotation_euler.z = math.radians(TURN0 + 15 * f)
            go("body", f"{f:02d}.png")
    if want("front"):
        # the one picture the site uses: dead straight on, the print centred
        show(body + capobs + [parts["oil"]])
        root.rotation_euler.z = 0.0
        go("front", "front.png")
    if want("turn"):
        # the whole bottle, oil at rest, one frame per angle (front first, so it can be checked early)
        show(body + capobs + [parts["oil"]])
        for f in [2] + [k for k in range(24) if k != 2]:
            root.rotation_euler.z = math.radians(TURN0 + 15 * f)
            go("turn", f"{f:02d}.png")
    if want("oil"):
        show([parts["oil"]])
        for f in range(24):
            root.rotation_euler.z = math.radians(TURN0 + 15 * f)
            go("oil", f"{f:02d}.png")
    root.rotation_euler.z = math.radians(TURN0)
    if want("slosh"):
        for k in range(13):
            tilt = -15 + 2.5 * k
            ob = parts["make_oil"](REST, tilt, osite)
            show([ob])
            go("slosh", f"{k:02d}.png")
            bpy.data.objects.remove(ob)
    if want("hero"):
        show(body)
        go("hero", "open.png")
        show(capobs)
        for k in range(8):  # the cap comes down turning, the last frame is seated
            t = k / 7
            e = 1 - (1 - t) ** 3
            parts["cap"].location.z = (1 - e) * 0.024
            parts["cap"].rotation_euler.z = math.radians(-70 * (1 - e))
            go("hero", f"cap_{k:02d}.png")
        parts["cap"].location.z = 0
        parts["cap"].rotation_euler.z = 0
        smat = stream_mat(frame_top)
        N = 40
        for k in range(N):
            t = k / (N - 1)
            frac = REST * min(1.0, max(0.0, (t - 0.06) / 0.80)) ** 1.15
            objs = []
            if frac > 0.004:
                ob = parts["make_oil"](frac, 0.0, osite)
                objs.append(ob)
            surf = CAV_BOT + 0.0003 + (OIL_FULL - CAV_BOT - 0.0003) * frac if frac > 0.004 else CAV_BOT
            head = frame_top - (frame_top - surf) * min(1.0, t / 0.06)  # the first drop falls in
            tail = frame_top + 0.02 if t < 0.88 else frame_top - (frame_top - surf) * ((t - 0.88) / 0.12) ** 1.6  # then the stream ends
            if tail > head + 0.0005:
                rad = 0.00072 * (1 - 0.35 * max(0.0, (t - 0.84) / 0.16))
                st = new_obj("stream", lambda bm: loft(bm, [circ_ring(bm, rad, max(head, surf) - 0.0004, 24), circ_ring(bm, rad * 0.9, tail, 24)]), smat)
                st.location.x = 0.00012 * math.sin(k * 1.7)
                objs.append(st)
                if frac > 0.004 and t < 0.92:  # where the stream lands the surface heaps up a little
                    mound = new_obj("mound", lambda bm: capsule(bm, 0, 0, 0.0021, 0.0009, surf - 0.0012, surf + 0.0004, 24, 6), osite)
                    objs.append(mound)
            show(objs)
            go("hero", f"pour_{k:02d}.png")
            for o in objs:
                bpy.data.objects.remove(o)


# --------------------------------------------------------------------------- the realtime bottle (stand)


def flat_mat(name, color, metal=0.0, rough=0.2, transmission=0.0, ior=1.5, tex=None, normal=None, alpha_tex=None):
    """A plain Principled material the glTF exporter translates one to one."""
    mat = bpy.data.materials.new(name)
    g = Nodes(mat)
    b = g.n("ShaderNodeBsdfPrincipled", **{"Base Color": color, "Metallic": metal, "Roughness": rough,
                                            "Transmission Weight": transmission, "IOR": ior})
    if tex:
        t = g.n("ShaderNodeTexImage")
        t.image = tex
        g.nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
        if alpha_tex:
            g.nt.links.new(t.outputs["Alpha"], b.inputs["Alpha"])
            mat.blend_method = "BLEND"
    if normal:
        t = g.n("ShaderNodeTexImage")
        t.image = normal
        t.image.colorspace_settings.name = "Non-Color"
        nm = g.n("ShaderNodeNormalMap", Color=t.outputs["Color"])
        g.nt.links.new(nm.outputs[0], b.inputs["Normal"])
    g.set(g.out.inputs["Surface"], b.outputs[0])
    return mat


def decimate(ob, tris):
    apply_all(ob)
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if n > tris:
        m = ob.modifiers.new("dec", "DECIMATE")
        m.ratio = tris / n
        apply_all(ob)
    for p in ob.data.polygons:
        p.use_smooth = True


def cyl_uv(ob, z0, z1):
    """Wrap the cap's texture round it: u by angle, v by height."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        us = [(math.atan2(l.vert.co.y, l.vert.co.x) / (2 * math.pi)) % 1.0 for l in f.loops]
        if max(us) - min(us) > 0.5:
            us = [u + 1 if u < 0.5 else u for u in us]
        for l, u in zip(f.loops, us):
            l[uv].uv = (u, (l.vert.co.z - z0) / (z1 - z0))
    bm.to_mesh(ob.data)
    bm.free()


def export_glb(out, size=1024):
    """The bottle for the boutique: one model on every slot, so it is kept light (about 4k triangles) and the
    cap's embossing is baked into a colour map and a normal map from the full model."""
    root, parts = build(os.path.dirname(out) or ".", REST)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 16
    hi = [o for o in bpy.data.objects if o.name == "dome"][0]
    apply_all(hi)
    # the low cap: the same profile, lathed coarser
    prof_z0, prof_z1 = COLLAR_Z1 - 0.0002, CAP_TOP
    lo = hi.copy()
    lo.data = hi.data.copy()
    lo.name = "cap_lo"
    sc.collection.objects.link(lo)
    lo.modifiers.clear()
    decimate(lo, 900)
    for o in (hi, lo):
        cyl_uv(o, prof_z0, prof_z1)
    col = bpy.data.images.new("cap_color", size, size)
    nrm = bpy.data.images.new("cap_normal", size, size)
    nrm.colorspace_settings.name = "Non-Color"
    bake_mat = bpy.data.materials.new("cap_bake")
    g = Nodes(bake_mat)
    t = g.n("ShaderNodeTexImage")
    g.set(g.out.inputs["Surface"], g.n("ShaderNodeBsdfDiffuse").outputs[0])
    lo.data.materials.clear()
    lo.data.materials.append(bake_mat)
    for o in bpy.context.selected_objects:
        o.select_set(False)
    hi.select_set(True)
    lo.select_set(True)
    bpy.context.view_layer.objects.active = lo
    bk = sc.render.bake
    bk.use_selected_to_active, bk.cage_extrusion, bk.margin = True, 0.0008, 8
    bake_mat.node_tree.nodes.active = t
    t.image = nrm
    bpy.ops.object.bake(type="NORMAL")
    # colour: the cap shader's base colour, read straight off it through an emission
    hm = hi.data.materials[0]
    pr = [n for n in hm.node_tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
    src = pr.inputs["Base Color"].links[0].from_socket
    em = hm.node_tree.nodes.new("ShaderNodeEmission")
    hm.node_tree.links.new(src, em.inputs["Color"])
    outn = [n for n in hm.node_tree.nodes if n.type == "OUTPUT_MATERIAL"][0]
    hm.node_tree.links.new(em.outputs[0], outn.inputs["Surface"])
    t.image = col
    bpy.ops.object.bake(type="EMIT")
    d = os.path.dirname(out) or "."
    for im, nm_ in ((col, "cap_color.png"), (nrm, "cap_normal.png")):
        im.filepath_raw = os.path.join(d, nm_)
        im.file_format = "PNG"
        im.save()
    bpy.data.objects.remove(hi)
    lo.data.materials.clear()
    lo.data.materials.append(flat_mat("Cap_gold_malik", (1, 1, 1, 1), 1.0, 0.16, tex=col, normal=nrm))

    # the rest, plain and light; names the boutique reads (clear glass, the oil, gold)
    gold = flat_mat("Gold_malik", (0.98, 0.70, 0.16, 1), 1.0, 0.14)
    lab = {}
    for o in list(bpy.data.objects):
        if o.type != "MESH":
            continue
        if o.name == "glass":
            decimate(o, 2600)
            o.data.materials.clear()
            o.data.materials.append(flat_mat("Glass_clear_malik", (0.97, 0.99, 0.98, 1), 0.0, 0.03, 1.0, 1.52))
        elif o.name == "oil":
            decimate(o, 700)
            o.data.materials.clear()
            o.data.materials.append(flat_mat("Liquid_malik_oil", (0.80, 0.55, 0.10, 1), 0.0, 0.08, 0.6, 1.47))
        elif o.name in ("foot", "collar"):
            decimate(o, 300)
            o.data.materials.clear()
            o.data.materials.append(gold)
        elif o.name in ("name", "crown"):
            img = o.data.materials[0].node_tree.nodes["Image Texture"].image
            o.data.materials.clear()
            o.data.materials.append(lab.setdefault(o.name, flat_mat(f"Label_{o.name}_malik", (1, 1, 1, 1), 0.0, 0.5, tex=img, alpha_tex=True)))
    lo.parent = root
    for o in bpy.data.objects:
        o.select_set(o.type in ("MESH", "EMPTY") and o.name != "cap")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_apply=True,
                              export_yup=True, export_image_format="WEBP", export_tangents=False)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH" and o.select_get())
    print("glb triangles", tris)


def main():
    a = args()
    out = a.out
    if a.mode == "review":
        for name, level, rot in (("full", 1.0, -16), ("half", 0.5, 196)):
            root, parts = build(out, level)
            for o in list(bpy.data.objects):
                if o.type in ("LIGHT", "CAMERA") or o.name in ("backdrop", "floor"):
                    bpy.data.objects.remove(o)
            studio_review()
            camera_review()
            render_setup(a.samples or 200, a.scale, False)
            root.rotation_euler.z = math.radians(rot)
            shot(os.path.join(out, f"review_{name}.png"))
        return
    if a.mode == "site":
        site(out, a.samples or 128, a.scale, a.frames)
        return
    if a.mode == "glb":
        export_glb(out)
        return
    root, parts = build(out)
    studio_site()
    fill = a.mode == "fill"
    camera_site(fill)
    render_setup(a.samples or 160, a.scale, True)
    if a.mode == "turn":
        for f in frames(a.frames, 24):
            root.rotation_euler.z = math.radians(f * 15)
            shot(os.path.join(out, f"{f:02d}.png"))
    elif fill:
        oil, cap = parts["oil"], parts["cap"]
        for f in frames(a.frames, 12):
            t = min(1, f / 8)
            oil.scale.z = 0.04 + 0.96 * t
            oil.location.z = CAV_BOT * (1 - oil.scale.z)
            k = max(0, (f - 8) / 3)
            cap.location.z = (1 - k * k * (3 - 2 * k)) * 0.05 if f >= 9 else 10
            shot(os.path.join(out, f"{f:02d}.png"))


main()
