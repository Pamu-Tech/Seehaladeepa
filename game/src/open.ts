import * as THREE from "three";
import { Flames } from "./flames";
import { Outdoors, random, useHeightFog, type Spot } from "./outdoors";
import type { Assets } from "./region";
import { makeSky, skyColour } from "./sky";
import { Sparks } from "./sparks";
import type { Mood } from "./types";

export const c = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const UP = v(0, 1, 0);
export type Light = { sun: THREE.Vector3; ray: THREE.Color; power: number; haze: THREE.Color; top: THREE.Color; glow: THREE.Color; cloud: THREE.Color; cover: number; from: THREE.Color; below: THREE.Color; soft: number; fog: number; deep: THREE.Color; shallow: THREE.Color; sea: number; gust: number; rain: number; /** Light from the sky's picture. */ around: number };
/** The light of each part of the story. The sea lies in the west, so the evening sun stands over it. */
const lights: Partial<Record<Mood, Light>> = {
  voyage: { sun: v(-0.45, 0.5, 0.6).normalize(), ray: c(1, 0.86, 0.66), power: 3.1, haze: c(0.42, 0.66, 0.86), top: c(0.05, 0.22, 0.58), glow: c(1, 0.75, 0.45), cloud: c(0.95, 0.94, 0.95), cover: 0.35, from: c(0.62, 0.8, 1), below: c(0.32, 0.42, 0.45), soft: 1.0, fog: 0.0048, deep: c(0.008, 0.10, 0.2), shallow: c(0.05, 0.42, 0.46), sea: 1, gust: 1, rain: 0, around: 0.35 },
  storm: { sun: v(0.75, 0.32, -0.3).normalize(), ray: c(0.72, 0.82, 1), power: 1.5, haze: c(0.25, 0.32, 0.4), top: c(0.07, 0.11, 0.17), glow: c(0.55, 0.5, 0.4), cloud: c(0.17, 0.21, 0.27), cover: 1, from: c(0.5, 0.62, 0.78), below: c(0.18, 0.25, 0.3), soft: 1.7, fog: 0.0042, deep: c(0.012, 0.062, 0.095), shallow: c(0.05, 0.24, 0.28), sea: 2.1, gust: 3, rain: 1, around: 0.35 },
  clear: { sun: v(0.5, 0.62, 0.55).normalize(), ray: c(1, 0.86, 0.62), power: 3.0, haze: c(0.50, 0.70, 0.80), top: c(0.05, 0.27, 0.64), glow: c(1, 0.8, 0.5), cloud: c(1, 0.98, 0.94), cover: 0.25, from: c(0.72, 0.86, 1), below: c(0.42, 0.3, 0.17), soft: 0.75, fog: 0.0022, deep: c(0.01, 0.15, 0.27), shallow: c(0.08, 0.56, 0.55), sea: 0.7, gust: 1, rain: 0, around: 0.35 },
  evening: { sun: v(-0.86, 0.32, 0.38).normalize(), ray: c(1, 0.6, 0.3), power: 3.9, haze: c(0.98, 0.6, 0.34), top: c(0.2, 0.25, 0.48), glow: c(1, 0.5, 0.18), cloud: c(1, 0.66, 0.5), cover: 0.35, from: c(0.74, 0.66, 0.86), below: c(0.46, 0.3, 0.2), soft: 1.25, fog: 0.0034, deep: c(0.03, 0.1, 0.2), shallow: c(0.2, 0.36, 0.38), sea: 0.6, gust: 0.8, rain: 0, around: 0.35 },
  dusk: { sun: v(-0.9, 0.2, 0.3).normalize(), ray: c(0.9, 0.46, 0.4), power: 1.7, haze: c(0.42, 0.3, 0.42), top: c(0.045, 0.06, 0.2), glow: c(0.9, 0.35, 0.25), cloud: c(0.42, 0.26, 0.36), cover: 0.4, from: c(0.42, 0.45, 0.85), below: c(0.2, 0.17, 0.2), soft: 1.45, fog: 0.005, deep: c(0.015, 0.04, 0.11), shallow: c(0.08, 0.16, 0.24), sea: 0.5, gust: 0.7, rain: 0, around: 0.35 },
  morning: { sun: v(0.72, 0.42, -0.36).normalize(), ray: c(1, 0.84, 0.62), power: 3.0, haze: c(0.80, 0.80, 0.70), top: c(0.18, 0.42, 0.68), glow: c(1, 0.78, 0.45), cloud: c(1, 0.95, 0.88), cover: 0.4, from: c(0.72, 0.84, 0.95), below: c(0.40, 0.36, 0.22), soft: 1.2, fog: 0.011, deep: c(0.02, 0.10, 0.10), shallow: c(0.10, 0.30, 0.24), sea: 0.4, gust: 0.6, rain: 0, around: 0.35 },
  night: { sun: v(-0.4, 0.62, -0.5).normalize(), ray: c(0.52, 0.66, 1), power: 1.0, haze: c(0.045, 0.075, 0.15), top: c(0.012, 0.02, 0.07), glow: c(0.32, 0.42, 0.65), cloud: c(0.09, 0.11, 0.19), cover: 0.35, from: c(0.32, 0.45, 0.85), below: c(0.07, 0.09, 0.14), soft: 1.35, fog: 0.012, deep: c(0.006, 0.02, 0.05), shallow: c(0.02, 0.06, 0.10), sea: 0.4, gust: 0.6, rain: 0, around: 0.10 },
  feast: { sun: v(-0.4, 0.62, -0.5).normalize(), ray: c(0.62, 0.62, 0.95), power: 0.9, haze: c(0.11, 0.075, 0.12), top: c(0.016, 0.02, 0.07), glow: c(0.5, 0.36, 0.42), cloud: c(0.16, 0.11, 0.17), cover: 0.4, from: c(0.46, 0.44, 0.78), below: c(0.20, 0.10, 0.06), soft: 1.4, fog: 0.010, deep: c(0.006, 0.02, 0.05), shallow: c(0.02, 0.06, 0.10), sea: 0.4, gust: 0.8, rain: 0, around: 0.12 },
  dawn: { sun: v(0.86, 0.16, -0.3).normalize(), ray: c(1, 0.62, 0.42), power: 1.5, haze: c(0.46, 0.40, 0.46), top: c(0.12, 0.17, 0.34), glow: c(0.95, 0.5, 0.3), cloud: c(0.55, 0.42, 0.46), cover: 0.65, from: c(0.56, 0.58, 0.82), below: c(0.22, 0.18, 0.18), soft: 1.3, fog: 0.013, deep: c(0.02, 0.05, 0.10), shallow: c(0.08, 0.14, 0.18), sea: 0.4, gust: 0.4, rain: 0, around: 0.22 },
  cave: { sun: v(0, 1, 0), ray: c(0.5, 0.6, 0.8), power: 0, haze: c(0.014, 0.018, 0.024), top: c(0, 0, 0), glow: c(0, 0, 0), cloud: c(0, 0, 0), cover: 0, from: c(0.50, 0.62, 0.78), below: c(0.42, 0.34, 0.28), soft: 1.25, fog: 0.022, deep: c(0, 0.02, 0.03), shallow: c(0.02, 0.06, 0.08), sea: 0, gust: 0, rain: 0, around: 0.02 },
  golden: { sun: v(-0.88, 0.26, 0.36).normalize(), ray: c(1, 0.64, 0.34), power: 3.7, haze: c(1, 0.68, 0.42), top: c(0.24, 0.30, 0.52), glow: c(1, 0.55, 0.22), cloud: c(1, 0.72, 0.56), cover: 0.3, from: c(0.80, 0.70, 0.86), below: c(0.48, 0.32, 0.2), soft: 1.3, fog: 0.0042, deep: c(0.03, 0.1, 0.2), shallow: c(0.2, 0.36, 0.38), sea: 0.5, gust: 0.7, rain: 0, around: 0.35 },
};
const copy = (l: Light): Light => Object.fromEntries(Object.entries(l).map(([k, x]) => [k, typeof x === "number" ? x : x.clone()])) as Light;

