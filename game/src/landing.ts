import * as THREE from "three";
import { coast, inland, inStream, landHeight, smooth, streamAt, streamLevel, tooDeep } from "./ground";
import { c, Open, v } from "./open";
import type { Spot } from "./outdoors";
import type { Assets } from "./region";
import { noise, skyColour } from "./sky";
import { glow } from "./sparks";
import { presets, type MissionFile, type Quality } from "./types";
import { nextWave, none, ridgeFor, sail, sailed, seaHeight, seaShader, setSail, towardsShore, type Ridge, type Voyage } from "./waves";

const FIRE = 4.2; // From the shelter to the fire, in metres.
const ASHORE = { x: -3.6, z: 4, y: 0.25 };
const FROM = -120;
const DOG = { x: 53, z: 18 };
const oldTree = { x: 57.6, z: 1 };

/** The sea, the storm and the invented shore of the first mission. */
export class Landing extends Open {
  readonly height = landHeight;
  readonly collider: THREE.Mesh;
  readonly cameraDistance = 4.2;
  override readonly edge = 84;
  override deep(x: number, z: number) { return tooDeep(x, z); }
  override readonly ship = new THREE.Group();
  /** Tilts with the waves. People on board belong to it. */
  override readonly boards = new THREE.Group();
  voyage: Voyage = setSail();

  private readonly sea;
  private readonly ocean: THREE.Mesh;
  private readonly rain: THREE.LineSegments;
  private readonly star = glow(new THREE.Color(1, 0.72, 0.32), 60, false);
  private readonly sail = new THREE.Group();
  private readonly parts = new Map<string, THREE.Object3D>();
  private readonly campSite = new THREE.Group();
  private readonly fire: THREE.Group;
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
    super(renderer, a, "clear");
    this.sea = { ...this.water, power: { value: 1 }, ridge: { value: new THREE.Vector4(0, 0, 1, 0) }, crest: { value: 0 }, hull: { value: new THREE.Vector4(0, 0, 1, 0) } };
    const { scene } = this;
    this.ocean = this.makeWater();
    this.rain = this.makeRain();
    scene.add(this.land(), this.ocean, this.river(-3, 96, streamAt, streamLevel), this.rain, this.star, this.ship, this.campSite);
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

    this.stand("old_tree", oldTree.x, oldTree.z, 0, 1, 1.7);
    this.stand("driftwood", 8, 17);

    const box = new THREE.BoxGeometry(14, 4, 3.4).translate(ASHORE.x, 1, ASHORE.z);
    this.collider = new THREE.Mesh(box, new THREE.MeshBasicMaterial());
    this.collider.updateMatrixWorld();

