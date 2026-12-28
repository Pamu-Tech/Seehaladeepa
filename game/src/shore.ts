import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Outdoors, random, useHeightFog, type Spot } from "./outdoors";
import type { Assets } from "./region";
import { hall, inLagoon, inland, inPond, pond, ship, shoreHeight, tooDeep } from "./shoreline";
import { presets, type MissionFile } from "./types";

const HAZE = new THREE.Color(0xc8a078);
const TOP = new THREE.Color(0.17, 0.25, 0.36);
const GLOW = new THREE.Color(1, 0.5, 0.2);
const SUN = new THREE.Vector3(-0.9, 0.27, 0.34).normalize(); // Low in the west, over the sea.

/** An invented shore at dusk. The real landing place is unknown. */
export class Shore extends Outdoors {
  readonly height = shoreHeight;
  readonly collider: THREE.Mesh;
  readonly cameraDistance = 4;
  override readonly edge = 66;
  override deep(x: number, z: number) { return tooDeep(x, z); }
  private readonly time = { value: 0 };

  constructor(renderer: THREE.WebGLRenderer, a: Assets, mission: MissionFile) {
    super(a, new THREE.DirectionalLight(0xffb072, 3.5), SUN);
    useHeightFog();
    const { scene } = this;
    scene.fog = new THREE.FogExp2(HAZE, 0.0048);
    const sky = this.sky(HAZE, TOP, GLOW);
    this.light(renderer, sky.clone(), 0x4a3a28, -4, 1.0);
    scene.add(sky, this.ground(), ...this.water());

    // The two things that never move. Their collision shapes are plain boxes.
    this.stand("shore_ship", ship.x, ship.z, 0.12, -0.12);
    this.stand("shore_hall", hall.x, hall.z, 0, 0);
    const boxes = [new THREE.BoxGeometry(8.6, 3, 2.3).translate(ship.x, 1.2, ship.z)];
    const y = shoreHeight(hall.x, hall.z);
    for (const x of [-2.3, 2.3]) for (const z of [-1.8, 1.8]) boxes.push(new THREE.BoxGeometry(0.2, 2.6, 0.2).translate(hall.x + x, y + 1.3, hall.z + z));
    boxes.push(new THREE.BoxGeometry(1.5, 1.2, 0.75).translate(hall.x, y + 0.5, hall.z), new THREE.BoxGeometry(6.6, 0.3, 5.4).translate(hall.x, y + 2.6, hall.z));
    this.collider = new THREE.Mesh(mergeGeometries(boxes), new THREE.MeshBasicMaterial());
    this.collider.updateMatrixWorld();

    this.props(mission, a.models.shore);
    this.mark(mission);
    this.plants(mission);
  }

  private stand(name: string, x: number, z: number, lift: number, lean: number) {
    const o = new THREE.Group(); // The packed models carry an offset of their own.
    o.add(this.a.models.shore.scene.getObjectByName(name)!.clone());
    o.position.set(x, shoreHeight(x, z) + lift, z);
    o.rotation.x += lean;
    o.traverse((m) => { m.castShadow = m.receiveShadow = true; });
    this.scene.add(o);
  }

