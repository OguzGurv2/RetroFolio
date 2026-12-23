"""Builds the 90s room. Props come from Sculta GLBs, the room itself is modelled here. Units: metres, Z up, desk top z=0."""
import os, bpy, math, random, sys
from mathutils import Vector, Matrix
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; D=bpy.data.objects; C=S.collection
MAT={}
def mat(n,col=(.5,.5,.5),rough=.5,metal=0,emit=None,alpha=1):
    if n in MAT: return MAT[n]
    if n in bpy.data.materials: MAT[n]=bpy.data.materials[n]; return MAT[n]
    m=bpy.data.materials.new(n); m.use_nodes=True
    b=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Alpha'].default_value=alpha
    if emit: b.inputs['Emission Color'].default_value=(*emit,1); b.inputs['Emission Strength'].default_value=1
    MAT[n]=m; return m
def obj(n,v,f,m,uv=None,smooth=False,atlas='P'):
    me=bpy.data.meshes.new(n); me.from_pydata(v,[],f); me.materials.append(m)
    l=me.uv_layers.new(name='UVMap')
    if uv:
        for lp in me.loops: l.data[lp.index].uv=uv[lp.vertex_index]
    if smooth: me.shade_smooth()
    o=D.new(n,me); C.objects.link(o); o['atlas']=atlas; return o
def box(n,sx,sy,sz,x,y,z,m,bv=.004,atlas='R',seg=2):
    X,Y,Z=sx/2,sy/2,sz/2
    o=obj(n,[(a*X,b*Y,c*Z) for a in(-1,1) for b in(-1,1) for c in(-1,1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,atlas=atlas)
    o.location=(x,y,z)
    if bv: b=o.modifiers.new('b','BEVEL'); b.width=bv; b.segments=seg
    return o
def quad(n,p,m,uv=((0,0),(1,0),(1,1),(0,1)),atlas='R'): return obj(n,p,[(0,1,2,3)],m,uv,atlas=atlas)
def imp(fn):
    before=set(D); bpy.ops.import_scene.gltf(filepath=fn)
    new=[o for o in D if o not in before]; ms=[o for o in new if o.type=='MESH']
    for o in ms:
        w=o.matrix_world.copy(); o.parent=None; o.matrix_world=w
        if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
        o['atlas']='P'
    for o in new:
        if o.type!='MESH': bpy.data.objects.remove(o)
    return ms

# ------------------------------------------------ props from Sculta
P=imp('desk_props.glb')
for o in list(P):
    n=o.name
    if n.startswith(('key','pad','enter','space')):
        md=o.modifiers.new('b','BEVEL'); md.width=.0011; md.segments=2; md.limit_method='ANGLE'
    if n.startswith('coffee'): o['atlas']='P'
Q={o.name:o for o in imp('props2.glb')}
def place(names,x,y,z,rz=0,copy=None):
    M=Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(rz),4,'Z'); out=[]
    for n in names:
        o=Q[n]
        if copy is not None: o=o.copy(); o.name=f'{n}_{copy}'; o.data=o.data.copy(); C.objects.link(o)
        o.matrix_world=M@Q[n].matrix_world if copy is not None else M@o.matrix_world; out.append(o)
    return out
place([n for n in Q if n.startswith('bb_')],-.745,.215,0,13)
place([n for n in Q if n.startswith('ll_')],.955,.215,0)
place([n for n in Q if n.startswith('ck_')],.165,.492,1.035)
place(['mouse'],.415,-.262,.003,-9)
place(['pic_frame'],-.70,.486,.945)
place(['pot','saucer','soil'],1.36,.455,.350)
Q['mouse']['atlas']='P'
# VHS stack (7 = skill groups); separate nodes so each can slide out
vm=Q['vhs'].matrix_world.copy()
for i in range(7):
    o=Q['vhs'].copy(); o.data=o.data.copy(); o.name=f'vhs_{i}'; C.objects.link(o)
    r=-11+random.uniform(-2.6,2.6); x,y,z=.665+random.uniform(-.004,.004),.13+random.uniform(-.004,.004),.0252*(6-i)
    M=Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(r),4,'Z'); o.matrix_world=M@vm; o['atlas']='P'
    lab=obj(f'vhslabel_{i}',[(-.077,-.0504,.0027),(.077,-.0504,.0027),(.077,-.0504,.0219),(-.077,-.0504,.0219)],[(0,1,2,3)],mat('vhs_label',(.85,.83,.76),.7),((0,0),(1,0),(1,1),(0,1))); lab.matrix_world=M
