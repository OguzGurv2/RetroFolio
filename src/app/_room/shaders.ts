/** Self-contained shaders: the street outside, the CRT, coffee steam, lava lamp and dust. */

export const WINDOW_VERT = /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
/** A Turkish apartment street at dusk, ray-placed in depth so it parallaxes behind the glass. */
export const WINDOW_FRAG = /* glsl */ `
varying vec3 vW; uniform float uDusk, uTime;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.07+9.3; a*=.5; } return s; }
float box(vec2 p, vec2 a, vec2 b, float w){ vec2 q=smoothstep(a-w,a+w,p)*(1.-smoothstep(b-w,b+w,p)); return q.x*q.y; }
vec3 sky(vec2 d){
  float y = clamp(d.y*3.2+.12, 0., 1.);
  vec3 day = mix(mix(vec3(1.25,.70,.30), vec3(1.12,.76,.50), smoothstep(0.,.35,y)), vec3(.42,.62,.86), smoothstep(.22,1.,y));
  vec3 eve = mix(mix(vec3(.95,.42,.30), vec3(.52,.30,.50), smoothstep(0.,.28,y)), vec3(.085,.12,.32), smoothstep(.15,.85,y));
  vec3 c = mix(day, eve, uDusk);
  float cl = smoothstep(.50,.78, fb(vec2(d.x*3.4+uTime*.004, d.y*13.)+3.)) * smoothstep(.02,.22,d.y);
  c = mix(c, mix(vec3(1.,.86,.72), vec3(.72,.34,.42), uDusk), cl*.62);
  float st = step(.9965, h2(floor(d*260.)))*smoothstep(.75,1.,uDusk)*smoothstep(.12,.3,d.y); return c + st*.5;
}
/* one row of apartment blocks at distance D; returns colour and coverage */
vec4 row(vec3 ro, vec3 rd, float D, float seed, float bw, float hMin, float hVar, vec3 haze, float hz){
  float t = D/rd.z; vec2 p = ro.xy + rd.xy*t; float px = D*.0011; p.x += seed*37.;
  float id = floor(p.x/bw), fx = fract(p.x/bw)*bw, H = hMin + hVar*floor(h1(id+seed)*4.)/3.*1.0;
  float body = 1.-smoothstep(H-px,H+px,p.y);
  /* roof clutter: water tank, solar heater, antenna, dish */
  float k = h1(id*3.1+seed); float r = 0.;
  r = max(r, box(vec2(fx,p.y), vec2(bw*.18,H), vec2(bw*.18+2.2,H+1.5), px));
  float sl = fx-bw*.55; r = max(r, step(k,.72)*box(vec2(fx, p.y-clamp(sl,0.,2.3)*.52), vec2(bw*.55,H+.05), vec2(bw*.55+2.3,H+.42), px));
  r = max(r, step(k,.72)*box(vec2(fx,p.y), vec2(bw*.55+2.1,H+1.1), vec2(bw*.55+3.3,H+1.85), px)); r = max(r, step(k,.72)*box(vec2(fx,p.y), vec2(bw*.55+3.0,H), vec2(bw*.55+3.14,H+1.2), px));
  r = max(r, box(vec2(fx,p.y), vec2(bw*.82-.06,H), vec2(bw*.82+.06,H+3.2), px)); r = max(r, box(vec2(fx,p.y), vec2(bw*.82-.9,H+2.7), vec2(bw*.82+.9,H+2.82), px)); r = max(r, box(vec2(fx,p.y), vec2(bw*.82-.6,H+3.), vec2(bw*.82+.6,H+3.1), px));
  float cov = max(body, r);
  float hue = h1(id*7.7+seed); vec3 wall = mix(vec3(.80,.62,.46), mix(vec3(.72,.50,.44), vec3(.62,.64,.60), step(.6,hue)), step(.33,hue));
  vec3 lit = wall*mix(vec3(.74,.53,.40), vec3(.13,.14,.27), uDusk); lit *= .82+.18*smoothstep(0.,bw,fx);
  /* floors and windows */
  float fl = 3.; vec2 c = vec2(fx/2.9, p.y/fl); vec2 ic = floor(c), fc = fract(c)*vec2(2.9,fl); float edge = step(.5,ic.x)*step(ic.x, floor(bw/2.9)-1.5);
  float aa = px; float w = box(fc, vec2(.62,.85), vec2(2.28,2.35), aa)*edge*step(p.y,H-.4);
  float slab = (1.-smoothstep(.10-aa,.10+aa, abs(fc.y-.02)))*.18; lit *= 1.-slab;
  float bal = step(.55, h2(vec2(ic.x,id)+seed))*edge*box(fc, vec2(.2,.0), vec2(2.7,.95), aa)*step(p.y,H-.4); lit = mix(lit, lit*1.14, bal);
  float on = step(1.-.62*smoothstep(.25,1.,uDusk+.25*(h2(ic+id*3.)-.5)), h2(ic*vec2(1.7,3.1)+id*5.+seed));
  vec3 warm = mix(vec3(1.,.72,.36), mix(vec3(.75,.86,1.), vec3(1.,.55,.4), step(.5,h2(ic+9.))), step(.86,h2(ic+id+4.)));
  float tv = step(.93,h2(ic+id*2.7))*(.75+.25*sin(uTime*7.+ic.x*3.)*sin(uTime*3.1+ic.y)); warm = mix(warm, vec3(.45,.65,1.)*tv*1.1, step(.93,h2(ic+id*2.7)));
  float cur = .78+.22*step(.5,fract(fc.x*1.1+h2(ic))); vec3 glass = mix(mix(vec3(.16,.17,.21), vec3(1.,.70,.42), step(.80,h2(ic+id*8.))), vec3(.045,.06,.13), uDusk);
  lit = mix(lit, mix(glass, warm*1.35*cur, on), w); lit = mix(lit, lit*.7, w*(1.-smoothstep(.03,.03+aa*2.,abs(fc.x-1.45)))*(1.-on*.4));
  vec3 col = mix(lit, wall*mix(vec3(.30,.22,.19), vec3(.05,.055,.11), uDusk), r*(1.-body));
  return vec4(mix(col, haze, hz), cov);
}
void main(){
  vec3 rd = normalize(vW-cameraPosition); rd.z = -rd.z; vec3 ro = vec3(cameraPosition.x, 13.6+cameraPosition.y, 0.);
  vec2 d = vec2(rd.x/rd.z, rd.y/rd.z); vec3 c = sky(d); vec3 haze = sky(vec2(d.x,.015));
  float hills = .035+.030*fb(vec2(d.x*2.2+4.,1.)); c = mix(c, mix(haze, mix(vec3(.60,.42,.42),vec3(.13,.12,.27),uDusk), .55), 1.-smoothstep(hills-.002,hills+.002,d.y));
  vec4 r3 = row(ro,rd,190.,3.,17.4,9.,9.,haze,.44); c = mix(c,r3.rgb,r3.a);
  vec4 r2 = row(ro,rd,105.,7.,17.4,9.,6.,haze,.20); c = mix(c,r2.rgb,r2.a);
  vec4 r1 = row(ro,rd,52.,1.6,14.5,6.,6.,haze,.03); c = mix(c,r1.rgb,r1.a);
  /* old double glazing: a soft diagonal sheen */
  c += vec3(1.,.9,.8)*.035*smoothstep(.0,.5,sin((vW.x+vW.y)*5.2))*(1.-uDusk*.6);
  gl_FragColor = vec4(c*mix(1.25,.62,uDusk), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * Emission of the tube, injected into a glossy black glass material.
 * A worn green monitor: one phosphor colour, hard pixels, coarse scanlines, mains hum, ghosting,
 * nervous horizontal sync and a tear that wanders up the picture now and then.
 */
export const CRT_PARS = /* glsl */ `
uniform sampler2D uOs; uniform float uPower, uGlitch;
#define OSR vec2(textureSize(uOs, 0))
float ch(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
vec2 tube(vec2 uv){ vec2 c = uv-.5; return .5 + c*(1.+.13*dot(c,c)); }
float inside(vec2 uv){ vec2 b = step(vec2(0.),uv)*step(uv,vec2(1.)); return b.x*b.y; }
vec3 osAt(vec2 uv, float lod){ return textureLod(uOs, uv, lod).rgb*inside(uv); }
/* hard OS pixels with an edge exactly one screen pixel wide; plain mipmaps once they get too small */
vec3 osPx(vec2 uv, vec2 w){ float m = max(w.x,w.y); if (m > .9) return osAt(uv, log2(m)+.15); vec2 p = uv*OSR+.5, i = floor(p), f = clamp((p-i-.5)/max(w,vec2(1e-4))+.5, 0., 1.); return osAt((i+f-.5)/OSR, 0.); }
vec3 crt(vec2 raw){
  vec2 px = fwidth(raw*OSR); vec2 uv = tube(raw); float p = uPower, t = uTime, g = uGlitch;
  /* switch-on: a dot stretches into a line, then the line opens */
  float line = smoothstep(.02,.30,p), open = smoothstep(.30,.62,p); vec2 c = uv-.5; float hx = .5*line, hy = mix(.0035,.5,open*open);
  float m = (1.-smoothstep(hx-.003,hx+.003,abs(c.x)))*(1.-smoothstep(hy-.0025,hy+.0025,abs(c.y)))*step(.021,p); vec2 q = vec2(c.x/max(2.*hx,.001), c.y/(2.*hy))+.5;
  /* bad sync */
  float row = floor(raw.y*229.5), tick = floor(t*24.);
  q.x += .00035*sin(raw.y*9.+t*1.7);
  float bar = fract(t*.085)*1.7-.35; float tear = exp(-pow((raw.y-bar)*34.,2.)); q.x += tear*(ch(vec2(row,tick+7.))-.5)*.0012;
  if (g > .001) { float gg = g*g; q.x += gg*(ch(vec2(floor(raw.y*22.),floor(t*20.)))-.5)*.03 + gg*.008*sin(raw.y*14.+t*30.); q.y = fract(q.y+gg*.06); }
  vec3 s = osPx(q, px); vec3 glow = osAt(q,2.6)*.09 + osAt(q,4.6)*.20;
  float fw = fwidth(raw.y*229.5), sl = .5+.5*cos(raw.y*229.5*6.28318); s *= mix(1., .78+.30*sl, 1.-smoothstep(.30,.60,fw));
  vec3 col = s*1.12 + glow; float L = dot(col, vec3(.25,.6,.15)); col *= 1.+.035*sin((raw.y+t*.16)*6.28318); col += vec3(.35,1.,.6)*((ch(floor(raw*OSR)+fract(t*7.13)*91.)-.5)*.016*(.35+L) + tear*.010*ch(vec2(row,tick)) + .010);
  col *= 1.-.42*smoothstep(.30,.88,length(c*vec2(1.12,1.0))*1.32); col *= 1.-.018*(.5+.5*sin(t*97.3)); col = max(col,0.)*(1.+g*.25);
  float white = (1.-open)*2.6 + .5*exp(-pow((p-.58)*13.,2.)); return (col*smoothstep(.45,.75,p) + vec3(.62,1.,.80)*white*step(p,.98))*m*smoothstep(.02,.08,p);
}`;

export const STEAM_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; vec3 c = (modelMatrix*vec4(0.,0.,0.,1.)).xyz; vec3 r = normalize(cross(vec3(0.,1.,0.), cameraPosition-c)); vec3 w = c + r*position.x + vec3(0.,1.,0.)*position.y; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`;
export const STEAM_FRAG = /* glsl */ `varying vec2 vUv; uniform float uTime, uSeed, uDense; uniform vec3 uTint;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return .5*n(p)+.25*n(p*2.1+3.)+.125*n(p*4.3+7.); }
void main(){ vec2 p = clamp(vUv, .0005, .9995); float t = uTime*.23; float sway = (fb(vec2(p.y*1.7-t*1.6, uSeed))-.44)*p.y*1.15; float x = p.x-.5-sway; float w = mix(.10,.30,pow(p.y,.8));
  float a = exp(-x*x/(w*w)*2.2); float s = fb(vec2(x*7.+uSeed*5.+fb(p*3.-t)*1.6, p.y*1.7-t*2.6)); a *= smoothstep(.30,.66,s); a *= smoothstep(0.,.10,p.y)*pow(1.-p.y,1.35);
  gl_FragColor = vec4(uTint, min(a*.52*uDense, .8));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const LAVA_VERT = /* glsl */ `varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`;
export const LAVA_FRAG = /* glsl */ `varying vec3 vP, vN, vV; uniform float uTime, uGlow, uY0, uY1; uniform vec3 uRight; uniform vec2 uC; uniform vec3 uWax[7];
void main(){ float y = clamp((vP.y-uY0)/(uY1-uY0),0.,1.); float R = mix(.0435,.0275,y); float x = dot(vec3(vP.x-uC.x,0.,vP.z-uC.y), uRight)/R; float asp = (uY1-uY0)/.036; float f = 0.;
  for(int i=0;i<7;i++){ vec2 q = vec2(x, y*asp)-uWax[i].xy; float r = uWax[i].z; q.y *= .82; f += r*r/(dot(q,q)+.012); }
  f += .10/(pow(y*asp+.10,2.)+.05) + .05/(pow((1.-y)*asp+.05,2.)+.05);
  float b = smoothstep(.92,1.16,f); float rim = pow(max(1.-abs(dot(normalize(vN),normalize(vV))),0.),2.2);
  vec3 liq = mix(vec3(.50,.10,.62), vec3(.20,.05,.42), y), wax = mix(vec3(1.,.50,.12), vec3(1.,.20,.24), y+.18*clamp(f-1.1,-1.,1.)); vec3 c = mix(liq*(.55+.75*(1.-y)), wax*(1.15-.35*y), b);
  c *= mix(.55,1.55,uGlow); c = mix(c, vec3(1.,.86,.95), rim*.30); gl_FragColor = vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const DUST_VERT = /* glsl */ `attribute float aS; uniform float uTime, uSun, uPx; varying float vA; void main(){ vec3 p = position; float t = uTime*.03; p.x += .10*sin(t*3.+aS*40.); p.y += .09*sin(t*2.3+aS*71.); p.z += .10*cos(t*2.7+aS*23.); vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = uPx*(1.6+2.6*fract(aS*7.))/max(-mv.z,.25);
  /* only motes inside the sunbeam light up */ float beam = smoothstep(.0,.25, p.x*.5+1.0-abs(p.z-.1-(2.35-p.x)*-.0)*.6); vA = uSun*beam*(.35+.65*sin(uTime*.9+aS*50.)*sin(uTime*.37+aS*90.)); }`;
export const DUST_FRAG = /* glsl */ `varying float vA; void main(){ float d = length(gl_PointCoord-.5); float a = (1.-smoothstep(.05,.5,d))*max(vA,0.)*.55; gl_FragColor = vec4(vec3(1.,.82,.58),a); }`;