/** What the story's places in the open share: light that changes with the story, painted ground, water, fires and small animals. */
export abstract class Open extends Outdoors {
  readonly sparks = new Sparks(0.34);
  readonly flames: Flames;
  protected readonly now: Light;
  private aim: Light;
  protected readonly sky;
  /** Shared by the sea, streams and ponds. */
  protected readonly water;
  private readonly hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  private readonly birds: { body: THREE.Object3D; wings: THREE.Object3D[]; at: [number, number, number, number, number] }[] = [];
  private readonly butterflies: { body: THREE.Group; wings: THREE.Object3D[]; x: number; z: number }[] = [];
  private fireflies: THREE.Points | null = null;
  private readonly flat: THREE.Mesh[] = [];

  constructor(renderer: THREE.WebGLRenderer, a: Assets, first: Mood) {
    const towards = lights[first]!.sun.clone();
    super(a, new THREE.DirectionalLight(0xffffff, 1), towards);
    useHeightFog();
    this.now = copy(lights[first]!);
    this.aim = lights[first]!;
    this.sky = { sun: { value: towards }, haze: { value: this.now.haze }, top: { value: this.now.top }, glow: { value: this.now.glow }, cover: { value: 0 }, cloud: { value: this.now.cloud }, t: { value: 0 } };
    this.water = { ...this.sky, deep: { value: this.now.deep }, shallow: { value: this.now.shallow }, dense: { value: 0.002 } };
    this.scene.fog = new THREE.FogExp2(0xffffff, 0.003);
    const dome = makeSky(this.sky);
    this.apply(1);
    // The probe is always taken in daylight. The moods only change how strong it is.
    const real = { haze: this.now.haze.clone(), top: this.now.top.clone(), glow: this.now.glow.clone(), cloud: this.now.cloud.clone() };
    const day = lights.clear!;
    for (const k of ["haze", "top", "glow", "cloud"] as const) this.now[k].copy(day[k]);
    this.light(renderer, dome.clone(), 0x6a5a40, -4, 0.35);
    for (const k of ["haze", "top", "glow", "cloud"] as const) this.now[k].copy(real[k]);
    this.scene.environmentIntensity = this.now.around;
    this.flames = new Flames(this.scene);
    this.scene.add(dome, this.hemi, this.sparks.points);
  }

