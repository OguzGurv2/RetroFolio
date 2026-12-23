"""Bakes three light groups (window sky, desk lamp, CRT glow) into the R, G and B channels of one lightmap per atlas, then exports room.glb."""
import bpy, math, sys, json, os, numpy as np
from mathutils import Vector
SCALE=float(sys.argv[1]) if len(sys.argv)>1 else 1; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 48
OUT='out'; os.makedirs(OUT,exist_ok=True)
UV='room_uv.blend'                                  # the unwrap is done once and reused, so every bake shares one layout
FRESH=not os.path.exists(UV) or os.path.getmtime(UV)<os.path.getmtime('room.blend')
bpy.ops.wm.open_mainfile(filepath='room.blend' if FRESH else UV); S=bpy.context.scene; D=bpy.data.objects
size={'W':(1408,876),'R':(1024,1024),'P':(1792,1792)}
size={k:(int(a*SCALE),int(b*SCALE)) for k,(a,b) in size.items()}
def sel(os_):
    bpy.ops.object.select_all(action='DESELECT')
    for o in os_: o.select_set(True)
    bpy.context.view_layer.objects.active=os_[0]
if FRESH:
    # dynamic / excluded parts
    for o in D:
        if o.type!='MESH': continue
        if o.name in('bb_hubs','reels','ll_glass'): o['atlas']='D'
    # apply modifiers
    dg=bpy.context.evaluated_depsgraph_get()
    for o in [o for o in D if o.type=='MESH' and o.modifiers]:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); at=o['atlas']; o.modifiers.clear(); o.data=me; me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(32)); o['atlas']=at
    for o in D:
        if o.type=='MESH' and o.data.users>1: o.data=o.data.copy()
groups={k:[o for o in D if o.type=='MESH' and o.get('atlas')==k] for k in 'WRP'}
if FRESH:
    for k,os_ in groups.items():
        for o in os_:
            while len(o.data.uv_layers)>1: o.data.uv_layers.remove(o.data.uv_layers[-1])
            o.data.uv_layers[0].name='UVMap'; lm=o.data.uv_layers.new(name='LM'); o.data.uv_layers.active=lm; lm.active_render=False
    X0,X1,Z0,Z1=-1.95,2.35,-.72,1.95
    for o in groups['W']:
        lm=o.data.uv_layers['LM']
        for lp in o.data.loops: c=o.matrix_world@o.data.vertices[lp.vertex_index].co; lm.data[lp.index].uv=((c.x-X0)/(X1-X0),(c.z-Z0)/(Z1-Z0))
    WEIGHT={'floor':.35,'kilim':.45,'ped-1':.6,'ped1':.6,'skirting':.4,'mouse_cable':.6,'lamp_cable':.5,'bb_cones':.7,'bb_cones2':.7,'plinth':.5,'desk_lip':.4}
    for k in 'RP':
        os_=groups[k]; sel(os_); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(70),island_margin=0,scale_to_bounds=False)
        bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
        for o in os_:
            w=WEIGHT.get(o.name.split('.')[0],1)
            if w!=1:
                for u in o.data.uv_layers['LM'].data: u.uv*=w
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(rotate=True,margin_method='FRACTION',margin=2.2/size[k][0],shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(UV))
# coverage
for k in 'RP':
    a=0
    for o in groups[k]:
        l=o.data.uv_layers['LM'].data
        for p in o.data.polygons:
            q=[l[i].uv for i in p.loop_indices]; a+=abs(sum(q[i].x*q[(i+1)%len(q)].y-q[(i+1)%len(q)].x*q[i].y for i in range(len(q))))/2
    print('coverage',k,round(a,3),'faces',sum(len(o.data.polygons) for o in groups[k]),flush=True)
if SPP==0: raise SystemExit('layout check only')
# ---- lights
def area(n,loc,tgt,e,sx,sy):
    l=bpy.data.lights.new(n,'AREA'); l.shape='RECTANGLE'; l.energy=e; l.size=sx; l.size_y=sy; o=D.new(n,l); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
