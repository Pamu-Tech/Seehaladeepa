import * as THREE from "three";
import { coast, inland, inStream, landHeight, smooth, streamAt, streamLevel, tooDeep } from "./ground";
import { Outdoors, random, useHeightFog, type Spot } from "./outdoors";
import type { Assets } from "./region";
import { makeSky, noise, skyColour } from "./sky";
import { glow, Sparks } from "./sparks";
import { presets, type MissionFile, type Mood, type Quality } from "./types";
import { nextWave, none, ridgeFor, sail, sailed, seaHeight, seaShader, setSail, towardsShore, type Ridge, type Voyage } from "./waves";

const c = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Light = { sun: THREE.Vector3; ray: THREE.Color; power: number; haze: THREE.Color; top: THREE.Color; glow: THREE.Color; cloud: THREE.Color; cover: number; from: THREE.Color; below: THREE.Color; soft: number; fog: number; deep: THREE.Color; shallow: THREE.Color; sea: number; gust: number; rain: number };
/** The light of each part of the story. The sea lies in the west, so the evening sun stands over it. */
const lights: Partial<Record<Mood, Light>> = {
  voyage: { sun: v(-0.45, 0.5, 0.6).normalize(), ray: c(1, 0.86, 0.66), power: 3.1, haze: c(0.42, 0.66, 0.86), top: c(0.05, 0.22, 0.58), glow: c(1, 0.75, 0.45), cloud: c(0.95, 0.94, 0.95), cover: 0.35, from: c(0.62, 0.8, 1), below: c(0.32, 0.42, 0.45), soft: 1.0, fog: 0.0048, deep: c(0.008, 0.10, 0.2), shallow: c(0.05, 0.42, 0.46), sea: 1, gust: 1, rain: 0 },
  storm: { sun: v(0.75, 0.32, -0.3).normalize(), ray: c(0.72, 0.82, 1), power: 1.5, haze: c(0.25, 0.32, 0.4), top: c(0.07, 0.11, 0.17), glow: c(0.55, 0.5, 0.4), cloud: c(0.17, 0.21, 0.27), cover: 1, from: c(0.5, 0.62, 0.78), below: c(0.18, 0.25, 0.3), soft: 1.7, fog: 0.0042, deep: c(0.012, 0.062, 0.095), shallow: c(0.05, 0.24, 0.28), sea: 2.1, gust: 3, rain: 1 },
  clear: { sun: v(0.5, 0.62, 0.55).normalize(), ray: c(1, 0.86, 0.62), power: 3.0, haze: c(0.50, 0.70, 0.80), top: c(0.05, 0.27, 0.64), glow: c(1, 0.8, 0.5), cloud: c(1, 0.98, 0.94), cover: 0.25, from: c(0.72, 0.86, 1), below: c(0.42, 0.3, 0.17), soft: 0.75, fog: 0.0022, deep: c(0.01, 0.15, 0.27), shallow: c(0.08, 0.56, 0.55), sea: 0.7, gust: 1, rain: 0 },
  evening: { sun: v(-0.86, 0.32, 0.38).normalize(), ray: c(1, 0.6, 0.3), power: 3.9, haze: c(0.98, 0.6, 0.34), top: c(0.2, 0.25, 0.48), glow: c(1, 0.5, 0.18), cloud: c(1, 0.66, 0.5), cover: 0.35, from: c(0.74, 0.66, 0.86), below: c(0.46, 0.3, 0.2), soft: 1.25, fog: 0.0034, deep: c(0.03, 0.1, 0.2), shallow: c(0.2, 0.36, 0.38), sea: 0.6, gust: 0.8, rain: 0 },
  dusk: { sun: v(-0.9, 0.2, 0.3).normalize(), ray: c(0.9, 0.46, 0.4), power: 1.7, haze: c(0.42, 0.3, 0.42), top: c(0.045, 0.06, 0.2), glow: c(0.9, 0.35, 0.25), cloud: c(0.42, 0.26, 0.36), cover: 0.4, from: c(0.42, 0.45, 0.85), below: c(0.2, 0.17, 0.2), soft: 1.45, fog: 0.005, deep: c(0.015, 0.04, 0.11), shallow: c(0.08, 0.16, 0.24), sea: 0.5, gust: 0.7, rain: 0 },
};
const copy = (l: Light): Light => Object.fromEntries(Object.entries(l).map(([k, x]) => [k, typeof x === "number" ? x : x.clone()])) as Light;

const FIRE = 4.2; // From the shelter to the fire, in metres.
const ASHORE = { x: -3.6, z: 4, y: 0.25 };
const FROM = -120;
const DOG = { x: 53, z: 18 };
const oldTree = { x: 57.6, z: 1 };

/** The sea, the storm and the invented shore of the first mission. */
export class Landing extends Outdoors {
  readonly height = landHeight;
  readonly collider: THREE.Mesh;
  readonly cameraDistance = 4.2;
  override readonly edge = 84;
  override deep(x: number, z: number) { return tooDeep(x, z); }
  override readonly ship = new THREE.Group();
  /** Tilts with the waves. People on board belong to it. */
  override readonly boards = new THREE.Group();
  readonly sparks = new Sparks(0.34);
  voyage: Voyage = setSail();

