import bpy, bmesh, sys, math, os
from mathutils import Vector
args = sys.argv[sys.argv.index('--')+1:]
outdir, res, samples, bgc, fill, capdz, stream, name = args[0], int(args[1]), int(args[2]), args[3], float(args[4]), float(args[5]), float(args[6]), args[7]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=samples; sc.cycles.use_denoising=True
sc.cycles.max_bounces=16; sc.cycles.transmission_bounces=16; sc.cycles.volume_bounces=2
sc.render.film_transparent=True
sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'; sc.view_settings.exposure=-0.35
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
w=bpy.data.worlds.new('W'); sc.world=w; w.use_nodes=True
nt=w.node_tree; bg=nt.nodes['Background']; tex=nt.nodes.new('ShaderNodeTexEnvironment')
tex.image=bpy.data.images.load('/home/claude/ma-main/web/public/models/store_env.exr')
nt.links.new(tex.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=0.5
hx=bgc.lstrip('#'); lin=lambda c:((c/255)/12.92 if c/255<=0.04045 else (((c/255)+0.055)/1.055)**2.4)
col=tuple(lin(int(hx[i:i+2],16)) for i in (0,2,4))+(1,)
bg2=nt.nodes.new('ShaderNodeBackground'); bg2.inputs[0].default_value=col; bg2.inputs[1].default_value=1
lp=nt.nodes.new('ShaderNodeLightPath'); gt=nt.nodes.new('ShaderNodeMath'); gt.operation='GREATER_THAN'; gt.inputs[1].default_value=0.5
nt.links.new(lp.outputs['Transmission Depth'],gt.inputs[0])
mx=nt.nodes.new('ShaderNodeMixShader'); nt.links.new(gt.outputs[0],mx.inputs[0]); nt.links.new(bg.outputs[0],mx.inputs[1]); nt.links.new(bg2.outputs[0],mx.inputs[2])
nt.links.new(mx.outputs[0],nt.nodes['World Output'].inputs['Surface'])

def mat_glass():
    m=bpy.data.materials.new('glass'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(1,1,1,1); b.inputs['Transmission Weight'].default_value=1
    b.inputs['Roughness'].default_value=0.01; b.inputs['IOR'].default_value=1.5; return m
def mat_oil():
    m=bpy.data.materials.new('oil'); m.use_nodes=True; n=m.node_tree.nodes; b=n['Principled BSDF']
    b.inputs['Base Color'].default_value=(1,0.75,0.35,1); b.inputs['Transmission Weight'].default_value=1
    b.inputs['Roughness'].default_value=0.0; b.inputs['IOR'].default_value=1.47
    va=n.new('ShaderNodeVolumeAbsorption'); va.inputs['Color'].default_value=(0.9,0.48,0.08,1); va.inputs['Density'].default_value=1.7
    m.node_tree.links.new(va.outputs[0], n['Material Output'].inputs['Volume']); return m
def mat_gold(rough=0.18, bump=0.0, scale=14):
    m=bpy.data.materials.new('gold'); m.use_nodes=True; n=m.node_tree.nodes; L=m.node_tree.links; b=n['Principled BSDF']
    b.inputs['Base Color'].default_value=(1.0,0.70,0.30,1); b.inputs['Metallic'].default_value=1; b.inputs['Roughness'].default_value=rough
    if bump>0:
        tc=n.new('ShaderNodeTexCoord'); vor=n.new('ShaderNodeTexVoronoi'); vor.feature='DISTANCE_TO_EDGE'; vor.inputs['Scale'].default_value=scale
        wav=n.new('ShaderNodeTexWave'); wav.inputs['Scale'].default_value=scale*0.6; wav.inputs['Distortion'].default_value=6
        mx=n.new('ShaderNodeMath'); mx.operation='MULTIPLY'
        L.new(tc.outputs['Object'],vor.inputs['Vector']); L.new(tc.outputs['Object'],wav.inputs['Vector'])
        L.new(vor.outputs['Distance'],mx.inputs[0]); L.new(wav.outputs['Fac'],mx.inputs[1])
        bm=n.new('ShaderNodeBump'); bm.inputs['Strength'].default_value=bump; bm.inputs['Distance'].default_value=0.05
        L.new(mx.outputs[0],bm.inputs['Height']); L.new(bm.outputs['Normal'],b.inputs['Normal'])
        # darker recesses
        cr=n.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color=(0.35,0.2,0.07,1); cr.color_ramp.elements[1].color=(1.0,0.70,0.30,1)
        cr.color_ramp.elements[0].position=0.0; cr.color_ramp.elements[1].position=0.18
        L.new(mx.outputs[0],cr.inputs['Fac']); L.new(cr.outputs['Color'],b.inputs['Base Color'])
    return m

def octo(w,d,c,z0,z1,name,mat,bevel=0.0):
    pts=[(-w/2+c,-d/2),(w/2-c,-d/2),(w/2,-d/2+c),(w/2,d/2-c),(w/2-c,d/2),(-w/2+c,d/2),(-w/2,d/2-c),(-w/2,-d/2+c)]
    me=bpy.data.meshes.new(name); bm=bmesh.new()
    vb=[bm.verts.new((x,y,z0)) for x,y in pts]; vt=[bm.verts.new((x,y,z1)) for x,y in pts]
    bm.faces.new(vb[::-1]); bm.faces.new(vt)
    for i in range(8):
        j=(i+1)%8; bm.faces.new((vb[i],vb[j],vt[j],vt[i]))
    bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); o.data.materials.append(mat)
    if bevel>0:
        md=o.modifiers.new('bv','BEVEL'); md.width=bevel; md.segments=3
    return o
root=bpy.data.objects.new('root',None); sc.collection.objects.link(root)
G=mat_glass(); OIL=mat_oil(); GOLD=mat_gold(0.14); CAP=mat_gold(0.28,bump=0.6,scale=9)
parts=[]
parts.append(octo(2.32,1.62,0.34,0,4.2,'glass',G,bevel=0.05))
if fill>0.01:
    parts.append(octo(2.08,1.40,0.28,0.55,0.55+3.4*fill,'oil',OIL,bevel=0.03))
# shoulder neck glass under collar
bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=0.66,depth=0.3,location=(0,0,4.32)); parts.append(bpy.context.object); bpy.context.object.data.materials.append(G)
# collar
bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=0.8,depth=0.76,location=(0,0,4.6)); c=bpy.context.object; c.data.materials.append(GOLD); parts.append(c)
bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=0.815,depth=0.06,location=(0,0,4.25)); parts.append(bpy.context.object); bpy.context.object.data.materials.append(GOLD)
# cap: base band + dome
bpy.ops.mesh.primitive_cylinder_add(vertices=128,radius=1.15,depth=0.3,location=(0,0,5.13)); cb=bpy.context.object; cb.location.z+=capdz; cb.data.materials.append(CAP); parts.append(cb); bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_uv_sphere_add(segments=128,ring_count=64,radius=1.17,location=(0,0,5.25+capdz)); d=bpy.context.object
d.scale=(1,1,0.78); d.data.materials.append(CAP); bpy.ops.object.shade_smooth(); parts.append(d)
bm=bmesh.new(); bm.from_mesh(d.data)
bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z< -0.02],context='VERTS'); bm.to_mesh(d.data); bm.free()
# label text
bpy.ops.object.text_add(location=(0.1,-0.814,0.85)); t=bpy.context.object
t.data.body="MALIK'S FRAGRANCE"; t.data.size=0.3; t.data.extrude=0.004; t.data.space_character=1.05
t.rotation_euler=(math.radians(90),math.radians(-90),0); t.data.materials.append(GOLD)
t.scale=(1,1.25,1)
parts.append(t)
for p in parts: p.parent=root
# lights
def area(name,loc,energy,color,size,sy,tgt):
    l=bpy.data.lights.new(name,'AREA'); l.energy=energy; l.color=color; l.shape='RECTANGLE'; l.size=size; l.size_y=sy
    o=bpy.data.objects.new(name,l); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area('key',(-10,-4,7),650,(1,0.93,0.84),2.5,6,(0,0,3))