L={'sky':[area('w1',(1.07,.70,.89),(1.07,-1,.6),26,1.05,1.0),area('w2',(2.45,-1.0,1.0),(0,-.8,.4),40,1.2,1.2),area('roomfill',(-.3,-2.6,1.9),(-.1,.2,.2),7,2.4,1.6)]}
l=bpy.data.lights.new('lamp','SPOT'); l.energy=22; l.shadow_soft_size=.02; l.spot_size=math.radians(150); l.spot_blend=.3; o=D.new('lamp',l); S.collection.objects.link(o); o.location=(-.27,.02,.424); o.rotation_euler=(0,math.radians(-14),0); L['lamp']=[o]
g=D['crt_glass']; c=g.matrix_world@Vector((-.014,.146,-.004)); n=(g.matrix_world.to_3x3()@Vector((0,0,1))).normalized(); L['crt']=[area('crt',c,c+n,2.2,.215,.15)]
for o in D:
    if o.name.startswith(('bulb','stub','ll_glass')): o.visible_shadow=False; o.visible_diffuse=False
    if o.name in('window_view','crt_glass','cass','cass_hub','cass_screws','cass_label','tuner'): o.hide_render=True
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=0
S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.max_bounces=6; S.cycles.diffuse_bounces=5; S.cycles.use_adaptive_sampling=False; S.cycles.sample_clamp_indirect=4; S.cycles.caustics_reflective=False
bk=S.render.bake; bk.use_pass_direct=True; bk.use_pass_indirect=True; bk.use_pass_color=False; bk.margin=4; bk.margin_type='EXTEND'; bk.use_clear=True
import time
only=sys.argv[3] if len(sys.argv)>3 else 'WRP'
for k in only:
    img=bpy.data.images.new('lm_'+k,*size[k],float_buffer=True,alpha=True); img.colorspace_settings.name='Non-Color'
    done=set()
    for o in groups[k]:
        for m in o.data.materials:
            if m.name in done: continue
            done.add(m.name); t=m.node_tree; n=t.nodes.get('BAKE') or t.nodes.new('ShaderNodeTexImage'); n.name='BAKE'; n.image=img; t.nodes.active=n
            uvn=t.nodes.get('BAKEUV') or t.nodes.new('ShaderNodeUVMap'); uvn.name='BAKEUV'; uvn.uv_map='LM'; t.links.new(uvn.outputs[0],n.inputs[0])
    for o in groups[k]: o.data.uv_layers.active=o.data.uv_layers['LM']
    chan=[]
    for gname in('sky','lamp','crt'):
        part=f'{OUT}/part_{k}_{gname}_{size[k][0]}_{SPP}.npy'          # finished groups survive an interrupted run
        if os.path.exists(part): chan.append(np.load(part)); print('reused',part,flush=True); continue
        for q,ls in L.items():
            for x in ls: x.hide_render=(q!=gname)
        t0=time.time(); sel(groups[k]); bpy.ops.object.bake(type='DIFFUSE')
        a=np.empty(size[k][0]*size[k][1]*4,np.float32); img.pixels.foreach_get(a); a=a.reshape(size[k][1],size[k][0],4)
        chan.append(a[...,:3].copy()); np.save(part,a[...,:3].astype(np.float16)); print('baked',k,gname,round(time.time()-t0,1),'s max',float(a[...,:3].max()),'p99',float(np.percentile(a[...,:3].max(-1),99)),flush=True)
    np.savez_compressed(f'{OUT}/lm_{k}.npz',sky=chan[0].astype(np.float16),lamp=chan[1].astype(np.float16),crt=chan[2].astype(np.float16))
# ---- export: join static geometry by atlas+material, keep animated nodes apart
KEEP=('vhs_','vhslabel_','poster','clock_face','mousepad','doily','coffee','wall_back','floor','kilim')
for k in 'WRP':
    by={}
    for o in groups[k]:
        if o.name.startswith(KEEP): o.name=o.name.split('.')[0]; continue
        by.setdefault(o.data.materials[0].name.split('.')[0],[]).append(o)
    for m,os_ in by.items():
        sel(os_); 
        if len(os_)>1: bpy.ops.object.join()
        a=bpy.context.view_layer.objects.active; a.name=f'{k}_{m}'
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
for o in list(D):
    if o.type!='MESH' and not o.name.startswith('cassette_'): bpy.data.objects.remove(o); continue
    if o.type=='MESH' and (o.name.startswith(('shell_','sidemuntin'))): bpy.data.objects.remove(o); continue
for m in bpy.data.materials:
    if m.node_tree:
        for n in('BAKE','BAKEUV'):
            q=m.node_tree.nodes.get(n)
            if q: m.node_tree.nodes.remove(q)
for o in D:
    if o.type=='MESH':
        a=o.get('atlas'); o['lm']=a if a in('W','R','P') else ''
        if 'atlas' in o: del o['atlas']
        o.hide_render=False
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=f'{OUT}/room_raw.glb',export_extras=True,export_apply=False,export_yup=True,export_animations=False,export_cameras=False,export_lights=False)
print('exported',os.path.getsize(f'{OUT}/room_raw.glb'),[o.name for o in D])