  private readonly now: Light;
  private aim: Light;
  private readonly sky;
  private readonly sea;
  private readonly hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  private readonly water: THREE.Mesh;
  private readonly rain: THREE.LineSegments;
  private readonly star = glow(new THREE.Color(1, 0.72, 0.32), 60, false);
  private readonly sail = new THREE.Group();
  private readonly parts = new Map<string, THREE.Object3D>();
  private readonly campSite = new THREE.Group();
  private readonly fire = new THREE.Group();
  private readonly flame = new THREE.PointLight(0xff8a3c, 0, 16, 1.6);
  private readonly birds: { body: THREE.Object3D; wings: THREE.Object3D[]; at: [number, number, number, number, number] }[] = [];
  private readonly butterflies: { body: THREE.Group; wings: THREE.Object3D[]; x: number; z: number }[] = [];
  private readonly dog = new THREE.Group();
  private readonly legs: Record<string, THREE.Object3D> = {};
  private dogSeconds = -1;
  private atSea = false;
  private beaching = -1;
  private last: Ridge = { ...none };
  private rolling = 0;
  private clock = 0;
  private dust: string[] = [];

  constructor(renderer: THREE.WebGLRenderer, a: Assets, m: MissionFile) {
    const towards = lights.voyage!.sun.clone();
    super(a, new THREE.DirectionalLight(0xffffff, 1), towards);
    useHeightFog();
    this.now = copy(lights.clear!);
    this.aim = lights.clear!;
    this.sky = { sun: { value: towards }, haze: { value: this.now.haze }, top: { value: this.now.top }, glow: { value: this.now.glow }, cover: { value: 0 }, cloud: { value: this.now.cloud }, t: { value: 0 } };
    this.sea = { ...this.sky, power: { value: 1 }, ridge: { value: new THREE.Vector4(0, 0, 1, 0) }, crest: { value: 0 }, hull: { value: new THREE.Vector4(0, 0, 1, 0) }, deep: { value: this.now.deep }, shallow: { value: this.now.shallow }, dense: { value: 0.002 } };
    const { scene } = this;
    scene.fog = new THREE.FogExp2(0xffffff, 0.003);
    const dome = makeSky(this.sky);
    this.apply(1);
    this.light(renderer, dome.clone(), 0x6a5a40, -4, 0.35);
    this.water = this.makeWater();
    this.rain = this.makeRain();
    scene.add(dome, this.hemi, this.ground(), this.water, this.stream(), this.rain, this.star, this.sparks.points, this.ship, this.campSite);
    this.star.position.set(14, 16, 0);

    const shipKit = a.models.ship.scene;
    const hull = new THREE.Group();
    hull.rotation.y = -Math.PI / 2; // The bow points ahead.
    hull.add(shipKit.getObjectByName("ship")!);
    this.sail.add(shipKit.getObjectByName("sail")!);
    hull.add(this.sail);
    hull.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    this.sail.traverse((o) => { o.receiveShadow = false; }); // A thin cloth would shade itself in stripes.
    this.boards.add(hull);
    this.ship.add(this.boards);

    const nature = a.models.nature.scene;
    const tree = new THREE.Group();
    tree.add(nature.getObjectByName("old_tree")!.clone());
    tree.position.set(oldTree.x, landHeight(oldTree.x, oldTree.z), oldTree.z);
    tree.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    scene.add(tree);
    this.solid.push({ ...oldTree, r: 1.7 });
    const drift = new THREE.Group();
    drift.add(nature.getObjectByName("driftwood")!.clone());
    drift.position.set(8, landHeight(8, 17), 17);
    drift.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    scene.add(drift);

    const box = new THREE.BoxGeometry(14, 4, 3.4).translate(ASHORE.x, 1, ASHORE.z);
    this.collider = new THREE.Mesh(box, new THREE.MeshBasicMaterial());
    this.collider.updateMatrixWorld();

    this.put(a.models.camp.scene, m.things);
    this.tent();
    this.animals();
    this.plants(m);
    this.settleAt(false);
  }

  override deck(z: number) { return z < -4.25 ? 0.96 : 0.62; }

  // --- Light and weather

  override mood(name: Mood, atOnce: boolean) {
    this.aim = lights[name] ?? lights.clear!;
    if (atOnce) this.apply(1);
  }
  private apply(share: number) {
    const n = this.now as unknown as Record<string, number | THREE.Color | THREE.Vector3>;
    for (const [k, x] of Object.entries(this.aim)) {
      const own = n[k];
      if (typeof own === "number") n[k] = own + ((x as number) - own) * share;
      else if (own instanceof THREE.Color) own.lerp(x as THREE.Color, share);
      else (own as THREE.Vector3).lerp(x as THREE.Vector3, share).normalize();
    }
    const l = this.now;
    this.towards.copy(l.sun);
    const sun = this.sun as THREE.DirectionalLight;
    sun.color.copy(l.ray);
    sun.intensity = l.power;
    this.hemi.color.copy(l.from);
    this.hemi.groundColor.copy(l.below);
    this.hemi.intensity = l.soft;
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(l.haze);
    fog.density = l.fog;
    this.sky.cover.value = l.cover;
    this.sea.dense.value = l.fog;
    this.gust.value = l.gust;
  }

