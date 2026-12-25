import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { UI, type Locale } from "@/_i18n/ui";
import { LOCALES, SPINES, TAPES, portfolio } from "@/_config/portfolio";
import { POSTER, ROOM, TRACKS } from "@/_config/room";
import * as art from "./art";
import { light, roomMaterial, type Opts } from "./materials";
import { Acts, type WinId } from "./acts";
import { OS, OSH, OSW, phoneScreen, type Action } from "./os";
import { B, CameraPath, POSES, SCREEN, START, TOTAL, clamp, mix, momentAt, ramp, smooth, type Moment } from "./story";
import * as SH from "./shaders";

/** `tapes`: phones only, the cassettes on the desk from above. */
export type View = "screen" | "deck" | "shelf" | "tapes";
/** Things in the room that react to the pointer. */
export type Thing = "lamp" | "radio" | "poster" | "shelf" | "screen" | `tape:${number}`;
/** What the engine tells whoever opened it. Plain data only: it may have to cross into another thread. */
export interface RoomEvents {
  onProgress?: (p: number) => void;
  onExplore?: (view: View | null) => void;
  /** Story mode: a tab or a cassette on the tube was clicked. */
  onNav?: (id: WinId, tape?: number) => void;
  onLink?: (url: string) => void;
  onLost?: () => void;
  /** The boombox was pressed. The page owns the sound and answers with setRadio. */
  onRadio?: () => void;
  onCursor?: (c: string) => void;
  /** How many stops the about text needs. */
  onPages?: (n: number) => void;
}
export interface RoomSetup {
  locale: Locale;
  font: string;
  /** Phones and small windows: fewer pixels, no post-processing. */
  low: boolean;
  /** Width, height and pixel ratio of the canvas. */
  size: [number, number, number];
}
/**
 * The engine knows nothing of the page, so it runs in a worker as well as beside it. open.ts is the page's side:
 * it feeds these calls and turns the events into cursors, links and scroll locks.
 */
export interface Engine {
  setStory(s: number, immediate?: boolean): void;
  setLocale(l: Locale): void;
  /** Walk up to something at the end of the story; null steps back into the room. */
  setExplore(view: View | null): void;
  setPaused(on: boolean): void;
  /** What the boombox plays, null when it is off. */
  setRadio(label: string | null): void;
  /** Loudness of its 18 bars, 0 to 1. */
  setLevels(bars: Float32Array): void;
  /** While rewinding, everything follows the scroll at once and the picture tears. */
  setRewind(on: boolean): void;
  setSize(w: number, h: number, ratio: number): void;
  setVisible(on: boolean): void;
  /** Pointer in canvas pixels. `ui`: it is over a part of the page that lies on top of the room. */
  pointer(type: "move" | "down" | "up" | "cancel", x: number, y: number, ui: boolean): void;
  wheel(x: number, y: number, dy: number): void;
  /** At the end of the story: turn the head by this many radians, to the right if positive. */
  turn(by: number): void;
  dispose(): void;
}

const SHELL_X = 2.35;
const SHELLS = ["#2a2a2e", "#d9d2c0", "#7f2f2a", "#27506b"];