  /** The lamp on the beach. */
  protected override glow(x: number, z: number) {
    const y = this.height(x, z);
    const lamp = new THREE.PointLight(0xff9a48, 9, 11, 1.7);
    lamp.position.set(x, y + 1.05, z);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.15, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.8) }));
    flame.position.set(x, y + 0.82, z);
    return [lamp, flame];
  }

  /** One surface, fine where people walk and coarse far away. */
  private ground() {
    const n = 150;
    const line = Array.from({ length: n + 1 }, (_, i) => { const u = (i / n) * 2 - 1; return (u * 0.13 + u ** 3 * 0.87) * 460; });
    const pos: number[] = [];
    const tint: number[] = [];
    const uv: number[] = [];
    const sand = new THREE.Color(3.3, 2.75, 1.75);
    const wet = new THREE.Color(1.5, 1.2, 0.8);
    const earth = new THREE.Color(2.3, 1.38, 0.66); // The reddish soil that both chronicles speak of. Its shade is a guess.
    const grass = new THREE.Color(0.95, 1.05, 0.38);
    const c = new THREE.Color();
    for (const dz of line)
      for (const dx of line) {
        const x = dx + 24;
        const y = shoreHeight(x, dz);
        const d = inland(x, dz);
        pos.push(x, y, dz);
        uv.push(x / 2.4, dz / 2.4);
        const patch = 0.5 + 0.5 * Math.sin(x * 0.21 + Math.sin(dz * 0.17) * 2) * Math.sin(dz * 0.24);
        c.copy(sand).lerp(earth, THREE.MathUtils.smoothstep(d + patch * 7, 11, 26)).lerp(grass, THREE.MathUtils.smoothstep(d + patch * 16, 34, 62) * 0.85);
        c.lerp(wet, 1 - THREE.MathUtils.smoothstep(y, 0.02, 0.24));
        tint.push(c.r, c.g, c.b);
      }
    const index: number[] = [];
    for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) { const i = r * (n + 1) + q; index.push(i, i + n + 1, i + 1, i + 1, i + n + 1, i + n + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ map: this.a.textures["ground_color.webp"], normalMap: this.a.textures["ground_normal.webp"], normalScale: new THREE.Vector2(0.45, 0.45), vertexColors: true, roughness: 1 });
    // The texture is of a forest floor, so on the sand only its brightness is used, and softly.
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n float grain = dot( diffuseColor.rgb, vec3( 0.333 ) ) * ( 0.75 + 3.0 * texture2D( map, vMapUv * 0.137 ).g );\n diffuseColor.rgb = vec3( mix( 0.17, grain, 0.5 ) );");
    };
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    return mesh;
  }

  /** The sea and the lagoon are one flat sheet that shows wherever the ground is lower. The pond lies higher, so it has its own. The water mirrors only the sky, which costs very little. */
  private water() {
    const m = new THREE.ShaderMaterial({
      uniforms: { t: this.time, sun: { value: SUN }, haze: { value: HAZE }, top: { value: TOP }, glow: { value: GLOW } },
      vertexShader: "varying vec3 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `uniform float t; uniform vec3 sun, haze, top, glow; varying vec3 p;
        vec3 sky(vec3 d){ float s = max(dot(d, sun), 0.0);
          return mix(haze * 1.15, top, smoothstep(0.02, 0.6, d.y)) + glow * (pow(s, 6.0) * 0.28 + pow(s, 180.0) * 2.5); }
        void main(){
          vec3 v = p - cameraPosition; float far = length(v); v /= far;
          float calm = 1.0 / (1.0 + far * 0.03);
          float open = smoothstep(6.0, -4.0, p.x); // The sea moves more than the pond and the lagoon.
          vec2 n = vec2(sin(p.x * 1.7 + t * 1.1 + sin(p.z * 0.9)), sin(p.z * 1.3 - t * 0.8 + sin(p.x * 1.1))) * 0.035
                 + vec2(sin(p.x * 5.1 + p.z * 2.3 + t * 2.0), sin(p.z * 4.7 - p.x * 1.9 - t * 1.7)) * 0.022;
          vec3 up = normalize(vec3(n.x, 1.0, n.y) * vec3(calm * (0.35 + open), 1.0, calm * (0.35 + open)));
          vec3 r = reflect(v, up); r.y = abs(r.y);
          float edge = 0.04 + 0.96 * pow(1.0 - max(dot(-v, up), 0.0), 5.0);
          vec3 c = mix(vec3(0.03, 0.075, 0.08), sky(r), edge);
          float fog = 1.0 - exp(-pow(far * 0.0048, 2.0));
          c = mix(c, sky(normalize(vec3(v.x, 0.02, v.z))), fog);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2), m);
    s.frustumCulled = false;
    const small = new THREE.Mesh(new THREE.CircleGeometry(pond.r * 1.2, 32).rotateX(-Math.PI / 2).translate(pond.x, pond.level, pond.z), m);
    return [s, small];
  }

  private plants(mission: MissionFile) {
    const r = random(2207);
    const up = new THREE.Vector3(0, 1, 0);
    // People need room, and so does the way between them.
    const keep = [...mission.people, ...mission.evidence, ...mission.props, ...(mission.tellings ? [mission.tellings.stand] : [])];
    const taken: Spot[] = [];
    const free = (x: number, z: number, room: number) =>
      inPond(x, z) > 1.35 && inLagoon(x, z) > 1.3 && Math.hypot(x - hall.x, z - hall.z) > 6 + room && !keep.some((k) => Math.hypot(k.x - x, k.z - z) < 3 + room) &&
      !(x > 14 && x < 56 && Math.abs(z + 4 + (x - 26) * 0.32) < 2.5 + room);
    const make = (count: number, place: () => [number, number], size: [number, number], room: number, apart: number, solid = 0) => {
      const out: Spot[] = [];
      for (let tries = 0; out.length < count && tries < count * 60; tries++) {
        const [x, z] = place();
        if (!free(x, z, room) || (apart && taken.some((t) => Math.hypot(t.x - x, t.z - z) < apart))) continue;
        const s = size[0] + r() * (size[1] - size[0]);
        const y = shoreHeight(x, z) - 0.12;
        const spot = { x, y, z, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(up, r() * Math.PI * 2), new THREE.Vector3(s, s * (0.9 + r() * 0.25), s)) };
        out.push(spot);
        if (apart) taken.push(spot);
        if (solid && Math.hypot(x, z) < 72) this.solid.push({ x, z, r: solid });
      }
      return out;
    };
    /** Somewhere between two distances from the sea. */
    const belt = (from: number, to: number, power: number, half: number) => (): [number, number] => { const z = (r() * 2 - 1) * half; return [from + (to - from) * r() ** power + 2, z]; };
    const palms = make(88, belt(13, 60, 1.6, 130), [0.75, 1.2], 1.5, 4.5, 0.3);
    this.plant("all", ["shore_palm_LOD0", "shore_palm_LOD1"], palms, [[0, 1.5], [1.5, 3]]);
    const max = presets.high;
    for (const [name, share] of [["tree_c", 0.24], ["tree_a", 0.16]] as const)
      this.plant("trees", [0, 1, 2].map((l) => `${name}_LOD${l}`), make(Math.round(max.trees * share), belt(36, 380, 1.5, 380), [0.6, 1.0], 4, 4.6, 0.6), [[0, 1], [1, 2], [2, 3]]);
    this.plant("plants", ["shrub"], make(Math.round(max.plants * 0.5), belt(24, 90, 1.2, 80), [0.5, 1.1], 0, 0), [[0, 1.5]]);
    this.plant("plants", ["fern"], make(Math.round(max.plants * 0.3), belt(28, 85, 1.2, 75), [0.35, 0.75], 0, 0), [[0, 1.5]]);
    this.plant("all", ["boulder"], make(26, belt(4, 60, 1, 70), [0.3, 0.9], 1, 0), [[0, 3]]);
  }

  override update(seconds: number, focus: THREE.Vector3, eye: THREE.Vector3) {
    super.update(seconds, focus, eye);
    this.time.value = this.still ? 0 : seconds;
  }
}
