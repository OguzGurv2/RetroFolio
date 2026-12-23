import math
f=lambda P:'['+','.join('('+','.join('%.3f'%v for v in p)+')' for p in P)+']'
def cr(P,n=5):
    Q=[P[0]]+P+[P[-1]]; o=[]
    for i in range(1,len(Q)-2):
        a,b,c,d=Q[i-1:i+3]
        for k in range(n):
            t=k/n; o.append(tuple(.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3) for j in(0,1)))
    return o+[P[-1]]
def rr(w,h,r,n=6):
    o=[]
    for cx,cy,a in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        o+=[(cx+r*math.cos(math.radians(a+90*i/n)),cy+r*math.sin(math.radians(a+90*i/n))) for i in range(n+1)]
    return o
M=dict(
 black='mat("black_plastic", color=(0.05,0.048,0.045), roughness=0.42)',
 dark='mat("box_dark", color=(0.13,0.13,0.14), roughness=0.38)',
 silver='mat("box_silver", color=(0.60,0.61,0.62), metallic=0.35, roughness=0.36)',
 chrome='mat("chrome", color=(0.75,0.74,0.72), metallic=0.9, roughness=0.28)',
 cone='mat("speaker_cone", color=(0.09,0.09,0.10), roughness=0.75)',
 red='mat("accent_red", color=(0.80,0.20,0.14), roughness=0.4)',
 beige='mat("mouse_beige", color=(0.80,0.76,0.66), roughness=0.5)',
 frame='mat("frame_wood", color=(0.30,0.15,0.07), roughness=0.4)',
 white='mat("clock_white", color=(0.86,0.85,0.80), roughness=0.4)',
 terra='mat("terracotta", color=(0.66,0.30,0.18), roughness=0.8)',
 soil='mat("soil", color=(0.09,0.06,0.04), roughness=1.0)',
 vhs='mat("vhs_black", color=(0.055,0.055,0.06), roughness=0.5)',
 tape='mat("tape_shell", color=(0.8,0.8,0.8), roughness=0.35)',
 hub='mat("tape_hub", color=(0.88,0.87,0.84), roughness=0.5)')
