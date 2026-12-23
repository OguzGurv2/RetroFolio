# fast Cycles look-dev of the whole room. usage: look.py out px samples phase cam
import os, bpy, math, sys
from mathutils import Vector
out,px,spp,phase,cam=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4],sys.argv[5]
bpy.ops.wm.open_mainfile(filepath='room.blend'); S=bpy.context.scene; D=bpy.data.objects
def area(n,loc,tgt,e,sx,sy,c):
    l=bpy.data.lights.new(n,'AREA'); l.shape='RECTANGLE'; l.energy=e; l.size=sx; l.size_y=sy; l.color=c; o=D.new(n,l); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
day=phase=='day'
sk=(1,.80,.62) if day else (.42,.48,.85)
area('w1',(1.07,.70,.89),(1.07,-1,.6),26 if day else 7,1.05,1.0,sk); area('w2',(2.45,-1.0,1.0),(0,-.8,.4),40 if day else 10,1.2,1.2,sk)
if day:
    l=bpy.data.lights.new('sun','SUN'); l.energy=5.5; l.color=(1,.62,.32); l.angle=.02; o=D.new('sun',l); S.collection.objects.link(o); o.rotation_euler=Vector((-3.0,1.55,-.62)).to_track_quat('-Z','Y').to_euler()
l=bpy.data.lights.new('lamp','SPOT'); l.energy=22 if day else 30; l.color=(1,.74,.46); l.shadow_soft_size=.02; l.spot_size=math.radians(150); l.spot_blend=.3; o=D.new('lamp',l); S.collection.objects.link(o); o.location=(-.27,.02,.424); o.rotation_euler=(0,math.radians(-14),0)
for o in D:
    if o.name.startswith(('bulb','stub')): o.visible_shadow=False
    if o.name.startswith('window_view'):
        n=o.data.materials[0].node_tree; b=next(x for x in n.nodes if x.type=='BSDF_PRINCIPLED'); b.inputs['Emission Color'].default_value=(*((1,.62,.36) if day else (.12,.15,.36)),1); b.inputs['Emission Strength'].default_value=1.2 if day else .8; o.visible_diffuse=False; o.visible_shadow=False
for i in range(4):
    for n in('cass','cass_hub','cass_screws','cass_label'):
        q=D[n].copy(); S.collection.objects.link(q); q.matrix_world=D[f'cassette_{i}'].matrix_world@D[n].matrix_world
for n in('cass','cass_hub','cass_screws','cass_label'): D[n].hide_render=True
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=0
c=bpy.data.cameras.new('c'); co=D.new('c',c); S.collection.objects.link(co); S.camera=co; c.sensor_fit='VERTICAL'
cams=dict(wide=((.36,-2.75,.80),(.27,.3,.44),34),desk=((-.20,-1.25,.55),(.02,0,.24),34),vhs=((.52,-.52,.17),(.665,.12,.09),30))
p,t,fv=cams[cam]; co.location=p; co.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler(); c.angle=math.radians(fv)
S.render.engine='CYCLES'; S.cycles.samples=spp; S.cycles.use_denoising=True; S.cycles.max_bounces=5; S.render.resolution_x=px; S.render.resolution_y=px*9//16; S.view_settings.view_transform='AgX'
S.render.image_settings.file_format='JPEG'; S.render.filepath=os.path.abspath(out); bpy.ops.render.render(write_still=True)