    this.put(m.things);
    this.fire = this.tent();
    this.animals();
    this.plants(m);
    this.settleAt(false);
  }

  override deck(z: number) { return z < -4.25 ? 0.96 : 0.62; }

  // --- Weather and sea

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
  private land() {
    const sand = c(0.66, 0.43, 0.19), wet = c(0.33, 0.20, 0.10), earth = c(0.43, 0.085, 0.022), grass = c(0.13, 0.25, 0.03), dark = c(0.05, 0.13, 0.025), bed = c(0.30, 0.24, 0.15);
    return this.ground(30, 420, (x, z, patch, k) => {
      const d = inland(x, z);
      k.copy(sand).lerp(earth, smooth(8, 19, d + patch * 6)).lerp(grass, smooth(32, 47, d + patch * 17)).lerp(dark, smooth(70, 110, d) * 0.8);
      k.lerp(grass, (1 - smooth(3, 8, inStream(x, z))) * smooth(10, 24, d) * 0.85).lerp(bed, 1 - smooth(1.6, 2.6, inStream(x, z) + (d < 0 ? 9 : 0)));
      k.lerp(wet, 1 - smooth(-0.5, 5, d + Math.sin(z * 0.4) * 0.7));
    });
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
    const fire = this.bonfire(0, 0);
    this.solid.pop(); // The camp has its own, which moves with it.
    fire.position.set(0, 0, FIRE);
    fire.visible = false;
    this.campSite.add(fire);
    const pot = new THREE.Group();
    pot.add(kit.getObjectByName("pot")!.clone());
    pot.position.set(-2.3, 0, 1.6);
    pot.name = "pot";
    this.campSite.add(pot);
    return fire;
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
    // Most of the birds circle over the stream, and that is the hint in the story.
    this.flock(Array.from({ length: 9 }, (_, i) => (i < 6 ? [32 + (i % 3) * 3, -23 + (i % 2) * 3, 4.5 + i * 1.05, 5 + i * 0.7, i * 1.1] : [-8 - i, 6 + i * 3, 9 + i, 14, i * 2])));
    this.flutter(Array.from({ length: 7 }, (_, i) => [30 + ((i * 37) % 26), -12 + ((i * 53) % 30)]));
    const d = new THREE.Group();
    d.rotation.y = -Math.PI / 2; // The kit's models look along +x.
    for (const n of ["dog_body", "dog_head", "dog_tail", "dog_fl", "dog_fr", "dog_bl", "dog_br"]) d.add((this.legs[n] = this.model(n).clone()));
    this.dog.add(d);
    this.dog.traverse((o) => { o.castShadow = true; });
    this.dog.visible = false;
    this.scene.add(this.dog);
  }

  // --- Plants

  private plants(mission: MissionFile) {
    const points = [...mission.things.map((t) => ({ x: t.x, z: t.z, room: t.id.startsWith("camp") ? 7 : 1.6 })), { x: 50, z: 1.5, room: 9 }, { x: oldTree.x, z: oldTree.z, room: 5 }, { x: 47, z: 15, room: 5 }, { x: 22, z: 3, room: 4 }];
    const clear = (x: number, z: number, room: number) =>
      inStream(x, z) > 2.6 + room && points.every((p) => Math.hypot(p.x - x, p.z - z) > p.room + room) &&
      Math.abs((z - 14) - (x - 46) * 0.52) > (x > 44 && x < 84 && room > 0.5 ? 2.6 + room * 0.5 : 0) && !(x < 17 && z > -4 && z < 12);
    const { r, taken, make } = this.sower(2207, clear);
    const belt = (from: number, to: number, power: number, half: number) => (): [number, number] => { const z = (r() * 2 - 1) * half; return [from + (to - from) * r() ** power + coast(z), z]; };
    // Shade for the tired men, always in the same places.
    const shade: Spot[] = [[25.5, 8.6, 1.05, 2.4], [28.4, 2.2, 1.15, 0.4], [23.6, -2.6, 0.95, 4.2]].map(([x, z, s, a]) => { this.solid.push({ x, z, r: 0.3 }); return { x, z, y: landHeight(x, z), matrix: new THREE.Matrix4().compose(v(x, landHeight(x, z) - 0.05, z), new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), a), v(s, s, s)) }; });
    taken.push(...shade);
    const max = presets.high;
    this.plant("all", ["palm_a_LOD0", "palm_a_LOD1"], [...shade, ...make(46, belt(13, 58, 1.4, 120), [0.8, 1.25], 1.4, 5.5, 0.3, 0.1)], [[0, 2], [2, 3]]);
    this.plant("all", ["palm_b_LOD0", "palm_b_LOD1"], make(34, belt(11, 50, 1.3, 120), [0.8, 1.2], 1.4, 5, 0.3, 0.1), [[0, 2], [2, 3]]);
    // Before the trees, which would otherwise take the room beside the rock.
    const big = (x: number, z: number, s: number, a: number): Spot => { this.solid.push({ x, z, r: s * 1.1 }); return { x, z, y: 0, matrix: new THREE.Matrix4().compose(v(x, landHeight(x, z) - 0.15, z), new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), a), v(s, s, s)) }; };
    this.plant("all", ["rock_b"], [big(20.6, -9.4, 1.7, 0.4), big(29.5, -12.6, 0.8, 2), ...make(18, belt(20, 90, 1, 80), [0.4, 1.1], 1.2, 3, 1)], [[0, 3]], 0);
    this.plant("all", ["rock_a"], make(30, belt(-1, 70, 1, 80), [0.25, 0.7], 0.6, 0), [[0, 3]], 0);
    this.plant("all", ["rock_c"], Array.from({ length: 46 }, () => { const x = r() * 92; const z = streamAt(x) + (r() < 0.5 ? -1 : 1) * (2.2 + r() * 1.3); const s = 0.25 + r() * 0.4; return { x, z, y: 0, matrix: new THREE.Matrix4().compose(v(x, landHeight(x, z) - 0.05, z), new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), r() * 6), v(s, s, s)) }; }), [[0, 3]], 0);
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
    this.ocean.geometry.dispose();
    this.ocean.geometry = Landing.sheet(this.preset.water, 760);
  }

  override update(seconds: number, dt: number, focus: THREE.Vector3, eye: THREE.Vector3) {
    this.clock += dt;
    this.sea.power.value = this.now.sea * (this.still ? 0.6 : 1);
    super.update(seconds, dt, focus, eye);
    this.ocean.position.set(Math.round(eye.x / 2) * 2, 0, Math.round(eye.z / 2) * 2);
    this.moveShip(dt);
    this.rain.visible = this.now.rain > 0.05;
    (this.rain.material as THREE.ShaderMaterial).uniforms.much.value = this.now.rain;
    this.star.visible = this.atSea && this.now.rain > 0.1;
    (this.star.material as THREE.SpriteMaterial).opacity = this.now.rain * (0.8 + 0.2 * Math.sin(seconds * 2));
    this.pet(seconds, dt);
  }

  private pet(t: number, dt: number) {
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