bpy.data.objects.remove(Q['vhs'])
# cassettes (4 = projects): dynamic, not baked
TP=[(-.345,-.285,0,11),(-.462,-.232,0,-7),(-.585,-.285,0,16),(-.478,-.335,0,-2)]
for i,(x,y,z,r) in enumerate(TP):
    e=D.new(f'cassette_{i}',None); C.objects.link(e); e.matrix_world=Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(r),4,'Z')
if True:
    for n in ('cass','cass_hub','cass_screws'): Q[n]['atlas']='D'
    lab=obj('cass_label',[(-.0462,-.0168,.00985),(.0462,-.0168,.00985),(.0462,.0275,.00985),(-.0462,.0275,.00985)],[(0,1,2,3)],mat('tape_label',(.9,.88,.8),.7),((0,0),(1,0),(1,1),(0,1)),atlas='D')

# ------------------------------------------------ CRT glass (parametric, matches bezel opening)
W,H=.2480,.1760; nx,ny=48,36; R=.95
v=[];f=[];uv=[]
for j in range(ny+1):
    for i in range(nx+1):
        x=(i/nx-.5)*W; y=(j/ny-.5)*H; v.append((x-.014,y+.146,-.0085-(x*x+y*y)/(2*R))); uv.append((i/nx,j/ny))
for j in range(ny):
    for i in range(nx): a=j*(nx+1)+i; f.append((a,a+1,a+nx+2,a+nx+1))
g=obj('crt_glass',v,f,mat('crt_glass',(.03,.05,.045),.1),uv,True,atlas='D')
FACE=Matrix.Translation((0,-.015,.184))@Matrix.Rotation(math.radians(81.84),4,'X'); g.matrix_world=FACE

# ------------------------------------------------ room shell
wall=mat('wall',(.80,.66,.47),.9); floor=mat('floor',(.36,.19,.09),.5); white=mat('paint_white',(.80,.78,.72),.45); wood=mat('desk_wood',(.29,.135,.06),.42)
X0,X1,Z0,Z1,YB=-1.95,2.35,-.72,1.95,.5
wx0,wx1,wz0,wz1=.52,1.62,.35,1.43            # window opening
def wallquad(n,x0,x1,z0,z1):
    # wall uv in metres (u=x, v=z)
    return quad(n,[(x0,YB,z0),(x1,YB,z0),(x1,YB,z1),(x0,YB,z1)],wall,((x0,z0),(x1,z0),(x1,z1),(x0,z1)),atlas='W')
xs=[X0,wx0,wx1,X1]; zs=[Z0,wz0,wz1,Z1]; v=[];f=[];uv=[]
for z in zs:
    for x in xs: v.append((x,YB,z)); uv.append((x,z))
for j in range(3):
    for i in range(3):
        if i==1 and j==1: continue
        a=j*4+i; f.append((a,a+1,a+5,a+4))