  // --- Light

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
    this.scene.environmentIntensity = l.around;
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(l.haze);
    fog.density = l.fog;
    this.sky.cover.value = l.cover;
    this.water.dense.value = l.fog;
    this.gust.value = l.gust;
  }

  // --- Ground and water

  /** Fine near the middle and coarse far away. */
  protected static sheet(n: number, size: number) {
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
  /** The land. `paint` sets the colour at a point; `patch` runs from 0 to 1 in soft spots. */
  protected ground(middle: number, size: number, paint: (x: number, z: number, patch: number, out: THREE.Color) => void, n = 140) {
    const g = Open.sheet(n, size);
    const p = g.attributes.position as THREE.BufferAttribute;
    const tint = new Float32Array(p.count * 3);
    const k = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + middle, z = p.getZ(i);
      p.setXYZ(i, x, this.height(x, z), z);
      const patch = 0.5 + 0.5 * Math.sin(x * 0.23 + Math.sin(z * 0.19) * 2) * Math.sin(z * 0.27);
      paint(x, z, patch, k);
      k.multiplyScalar(0.92 + 0.16 * patch);
      tint.set([k.r, k.g, k.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(tint, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, rough(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
    mesh.receiveShadow = true;
    return mesh;
  }
  /** Quiet water, for ponds and rivers. `flow` lets white lines run along x. */
  protected calm(g: THREE.BufferGeometry, flow = 0, tint = c(1, 1, 1)) {
    const m = new THREE.ShaderMaterial({
      uniforms: { ...this.water, flow: { value: flow }, tint: { value: tint } },
      vertexShader: "varying vec3 p; void main(){ p = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }",
      fragmentShader: `${skyColour} uniform float t, dense, flow; uniform vec3 shallow, tint; varying vec3 p;
        void main(){ vec3 e = p - cameraPosition; float far = length(e); e /= far;
          float s = 0.03 + 0.07 * flow;
          vec3 up = normalize(vec3(sin(p.x * 3.1 + t * (1.0 + 2.0 * flow) + sin(p.z * 4.0)) * s, 1.0, sin(p.z * 5.0 + sin(p.x * 2.0 + t * 1.6)) * s));
          vec3 r = reflect(e, up); r.y = abs(r.y);
          vec3 col = mix(shallow * tint * 0.75, skyColour(r), 0.12 + 0.6 * pow(1.0 - max(dot(-e, up), 0.0), 3.0));
          float line = sin(p.z * 5.5 + sin(p.x * 0.9 + t * 2.2) * 1.3) * sin(p.x * 1.1 + t * 3.0 + p.z);
          col = mix(col, skyColour(vec3(0.0, 0.25, 0.0)) * 0.6 + vec3(0.3) * dot(haze, vec3(0.33)) * 1.4, smoothstep(0.72, 0.98, line) * 0.55 * flow);
          col = mix(col, skyColour(normalize(vec3(e.x, 0.0, e.z))), 1.0 - exp(-far * far * dense * dense));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    return new THREE.Mesh(g, m);
  }
  /** A river that follows `at`, 6 metres wide. */
  protected river(from: number, to: number, at: (x: number) => number, level: (x: number) => number, half = 3) {
    const rows: number[] = [];
    const index: number[] = [];
    let n = 0;
    for (let x = from; x <= to; x += 1.5) {
      const z = at(x), y = level(x);
      rows.push(x, y, z - half, x, y, z + half);
      if (n) index.push(n * 2 - 2, n * 2 - 1, n * 2, n * 2, n * 2 - 1, n * 2 + 1);
      n++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(rows, 3));
    g.setIndex(index);
    return this.calm(g, 1);
  }

  // --- Things that stand in the place

  /** Sets a model on the ground. `solid` is the radius that stops the player. */
  protected stand(name: string, x: number, z: number, degrees = 0, size = 1, solid = 0, lift = 0) {
    const g = new THREE.Group();
    g.add(this.model(name).clone());
    g.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    g.position.set(x, this.height(x, z) + lift, z);
    g.rotation.y = THREE.MathUtils.degToRad(degrees);
    g.scale.setScalar(size);
    this.scene.add(g);
    if (solid) this.solid.push({ x, z, r: solid });
    return g;
  }
  /** Stones and wood with a living fire. The model comes from the camp's kit. */
  protected bonfire(x: number, z: number, size = 1, power = 9) {
    const g = this.stand("fireplace", x, z, 0, size, 0.5 * size);
    const hot = new THREE.MeshBasicMaterial({ color: c(3, 1.3, 0.3), transparent: true, opacity: 0.9 });
    for (const [px, pz, s] of [[0, 0, 1], [0.09, 0.05, 0.65], [-0.07, 0.07, 0.55]]) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.13 * s, 0.62 * s, 7), hot);
      f.position.set(px, 0.12 + 0.31 * s, pz);
      g.add(f);
      this.flat.push(f);
    }
    const at = new THREE.Group();
    at.position.y = 0.8;
    g.add(at);
    this.flames.add(at, 2.6, power);
    return g;
  }

  /** Finds free places for plants. `clear` says where nothing may grow, `apart` is the room between two of them. */
  protected sower(seed: number, clear: (x: number, z: number, room: number) => boolean) {
    const r = random(seed);
    const taken: Spot[] = [];
    const make = (count: number, place: () => [number, number], size: [number, number], room: number, apart: number, solid = 0, lean = 0) => {
      const out: Spot[] = [];
      for (let tries = 0; out.length < count && tries < count * 40; tries++) {
        const [x, z] = place();
        if (!clear(x, z, room) || (apart && taken.some((t) => Math.hypot(t.x - x, t.z - z) < apart))) continue;
        const s = size[0] + r() * (size[1] - size[0]);
        const y = this.height(x, z) - 0.06;
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * lean, r() * Math.PI * 2, (r() - 0.5) * lean));
        const spot = { x, y, z, matrix: new THREE.Matrix4().compose(v(x, y, z), q, v(s, s * (0.9 + r() * 0.25), s)) };
        out.push(spot);
        if (apart) taken.push(spot);
        if (solid && Math.hypot(x, z) < this.edge + 8) this.solid.push({ x, z, r: solid * s });
      }
      return out;
    };
    /** One plant in a chosen place. */
    const one = (x: number, z: number, s: number, turn: number, solid = 0): Spot => {
      if (solid) this.solid.push({ x, z, r: solid * s });
      const y = this.height(x, z) - 0.06;
      const spot = { x, z, y, matrix: new THREE.Matrix4().compose(v(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, turn), v(s, s, s)) };
      taken.push(spot);
      return spot;
    };
    return { r, taken, make, one };
  }

  // --- Small animals

  private part(n: string) { return this.model(n).clone(); }
  // The kit's models look along +x. In the engine things look along +z.
  private holder() { const g = new THREE.Group(); g.rotation.y = -Math.PI / 2; return g; }
  /** Each entry is a circle: x, z, height, radius, and where on it the bird starts. */
  protected flock(circles: [number, number, number, number, number][]) {
    for (const at of circles) {
      const body = new THREE.Group();
      const h = this.holder();
      const wings = [this.part("bird_l"), this.part("bird_r")];
      h.add(this.part("bird_body"), ...wings);
      body.add(h);
      body.scale.setScalar(1.25);
      this.scene.add(body);
      this.birds.push({ body, wings, at });
    }
  }
  protected flutter(places: [number, number][]) {
    for (const [x, z] of places) {
      const body = new THREE.Group();
      const wings = [this.part("butterfly_l"), this.part("butterfly_r")];
      body.add(...wings);
      body.scale.setScalar(1.7);
      this.scene.add(body);
      this.butterflies.push({ body, wings, x, z });
    }
  }
  /** Little lights in the dark, drawn all at once. They move in the shader. */
  protected glowFlies(count: number, place: () => [number, number]) {
    const at = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { const [x, z] = place(); at.set([x, this.height(x, z) + 0.5 + Math.random() * 1.6, z], i * 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(at, 3));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.sky.t },
      vertexShader: `uniform float t; varying float a; void main(){ vec3 p = position; float s = p.x * 7.1 + p.z * 3.7;
        p += vec3(sin(t * 0.6 + s), 0.4 * sin(t * 0.9 + s * 2.0), cos(t * 0.5 + s * 1.3)) * 0.9; a = smoothstep(0.1, 0.9, sin(t * 1.4 + s * 5.0));
        vec4 q = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * q; gl_PointSize = clamp(90.0 / -q.z, 2.0, 22.0); }`,
      fragmentShader: "varying float a; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.85, 1.0, 0.35) * a * pow(max(0.0, 1.0 - d), 2.0), 1.0); }",
    });
    this.fireflies = new THREE.Points(g, m);
    this.fireflies.frustumCulled = false;
    this.scene.add(this.fireflies);
  }

  override update(seconds: number, dt: number, focus: THREE.Vector3, eye: THREE.Vector3) {
    if (dt > 0) this.apply(1 - Math.exp(-dt * 0.9));
    this.sky.t.value = seconds;
    super.update(seconds, dt, focus, eye);
    this.sparks.update(dt);
    this.flames.update(seconds, focus);
    this.flat.forEach((f, i) => { f.scale.y = 1 + 0.22 * Math.sin(seconds * (9 + (i % 3) * 2.3) + i); });
    const dark = this.now.power < 1.3;
    if (this.fireflies) this.fireflies.visible = dark && this.now.power > 0.1;
    const t = seconds;
    for (const b of this.birds) {
      const [x, z, y, r, off] = b.at;
      const a = t * 0.42 + off;
      b.body.visible = !dark;
      b.body.position.set(x + Math.cos(a) * r, Math.max(0, this.height(x, z)) + y + Math.sin(a * 2.3), z + Math.sin(a) * r);
      b.body.rotation.y = -a;
      const flap = Math.sin(t * 9 + off * 5) * (0.25 + 0.4 * Math.max(0, Math.sin(t * 0.7 + off)));
      b.wings[0].rotation.x = flap;
      b.wings[1].rotation.x = -flap;
    }
    for (const [i, b] of this.butterflies.entries()) {
      const x = b.x + Math.sin(t * 0.7 + i) * 1.6, z = b.z + Math.cos(t * 0.5 + i * 2) * 1.6;
      b.body.position.set(x, this.height(x, z) + 0.85 + 0.3 * Math.sin(t * 2.1 + i), z);
      b.body.rotation.y = t * 0.6 + i;
      const flap = Math.sin(t * 17 + i) * 0.9;
      b.wings[0].rotation.x = -flap;
      b.wings[1].rotation.x = flap;
      b.body.visible = this.now.power > 2.5;
    }
  }
}

/** Small uneven spots, so that ground and rock do not look like plastic. */
export function rough<M extends THREE.Material>(m: M): M {
  m.onBeforeCompile = (s) => {
    s.vertexShader = "varying vec3 vAt;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vAt = position;");
    s.fragmentShader = `varying vec3 vAt;
      float hash2(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
      float spot(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
      ` + s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n vec2 vq = vAt.xz + vAt.y * vec2(0.83, 0.61); diffuseColor.rgb *= 0.80 + 0.22 * spot(vq * 0.9) + 0.18 * spot(vq * 5.3);");
  };
  m.customProgramCacheKey = () => "rough";
  return m;
}
