"""Denoise the baked light groups with Blender's own compositor and pack them into RGB WebP lightmaps. usage: pack_lm.py in_dir out_dir"""
import bpy, numpy as np, sys, os, json, cv2
IN,OUT=sys.argv[1],sys.argv[2]; os.makedirs(OUT,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); S.collection.objects.link(o); S.camera=o
S.render.engine='CYCLES'; S.cycles.samples=1; S.view_settings.view_transform='Raw'; S.render.use_compositing=True
t=bpy.data.node_groups.new('comp','CompositorNodeTree'); S.compositing_node_group=t
t.interface.new_socket('Image',in_out='OUTPUT',socket_type='NodeSocketColor')
im=t.nodes.new('CompositorNodeImage'); dn=t.nodes.new('CompositorNodeDenoise'); go=t.nodes.new('NodeGroupOutput')
t.links.new(im.outputs[0],dn.inputs[0]); t.links.new(dn.outputs[0],go.inputs[0])
def denoise(a):
    h,w=a.shape; img=bpy.data.images.new('x',w,h,float_buffer=True,alpha=False); img.colorspace_settings.name='Non-Color'
    p=np.ones((h,w,4),np.float32); p[...,:3]=a[...,None]; img.pixels.foreach_set(p.ravel()); img.update(); im.image=img
    S.render.resolution_x=w; S.render.resolution_y=h; S.render.resolution_percentage=100; S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_depth='32'; S.render.filepath=os.path.abspath('dn.exr')
    bpy.ops.render.render(write_still=True)
    r=bpy.data.images.load(os.path.abspath('dn.exr')); r.colorspace_settings.name='Non-Color'; q=np.empty(w*h*4,np.float32); r.pixels.foreach_get(q); bpy.data.images.remove(r); bpy.data.images.remove(img); return q.reshape(h,w,4)[...,0]
raw={}
for k in 'WRP':
    f=f'{IN}/lm_{k}.npz'
    if not os.path.exists(f): continue
    z=np.load(f); raw[k]=[z[g].astype(np.float32)@np.array([.2126,.7152,.0722],np.float32) for g in('sky','lamp','crt')]
meta={}
for k in raw:
    ch=[]; sc=[]
    for i,g in enumerate(('sky','lamp','crt')):
        a=raw[k][i]; s=float(np.percentile(a[a>0],99.7 if k!='W' else 100)); sc.append(round(s,4))
        d=denoise(np.minimum(a,s*3)); m=(a<=0).astype(np.uint8); e8=np.clip(d/s,0,1)**(1/2.2)*255
        # fill texels no island touches, so filtering never pulls in black
        for _ in range(8):
            b=cv2.blur((e8*(1-m)).astype(np.float32),(3,3)); n=cv2.blur((1-m).astype(np.float32),(3,3)); fill=(m>0)&(n>0.01); e8=np.where(fill,b/np.maximum(n,1e-6),e8); m=np.where(fill,0,m).astype(np.uint8)
        ch.append(np.where(m>0,60,e8))
    meta[k]=sc; img=np.clip(np.concatenate(ch,1)[::-1]+.5,0,255).astype(np.uint8)   # three grey tiles, top-left origin
    cv2.imwrite(f'{OUT}/lm_{k}.webp',cv2.merge([img]*3),[cv2.IMWRITE_WEBP_QUALITY,90 if k=='W' else 84]); print(k,'scale',sc,img.shape,os.path.getsize(f'{OUT}/lm_{k}.webp'))
json.dump(meta,open(f'{OUT}/lm.json','w'))