area('fill',(9,-6,3),180,(1,0.95,0.9),1.5,6,(0,0,3))
area('rimL',(-5,4,4),700,(1,0.8,0.55),0.6,7,(0,0,3))
area('rimR',(5,4,4),700,(1,0.8,0.55),0.6,7,(0,0,3))
area('back',(0,7,6.5),320,(1,0.7,0.35),2,1.2,(0,0,2.5))
area('top',(0,-1,12),300,(1,0.95,0.85),3,3,(0,0,5))
cd=bpy.data.cameras.new('cam'); cd.lens=126; cam=bpy.data.objects.new('cam',cd); sc.collection.objects.link(cam); sc.camera=cam
cam.location=(0,-26,4.6); cam.rotation_euler=(Vector((0,0,3.05))-cam.location).to_track_quat('-Z','Y').to_euler()

if stream>0.01:
    top=0.55+3.4*fill
    import random; random.seed(3)
    cu=bpy.data.curves.new('st','CURVE'); cu.dimensions='3D'; sp=cu.splines.new('BEZIER'); n=14
    sp.bezier_points.add(n-1)
    z0, z1 = 13.0, top
    for k,bp in enumerate(sp.bezier_points):
        u=k/(n-1); z=z0+(z1-z0)*u
        bp.co=(0.05*math.sin(u*9+fill*7), 0.04*math.cos(u*7), z); bp.handle_left_type=bp.handle_right_type='AUTO'
        bp.radius=0.9+0.35*math.sin(u*11+fill*5)+ (0.6*u if u>0.85 else 0)
    cu.bevel_depth=0.16*stream; cu.bevel_resolution=6; cu.use_fill_caps=True
    so=bpy.data.objects.new('stream',cu); sc.collection.objects.link(so); so.data.materials.append(mat_gold(0.08))
    if fill>0.01:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=0.42,location=(0,0,top)); sp2=bpy.context.object
        sp2.scale=(1.6,1.2,0.22); sp2.data.materials.append(mat_gold(0.08)); bpy.ops.object.shade_smooth()
root.rotation_euler.z=math.radians(-25)
cd2=sc.camera.data
sc.render.resolution_x=int(res*0.46); sc.render.resolution_y=int(res*1.5)
cd2.sensor_fit='VERTICAL'; cd2.sensor_height=36*1.5; cd2.shift_y=0.25/1.5
os.makedirs(outdir,exist_ok=True)
sc.render.filepath=os.path.join(outdir,name+'.png')
bpy.ops.render.render(write_still=True); print('DONE',name,flush=True)