export async function createRoom(canvas: HTMLCanvasElement | OffscreenCanvas, o: RoomSetup & RoomEvents): Promise<Engine> {
  const base = "/room/", low = o.low, page = typeof document !== "undefined";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: low, alpha: false, powerPreference: "high-performance", stencil: false, failIfMajorPerformanceCaveat: true }); // throws without a real graphics card, and the page falls back to text
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene(); scene.background = new THREE.Color("#2a1c12");
  const cam = new THREE.PerspectiveCamera(34, 1, 0.03, 30);

  // ------------------------------------------------------------------ assets
  let done = 0; const step = <T,>(p: Promise<T>) => p.then((v) => { o.onProgress?.((++done / 9) * 0.8); return v; });
  const tl = new THREE.TextureLoader();
  /** Workers have no <img>, only bitmaps, and those have to be turned upside down while decoding. */
  const bitmap = async (f: string, flip: boolean) => { const t = new THREE.Texture(await new THREE.ImageBitmapLoader().setOptions({ imageOrientation: flip ? "flipY" : "from-image", premultiplyAlpha: "none", colorSpaceConversion: "none" }).loadAsync(base + f)); t.flipY = false; t.needsUpdate = true; return t; };
  const load = (f: string, flip = true): Promise<THREE.Texture> => step<THREE.Texture>(page ? tl.loadAsync(base + f) : bitmap(f, flip));
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const fonts = page ? document.fonts : (self as unknown as { fonts: FontFaceSet }).fonts;
  await Promise.all([fonts.load(`40px ${o.font}`, "ğŞİ"), fonts.load(`40px ${o.font}`, "Ag")]).catch(() => {});
  const [gltf, stripW, stripR, stripP, wood, photo, meta] = await Promise.all([
    step(loader.loadAsync(base + "room.glb")), load("lm_W.webp"), load("lm_R.webp"), load("lm_P.webp"), load("wood.webp"), load("poster.webp", false),
    step(fetch(base + "lm.json").then((r) => r.json() as Promise<Record<string, number[]>>)),
  ]);
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.colorSpace = THREE.SRGBColorSpace; wood.anisotropy = maxAniso; light.uNoise.value = art.noise();

  // Lightmaps ship as three grey tiles side by side (clean channels, small files); merge them to RGB on the GPU.
  const packMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: null } }, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }",
    fragmentShader: "varying vec2 v; uniform sampler2D t; void main(){ vec2 e = vec2(.5)/vec2(textureSize(t,0)); float x = clamp(v.x/3., e.x, 1./3.-e.x); gl_FragColor = vec4(texture2D(t,vec2(x,v.y)).r, texture2D(t,vec2(x+1./3.,v.y)).r, texture2D(t,vec2(x+2./3.,v.y)).r, 1.); }",
  });
  const packScene = new THREE.Scene(); packScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), packMat)); const packCam = new THREE.Camera();
  const pack = (t: THREE.Texture) => {
    t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; const im = t.image as ImageBitmap;
    const rt = new THREE.WebGLRenderTarget(im.width / 3, im.height, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: maxAniso });
    packMat.uniforms.t.value = t; renderer.setRenderTarget(rt); renderer.render(packScene, packCam); renderer.setRenderTarget(null); t.dispose(); return rt;
  };
  const rts = { W: pack(stripW), R: pack(stripR), P: pack(stripP) }; packMat.dispose();
  const LM = Object.fromEntries((["W", "R", "P"] as const).map((k) => [k, { lm: rts[k].texture, lmScale: new THREE.Vector3(...(meta[k] as [number, number, number])) }])) as Record<string, { lm: THREE.Texture; lmScale: THREE.Vector3 }>;

  // ------------------------------------------------------------------ materials
  const N: Record<string, THREE.Object3D> = {}; gltf.scene.traverse((q) => { N[q.name] = q; });
  const tBorder = art.border(), tTulle = art.tulle();
  const woodCode = (scale: string) => /* glsl */ `{ vec3 an = abs(vWNor); vec2 wuv = an.y > .6 ? vec2(vWPos.x, vWPos.z) : an.z > .5 ? vec2(vWPos.x, vWPos.y) : vec2(vWPos.z, vWPos.y); vec3 w = texture2D(uWood, wuv*${scale}).rgb; vec3 w2 = texture2D(uWood, wuv*${scale}*.37+.31).rgb; diffuseColor.rgb = w*mix(.80,1.22,w2.r); }`;
  const woodU = { uniforms: { uWood: { value: wood } }, pars: "uniform sampler2D uWood;" };
  /** Surfaces that need more than a flat colour. Everything else keeps the colour it had in Blender. */
  const SPECIAL: Record<string, () => Opts> = {
    // painted plaster above, striped paper below, a geometric border between them
    wall: () => ({ color: "#fff", roughness: 0.92, uniforms: { uBorder: { value: tBorder } }, pars: "uniform sampler2D uBorder;", albedo: /* glsl */ `{ vec2 p = vec2(vWPos.x, vWPos.y); float roller = fbm(p*vec2(210.,150.))-.47; float patchy = fbm(p*2.3)-.47;
        vec3 paint = vec3(.835,.640,.435)*(1.+roller*.075+patchy*.07);
        float st = smoothstep(.46,.54,abs(fract(p.x/.085)-.5)*2.); float thin = 1.-smoothstep(.012,.03,abs(fract(p.x/.085)-.5)); vec3 paper = mix(vec3(.80,.70,.52), vec3(.735,.655,.50), st); paper = mix(paper, vec3(.33,.50,.45), thin*.55); paper *= 1.+(vnoise(p*vec2(900.,1400.))-.5)*.05;
        float y0 = .470, h = .095; vec3 bd = texture2D(uBorder, vec2(p.x/.40, (p.y-y0)/h)).rgb; float inB = step(y0,p.y)*step(p.y,y0+h);
        diffuseColor.rgb = mix(p.y > y0 ? paint : paper, bd*.92, inB); }` }),
    desk_wood: () => ({ color: "#fff", ...woodU, albedo: woodCode(".62"), rough: "roughnessFactor = .46 - .16*diffuseColor.r;" }),
    floor: () => ({ color: "#fff", roughness: 0.5, ...woodU, albedo: /* glsl */ `{ vec2 p = vec2(vWPos.x, vWPos.z)/vec2(.42,.07); float r = floor(p.y); p.x += r*.37; vec2 id = vec2(floor(p.x), r); vec2 f = fract(p); vec3 w = texture2D(uWood, vec2(vWPos.x*.8+hash21(id)*7., vWPos.z*.8+hash21(id+3.)*5.)).rgb; w *= .75+.6*hash21(id+9.); w *= smoothstep(0.,.05,f.y)*smoothstep(1.,.95,f.y)*smoothstep(0.,.008,f.x); diffuseColor.rgb = w*1.05; }` }),
    leaf: () => ({ side: THREE.DoubleSide, albedo: `{ float e = abs(vUv0.x-.5)*2.; float band = fbm(vec2(vUv0.x*3., vUv0.y*26.+fbm(vUv0*vec2(5.,9.))*3.)); diffuseColor.rgb = mix(vec3(.05,.13,.055), vec3(.17,.27,.12), smoothstep(.35,.6,band)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62,.60,.22), smoothstep(.72,.86,e)); }` }),
    cream_plastic: () => ({ unlace: true, albedo: "diffuseColor.rgb *= 1.+(vnoise(vWPos.xy*2600.+vWPos.zz*2100.)-.5)*.045; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.,.93,.78), .35*fbm(vWPos.xz*9.+vWPos.y*4.));" }),
    poster: () => ({ color: "#fff", map: art.poster(o.font, POSTER.caption, photo.image as ImageBitmap) }),
    clock_face: () => ({ color: "#fff", map: art.clockFace(o.font, ROOM.clock) }),
    mousepad: () => ({ color: "#77797c", roughness: 0.95 }),
    kilim: () => ({ color: "#fff", map: art.kilim() }),
    led_green: () => ({ emissive: new THREE.Color(0, 1, 0.5) }),
  };
  const mats = new Map<string, THREE.Material>();
  const make = (src: THREE.MeshStandardMaterial, lm: string): THREE.Material => {
    const name = src.name.split(".")[0], key = `${name}|${lm}`; let m = mats.get(key);
    if (!m) mats.set(key, (m = roomMaterial({ color: src.color, roughness: src.roughness, metalness: src.metalness, ...(LM[lm] ?? {}), ...SPECIAL[name]?.() })));
    return m;
  };

  gltf.scene.traverse((q) => {
    const m = q as THREE.Mesh; if (!m.isMesh) return; const lm = (m.userData.lm as string) || ""; const src = m.material as THREE.MeshStandardMaterial;
    m.material = make(src, lm);
    m.castShadow = lm === "P" || /pic|frame|clock|curtain|sill|trim|R_/.test(m.name); m.receiveShadow = lm !== ""; if (m.name === "wall_back" || m.name === "floor") m.castShadow = false;
  });
  // glTF counts V from the top, canvas textures from the bottom
  const flipped = new Set<unknown>();
  gltf.scene.traverse((q) => { const g = (q as THREE.Mesh).geometry; for (const n of ["uv", "uv1"]) { const a = g?.attributes[n]; if (!a || flipped.has(a)) continue; flipped.add(a); for (let i = 0; i < a.count; i++) a.setY(i, 1 - a.getY(i)); a.needsUpdate = true; } });
  // Window frame: the rails share a plane with the posts and flicker where they cross. Set them back by a hair.
  { const m = N.R_paint_white as THREE.Mesh, p = m.geometry.attributes.position, ix = m.geometry.index!, a = [0, 1, 2].map(() => new THREE.Vector3()), back = new Set<number>(); m.updateWorldMatrix(true, false);
    for (let i = 0; i < ix.count; i += 3) { a.forEach((v, k) => v.fromBufferAttribute(p, ix.getX(i + k)).applyMatrix4(m.matrixWorld)); if (a.every((v) => Math.abs(v.z + 0.56) < 0.0006) && Math.max(a[0].x, a[1].x, a[2].x) - Math.min(a[0].x, a[1].x, a[2].x) > 1) for (let k = 0; k < 3; k++) back.add(ix.getX(i + k)); }
    const inv = m.matrixWorld.clone().invert(); back.forEach((i) => { a[0].fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); a[0].z -= 0.0004; a[0].applyMatrix4(inv); p.setXYZ(i, a[0].x, a[0].y, a[0].z); }); p.needsUpdate = true; }
  N.doily.removeFromParent(); // still in the model file, no longer wanted on the monitor
  { // the lettering in the model says something else: a printed strip takes its place
    const old = N.P_badge_ink as THREE.Mesh; old.updateWorldMatrix(true, false); const b = new THREE.Box3().setFromObject(old, true), z = b.getSize(new THREE.Vector3()), h = Math.hypot(z.y, z.z); old.removeFromParent();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(z.x, h), roomMaterial({ map: art.badge(o.font, ROOM.badge, z.x / h), roughness: 0.5, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); b.getCenter(m.position); m.rotation.x = -Math.atan2(z.z, z.y); m.renderOrder = 1; scene.add(m);
  }
  scene.add(gltf.scene);

  // ------------------------------------------------------------------ sun: one shadow-casting light through a side window that is never in frame
  const sun = new THREE.DirectionalLight(new THREE.Color(1, 0.6, 0.3), 0); sun.castShadow = true; sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); sun.shadow.radius = 3.2; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.006;
  Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 1.9, bottom: -1.9, near: 0.5, far: 9 }); scene.add(sun, sun.target);
  const occ = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); const blocker = (y0: number, y1: number, z0: number, z1: number) => { const g = new THREE.BoxGeometry(0.04, z1 - z0, y1 - y0); const m = new THREE.Mesh(g, occ); m.position.copy(B(SHELL_X, (y0 + y1) / 2, (z0 + z1) / 2)); m.castShadow = true; m.frustumCulled = false; scene.add(m); };
  const [sy0, sy1, sz0, sz1] = [-1.65, -0.35, 0.35, 1.65]; blocker(-6, sy0, -2, 5); blocker(sy1, 3, -2, 5); blocker(sy0, sy1, -2, sz0); blocker(sy0, sy1, sz1, 5); blocker(-1.03, -0.97, sz0, sz1); blocker(sy0, sy1, 1.09, 1.15);

  // ------------------------------------------------------------------ window view, curtains
  const winU = { uDusk: { value: 0 }, uTime: light.uTime }; const street = N.window_view as THREE.Mesh; street.material = new THREE.ShaderMaterial({ vertexShader: SH.WINDOW_VERT, fragmentShader: SH.WINDOW_FRAG, uniforms: winU }); street.castShadow = street.receiveShadow = false;
  for (const n of ["curtain_l", "curtain_r"]) {
    const m = N[n] as THREE.Mesh; m.castShadow = false; m.receiveShadow = false; m.renderOrder = 5;
    const mat = roomMaterial({ map: tTulle, roughness: 1, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertex: "{ float k = pow(1.-uv.y,1.4); transformed.z += k*(.020*sin(uTime*.62+position.x*4.)+.011*sin(uTime*1.13+position.x*9.)); transformed.x += k*.008*sin(uTime*.5+uv.y*3.); }", vertexPars: "uniform float uTime;",
      emissiveCode: "totalEmissiveRadiance += diffuseColor.rgb*uSky*.30;" }); m.material = mat;
  }

  // ------------------------------------------------------------------ CRT
  const phone = low && Math.min(o.size[0], o.size[1]) < 560; if (phone) phoneScreen();
  const os = new OS(o.font, o.locale); os.slop = low ? 20 : 0; 
  for (const f of new Set(LOCALES.flatMap((l) => portfolio(l).projects.slice(0, TAPES).map((p) => p.cover)))) if (f?.[0] === "/") fetch(f).then((r) => r.blob()).then(createImageBitmap).then((b) => { os.images.set(f, b); }, () => console.warn(`[room] cover ${f} could not be loaded`));
  const osTex = new THREE.CanvasTexture(os.canvas); osTex.colorSpace = THREE.SRGBColorSpace; osTex.minFilter = THREE.LinearMipmapLinearFilter;
  const crtU = { uOs: { value: osTex }, uPower: { value: 0 }, uGlitch: { value: 0 } }; const glass = N.crt_glass as THREE.Mesh; glass.castShadow = false;
  glass.material = roomMaterial({ color: "#0f1a16", roughness: 0.12, envMapIntensity: 0.55, uniforms: crtU, pars: SH.CRT_PARS, emissiveCode: "totalEmissiveRadiance += crt(vUv0);" });

  // ------------------------------------------------------------------ steam, lava, dust, bulb
  const steamTint = { value: new THREE.Color(1, 1, 1) }, steamDensity = { value: 1 }; const steamMats: THREE.ShaderMaterial[] = []; [0, 1].forEach((i) => { const g = new THREE.PlaneGeometry(0.12, 0.15); g.translate(0, 0.075, 0); const m = new THREE.ShaderMaterial({ vertexShader: SH.STEAM_VERT, fragmentShader: SH.STEAM_FRAG, uniforms: { uTime: light.uTime, uSeed: { value: 1.7 + i * 4.1 }, uTint: steamTint, uDense: steamDensity }, transparent: true, depthWrite: false }); const q = new THREE.Mesh(g, m); q.position.copy(B(0.36 + (i ? 0.012 : -0.008), -0.06 + i * 0.01, 0.079)); q.renderOrder = 8 + i; q.frustumCulled = false; scene.add(q); steamMats.push(m); });
  const lava = N.ll_glass as THREE.Mesh; lava.updateWorldMatrix(true, false); const lb = new THREE.Box3().setFromObject(lava); const lavaU = { uTime: light.uTime, uGlow: { value: 0.4 }, uWax: { value: Array.from({ length: 7 }, () => new THREE.Vector3()) }, uY0: { value: lb.min.y }, uY1: { value: lb.max.y }, uRight: { value: new THREE.Vector3(1, 0, 0) }, uC: { value: new THREE.Vector2((lb.min.x + lb.max.x) / 2, (lb.min.z + lb.max.z) / 2) } }; lava.material = new THREE.ShaderMaterial({ vertexShader: SH.LAVA_VERT, fragmentShader: SH.LAVA_FRAG, uniforms: lavaU }); lava.castShadow = false;
  // The wax: seven soft blobs, each on a slow path of its own and tied to it by a spring. They lean towards the pointer, and one can be grabbed and pulled.
  const waxH = (lb.max.y - lb.min.y) / 0.036, wax = Array.from({ length: 7 }, (_, k) => ({ x: 0, y: 0, vx: 0, vy: 0, r: 0.2 + 0.17 * ((k * 0.733) % 1), big: 0, on: false })); let held = -1; const waxAt = new THREE.Vector2(), waxPlane = new THREE.Plane(), waxV = new THREE.Vector3(); let waxNear = false, boil = 0;
  /** A tap on touch screens, where a blob is too small to hold: they all fly from the finger and bubble for a few seconds. */
  const stir = () => { boil = Math.min(1.5, boil + 1); idle = 0; wax.forEach((b, k) => { const dx = b.x - waxAt.x, dy = b.y - waxAt.y, q = Math.max(0.35, Math.hypot(dx, dy)), f = 3.6 / (0.5 + q * 0.6); b.vx += (dx / q) * f + 2.2 * Math.sin(k * 2.1 + waxAt.y * 5); b.vy += (dy / q) * f + 2.4 + 1.3 * Math.sin(k * 1.7); }); };
  const stepWax = (t: number, dt: number) => wax.forEach((b, k) => {
    if (!k) boil = Math.max(0, boil - dt / 4); const hot = Math.min(1, boil);
    const gx = mix(0.36 * Math.sin(k * 2.4 + t * 0.11), 0.5 * Math.sin(t * 2.9 + k * 2.4), hot), gy = waxH * mix(0.5 - 0.52 * Math.cos(6.283 * (t * (0.05 + 0.021 * ((k * 0.618) % 1)) + k * 0.377)), 0.5 + 0.4 * Math.sin(t * 1.9 + k * 0.9), hot); if (!b.on) { b.on = true; b.x = gx; b.y = gy; }
    const mine = held === k, dx = waxAt.x - b.x, dy = waxAt.y - b.y, pull = mine ? 110 : waxNear && held < 0 ? 16 * Math.max(0, 1 - Math.hypot(dx, dy) / 1.3) : 0, k0 = mine ? 0 : 6 + 12 * hot, c = mine ? 15 : 2.4;
    b.vx += (k0 * (gx - b.x) + pull * dx - c * b.vx) * dt; b.vy += (k0 * (gy - b.y) + pull * dy - c * b.vy) * dt; b.x = clamp(b.x + b.vx * dt, -0.7, 0.7); b.y = clamp(b.y + b.vy * dt, -0.2, waxH + 0.2); b.big += ((mine ? 1 : 0.6 * hot) - b.big) * Math.min(1, dt * 7);
    lavaU.uWax.value[k].set(b.x, b.y, b.r + b.big * 0.1);
  });
  const nd = low ? 60 : 150, dp = new Float32Array(nd * 3), ds = new Float32Array(nd); for (let i = 0; i < nd; i++) { const v = B(-1.2 + 2.6 * Math.random(), -1.6 + 1.8 * Math.random(), 0.15 + 1.1 * Math.random()); dp.set([v.x, v.y, v.z], i * 3); ds[i] = Math.random(); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3)); dg.setAttribute("aS", new THREE.BufferAttribute(ds, 1)); const dustU = { uTime: light.uTime, uSun: { value: 1 }, uPx: { value: 2 } }; const dust = new THREE.Points(dg, new THREE.ShaderMaterial({ vertexShader: SH.DUST_VERT, fragmentShader: SH.DUST_FRAG, uniforms: dustU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); dust.frustumCulled = false; dust.renderOrder = 9; scene.add(dust);
  const bulb = N.bulb as THREE.Mesh; const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3, 1.9) }); bulb.material = bulbMat; bulb.castShadow = false;

  // ------------------------------------------------------------------ boombox: silent and dark until someone switches it on
  const [tc, tg] = art.canvas(600, 51); const tunerTex = art.tex(tc); const tuner = N.tuner as THREE.Mesh; tuner.material = new THREE.MeshBasicMaterial({ map: tunerTex }); tuner.castShadow = false; let vuT = -9, radio: string | null = null, radioAt = 0; const vu = new Float32Array(18);
  const drawTuner = (t: number) => {
    const k = radio ? Math.floor(t * 24) : -1; if (k === vuT) return; vuT = k; tg.fillStyle = "#0b100d"; tg.fillRect(0, 0, 600, 51); tg.font = `40px ${o.font}`; tg.fillStyle = radio ? "#79ffb8" : "#17211b"; if (!radio) vu.fill(0);
    if (radio) { // title and artist run past, like on a car stereo
      const w = tg.measureText(radio).width + 70, x = Math.round(((t - radioAt) * 70) % w); tg.save(); tg.beginPath(); tg.rect(12, 0, 236, 51); tg.clip(); for (let q = 14 - x; q < 250; q += w) tg.fillText(radio, q, 38); tg.restore();
    } else { tg.fillText(ROOM.station, 14, 38); }
    for (let c = 0; c < 18; c++) { const n = Math.round(vu[c] * 7); for (let r = 0; r < 7; r++) { tg.fillStyle = r < n ? (r > 4 ? "#ff6a4a" : "#6dffb0") : "#121a16"; tg.fillRect(262 + c * 18, 42 - r * 6, 14, 4); } } tunerTex.needsUpdate = true;
  };

  // ------------------------------------------------------------------ clock hands: the visitor's own time
  const hand = (w: number, l: number, c: string, z: number) => { const g = new THREE.BoxGeometry(w, l, 0.0018); g.translate(0, l * 0.38, 0); const m = new THREE.Mesh(g, roomMaterial({ color: c, roughness: 0.5 })); m.position.copy(B(0.165, 0.4785 - z, 1.035)); scene.add(m); return m; };
  const hH = hand(0.0085, 0.082, "#1b2a4a", 0.001), hM = hand(0.0062, 0.122, "#1b2a4a", 0.004), hS = hand(0.0024, 0.138, "#d8432f", 0.007);

  // ------------------------------------------------------------------ cassettes: one per project, the first one flies into the deck
  const tapeSrc = ["cass", "cass_hub", "cass_screws", "cass_label"].map((n) => N[n] as THREE.Mesh); tapeSrc.forEach((m) => { m.visible = false; }); const tapes: { g: THREE.Group; rest: THREE.Matrix4; hubs: THREE.Object3D[]; label: THREE.MeshStandardMaterial; blob: THREE.Mesh }[] = [];
  const [bc, bg] = art.canvas(128, 128); const gr = bg.createRadialGradient(64, 64, 8, 64, 64, 62); gr.addColorStop(0, "rgba(0,0,0,.62)"); gr.addColorStop(0.55, "rgba(0,0,0,.40)"); gr.addColorStop(1, "rgba(0,0,0,0)"); bg.fillStyle = gr; bg.fillRect(0, 0, 128, 128); const blobTex = art.tex(bc);
  if (phone) N.cassette_0.position.x -= 0.012; // the one lying furthest out comes in a little, so the camera can get closer
  for (let i = 0; i < TAPES; i++) {
    const e = N[`cassette_${i}`]; e.updateWorldMatrix(true, false); const g = new THREE.Group(); const shell = tapeSrc[0].clone(); shell.visible = true; shell.material = roomMaterial({ color: SHELLS[i], roughness: 0.32 }); shell.castShadow = true; g.add(shell);
    const hubs = [-0.0212, 0.0212].map((x) => { const h = tapeSrc[1].clone(); h.visible = true; const w = new THREE.Group(); w.position.copy(B(x, 0.0035, 0)); w.add(h); g.add(w); return w; }); const sc = tapeSrc[2].clone(); sc.visible = true; g.add(sc);
    const lab = tapeSrc[3].clone(); lab.visible = true; const lm = roomMaterial({ roughness: 0.75, map: blobTex, emissiveMap: blobTex, emissive: "#fff", emissiveIntensity: 0, transparent: true }); lab.material = lm; g.add(lab);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.09), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, toneMapped: false })); blob.rotation.x = -Math.PI / 2; const p = new THREE.Vector3().setFromMatrixPosition(e.matrixWorld); blob.position.set(p.x, 0.0006, p.z); blob.rotation.z = new THREE.Euler().setFromRotationMatrix(e.matrixWorld, "YXZ").y; blob.renderOrder = 1; scene.add(blob);
    scene.add(g); g.matrixAutoUpdate = false; g.matrix.copy(e.matrixWorld); tapes.push({ g, rest: e.matrixWorld.clone(), hubs, label: lm, blob });
  }
  // VHS spines get their own label quads: the full height of the tape, evenly lit, so the text stays sharp
  const vhs = Array.from({ length: 7 }, (_, i) => {
    const m = N[`vhs_${i}`] as THREE.Mesh, old = N[`vhslabel_${i}`] as THREE.Mesh; old.visible = false; old.updateWorldMatrix(true, false); const ps = old.geometry.attributes.position, uv = old.geometry.attributes.uv, at = (u: number, v: number) => { for (let k = 0; k < ps.count; k++) if (Math.abs(uv.getX(k) - u) < 0.1 && Math.abs(uv.getY(k) - v) < 0.1) return new THREE.Vector3().fromBufferAttribute(ps, k).applyMatrix4(old.matrixWorld); return new THREE.Vector3(); };
    const p0 = at(0, 0), ex = at(1, 0).sub(p0), ey = at(0, 1).sub(p0), mid = p0.clone().addScaledVector(ex, 0.5).addScaledVector(ey, 0.5), out = new THREE.Vector3().crossVectors(ex, ey).normalize(), l = new THREE.Mesh(new THREE.PlaneGeometry(0.1565, 0.0203), new THREE.MeshBasicMaterial());
    l.matrix.makeBasis(ex.normalize(), ey.normalize(), out); l.quaternion.setFromRotationMatrix(l.matrix); l.position.copy(mid).addScaledVector(out, 0.0006); scene.add(l);
    return { m, l, out, mp: m.position.clone(), lp: l.position.clone(), lq: l.quaternion.clone(), mq: m.quaternion.clone(), k: 0, h: 0 };
  });
  const printLabels = (loc: Locale) => {
    const P = portfolio(loc); tapes.forEach((t, i) => { const p = P.projects[i]; t.label.map?.dispose(); t.label.map = art.cassetteLabel(o.font, p.name.toUpperCase(), [`${UI[loc].project} ${i + 1}`, p.year].filter(Boolean).join("  ·  "), ROOM.tapeColors[i % ROOM.tapeColors.length], "A"); t.label.map.anisotropy = maxAniso; t.label.emissiveMap = t.label.map; t.label.needsUpdate = true; });
    vhs.forEach((v, i) => { const k = P.skills[i]; v.l.visible = i < SPINES; if (!v.l.visible) return; const t = art.vhsLabel(o.font, i + 1, k.title, k.items, ROOM.spineColors[i % ROOM.spineColors.length]); t.anisotropy = maxAniso; const mat = v.l.material as THREE.MeshBasicMaterial; mat.map?.dispose(); mat.map = t; mat.needsUpdate = true; });
  };
  printLabels(o.locale);

  // ------------------------------------------------------------------ reflections are captured from the room itself, once per light level and before anyone scrolls
  const pmrem = new THREE.PMREMGenerator(renderer), envs = new Map<string, THREE.WebGLRenderTarget>(), envPos = B(0.1, -0.75, 0.55);
  const useEnv = (key: string) => {
    let e = envs.get(key); if (!e) { const g = glass.visible; glass.visible = dust.visible = false; const tm = renderer.toneMapping; e = pmrem.fromScene(scene, 0.02, 0.05, 20, { size: 128, position: envPos }); renderer.toneMapping = tm; glass.visible = g; dust.visible = true; envs.set(key, e); }
    scene.environment = e.texture;
  };

  // ------------------------------------------------------------------ post
  type Fx = { render: (dt: number) => void; size: (w: number, h: number) => void; samples: (n: number) => void; target: () => THREE.WebGLRenderTarget; dispose: () => void }; let fx: Fx | null = null; const rewU = new THREE.Uniform(0);
  if (!low) {
    const P = await import("postprocessing"); const comp = new P.EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 }); comp.addPass(new P.RenderPass(scene, cam));
    // after AgX: a little colour back, a soft S-curve that never clips the blacks, warm highlights. While rewinding: a grey, torn VHS picture.
    class Grade extends P.Effect { constructor() { super("Grade", `uniform float uRew; float gh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void mainUv(inout vec2 uv){ if (uRew > .001) { float r = floor(uv.y*240.), k = floor(time*30.); float b = fract(uv.y*2.3+time*2.1); float bar = smoothstep(.0,.05,b)*(1.-smoothstep(.10,.20,b)); uv.x += uRew*((gh(vec2(r,k))-.5)*(.0015+.022*bar) + .0018*sin(uv.y*7.+time*19.)); } }
      void mainImage(const in vec4 c, const in vec2 uv, out vec4 o){ vec3 x = clamp(c.rgb,0.,1.); float l = dot(x,vec3(.2126,.7152,.0722)); x = max(mix(vec3(l),x,1.24*(1.-uRew*.86)),0.); x = mix(x, x*x*(3.-2.*x), .34); x *= mix(vec3(1.),vec3(1.025,1.,.955),smoothstep(.2,.9,l)); o = vec4(x,c.a); }`, { uniforms: new Map([["uRew", rewU]]) }); } }
    const bloom = new P.BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.92, luminanceSmoothing: 0.25, intensity: 0.62, radius: 0.72 }); const noise = new P.NoiseEffect({ blendFunction: P.BlendFunction.SOFT_LIGHT, premultiply: false }); noise.blendMode.opacity.value = 0.07;
    comp.addPass(new P.EffectPass(cam, bloom, new P.ToneMappingEffect({ mode: P.ToneMappingMode.AGX }), new Grade(), new P.VignetteEffect({ darkness: 0.46, offset: 0.26 }), noise)); renderer.toneMapping = THREE.NoToneMapping;
    fx = { render: (dt) => comp.render(dt), size: (w, h) => comp.setSize(w, h, false), samples: (n) => { if (comp.multisampling !== n) comp.multisampling = n; }, target: () => comp.inputBuffer, dispose: () => comp.dispose() };
  }

  // ------------------------------------------------------------------ state
  /** Render quality, best first. Chosen by a short measurement behind the loading screen. */
  const TIERS = low ? [{ cap: 1.75, aa: 0 }, { cap: 1.3, aa: 0 }, { cap: 1, aa: 0 }] : [{ cap: 1.6, aa: 4 }, { cap: 1.25, aa: 4 }, { cap: 1, aa: 4 }, { cap: 0.8, aa: 2 }];
  let path = new CameraPath(false), poses = { ...POSES(false), tapes: POSES(false).deck }, portrait = false, flat = false, target = 0, s = 0, vel = 0, W = 1, H = 1, tier = 0, running = true, visible = true, [cw, ch, ratio] = o.size, paused = false, rewind = false, view: View | null = null, exploreT = 0, lampOn = 1, lampT = 1, disposed = false, lastSun = -1, idle = 0, gazeTo = 0, gaze = 0;
  const acts = new Acts(), mouse = new THREE.Vector2(), par = new THREE.Vector2(), pos = new THREE.Vector3(), tgt = new THREE.Vector3(), vp = new THREE.Vector3(), vt = new THREE.Vector3(), wp = new THREE.Vector3(), wt = new THREE.Vector3(); let vf = 34, wf = 34, walk = 1; // walk: way from pose w to the current view
  const deck = new THREE.Matrix4(), rot = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), pa = new THREE.Vector3(), pb = new THREE.Vector3(), above = new THREE.Vector3(), faceV = new THREE.Vector3(), faceQ = new THREE.Quaternion(), tiltQ = new THREE.Quaternion(), tiltE = new THREE.Euler(), FACE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2), one = new THREE.Vector3(1, 1, 1);
  deck.compose(B(0.146, -0.1465, 0.0665), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (11.31 * Math.PI) / 180), one); let hotTape = -1, hotVhs = -1; const lift = [0, 0, 0, 0], HOLD = 0.48; // HOLD: how far from the camera a cassette is held up

  /** Over the cassettes, leaning back a little: as near as all four fit. */
  const overTapes = () => {
    const b = new THREE.Box3(); tapes.forEach((t) => b.expandByPoint(new THREE.Vector3().setFromMatrixPosition(t.rest))); const c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), d = 0.5, lean = 1.05;
    return { p: c.clone().add(new THREE.Vector3(0, Math.sin(lean) * d, Math.cos(lean) * d)), t: c, fov: 2 * Math.atan(Math.max((z.x / 2 + 0.054) / cam.aspect, z.z / 2 + 0.05) / d) * 57.2958 };
  };
  const resize = () => {
    if (paused) return; W = cw; H = ch; const q = TIERS[tier], dpr = q.cap < 1 ? q.cap : Math.min(ratio, q.cap); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); fx?.samples(q.aa); fx?.size(W, H); portrait = W / H < 0.95; flat = !portrait && H < 520; const top = flat ? 54 : 0; cam.aspect = W / (H - top); if (flat) cam.setViewOffset(W, H - top, 0, -top, W, H); else cam.clearViewOffset(); // a turned phone: frame everything below the menu bar
    path = new CameraPath(portrait, W / H); poses = { ...POSES(portrait, W / H), tapes: overTapes() }; dustU.uPx.value = dpr * 1.5; idle = 0;
  };

  const DAY = new THREE.Color(1, 0.79, 0.6), EVE = new THREE.Color(0.34, 0.38, 0.72), LAMP = new THREE.Color(1, 0.72, 0.42), CRT = new THREE.Color(0.25, 1, 0.55);
  /** How far the head turns: the boombox on one side, the lava lamp on the other. */
  const UP = new THREE.Vector3(0, 1, 0), LEFT = -0.32, RIGHT = 0.38;
  const atEnd = () => s > TOTAL - 0.35;
  /** Nearer than this, the camera stands in front of the tube. Upright phones read it from further away. */
  const reach = () => portrait ? 0.64 : 0.42;
  const update = (time: number, dt: number) => {
    const m: Moment = momentAt(s); light.uTime.value = time; acts.step(s, dt, rewind, target);
    if (view === "deck" && acts.chosen >= 0 && acts.playing === acts.chosen && acts.since > 0.8) setExplore("screen"); // the tape is in: go and read it
    // light mix
    lampT += (lampOn - lampT) * Math.min(1, dt * 9); const d = m.dusk; light.uSky.value.copy(DAY).lerp(EVE, d).multiplyScalar(mix(0.88, 0.40, d)); light.uLamp.value.copy(LAMP).multiplyScalar(mix(2.1, 2.0, d) * lampT); bulbMat.color.setRGB(4.6, 3.3, 1.9).multiplyScalar(0.12 + 0.88 * lampT);
    const pw = smooth(acts.power, 0.3, 0.75), fl = 1 + 0.03 * Math.sin(time * 11) * Math.sin(time * 7.3); light.uCrt.value.copy(CRT).multiplyScalar(pw * mix(0.7, 1.4, d) * fl); light.uLava.value.setRGB(1, 0.32, 0.30).multiplyScalar(mix(0.002, 0.0125, d)); lavaU.uGlow.value = mix(0.25, 0.85, d) * (1 + 0.35 * Math.min(1, boil)); stepWax(time, Math.min(dt, 0.05)); winU.uDusk.value = d; crtU.uPower.value = acts.power; crtU.uGlitch.value = acts.glitch;
    steamTint.value.copy(DAY).lerp(LAMP, d).multiplyScalar(mix(2.2, 0.55, d)); steamDensity.value = mix(1.1, 0.8, d); dustU.uSun.value = m.sun;
    // sun: sinks and swings, so the window patch climbs the wall. It stays in the scene at zero: removing a light would recompile every material mid-scroll.
    sun.intensity = 9.5 * m.sun; sun.color.setRGB(1, mix(0.30, 0.52, m.sun), mix(0.10, 0.20, m.sun)); const az = mix(1.75, 1.5, m.sun), el = mix(0.28, 0.62, m.sun); const dir = B(-3.0, az, -el).normalize(); sun.position.copy(B(0.2, -0.1, 0.45)).addScaledVector(dir, -5); sun.target.position.copy(B(0.2, -0.1, 0.45)); if (m.sun > 0.004 && Math.abs(m.sun - lastSun) > 0.006) { lastSun = m.sun; renderer.shadowMap.needsUpdate = true; }
    // camera: the story path, or wherever the visitor walked to
    const fov = path.sample(s, pos, tgt), ex = exploreT * exploreT * (3 - 2 * exploreT); if (view) { const q = poses[view]; if (exploreT < 0.02) { vp.copy(q.p); vt.copy(q.t); vf = q.fov; } else { walk = Math.min(1, walk + dt / 1.7); const k = walk * walk * (3 - 2 * walk); vp.lerpVectors(wp, q.p, k); vt.lerpVectors(wt, q.t, k); vf = mix(wf, q.fov, k); } } if (ex > 0) { pos.lerp(vp, ex); tgt.lerp(vt, ex); }
    const dist = pos.distanceTo(tgt); par.lerp(mouse, Math.min(1, dt * 3.2)); const calm = dist < reach() ? 0.10 : 0.45; cam.up.set(0, 1, 0); cam.position.copy(pos); cam.lookAt(tgt); cam.translateX(par.x * 0.05 * calm * Math.min(1.6, dist)); cam.translateY(par.y * 0.035 * calm * Math.min(1.6, dist) + (dist > reach() ? 0.0025 * Math.sin(time * 0.5) : 0)); cam.lookAt(tgt);
    if (!atEnd() || view) gazeTo = 0; gaze += (gazeTo - gaze) * Math.min(1, dt * 5); if (Math.abs(gaze) > 1e-4) cam.rotateOnWorldAxis(UP, -gaze);
    // wide screens keep the framing; narrow ones widen the lens so the subject still fits
    let f = mix(fov, vf, ex); const off = SCREEN.center.distanceTo(tgt);
    if (portrait || flat) { // phones: the tube as large as it gets, across an upright screen or between the menu bar and the lower edge of a turned one
      const k = (1 - smooth(off, 0.012, 0.06)) * smooth(-dist, portrait ? -0.8 : -0.6, portrait ? -0.63 : -0.34); f = mix(f, 2 * Math.atan((portrait ? 0.248 / cam.aspect : 0.172) / 2 / dist) * 57.2958, k); if (flat) cam.translateY(-0.0062 * k);
    } else if (off < 0.05 && dist < 0.75 && s > START.boot + 0.4) f = Math.max(f, 2 * Math.atan((0.262 / 2 / dist) / cam.aspect) * 57.2958); else if (cam.aspect < 1.5) f = 2 * Math.atan(Math.tan((f / 2) / 57.2958) * (1.5 / cam.aspect)) * 57.2958; if (Math.abs(cam.fov - f) > 1e-4 || cam.userData.a !== cam.aspect) { cam.fov = f; cam.userData.a = cam.aspect; cam.updateProjectionMatrix(); }
    lavaU.uRight.value.setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
    // the operating system
    const using = view !== null && exploreT > 0.35, booted = acts.login >= 1, P = START, id: WinId | null = s < P.projects ? (s > P.about - 0.3 ? "about" : null) : s < P.skills ? "projects" : s > P.contact + 0.3 && s < P.end + 0.1 ? "contact" : null;
    if (acts.power > 0.2 && os.draw(using ? "use" : !booted ? "boot" : s > P.end + 0.3 ? "call" : "story", id, m, acts, time, dt)) osTex.needsUpdate = true;
    // cassettes: over the keyboard and down into the deck, or back
    tapes.forEach((t, i) => {
      const fly = acts.fly[i], want = hotTape === i && fly <= 0 ? 1 : 0; lift[i] += (want - lift[i]) * Math.min(1, dt * (fly > 0 ? 4 : 7)); if (!want && lift[i] < 0.002) lift[i] = 0; const up = lift[i];
      if (fly <= 0 && up <= 0) { t.g.matrix.copy(t.rest); } else { t.rest.decompose(pa, qa, one); deck.decompose(pb, qb, one);
        if (up > 0) { // under the pointer: up off the desk, towards the camera and turned to it, so the name can be read. A flight starts from there
          faceV.copy(pa).applyMatrix4(cam.matrixWorldInverse); faceV.multiplyScalar(-HOLD / faceV.z); const half = Math.tan(cam.fov / 114.592) * HOLD * cam.aspect - 0.06; faceV.x = clamp(faceV.x, -half, half); faceV.y += 0.044; faceV.applyMatrix4(cam.matrixWorld); pa.lerp(faceV, up); faceQ.copy(cam.quaternion).multiply(FACE).multiply(tiltQ.setFromEuler(tiltE.set(0.05 * Math.sin(time * 1.3), 0.04, 0.05 * Math.sin(time * 0.9)))); qa.slerp(faceQ, up);
        }
        const e = smooth(fly, 0, 0.74), hop = Math.sin(Math.PI * e) * (1 - up); above.setFromMatrixColumn(deck, 1).multiplyScalar(0.03 * (1 - smooth(fly, 0.74, 1))).add(pb); pos.copy(pa).lerp(above, e); pos.y += hop * 0.09; pos.z += hop * 0.05; rot.copy(qa).slerp(qb, smooth(fly, 0.08, 0.66)); t.g.matrix.compose(pos, rot, one); }
      t.g.matrixWorldNeedsUpdate = true; t.label.emissiveIntensity = up * (1 - smooth(fly, 0, 0.7)) * mix(0.25, 0.5, d); (t.blob.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - ramp(fly, 0, 0.2) - up * 0.8); if (acts.playing === i) t.hubs.forEach((h) => { h.rotation.y = time * 2.4; });
    });
    // VHS: the tape under the pointer slides out and turns towards you, otherwise the one the scroll points at
    vhs.forEach((v, i) => {
      const read = s > P.skills + 0.5 && s < P.contact && hotVhs < 0 ? smooth(clamp(1 - Math.abs(m.skill - (i + 0.5)) * 1.25), 0, 0.6) : 0, hot = hotVhs === i ? 1 : 0; v.k += (Math.max(read * 0.75, hot) - v.k) * Math.min(1, dt * 11); v.h += (hot - v.h) * Math.min(1, dt * 9);
      rot.setFromAxisAngle(cam.up, v.h * (0.055 + 0.018 * Math.sin(time * 5.2))); v.m.position.copy(v.mp).addScaledVector(v.out, v.k * 0.036); v.l.position.copy(v.lp).addScaledVector(v.out, v.k * 0.036).sub(v.m.position).applyQuaternion(rot).add(v.m.position); v.m.quaternion.copy(rot).multiply(v.mq); v.l.quaternion.copy(rot).multiply(v.lq);
      (v.l.material as THREE.MeshBasicMaterial).color.setScalar(mix(mix(0.78, 0.50, d), 0.98, v.k)); 
    });
    const now = new Date(), sec = now.getSeconds(), min = now.getMinutes() + sec / 60, hr = (now.getHours() % 12) + min / 60; hS.rotation.z = (-sec * Math.PI) / 30; hM.rotation.z = (-min * Math.PI) / 30; hH.rotation.z = (-hr * Math.PI) / 6;
    drawTuner(time); useEnv(lampOn ? `d${Math.round(d * 5)}` : `n${Math.round(d)}`);
  };
  const draw = (dt: number) => { if (fx) fx.render(dt); else renderer.render(scene, cam); };

  // ------------------------------------------------------------------ loop
  const clock = new THREE.Timer(); let raf = 0, acc = 0, frames = 0, warm = 0;
  /** A new size wipes the canvas: fill it at once, or the screen flashes black. */
  const refit = () => { resize(); update(light.uTime.value, 0); draw(0); };
  const loop = (ts: number) => {
    if (!running || paused) return; raf = requestAnimationFrame(loop); clock.update(ts); const raw = clock.getDelta(), dt = Math.min(0.05, raw); if (!visible) return; const before = s;
    if (rewind) { s = target; vel = 0; } else { // a critically damped spring: starts soft, never overshoots, waits at the deck while a tape goes in
      const goal = view || exploreT > 0 ? target : acts.gate(s, target), w = 9; for (let i = 0; i < 2; i++) { const h = dt / 2; vel += (w * w * (goal - s) - 2 * w * vel) * h; if (!view) { const top = acts.pace(s, target); vel = clamp(vel, -top, top); } s += vel * h; } if (Math.abs(goal - s) < 0.0004 && Math.abs(vel) < 0.002) { s = goal; vel = 0; } s = clamp(s, 0, TOTAL);
    }
    const goal = view ? 1 : 0; if (exploreT !== goal) exploreT = clamp(exploreT + (Math.sign(goal - exploreT) * dt) / 1.1);
    const still = before === s && exploreT === goal && !radio && !os.dragging && !acts.flying && held < 0 && boil <= 0; idle = still ? idle + dt : 0; if (idle > 2 && (frames++ & 1)) return; // half rate when nothing moves
    update(clock.getElapsed(), dt); if (before !== s || exploreT !== goal) drift(); draw(dt);
    // still too slow for this machine: one step down, and only when it lasts
    if (warm < 30) warm++; else if (raw < 0.25) { acc = acc * 0.97 + raw * 0.03; if (acc > 0.029 && tier < TIERS.length - 1 && idle < 0.5) { tier++; warm = 0; acc = 0.016; refit(); } }
  };

  // ------------------------------------------------------------------ pointer
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), glassPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(SCREEN.normal, SCREEN.center), hitV = new THREE.Vector3(), rightV = new THREE.Vector3().crossVectors(SCREEN.up, SCREEN.normal);
  const aim = (x: number, y: number) => { ndc.set((x / W) * 2 - 1, 1 - (y / H) * 2); ray.setFromCamera(ndc, cam); }; const pick = (list: THREE.Object3D[]) => ray.intersectObjects(list, false)[0];
  const tube = (u: number, v: number): [number, number] => { const cx = u - 0.5, cy = v - 0.5, k = 1 + 0.13 * Math.min(0.6, cx * cx + cy * cy); return [(0.5 + cx * k) * OSW, (0.5 - cy * k) * OSH]; };
  const screenAt = (): [number, number] | null => { const h = pick([glass]); return h?.uv && acts.power > 0.9 ? tube(h.uv.x, h.uv.y) : null; };
  /** Same mapping, continued past the glass, so a dragged window never sticks to the rim. */
  const beyond = (): [number, number] | null => screenAt() ?? (ray.ray.intersectPlane(glassPlane, hitV) ? (hitV.sub(SCREEN.center), tube(0.5 + hitV.dot(rightV) / SCREEN.w, 0.5 + hitV.dot(SCREEN.up) / SCREEN.h)) : null);
  const ghost = (g: THREE.BufferGeometry, p: THREE.Vector3) => { const q = new THREE.Mesh(g, occ); q.position.copy(p); q.castShadow = false; scene.add(q); q.updateMatrixWorld(); return q; };
  const around = (names: RegExp, grow = 0.01) => { const b = new THREE.Box3(); for (const n in N) if (names.test(n) && (N[n] as THREE.Mesh).isMesh) b.expandByObject(N[n]); const z = b.getSize(new THREE.Vector3()).addScalar(grow), c = b.getCenter(new THREE.Vector3()); return ghost(new THREE.BoxGeometry(z.x, z.y, z.z), c); };
  // The boombox body only: the exporter merged the other bb_ parts with things all over the desk.
  const lampHit = ghost(new THREE.SphereGeometry(0.105, 12, 8), B(-0.285, 0.02, 0.46)), radioHit = around(/^P_box_silver$/), shelfHit = around(/^vhs_\d/, 0.02), posterHit = around(/^poster$/), pcHit = around(/^crt_glass$/, 0.03);
  const tapeHits = tapes.map((t) => { const p = new THREE.Vector3().setFromMatrixPosition(t.rest), q = ghost(new THREE.BoxGeometry(0.13, 0.03, 0.09), p); q.rotation.y = new THREE.Euler().setFromRotationMatrix(t.rest, "YXZ").y; q.updateMatrixWorld(); return q; });
  const onTube = () => view === "screen" || (!view && cam.position.distanceTo(SCREEN.center) < reach()), onShelf = () => view === "shelf" || (!view && s > START.skills + 0.45 && s < START.contact);
  /** A raised cassette, plus the gap down to its place on the desk: still that cassette, or it would drop on the way up to it. */
  const onRaised = (i: number) => { const r = hitV.copy(tapeHits[i].position).project(cam), k = 1 / (HOLD * Math.tan(cam.fov / 114.592)), x = Math.abs(ndc.x - r.x) * cam.aspect / k, y = (ndc.y - r.y) / k; return y > 0 && y < 0.078 && x < (y > 0.01 ? 0.052 : 0.02); };
  /** The lava lamp answers wherever it is in view, also on the way. A raised cassette goes before it. */
  const onLava = () => (!view || view === "shelf") && !onTube() && !(hotTape >= 0 && onRaised(hotTape)) && pick([lava, shelfHit, pcHit])?.object === lava;
  const thingAt = (): Thing | null => { if (view || onTube()) return null; const list: THREE.Object3D[] = [lampHit]; if (TRACKS.length) list.push(radioHit); if (POSTER.url) list.push(posterHit); if (atEnd()) list.push(shelfHit, pcHit, ...tapeHits); const h = pick(list)?.object; if (hotTape >= 0 && atEnd() && !tapeHits.includes(h as (typeof tapeHits)[0]) && onRaised(hotTape)) return `tape:${hotTape}`; if (!h) return null; const i = tapeHits.indexOf(h as (typeof tapeHits)[0]); return i >= 0 ? `tape:${i}` : h === lampHit ? "lamp" : h === radioHit ? "radio" : h === posterHit ? "poster" : h === shelfHit ? "shelf" : "screen"; };
  /** Pointer in the lamp's own units: on the glass where it hits, on a plane through the lamp beyond it. */
  const aimWax = () => { const u = lavaU.uC.value, h = pick([lava]); if (!h) { waxPlane.setFromNormalAndCoplanarPoint(waxV.set(cam.position.x - u.x, 0, cam.position.z - u.y).normalize(), new THREE.Vector3(u.x, lb.min.y, u.y)); if (!ray.ray.intersectPlane(waxPlane, waxV)) return false; } else waxV.copy(h.point);
    const y = clamp((waxV.y - lb.min.y) / (lb.max.y - lb.min.y), 0.02, 0.97), R = mix(0.0435, 0.0275, y), r = lavaU.uRight.value; waxAt.set(clamp(((waxV.x - u.x) * r.x + (waxV.z - u.y) * r.z) / R, -0.62, 0.62), y * waxH); return !!h; };
  const setThing = (t: Thing | null) => { hotTape = t?.startsWith("tape:") ? Number(t.slice(5)) : -1; };
  let shown = ""; const cursor = (c: string) => { if (c !== shown) o.onCursor?.((shown = c)); };
  const look = (x: number, y: number) => {
    aim(x, y); hotVhs = -1; waxNear = false; if (held >= 0) { aimWax(); cursor("grabbing"); return; } if (os.dragging) { const p = beyond(); if (p) os.move(...p); cursor("grabbing"); return; }
    if (onTube()) { setThing(null); const p = screenAt(); if (p) cursor(os.move(...p)); else { os.leave(); cursor(""); } return; } os.leave();
    if (onLava()) { setThing(null); waxNear = aimWax(); cursor("grab"); return; }
    if (onShelf()) { setThing(null); hotVhs = vhs.findIndex((v) => pick([v.m, v.l])); cursor(hotVhs >= 0 ? "pointer" : ""); return; }
    const t = thingAt(); setThing(t); cursor(t ? "pointer" : "");
  };
  const lavaHit = around(/^ll_/, 0.05);
  /** The room moves under a resting pointer while the page scrolls: keep the lava lamp in step. */
  let rest: [number, number] | null = null; const drift = () => { if (!rest || rewind || held >= 0 || os.dragging) return; aim(...rest); if (waxNear || onLava()) look(...rest); };
  const move = (x: number, y: number, ui: boolean) => { mouse.set((x / W) * 2 - 1, 1 - (y / H) * 2); idle = 0; rest = ui ? null : [x, y]; if (paused || rewind) return; if (ui && !os.dragging && held < 0) { setThing(null); os.leave(); hotVhs = -1; waxNear = false; cursor(""); return; } look(x, y); };
  const act = (r: Action) => { if (r.url) o.onLink?.(r.url); else if (r.exit) setExplore(null); else if (r.shelf) setExplore("shelf"); else if (r.tape !== undefined) { if (view) insert(r.tape); else o.onNav?.("projects", r.tape); } else if (r.nav) o.onNav?.(r.nav); };
  /** Puts a cassette in: stand at the deck, wait for it, then read it on the screen. */
  function insert(i: number) { os.show("projects"); if (acts.playing === i) { setExplore("screen"); return; } acts.chosen = i; setExplore("deck"); }
  let downAt: [number, number] | null = null;
  const down = (x: number, y: number, ui: boolean) => { downAt = null; if (paused || rewind || ui) return; downAt = [x, y]; aim(x, y); if (view === "screen") { const p = screenAt(); if (p) act(os.down(...p)); } else if (!low && onLava()) {
      aimWax(); let best = 9; wax.forEach((b, k) => { const q = Math.hypot(b.x - waxAt.x, b.y - waxAt.y) - b.r; if (q < best) { best = q; held = k; } }); cursor("grabbing"); } };
  const up = (x: number, y: number, done: boolean) => {
    if (!done) rest = null; if (held >= 0) { held = -1; downAt = null; if (done) look(x, y); return; } if (os.dragging) { os.up(); downAt = null; if (done) look(x, y); return; } if (!downAt || Math.hypot(x - downAt[0], y - downAt[1]) > 8) return; downAt = null; aim(x, y); if (view === "screen") return;
    if (low && (!view || view === "shelf") && !onTube() && pick([lavaHit, shelfHit, pcHit])?.object === lavaHit) { aimWax(); stir(); return; }
    if (view === "tapes") { const i = tapeHits.indexOf(pick(tapeHits)?.object as (typeof tapeHits)[0]); if (i >= 0) insert(i); return; }
    if (onTube()) { const p = screenAt(); if (p) { act(os.down(...p)); os.up(); } return; } const t = thingAt(); if (!t) return; idle = 0;
    if (t === "lamp") lampOn = lampOn ? 0 : 1; else if (t === "radio") o.onRadio?.(); else if (t === "poster") o.onLink?.(POSTER.url!); else if (t === "shelf") setExplore("shelf"); else if (t === "screen") setExplore("screen"); else if (phone) setExplore("tapes"); else insert(Number(t.slice(5)));
  };
  const lost = (e: Event) => { e.preventDefault(); running = false; cancelAnimationFrame(raf); o.onLost?.(); };
  function setExplore(v: View | null) { if (view === v) return; view = v; wp.copy(vp); wt.copy(vt); wf = vf; walk = exploreT < 0.02 ? 1 : 0; idle = 0; hotVhs = hotTape = -1; setThing(null); cursor(""); os.up(); o.onExplore?.(v); }

  canvas.addEventListener("webglcontextlost", lost as EventListener);

  // ------------------------------------------------------------------ warm-up: everything the scroll can reach is compiled, uploaded and lit before the curtain opens
  resize(); const breathe = () => new Promise((r) => setTimeout(r, 0)); acts.settle(0);
  // An empty reflection first: with none at all, every material would be compiled once more just for the first capture. Then all of them at once, instead of one by one while the page waits.
  const blank = pmrem.fromScene(new THREE.Scene(), 0, 0.05, 20, { size: 128 }); envs.set("", blank); scene.environment = blank.texture;
  renderer.setRenderTarget(blank); await renderer.compileAsync(scene, cam); renderer.setRenderTarget(null);
  for (const at of [0, 1.25, 1.62, 2.0, 2.45, START.about]) { s = at; lastSun = -1; renderer.shadowMap.needsUpdate = true; update(0, 0); await breathe(); } // six light levels, d0 to d5
  o.onProgress?.(0.88); if (fx) renderer.setRenderTarget(fx.target()); await renderer.compileAsync(scene, cam); renderer.setRenderTarget(null);
  const culled: THREE.Object3D[] = []; scene.traverse((q) => { if (q.frustumCulled) { culled.push(q); q.frustumCulled = false; } }); draw(0.016); culled.forEach((q) => { q.frustumCulled = true; }); o.onProgress?.(0.95); await breathe();
  { // how fast is this machine really? readPixels waits for the GPU
    const gl = renderer.getContext(), px = new Uint8Array(4), once = () => { const t = performance.now(); draw(0.016); renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
    s = 0; update(0, 0); for (;;) { once(); const ms = Math.min(once(), once(), once()); if (ms < 11 || tier >= TIERS.length - 1) break; tier = ms > 40 ? TIERS.length - 1 : tier + 1; resize(); await breathe(); }
  }
  o.onPages?.(os.aboutPages); s = 0; Object.assign(acts, new Acts(), { quick: phone }); lastSun = -1; update(0, 0.016); draw(0.016); o.onProgress?.(1);
  raf = requestAnimationFrame(loop);

  return {
    setStory(v, immediate) { target = clamp(v, 0, TOTAL); if (immediate) { s = target; vel = 0; } idle = 0; },
    setLocale(l) { if (l === os.locale) return; os.setLocale(l); printLabels(l); o.onPages?.(os.aboutPages); idle = 0; },
    setExplore,
    setRadio(label) { if (label !== radio) radioAt = light.uTime.value; radio = label; vuT = -9; idle = 0; },
    setLevels(bars) { vu.set(bars); },
    setRewind(on) { rewind = on; rewU.value = on ? 1 : 0; if (on) { setExplore(null); exploreT = 0; setThing(null); } },
    setPaused(on) { if (paused === on || !running) return; paused = on; cancelAnimationFrame(raf); if (!on) { clock.reset(); resize(); raf = requestAnimationFrame(loop); } else cursor(""); },
    setSize(w, h, r) { if (w === cw && h === ch && r === ratio) return; cw = w; ch = h; ratio = r; if (running && !paused) refit(); else resize(); },
    setVisible(on) { visible = on; },
    pointer(type, x, y, ui) { if (type === "move") move(x, y, ui); else if (type === "down") down(x, y, ui); else up(x, y, type === "up"); },
    turn(by) { if (!atEnd() || view || held >= 0 || paused || rewind) return; const k = portrait ? 0.65 : 0.3; gazeTo = clamp(gazeTo + by, LEFT * k, RIGHT * k); /* a wide picture already shows most of it */ idle = 0; },
    wheel(x, y, dy) { if (view !== "screen") return; aim(x, y); const p = screenAt(); if (p) os.wheel(...p, dy); },
    dispose() {
      if (disposed) return; disposed = true; running = false; cancelAnimationFrame(raf); canvas.removeEventListener("webglcontextlost", lost as EventListener); cursor("");
      scene.traverse((q) => { const m = q as THREE.Mesh; m.geometry?.dispose(); const mt = m.material as THREE.Material | undefined; if (mt) { (mt as THREE.MeshStandardMaterial).map?.dispose?.(); mt.dispose(); } }); Object.values(rts).forEach((r) => r.dispose()); envs.forEach((e) => e.dispose()); light.uNoise.value?.dispose(); pmrem.dispose(); osTex.dispose(); fx?.dispose(); renderer.dispose();
    },
  };
}