obj('wall_back',v,f,wall,uv,atlas='W')
# window reveal, sill, frame
y2=.60
for n,p in dict(rl=[(wx0,YB,wz0),(wx0,YB,wz1),(wx0,y2,wz1),(wx0,y2,wz0)],rr=[(wx1,YB,wz1),(wx1,YB,wz0),(wx1,y2,wz0),(wx1,y2,wz1)],rt=[(wx0,YB,wz1),(wx1,YB,wz1),(wx1,y2,wz1),(wx0,y2,wz1)]).items(): quad('reveal_'+n,p,white)
box('sill',wx1-wx0+.10,.27,.028,(wx0+wx1)/2,.472,wz0-.012,white,.006,seg=3)
fy=.585; t=.052
box('wf_l',t,.05,wz1-wz0,wx0+t/2,fy,(wz0+wz1)/2,white,.006); box('wf_r',t,.05,wz1-wz0,wx1-t/2,fy,(wz0+wz1)/2,white,.006)
box('wf_t',wx1-wx0,.05,t,(wx0+wx1)/2,fy,wz1-t/2,white,.006); box('wf_b',wx1-wx0,.05,t,(wx0+wx1)/2,fy,wz0+t/2,white,.006)
box('wf_m',.062,.056,wz1-wz0,(wx0+wx1)/2,fy-.002,(wz0+wz1)/2,white,.006)
box('wf_h',wx1-wx0,.044,.034,(wx0+wx1)/2,fy,1.09,white,.005)
box('wf_handle',.014,.03,.085,(wx0+wx1)/2,fy-.038,.80,mat('chrome'),.004)
# trim around the window
for n,a in dict(tl=(.07,.018,wz1-wz0+.14,wx0-.035,YB-.009,(wz0+wz1)/2+.0),tr=(.07,.018,wz1-wz0+.14,wx1+.035,YB-.009,(wz0+wz1)/2),tt=(wx1-wx0+.14,.02,.075,(wx0+wx1)/2,YB-.010,wz1+.0375)).items(): box('trim_'+n,*a,white,.004)
box('skirting',X1-X0,.018,.10,(X0+X1)/2,YB-.009,Z0+.05,white,.004)
quad('window_view',[(wx0,.605,wz0),(wx1,.605,wz0),(wx1,.605,wz1),(wx0,.605,wz1)],mat('window_view',(0,0,0)),atlas='X')
quad('floor',[(X0,-3.8,Z0),(X1,-3.8,Z0),(X1,YB,Z0),(X0,YB,Z0)],floor,((X0,-3.8),(X1,-3.8),(X1,YB),(X0,YB)))
quad('kilim',[(-.75,-1.55,Z0+.006),(1.0,-1.55,Z0+.006),(1.0,-.38,Z0+.006),(-.75,-.38,Z0+.006)],mat('kilim',(.45,.12,.09),.95))
# bounce-only shell, never exported
SY0,SY1,SZ0,SZ1=-1.65,-.35,.35,1.65; XR=2.35
ceil=mat('ceiling',(.8,.78,.74),.9); 
quad('shell_ceil',[(X0,-3.8,Z1),(X0,YB,Z1),(X1,YB,Z1),(X1,-3.8,Z1)],ceil,atlas='X')
quad('shell_left',[(X0,-3.8,Z0),(X0,YB,Z0),(X0,YB,Z1),(X0,-3.8,Z1)],wall,atlas='X')
quad('shell_front',[(X0,-3.8,Z0),(X0,-3.8,Z1),(X1,-3.8,Z1),(X1,-3.8,Z0)],wall,atlas='X')
ys=[-3.8,SY0,SY1,YB]; zz=[Z0,SZ0,SZ1,Z1]; v=[(XR,y,z) for z in zz for y in ys]; f=[(j*4+i,j*4+i+4,j*4+i+5,j*4+i+1) for j in range(3) for i in range(3) if not(i==1 and j==1)]
obj('shell_right',v,f,wall,atlas='X')
# muntins of the side window: runtime sun-shadow caster + bake occluder
m=.05
for k,(sy,sz,y,z) in enumerate([(m,1.3,-1.0,1.0),(1.3,m,-1.0,1.12),(.06,1.3,SY0+.03,1.0),(.06,1.3,SY1-.03,1.0),(1.3,.06,-1.0,SZ0+.03),(1.3,.06,-1.0,SZ1-.03)]): box(f'sidemuntin_{k}',.03,sy,sz,XR,y,z,white,0,atlas='X')

# ------------------------------------------------ desk
dx=.10; DW=2.12
box('desk_top',DW,.88,.038,dx,-.005,-.019,wood,.009,seg=4)
box('desk_lip',DW-.07,.80,.018,dx,0,-.046,wood,.003)
for s in(-1,1):
    cx=dx+s*(DW/2-.27)
    box(f'ped{s}',.46,.74,.60,cx,0,-.355,wood,.005)
    for k in range(3):
        z=-.155-k*.19; box(f'dr{s}{k}',.41,.02,.168,cx,-.377,z,wood,.007,seg=3)
        kn=obj(f'knob{s}{k}',*(lambda n,r:([(r*math.cos(2*math.pi*i/n)*c,-.392-h,z+r*math.sin(2*math.pi*i/n)*c) for c,h in((.6,0),(.6,.010),(1,.014),(1,.022),(.7,.027)) for i in range(n)],[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(4) for i in range(n)]+[tuple(4*n+i for i in range(n))]))(20,.016),mat('brass',(.55,.36,.13),.32,.9),smooth=True,atlas='R'); kn.location.x=cx