  private makeRain() {
    const n = 900;
    const at = new Float32Array(n * 6);
    const end = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const p = [Math.random() * 44, Math.random() * 24, Math.random() * 44];
      at.set([...p, ...p], i * 6);
      end[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(at, 3));
    g.setAttribute("end", new THREE.BufferAttribute(end, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: this.sky.t, much: { value: 0 } },
      vertexShader: `uniform float t; attribute float end; varying float a;
        void main(){ vec3 p = position; p.y -= t * 24.0; p.x -= t * 9.0; vec3 o = cameraPosition - vec3(22.0, 12.0, 22.0);
          p = o + mod(p - o, vec3(44.0, 24.0, 44.0)); p += vec3(0.32, 0.85, 0.0) * end; a = 0.34 * (1.0 - end); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: "uniform float much; varying float a; void main(){ gl_FragColor = vec4(0.75, 0.84, 0.95, a * much); }",
    });
    const r = new THREE.LineSegments(g, m);
    r.frustumCulled = false;
    r.visible = false;
    return r;
  }

  // --- Sea and ground

  private makeWater() {
    const m = new THREE.ShaderMaterial({
      uniforms: this.sea,
      vertexShader: `${seaShader} varying vec3 p; varying float lift; varying float d;
        float coast(float z){ return 2.4 * sin(z * 0.05 + 0.6) + 1.2 * sin(z * 0.13); }
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); d = w.x - coast(w.z);
          float calm = 0.06 + 0.94 * smoothstep(4.0, 70.0, -d);
          lift = seaHeight(w.xz) * calm; w.y += lift; p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${seaShader} ${noise} ${skyColour} uniform vec3 deep, shallow; uniform vec4 hull; uniform float dense; varying vec3 p; varying float lift; varying float d;
        void main(){
          vec3 e = p - cameraPosition; float far = length(e); e /= far;
          float calm = 0.06 + 0.94 * smoothstep(4.0, 70.0, -d);
          float h = seaHeight(p.xz) * calm;
          vec2 slope = vec2(seaHeight(p.xz + vec2(0.6, 0.0)) * calm - h, seaHeight(p.xz + vec2(0.0, 0.6)) * calm - h) / 0.6;
          float near = 1.0 / (1.0 + far * 0.035);
          vec2 small = vec2(sin(p.x * 1.9 + t * 1.6 + sin(p.z * 1.1)), sin(p.z * 1.6 - t * 1.2 + sin(p.x * 1.3))) * 0.07
                     + vec2(sin(p.x * 4.7 + p.z * 2.1 + t * 2.4), sin(p.z * 4.3 - p.x * 1.7 - t * 2.1)) * 0.045;
          vec3 up = normalize(vec3(-slope.x + small.x * near, 1.0, -slope.y + small.y * near));
          vec3 r = reflect(e, up); r.y = abs(r.y);
          float edge = 0.03 + 0.75 * pow(1.0 - max(dot(-e, up), 0.0), 4.0);
          float thin = smoothstep(-34.0, -1.0, d);
          vec3 body = mix(deep, shallow, clamp(thin + max(lift, 0.0) * 0.16 / (0.6 + power) + 0.10, 0.0, 1.0));
          vec3 col = mix(body, skyColour(r), edge);
          col += glow * pow(max(dot(r, sun), 0.0), 90.0) * 1.3;
          // Foam: on the crests, and in lines that run up the beach.
          float torn = puffs(p.xz * 1.7 + vec2(t * 0.25, -t * 0.12)) * 1.25 - 0.12;
          float crestFoam = smoothstep(0.55, 1.05, lift / (0.95 * power + crest * 0.75 + 0.05)) * smoothstep(0.50, 0.66, torn + 0.05 * power) * calm;
          float run = sin(d * 0.75 - t * 0.85 + sin(p.z * 0.21) * 1.4);
          float shore = smoothstep(0.72, 0.98, run) * smoothstep(-15.0, -2.0, d) * (0.45 + 0.55 * torn) + smoothstep(-1.5, 0.4, d + 0.7 * sin(t * 0.85 + p.z * 0.3)) * 0.8;
          col = mix(col, skyColour(vec3(0.0, 0.25, 0.0)) * 0.55 + vec3(0.42), clamp(max(crestFoam * 0.8, shore), 0.0, 0.92));
          // Around the ship: a dark edge, white water, and a trail behind.
          vec2 q = p.xz - hull.xy; vec2 s = vec2(dot(q, hull.zw), dot(q, vec2(-hull.w, hull.z)));
          float ring = length(s / vec2(7.4, 2.5));
          float trail = smoothstep(-5.0, -8.0, s.x) * smoothstep(-34.0, -8.0, s.x) * smoothstep(0.9, 0.2, abs(abs(s.y) - 1.4 + s.x * 0.10) * 0.7);
          col *= 1.0 - 0.45 * smoothstep(1.35, 0.8, ring);
          col = mix(col, skyColour(vec3(0.0, 0.25, 0.0)) * 0.5 + vec3(0.4), clamp(smoothstep(1.32, 0.95, ring + (torn - 0.5) * 0.45) * 0.75 + trail * smoothstep(0.35, 0.6, torn) * 0.7, 0.0, 0.85));
          float fog = 1.0 - exp(-far * far * dense * dense);
          col = mix(col, skyColour(normalize(vec3(e.x, 0.0, e.z))), fog);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const s = new THREE.Mesh(new THREE.BufferGeometry(), m);
    s.frustumCulled = false;
    return s;
  }
  /** Fine near the eye and coarse far away. */
  private static sheet(n: number, size: number) {
    const line = Array.from({ length: n + 1 }, (_, i) => { const u = (i / n) * 2 - 1; return (u * 0.1 + u ** 3 * 0.9) * size; });
    const pos: number[] = [];
    for (const z of line) for (const x of line) pos.push(x, 0, z);
    const index: number[] = [];
    for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) { const i = r * (n + 1) + q; index.push(i, i + n + 1, i + 1, i + 1, i + n + 1, i + n + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    return g;
  }

  private ground() {
    const n = 140;
    const g = Landing.sheet(n, 420);
    const p = g.attributes.position as THREE.BufferAttribute;
    const tint = new Float32Array(p.count * 3);
    const sand = c(0.66, 0.43, 0.19), wet = c(0.33, 0.20, 0.10), earth = c(0.43, 0.085, 0.022), grass = c(0.13, 0.25, 0.03), dark = c(0.05, 0.13, 0.025), bed = c(0.30, 0.24, 0.15);
    const k = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + 30, z = p.getZ(i);
      p.setXYZ(i, x, landHeight(x, z), z);
      const d = inland(x, z);
      const patch = 0.5 + 0.5 * Math.sin(x * 0.23 + Math.sin(z * 0.19) * 2) * Math.sin(z * 0.27);
      k.copy(sand).lerp(earth, smooth(8, 19, d + patch * 6)).lerp(grass, smooth(32, 47, d + patch * 17)).lerp(dark, smooth(70, 110, d) * 0.8);
      k.lerp(grass, (1 - smooth(3, 8, inStream(x, z))) * smooth(10, 24, d) * 0.85).lerp(bed, 1 - smooth(1.6, 2.6, inStream(x, z) + (d < 0 ? 9 : 0)));
      k.lerp(wet, 1 - smooth(-0.5, 5, d + Math.sin(z * 0.4) * 0.7));
      k.multiplyScalar(0.92 + 0.16 * patch);
      tint.set([k.r, k.g, k.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(tint, 3));
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    // Small uneven spots, so that the ground does not look like plastic.
    m.onBeforeCompile = (s) => {
      s.vertexShader = "varying vec2 vAt;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vAt = position.xz;");
      s.fragmentShader = `varying vec2 vAt;
        float hash2(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
        float spot(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
        ` + s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb *= 0.80 + 0.22 * spot(vAt * 0.9) + 0.18 * spot(vAt * 5.3);");
    };
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    return mesh;
  }

  private stream() {
    const rows: number[] = [];
    const index: number[] = [];
    let n = 0;
    for (let x = -3; x <= 96; x += 1.5) {
      const z = streamAt(x);
      const y = streamLevel(x);
      rows.push(x, y, z - 3, x, y, z + 3);
      if (n) index.push(n * 2 - 2, n * 2 - 1, n * 2, n * 2, n * 2 - 1, n * 2 + 1);
      n++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(rows, 3));
    g.setIndex(index);
    const m = new THREE.ShaderMaterial({
      uniforms: this.sea,
      vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `${skyColour} uniform float t, dense; uniform vec3 shallow; varying vec3 p;
        void main(){ vec3 e = p - cameraPosition; float far = length(e); e /= far;
          vec3 up = normalize(vec3(sin(p.x * 3.1 + t * 3.0 + sin(p.z * 4.0)) * 0.10, 1.0, sin(p.z * 5.0 + sin(p.x * 2.0 + t * 2.0)) * 0.10));
          vec3 r = reflect(e, up); r.y = abs(r.y);
          vec3 col = mix(shallow * 0.75, skyColour(r), 0.12 + 0.6 * pow(1.0 - max(dot(-e, up), 0.0), 3.0));
          float line = sin(p.z * 5.5 + sin(p.x * 0.9 + t * 2.2) * 1.3) * sin(p.x * 1.1 + t * 3.0 + p.z);
          col = mix(col, vec3(0.8, 0.9, 0.9), smoothstep(0.72, 0.98, line) * 0.55);
          col = mix(col, skyColour(normalize(vec3(e.x, 0.0, e.z))), 1.0 - exp(-far * far * dense * dense));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    return new THREE.Mesh(g, m);
  }

  // --- Camp

  private tent() {
    const kit = this.a.models.camp.scene;
    for (const n of ["shelter_1", "shelter_2", "shelter_3"]) {
      const g = new THREE.Group();
      g.add(kit.getObjectByName(n)!.clone());
      g.traverse((o) => { o.castShadow = o.receiveShadow = true; });
      g.visible = false;
      this.parts.set(n, g);
      this.campSite.add(g);
    }
    this.fire.add(kit.getObjectByName("fireplace")!.clone());
    const hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.3, 0.3), transparent: true, opacity: 0.9 });
    for (const [x, z, s] of [[0, 0, 1], [0.09, 0.05, 0.65], [-0.07, 0.07, 0.55]]) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.13 * s, 0.62 * s, 7), hot);
      f.name = "flame";
      f.position.set(x, 0.12 + 0.31 * s, z);
      this.fire.add(f);
    }
    const halo = glow(new THREE.Color(0.9, 0.35, 0.1), 2.6);
    halo.position.y = 0.4;
    this.flame.position.y = 1;
    this.fire.add(halo, this.flame);
    this.fire.position.z = FIRE;
    this.fire.visible = false;
    this.campSite.add(this.fire);
    const pot = new THREE.Group();
    pot.add(kit.getObjectByName("pot")!.clone());
    pot.position.set(-2.3, 0, 1.6);
    pot.name = "pot";
    this.campSite.add(pot);
  }
  override camp(place: string | null, built: string[]) {
    const at = place ? this.things.get(place)?.at : null;
    this.campSite.visible = !!at && built.length > 0;
    if (at) this.campSite.position.copy(at);
    for (const [n, g] of this.parts) {
      const on = built.includes(n);
      if (on && !g.visible && this.dust.length && !this.dust.includes(n)) this.sparks.burst(this.campSite.position.clone().add(v(0, 0.4, 0)), 40, c(0.5, 0.36, 0.2), 3, 1.6, 1.5, 1.1);
      g.visible = on;
    }
    this.dust = ["", ...built];
    const whole = built.length === this.parts.size;
    this.fire.visible = whole;
    this.flame.intensity = whole ? 8 : 0;
    this.campSolid.off = !this.campSite.visible;
    this.fireSolid.off = !whole;
    this.campSolid.x = this.campSite.position.x;
    this.campSolid.z = this.campSite.position.z;
    this.fireSolid.x = this.campSite.position.x;
    this.fireSolid.z = this.campSite.position.z + FIRE;
  }
  private readonly campSolid = (() => { const s = { x: 0, z: 0, r: 1.9, off: true }; this.solid.push(s); return s; })();
  private readonly fireSolid = (() => { const s = { x: 0, z: 0, r: 0.5, off: true }; this.solid.push(s); return s; })();

  // --- Animals

  private animals() {
    const kit = this.a.models.animals.scene;
    const part = (n: string) => { const o = kit.getObjectByName(n); if (!o) throw new Error(`No model "${n}"`); return o.clone(); };
    // The kit's models look along +x. In the engine things look along +z.
    const holder = () => { const g = new THREE.Group(); g.rotation.y = -Math.PI / 2; return g; };
    for (let i = 0; i < 9; i++) {
      const body = new THREE.Group();
      const h = holder();
      const wings = [part("bird_l"), part("bird_r")];
      h.add(part("bird_body"), ...wings);
      body.add(h);
      body.scale.setScalar(1.25);
      this.scene.add(body);
      // Most of them circle over the stream, and that is the hint in the story.
      this.birds.push({ body, wings, at: i < 6 ? [32 + (i % 3) * 3, -23 + (i % 2) * 3, 4.5 + i * 1.05, 5 + i * 0.7, i * 1.1] : [-8 - i, 6 + i * 3, 9 + i, 14, i * 2] });
    }
    for (let i = 0; i < 7; i++) {
      const body = new THREE.Group();
      const wings = [part("butterfly_l"), part("butterfly_r")];
      body.add(...wings);
      body.scale.setScalar(1.7);
      this.scene.add(body);
      this.butterflies.push({ body, wings, x: 30 + ((i * 37) % 26), z: -12 + ((i * 53) % 30) });
    }
    const d = holder();
    for (const n of ["dog_body", "dog_head", "dog_tail", "dog_fl", "dog_fr", "dog_bl", "dog_br"]) d.add((this.legs[n] = part(n)));
    this.dog.add(d);
    this.dog.traverse((o) => { o.castShadow = true; });
    this.dog.visible = false;
    this.scene.add(this.dog);
  }

  // --- Plants

  private plants(mission: MissionFile) {
    const r = random(2207);
    const up = v(0, 1, 0);
    const points = [...mission.things.map((t) => ({ x: t.x, z: t.z, room: t.id.startsWith("camp") ? 7 : 1.6 })), { x: 50, z: 1.5, room: 9 }, { x: oldTree.x, z: oldTree.z, room: 5 }, { x: 47, z: 15, room: 5 }, { x: 22, z: 3, room: 4 }];
    const clear = (x: number, z: number, room: number) =>
      inStream(x, z) > 2.6 + room && points.every((p) => Math.hypot(p.x - x, p.z - z) > p.room + room) &&
      Math.abs((z - 14) - (x - 46) * 0.52) > (x > 44 && x < 84 && room > 0.5 ? 2.6 + room * 0.5 : 0) && !(x < 17 && z > -4 && z < 12);
    const taken: Spot[] = [];
    const make = (count: number, place: () => [number, number], size: [number, number], room: number, apart: number, solid = 0, lean = 0) => {
      const out: Spot[] = [];
      for (let tries = 0; out.length < count && tries < count * 40; tries++) {
        const [x, z] = place();
        if (!clear(x, z, room) || (apart && taken.some((t) => Math.hypot(t.x - x, t.z - z) < apart))) continue;
        const s = size[0] + r() * (size[1] - size[0]);
        const y = landHeight(x, z) - 0.06;
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * lean, r() * Math.PI * 2, (r() - 0.5) * lean));
        const spot = { x, y, z, matrix: new THREE.Matrix4().compose(v(x, y, z), q, v(s, s * (0.9 + r() * 0.25), s)) };
        out.push(spot);
        if (apart) taken.push(spot);
        if (solid && Math.hypot(x, z) < 92) this.solid.push({ x, z, r: solid * s });
      }
      return out;
    };
    const belt = (from: number, to: number, power: number, half: number) => (): [number, number] => { const z = (r() * 2 - 1) * half; return [from + (to - from) * r() ** power + coast(z), z]; };
    // Shade for the tired men, always in the same places.
    const shade: Spot[] = [[25.5, 8.6, 1.05, 2.4], [28.4, 2.2, 1.15, 0.4], [23.6, -2.6, 0.95, 4.2]].map(([x, z, s, a]) => { this.solid.push({ x, z, r: 0.3 }); return { x, z, y: landHeight(x, z), matrix: new THREE.Matrix4().compose(v(x, landHeight(x, z) - 0.05, z), new THREE.Quaternion().setFromAxisAngle(up, a), v(s, s, s)) }; });
    taken.push(...shade);
    const max = presets.high;
    this.plant("all", ["palm_a_LOD0", "palm_a_LOD1"], [...shade, ...make(46, belt(13, 58, 1.4, 120), [0.8, 1.25], 1.4, 5.5, 0.3, 0.1)], [[0, 2], [2, 3]]);
    this.plant("all", ["palm_b_LOD0", "palm_b_LOD1"], make(34, belt(11, 50, 1.3, 120), [0.8, 1.2], 1.4, 5, 0.3, 0.1), [[0, 2], [2, 3]]);
    // Before the trees, which would otherwise take the room beside the rock.
    const big = (x: number, z: number, s: number, a: number): Spot => { this.solid.push({ x, z, r: s * 1.1 }); return { x, z, y: 0, matrix: new THREE.Matrix4().compose(v(x, landHeight(x, z) - 0.15, z), new THREE.Quaternion().setFromAxisAngle(up, a), v(s, s, s)) }; };
    this.plant("all", ["rock_b"], [big(20.6, -9.4, 1.7, 0.4), big(29.5, -12.6, 0.8, 2), ...make(18, belt(20, 90, 1, 80), [0.4, 1.1], 1.2, 3, 1)], [[0, 3]], 0);
    this.plant("all", ["rock_a"], make(30, belt(-1, 70, 1, 80), [0.25, 0.7], 0.6, 0), [[0, 3]], 0);
    this.plant("all", ["rock_c"], Array.from({ length: 46 }, () => { const x = r() * 92; const z = streamAt(x) + (r() < 0.5 ? -1 : 1) * (2.2 + r() * 1.3); const s = 0.25 + r() * 0.4; return { x, z, y: 0, matrix: new THREE.Matrix4().compose(v(x, landHeight(x, z) - 0.05, z), new THREE.Quaternion().setFromAxisAngle(up, r() * 6), v(s, s, s)) }; }), [[0, 3]], 0);
    for (const [name, share, size] of [["tree_a", 0.4, [0.85, 1.25]], ["tree_b", 0.35, [0.85, 1.2]], ["tree_c", 0.25, [0.8, 1.2]]] as const)
      this.plant("trees", [`${name}_LOD0`, `${name}_LOD1`], make(Math.round(max.trees * share), belt(48, 330, 1.7, 300), [size[0], size[1]], 2.2, 5.2, 0.45), [[0, 1], [1, 3]]);
    this.plant("plants", ["bush"], make(Math.round(max.plants * 0.11), belt(30, 100, 1.1, 80), [0.6, 1.4], 0.9, 0), [[0, 2.5]]);
    this.plant("plants", ["fern"], make(Math.round(max.plants * 0.16), belt(34, 95, 1.1, 75), [0.7, 1.3], 0.4, 0), [[0, 1.5]], 0.03);
    this.plant("plants", ["grass"], make(Math.round(max.plants * 0.7), belt(24, 90, 1, 62), [0.7, 1.7], 0, 0), [[0, 1.5]], 0.09);
    this.plant("plants", ["flowers"], make(Math.round(max.plants * 0.03), belt(28, 80, 1, 50), [0.8, 1.3], 0.3, 0), [[0, 1.5]], 0.09);
  }

  // --- The ship and the story

  override settle(step: string) { this.settleAt(["exile", "storm", "land"].includes(step)); }
  private settleAt(sea: boolean) {
    this.atSea = sea;
    this.beaching = -1;
    this.voyage = setSail();
    this.last = { ...none };
    this.rolling = 0;
    this.dogSeconds = -1;
    this.dog.visible = false;
    this.moveShip(0);
  }
  /** One moment at the oar. `steer` is -1 for left and 1 for right. */
  override steer(steer: number, dt: number): "good" | "side" | "land" | null {
    const before = ridgeFor(this.voyage);
    const what = sail(this.voyage, steer, dt);
    if (what) {
      this.last = before;
      this.rolling = 1;
      const bow = this.boards.localToWorld(v(what === "side" ? 1.6 : 0, 1.4, what === "side" ? 1 : 6.4));
      this.sparks.burst(bow, what === "side" ? 130 : 80, c(0.75, 0.88, 0.95), 6, 6, 9, 1.4);
    }
    return sailed(this.voyage) ? "land" : what;
  }
  override helm() {
    const wave = nextWave(this.voyage);
    return { light: towardsShore(this.voyage) - this.voyage.heading, wave: wave === null ? null : wave - this.voyage.heading };
  }

  private moveShip(dt: number) {
    const s = this.ship;
    const t = this.sky.t.value as number;
    const calm = (x: number, z: number) => 0.06 + 0.94 * smooth(4, 70, -inland(x, z));
    if (this.atSea) {
      let { x, z, heading } = this.voyage;
      let share = 0;
      if (this.beaching >= 0) {
        this.beaching += dt;
        share = 1 - (1 - Math.min(1, this.beaching / 11)) ** 2.4;
        x = FROM + (ASHORE.x - FROM) * share;
        z = 12 + (ASHORE.z - 12) * share;
        heading = -0.07 * (1 - share);
      }
      const r = this.ridge(dt);
      const h = (px: number, pz: number) => seaHeight(px, pz, t, this.now.sea, r) * calm(px, pz);
      const [cx, cz] = [Math.cos(heading), Math.sin(heading)];
      const bow = h(x + cx * 5, z + cz * 5), stern = h(x - cx * 5, z - cz * 5), left = h(x + cz * 2, z - cx * 2), right = h(x - cz * 2, z + cx * 2);
      const mid = (bow + stern + left + right) / 4;
      const grounded = smooth(0.86, 1, share);
      s.position.set(x, mid * 0.9 + (ASHORE.y + 0.3) * grounded - 0.3, z);
      s.rotation.y = Math.PI / 2 - heading;
      const soft = this.still ? 0.4 : 1;
      this.boards.rotation.x += (-Math.atan2(bow - stern, 10) * soft * (1 - grounded) - this.boards.rotation.x) * Math.min(1, dt * 5 + (dt ? 0 : 1));
      this.boards.rotation.z += ((Math.atan2(left - right, 4) * 0.55 * soft - this.voyage.turn * 0.12) * (1 - grounded) + 0.05 * grounded - this.boards.rotation.z) * Math.min(1, dt * 4 + (dt ? 0 : 1));
    } else {
      s.position.set(ASHORE.x, ASHORE.y, ASHORE.z);
      s.rotation.y = Math.PI / 2;
      this.boards.rotation.set(-0.03, 0, 0.05);
    }
    const y = s.rotation.y;
    (this.sea.hull.value as THREE.Vector4).set(s.position.x, s.position.z, Math.sin(y), Math.cos(y));
    this.sail.scale.x = this.atSea ? 0.95 + 0.1 * Math.sin(t * 1.7) + this.now.gust * 0.05 : 0.7 + 0.03 * Math.sin(t);
  }
  /** The wave that just passed rolls on behind the ship while the next one is still far away. */
  private ridge(dt: number): Ridge {
    const next = this.beaching < 0 && this.now.rain > 0.3 ? ridgeFor(this.voyage) : none;
    if (this.rolling <= 0) return this.show(next);
    this.rolling -= dt * 0.7;
    this.last.x += this.last.dx * 11 * dt;
    this.last.z += this.last.dz * 11 * dt;
    return this.show(this.rolling > 0 && next.height < 0.3 ? { ...this.last, height: this.last.height * smooth(0, 1, this.rolling) } : next);
  }
  private show(r: Ridge) {
    (this.sea.ridge.value as THREE.Vector4).set(r.x, r.z, r.dx, r.dz);
    this.sea.crest.value = this.still ? r.height * 0.5 : r.height;
    return this.still ? { ...r, height: r.height * 0.5 } : r;
  }

  override event(name: string) {
    if (name === "beach") { this.atSea = true; this.beaching = 0; }
    if (name === "dog") { this.dogSeconds = 0; this.dog.visible = true; this.dog.position.set(DOG.x, landHeight(DOG.x, DOG.z), DOG.z); this.dog.rotation.y = -2.2; }
    if (name === "dog-runs") this.dogSeconds = Math.max(this.dogSeconds, 100);
    if (name === "water") for (const [x, z] of [[52.4, 1.5], [51.6, -0.2]]) this.sparks.burst(v(x, landHeight(x, z) + 2.2, z), 50, c(0.6, 0.85, 1), 0.8, 0.9, 5, 1);
  }

  override setQuality(q: Quality) {
    super.setQuality(q);
    this.water.geometry.dispose();
    this.water.geometry = Landing.sheet(this.preset.water, 760);
  }

  override update(seconds: number, dt: number, focus: THREE.Vector3, eye: THREE.Vector3) {
    this.clock += dt;
    if (dt > 0) this.apply(1 - Math.exp(-dt * 0.9));
    this.sky.t.value = seconds;
    this.sea.power.value = this.now.sea * (this.still ? 0.6 : 1);
    super.update(seconds, dt, focus, eye);
    this.water.position.set(Math.round(eye.x / 2) * 2, 0, Math.round(eye.z / 2) * 2);
    this.moveShip(dt);
    this.sparks.update(dt);
    this.rain.visible = this.now.rain > 0.05;
    (this.rain.material as THREE.ShaderMaterial).uniforms.much.value = this.now.rain;
    this.star.visible = this.atSea && this.now.rain > 0.1;
    (this.star.material as THREE.SpriteMaterial).opacity = this.now.rain * (0.8 + 0.2 * Math.sin(seconds * 2));
    if (this.fire.visible) {
      this.flame.intensity = 8 + 2 * Math.sin(seconds * 11) * Math.sin(seconds * 7.3);
      this.fire.children.forEach((f, i) => { if (f.name === "flame") f.scale.y = 1 + 0.22 * Math.sin(seconds * (9 + i * 2.3) + i); });
    }
    this.fly(seconds, dt);
  }

  private fly(t: number, dt: number) {
    for (const b of this.birds) {
      const [x, z, y, r, off] = b.at;
      const a = t * 0.42 + off;
      b.body.position.set(x + Math.cos(a) * r, landHeight(x, z) + y + Math.sin(a * 2.3), z + Math.sin(a) * r);
      b.body.rotation.y = -a;
      const flap = Math.sin(t * 9 + off * 5) * (0.25 + 0.4 * Math.max(0, Math.sin(t * 0.7 + off)));
      b.wings[0].rotation.x = flap;
      b.wings[1].rotation.x = -flap;
    }
    for (const [i, b] of this.butterflies.entries()) {
      const x = b.x + Math.sin(t * 0.7 + i) * 1.6, z = b.z + Math.cos(t * 0.5 + i * 2) * 1.6;
      b.body.position.set(x, landHeight(x, z) + 0.85 + 0.3 * Math.sin(t * 2.1 + i), z);
      b.body.rotation.y = t * 0.6 + i;
      const flap = Math.sin(t * 17 + i) * 0.9;
      b.wings[0].rotation.x = -flap;
      b.wings[1].rotation.x = flap;
      b.body.visible = this.now.power > 2.5;
    }
    if (this.dogSeconds < 0) return;
    this.dogSeconds += dt;
    const l = this.legs;
    const run = this.dogSeconds > 100;
    l.dog_tail.rotation.x = Math.sin(t * 12) * 0.5;
    if (run) {
      const s = this.dogSeconds - 100;
      const x = DOG.x + s * 4.3, z = DOG.z + s * 2.1;
      this.dog.position.set(x, landHeight(x, z) + 0.05 * Math.abs(Math.sin(s * 11)), z);
      this.dog.rotation.y = Math.min(1.1, -2.2 + s * 8);
      const swing = Math.sin(s * 13) * 0.75;
      l.dog_fl.rotation.z = l.dog_br.rotation.z = swing;
      l.dog_fr.rotation.z = l.dog_bl.rotation.z = -swing;
      l.dog_head.rotation.z = 0.1;
      if (s > 9) this.dog.visible = false;
    } else {
      for (const k of ["dog_fl", "dog_fr", "dog_bl", "dog_br"]) l[k].rotation.z = 0;
      l.dog_head.rotation.z = 0.12 * Math.sin(t * 1.9);
      l.dog_head.rotation.y = 0.25 * Math.sin(t * 0.9);
    }
  }
}