L=['units("cm")']; A=L.append
# ---------- boombox: 40 x 17 x 10, front = -Y, z0 = 0
A(f'_bb = box(40,10,16.4, z0=0.6) | bevel(all, 0.9, segs=3)')
A(f'_sp = cyl(6.1, 2.2, segs=48, axis=y, at=[(-12.9,-4.6,7.4),(12.9,-4.6,7.4)])')
A(f'_ct = box(12.4,1.4,8.6, at=(0,-4.9,5.9)) | bevel(all,0.35,segs=2)')
A(f'bb_body = _bb | cut(_sp) | cut(_ct) | {M["silver"]}')
A(f'bb_feet = box(3,8,0.7, at=[(-15,0,0.35),(15,0,0.35)]) | {M["black"]}')
cone=[(0.0,1.0),(1.5,0.86),(1.9,0.35),(2.1,0.25),(4.9,1.55),(5.35,1.75),(5.7,1.5),(6.1,1.55),(6.1,-0.2),(0,-0.2)]
A(f'_cone = revolve({f(cone[::-1])}, segs=48) | rot(90,0,0)')
A(f'bb_cones = _cone | move(-12.9,-3.6,7.4) | {M["cone"]}')
A(f'bb_cones2 = _cone | move(12.9,-3.6,7.4) | {M["cone"]}')
A(f'_ring = torus(6.15,0.28,segs=44,rings=8) | rot(90,0,0)')
A(f'bb_rings = _ring | move(-12.9,-5.0,7.4) | {M["chrome"]}')
A(f'bb_rings2 = _ring | move(12.9,-5.0,7.4) | {M["chrome"]}')
A(f'_door = box(11.6,0.9,7.4, at=(0,-4.75,5.9)) | bevel(all,0.3,segs=2)')
A(f'bb_door = _door | cut(box(8.2,1,3.4, at=(0,-5.15,6.4)) | bevel(all,0.25,segs=2)) | {M["dark"]}')
A(f'_h1 = cyl(0.95,0.5,segs=24,axis=y) | cut(cyl(0.45,2,segs=6,axis=y))')
A(f'bb_hubs = _h1 | add(_h1 | move(4.2,0,0)) | move(-2.1,-4.55,6.4) | mat("tape_hub", color=(0.88,0.87,0.84), roughness=0.5)')
A(f'bb_strip = box(38.2,0.5,3.0, at=(0,-5.0,14.9)) | bevel(all,0.2,segs=2) | {M["black"]}')
A(f'_kn = cyl(1.0,1.1,segs=28,axis=y) | bevel(all,0.14,segs=2)')
A(f'bb_knobs = _kn | move(-17.0,-5.6,14.9) | {M["chrome"]}')
A(f'bb_knobs2 = _kn | move(17.0,-5.6,14.9) | {M["chrome"]}')
A(f'_pb = box(1.9,2.0,0.9) | bevel(all,0.2,segs=2)')
for i in range(6): A(f'bb_btn{i} = _pb | move({-5.25+2.1*i:.2f},-2.2,17.2) | '+(M['red'] if i==0 else M['chrome']))
A('bb_handle = tube([(-18.6,1.2,12),(-18.6,1.2,20.0),(-18.0,1.2,21.0),(-17.0,1.2,21.6),(17.0,1.2,21.6),(18.0,1.2,21.0),(18.6,1.2,20.0),(18.6,1.2,12)], r=0.62) | '+M['dark'])
A('bb_ant = tube([(15.5,3.6,16.5),(27.5,3.6,38)], r=0.16) | '+M['chrome'])
A('bb_ant2 = sphere(0.38,segs=14) | move(27.6,3.6,38.2) | '+M['chrome'])
# ---------- VHS tape, front spine = -Y, sits z0=0 (18.7 x 10.3 x 2.5)
A('_v = box(18.7,10.3,2.46, z0=0) | bevel(all,0.14,segs=2)')
A('_vs = box(15.6,0.3,1.96, at=(0,-5.12,1.23))')
A('_vt = box(16.6,5.8,0.2, at=(0,-1.6,2.46))')
A('_vw = box(3.4,3.6,0.5, at=[(-5.4,-1.6,2.36),(5.4,-1.6,2.36)]) | bevel(vertical,0.5,segs=3)')
A('_vg = box(19,0.1,3, at=(0,3.1,1.2))')
A('_vl = box(18.9,0.3,0.12, at=(0,5.1,1.2))')
A(f'vhs = _v | cut(_vs) | cut(_vt) | cut(_vl) | {M["vhs"]}')
# ---------- compact cassette lying flat, top = +Z, readable from -Y (10.0 x 6.4 x 1.2)
hole='cyl(0.62,3,segs=24,at=[(-2.12,0.35,0),(2.12,0.35,0)])'
A(f'_c = extrude2d({f(rr(10.0,6.4,0.35,3))},0,0.96) | bevel(top_rim,0.1,segs=2)')
A(f'_ct2 = extrude2d([(-3.5,-3.2),(3.5,-3.2),(3.15,-1.9),(-3.15,-1.9)],0,1.2) | bevel(top_rim,0.1,segs=2)')
A(f'cass = _c | add(_ct2) | cut({hole}) | cut(box(2.3,1.1,3,at=(0,0.35,0))) | {M["tape"]}')
A(f'_hb = cyl(0.58,0.7,segs=20,z0=0.12) | cut(cyl(0.36,3,segs=20)) ')
A(f'_tt = box(0.16,0.2,0.66, at=[(0,0.32,0.45),(0.277,-0.16,0.45),(-0.277,-0.16,0.45)])')
A(f'cass_hub = _hb | add(_tt) | {M["hub"]}')
A('cass_screws = cyl(0.16,0.06,segs=10,at=[(-4.6,2.85,0.98),(4.6,2.85,0.98),(-4.6,-2.85,0.98),(4.6,-2.85,0.98)]) | '+M['chrome'])
# ---------- lava lamp
A(f'll_base = revolve({f([(0,0),(5.6,0)]+cr([(5.6,0),(5.7,0.5),(4.9,3.0),(3.5,7.0),(3.05,8.6),(3.5,10.2),(4.35,11.6)],2)[1:]+[(4.35,11.9),(0,11.9)])}, segs=56) | {M["chrome"]}')
A(f'll_glass = revolve({f([(0,11.7),(4.15,11.7)]+cr([(4.15,11.7),(4.45,13.5),(4.3,17),(3.55,24),(2.75,30.2)],3)[1:]+[(0,30.2)])}, segs=56) | mat("lava_glass", color=(1,0.4,0.2), roughness=0.05)')
A(f'll_cap = revolve({f([(0,29.8),(3.0,29.8),(3.0,30.6),(2.2,34.6),(1.8,35.2),(0,35.3)])}, segs=48) | {M["chrome"]}')
# ---------- wall clock, front = -Y, center origin, r 15
A(f'ck_ring = revolve({f([(13.2,0),(15,0),(15.2,1.2),(14.9,2.6),(14.2,3.2),(13.5,2.7),(13.2,1.6),(13.2,0)])}, segs=72) | rot(90,0,0) | mat("clock_ring", color=(0.10,0.42,0.42), roughness=0.35)')
A(f'ck_body = cyl(13.6,1.0,segs=64,axis=y,at=(0,-0.5,0)) | {M["white"]}')
A('ck_cap = cyl(0.55,0.5,segs=20,axis=y,at=(0,-2.1,0)) | '+M['red'])
# ---------- mouse, cable side = +Y
A(f'_ms = loft([(0.15,{f(rr(5.9,10.2,2.0))}),(1.2,{f(rr(6.3,10.6,2.2))}),(2.3,{f(rr(6.0,10.0,2.3))}),(3.1,{f(rr(4.8,8.3,2.1))}),(3.45,{f(rr(3.0,6.0,1.4))})], exact=true)')
A(f'mouse = _ms | cut(box(0.10,5.2,3, at=(0,3.4,3.4))) | cut(box(7,0.10,3, at=(0,0.9,3.7))) | {M["beige"]}')
# ---------- picture frame 46 x 62, front=-Y
A('_fr = box(46,2.2,62) | cut(box(39.4,5,55.4)) | bevel(outer_rim,0.3,segs=2)')
A(f'pic_frame = _fr | {M["frame"]}')
# ---------- pot + saucer
A(f'pot = revolve({f([(0,0),(4.6,0),(5.9,8.6),(6.6,8.6),(6.8,10.8),(6.0,10.8),(5.7,9.6),(0,9.6)])}, segs=56) | {M["terra"]}')
A(f'saucer = revolve({f([(0,-0.9),(6.2,-0.9),(7.4,0.6),(7.0,0.6),(6.0,-0.3),(0,-0.3)])}, segs=56) | {M["terra"]}')
A(f'soil = cyl(5.72,0.5,segs=40,at=(0,0,9.7)) | {M["soil"]}')
open('props2.sculta','w').write('\n'.join(L)+'\n')