box('apron',DW-1.06,.02,.085,dx,-.345,-.095,wood,.003)

# ------------------------------------------------ poster, clock face, mouse pad, tuner strip
quad('poster',[(-.70-.199,.4845,.945-.279),(-.70+.199,.4845,.945-.279),(-.70+.199,.4845,.945+.279),(-.70-.199,.4845,.945+.279)],mat('poster',(.55,.42,.32),.55))
n=64; obj('clock_face',[(.165+.1335*math.cos(2*math.pi*i/n),.4805,1.035+.1335*math.sin(2*math.pi*i/n)) for i in range(n)],[tuple(range(n))],mat('clock_face',(.85,.83,.76),.5),[(.5+.5*math.cos(2*math.pi*i/n),.5+.5*math.sin(2*math.pi*i/n)) for i in range(n)],atlas='R')
def rr(w,h,r,k=6): return [(cx+r*math.cos(math.radians(a+90*i/k)),cy+r*math.sin(math.radians(a+90*i/k))) for cx,cy,a in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)) for i in range(k+1)]
pr=rr(.225,.185,.012); k=len(pr)
o=obj('mousepad',[(x,y,.003) for x,y in pr]+[(x*1.004,y*1.004,0) for x,y in pr],[tuple(range(k))]+[(i,i+k,(i+1)%k+k,(i+1)%k) for i in range(k)],mat('mousepad',(.12,.35,.36),.8),[(x/.225+.5,y/.185+.5) for x,y in pr]*2,atlas='P'); o.location=(.405,-.275,.0002); o.rotation_euler.z=math.radians(-6)
o=quad('tuner',[(-.150,-.05285,.1362),(.150,-.05285,.1362),(.150,-.05285,.1618),(-.150,-.05285,.1618)],mat('tuner',(.1,.1,.1),.3),atlas='X'); o.matrix_world=Matrix.Translation((-.745,.215,0))@Matrix.Rotation(math.radians(13),4,'Z')
# mouse cable
def tube(n,pts,r,m,ns=8,sub=10,atlas='P'):
    cu=bpy.data.curves.new(n,'CURVE'); cu.dimensions='3D'; sp=cu.splines.new('NURBS'); sp.points.add(len(pts)-1)
    for p,q in zip(sp.points,pts): p.co=(*q,1)
    sp.use_endpoint_u=True; sp.order_u=4; sp.resolution_u=sub//2; cu.bevel_depth=r; cu.bevel_resolution=1
    o=D.new(n,cu); C.objects.link(o); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); D.remove(o)
    me.materials.clear(); me.materials.append(m); me.shade_smooth()
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    me.uv_layers[0].name='UVMap'
    o=D.new(n,me); C.objects.link(o); o['atlas']=atlas; return o
tube('mouse_cable',[(.426,-.214,.012),(.434,-.16,.004),(.44,-.10,.0025),(.36,.04,.0025),(.29,.03,.0025),(.27,.13,.0025),(.25,.19,.02),(.222,.20,.05)],.0021,mat('cable',(.55,.52,.45),.5))
tube('lamp_cable',[(-.46,.09,.012),(-.50,.16,.003),(-.56,.10,.0025),(-.62,.30,.0025),(-.60,.42,.0025),(-.60,.445,-.05),(-.60,.445,-.3)],.0024,mat('black_plastic'))
# curtain rod + rings
def cyl(n,r,L,x,y,z,m,atlas='R',ns=20):
    vs=[(sx*L/2,r*math.cos(2*math.pi*i/ns),r*math.sin(2*math.pi*i/ns)) for sx in(-1,1) for i in range(ns)]
    o=obj(n,vs,[(i,(i+1)%ns,(i+1)%ns+ns,i+ns) for i in range(ns)]+[tuple(range(ns))[::-1],tuple(range(ns,2*ns))],m,smooth=False,atlas=atlas); o.location=(x,y,z); o.data.set_sharp_from_angle(angle=.6); o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=.6); return o
br=mat('brass'); cyl('rod',.009,1.62,1.07,.405,1.56,br)
for x in(.255,1.885):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.021,segments=20,ring_count=12,location=(x,.405,1.56)); o=bpy.context.object; o.name=f'finial{x}'; o.data.materials.append(br); o.data.shade_smooth(); o['atlas']='R'; o.data.uv_layers[0].name='UVMap'
for x in(.31,1.83): box(f'bracket{x}',.014,.095,.014,x,.452,1.56,br,.002)
# sheer curtains ("tül"), animated at runtime
def curtain(n,x0,x1,folds):
    nx,nz=72,26; v=[];uv=[];f=[]
    for j in range(nz+1):
        t=j/nz; z=1.548-t*1.165
        for i in range(nx+1):
            s=i/nx; amp=.010+.013*t; v.append((x0+(x1-x0)*s,.405+amp*math.sin(s*folds*2*math.pi+.6*math.sin(3*t))+.004*math.sin(s*folds*5.1+t*3),z)); uv.append((s,1-t))
    for j in range(nz):
        for i in range(nx): a=j*(nx+1)+i; f.append((a,a+nx+1,a+nx+2,a+1))
    return obj(n,v,f,mat('tulle',(.85,.83,.78),.9,alpha=.45),uv,True,atlas='D')
curtain('curtain_l',.29,.70,7); curtain('curtain_r',1.40,1.86,8)

# ------------------------------------------------ snake plant
gm=mat('leaf',(.12,.24,.09),.45)
for i in range(11):
    a=i*2.4+.4; rad=.012+.024*(i%3); L=random.uniform(.24,.47)*(1-.25*(i%3)/2); w=random.uniform(.017,.023); lean=(.10+.22*(i%3)/2)*random.uniform(.7,1.2); tw=random.uniform(-.7,.7); ph=random.uniform(0,6.28); N=12; v=[];uv=[];f=[]
    for j in range(N+1):
        t=j/N; ww=w*(.62+.9*t-.35*t*t)*(1 if t<.72 else max(.02,1-((t-.72)/.28)**1.7)); r=rad+lean*L*t**1.6; z=L*t*(1-.10*lean*t)
        cx,cy=r*math.cos(a),r*math.sin(a); b=ph+tw*t
        for s,cup in((-1,.0),(0,-.006),(1,.0)):
            v.append((cx+s*ww*math.cos(b)-cup*math.sin(b),cy+s*ww*math.sin(b)+cup*math.cos(b),z)); uv.append(((s+1)/2,t))
        if j: k=(j-1)*3; f+=[(k,k+1,k+4,k+3),(k+1,k+2,k+5,k+4)]
    o=obj(f'leaf_{i}',v,f,gm,uv,True,atlas='P'); o.location=(1.36,.455,.448)
# ------------------------------------------------ dantel (crochet doily) draped over the monitor
top=.4705; yc=.088; rad=.109; e=yc-.0262-.006; rr_=.008
def drape(u,vv):
    # vv: towards the viewer. flat until e, round over, then down the leaning front
    if vv<=e: return (u,yc-vv,top)
    s=vv-e; al=min(s/rr_,math.radians(81.8)); y=yc-e-rr_*math.sin(al); z=top-rr_*(1-math.cos(al)); s2=s-rr_*al
    if s2>0: y-=s2*.142; z-=s2*.990
    return (u,y,z)
nr,na=22,96; v=[];uv=[];f=[]
for j in range(nr+1):
    for i in range(na):
        r=rad*j/nr; a=2*math.pi*i/na; u,w_=r*math.cos(a),r*math.sin(a); x,y,z=drape(u,w_)
        k=max(0,(j/nr-.6)/.4); z+=.0009+.0016*k*math.sin(a*9)*(1 if w_<e else 0); y-=(.0012+.0022*k*(1+math.sin(a*13))) if w_>e else 0
        v.append((x,y,z)); uv.append((.5+.5*u/rad,.5-.5*w_/rad))
for j in range(nr):
    for i in range(na): f.append((j*na+i,(j+1)*na+i,(j+1)*na+(i+1)%na,j*na+(i+1)%na))
obj('doily',v,f,mat('doily',(.86,.83,.75),.9),uv,True,atlas='P')
# rename lamp bulb etc
for o in D:
    if o.name.startswith('bulb'): o['atlas']='X'
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('room.blend'))
print('objects',len(D),'tris',sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in D if o.type=='MESH'))
