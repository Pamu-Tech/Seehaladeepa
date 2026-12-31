import * as THREE from "three";
import { smooth } from "./ground";
import { c, Open, v } from "./open";
import type { Assets } from "./region";
import { presets, type MissionFile } from "./types";

/**
 * Sirisavatthu at night, invented from a few words in the Mahavamsa: a city, a wedding, a great crowd.
 * The player comes from a grove in the west, over a low ridge. Nobody knows where the city was or what it looked like.
 */
const TOWN = { x: 48, z: 0 };
const GROVE = { x: -56, z: 20 };
const ridge = (x: number, z: number) => Math.exp(-(((x - 9 - 2 * Math.sin(z * 0.08)) / 7.5) ** 2));
const way: [number, number][] = [[-55, 20], [-46, 10], [-37, 21], [-25, 13], [-12, 27], [0, 34], [10, 26], [10, 5], [24, 2], [34, 0], [46, 0]];
function path(x: number, z: number) {
  let d = Infinity;
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1], way[i]];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
    d = Math.min(d, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return d;
}
const inTown = (x: number, z: number) => Math.hypot(x - TOWN.x, z - TOWN.z);
function cityHeight(x: number, z: number) {
  const flat = smooth(24, 38, inTown(x, z));
  const wild = 0.6 + (Math.sin(x * 0.1 + z * 0.06) + Math.sin(z * 0.12 - x * 0.05)) * 0.45 + (Math.sin(x * 0.4 + z * 0.3) + Math.sin(z * 0.36 - x * 0.27)) * 0.08;
  return wild * flat + 0.4 * (1 - flat) + 3.6 * ridge(x, z) + 14 * smooth(95, 230, Math.hypot(x, z));
}
/** Which way something at a place looks when it faces the middle of the city. */
const facing = (x: number, z: number) => THREE.MathUtils.radToDeg(Math.atan2(TOWN.x - x, TOWN.z - z));

export class City extends Open {
  readonly height = cityHeight;
  readonly collider = new THREE.Mesh(new THREE.BoxGeometry(5, 4, 5).translate(66, 2, 14), new THREE.MeshBasicMaterial());
  readonly cameraDistance = 4.1;
  override readonly edge = 82;
  override readonly music = { x: 50, y: 1.5, z: -6 };
  /** Everything that burns in the city. It goes dark in the story. */
  private readonly lights = new THREE.Group();
  private readonly smoke = [v(44, 0.6, 0), v(58, 0.6, -9), v(52, 0.6, 12)];
  private dark = false;
  private puff = 0;

  constructor(renderer: THREE.WebGLRenderer, a: Assets, m: MissionFile) {
    super(renderer, a, "night");
    const moss = c(0.085, 0.17, 0.03), leaf = c(0.17, 0.14, 0.05), dark = c(0.04, 0.085, 0.02), earth = c(0.40, 0.21, 0.11), worn = c(0.50, 0.31, 0.18);
    this.scene.add(this.lights, this.ground(5, 380, (x, z, patch, k) => {
      const d = inTown(x, z);
      k.copy(moss).lerp(leaf, 0.7 * patch).lerp(dark, smooth(70, 130, Math.hypot(x, z)) * 0.7);
      k.lerp(earth, (1 - smooth(17, 25, d + patch * 4)) * 0.9).lerp(worn, 1 - smooth(4, 10, d + patch * 2));
      k.lerp(earth, (1 - smooth(0.6, 2, path(x, z) + patch * 0.7)) * 0.6);
    }));

    this.stand("old_tree", -62, 25, 40, 0.8, 1.4);
    this.lights.attach(this.bonfire(TOWN.x - 3, TOWN.z, 1.7, 15));
    const camp = this.bonfire(GROVE.x + 2, GROVE.z + 1, 0.9, 7);
    camp.name = "camp-fire";
    // Two rings of houses, open towards the ridge.
    for (const [i, deg] of [-128, -96, -64, -32, 0, 32, 64, 96, 128].entries()) {
      const a1 = THREE.MathUtils.degToRad(deg);
      const [x, z] = [TOWN.x + Math.cos(a1) * 17.5, TOWN.z + Math.sin(a1) * 17.5];
      this.stand(i % 2 ? "yhouse_b" : "yhouse_a", x, z, facing(x, z), 0.95 + (i % 3) * 0.06, 2.5);
      const b = THREE.MathUtils.degToRad(deg + 14);
      const [u, w] = [TOWN.x + Math.cos(b) * 28, TOWN.z + Math.sin(b) * 28];
      if (i !== 8) this.stand(i % 2 ? "yhouse_a" : "yhouse_b", u, w, facing(u, w) + 12, 1, 2.5);
    }
    this.stand("canopy", 57, 0, -90, 1.25);
    this.solid.push({ x: 58.4, z: 2.3, r: 0.3 }, { x: 58.4, z: -2.3, r: 0.3 });
    this.stand("granary", 41, -19, facing(41, -19), 1, 1.7);
    this.stand("drum_big", 50.6, -7.2, -20, 1.1, 0.6);
    this.stand("drum_big", 52.2, -6.4, 30, 0.9, 0.5);
    for (const [x, z, t] of [[54.6, 3.2, 20], [54.8, -3, 70], [44.5, 8.5, 0]]) this.stand("leaf_plate", x, z, t, 1.1);
    this.stand("bananas", 55, 3.9, 0, 1.1);
    for (const [x, z] of [[34, 5.5], [34, -5.5], [43, -10.5], [43, 10.5], [53, 10], [53, -10], [60, 6], [60, -6]]) this.lamp(x, z);
    for (const [x, z] of [[28, 6.5], [28, -6.5], [30, 12], [30, -12]]) this.stand("fence", x, z, 90 + (z > 0 ? -8 : 8) * (Math.abs(z) > 10 ? 3 : 1), 1, 0.8);
    this.collider.updateMatrixWorld();
    this.put(m.things);
    this.plants(m);
    const r = Math.random;
    this.glowFlies(90, () => [-62 + r() * 80, -14 + r() * 58]);
  }

  private lamp(x: number, z: number) {
    const g = this.stand("lamp_post", x, z, facing(x, z), 1, 0.25);
    const l = new THREE.Group();
    l.add(this.model("lantern").clone());
    const at = new THREE.Group();
    at.position.set(0, 2.1, 0.27);
    l.add(at);
    this.flames.add(at, 1.7, 7);
    g.add(l);
    this.lights.attach(l);
  }

  // --- The story

  override passed(past: (id: string) => boolean) { this.dark = past("night"); this.lights.visible = !this.dark; }
  override settle(_step: string, past: (id: string) => boolean) { this.passed(past); }
  override event(name: string) {
    if (name !== "lights-out") return;
    this.dark = true;
    this.lights.visible = false;
    for (const p of this.smoke) this.sparks.burst(p, 30, c(0.30, 0.26, 0.26), 0.7, 0.6, -0.5, 3);
  }
  override update(seconds: number, dt: number, focus: THREE.Vector3, eye: THREE.Vector3) {
    super.update(seconds, dt, focus, eye);
    if (!this.dark || (this.puff -= dt) > 0) return;
    this.puff = 0.35;
    this.sparks.burst(this.smoke[Math.floor(seconds * 3) % this.smoke.length], 2, c(0.16, 0.15, 0.16), 0.35, 0.35, -0.35, 4.5);
  }

  // --- Plants

  private plants(m: MissionFile) {
    const points = [...m.things.map((t) => ({ x: t.x, z: t.z, room: 1.6 })), { x: GROVE.x + 1, z: GROVE.z, room: 6 }, { x: 12, z: 4, room: 6 }];
    const free = (x: number, z: number, room: number) => inTown(x, z) > 34 + room && path(x, z) > 1.3 + room * 0.8 && points.every((p) => Math.hypot(p.x - x, p.z - z) > p.room + room)
      && !(x > 4 && x < 30 && Math.abs(z) < 13 + room); // The view from the ridge stays open.
    const { r, make, taken } = this.sower(911, free);
    const ring = (inner: number, outer: number) => (): [number, number] => { const a = r() * 6.283, q = inner + (outer - inner) * r() ** 0.8; return [Math.cos(a) * q, Math.sin(a) * q]; };
    const max = presets.high;
    // Places for the men: a rock, trees, a hedge. They are named in the mission.
    this.solid.push({ x: 24.6, z: -17.5, r: 1.6 });
    const y = (x: number, z: number) => this.height(x, z);
    this.plant("all", ["rock_b"], [{ x: 24.6, z: -17.5, y: y(24.6, -17.5), matrix: new THREE.Matrix4().compose(v(24.6, y(24.6, -17.5) - 0.2, -17.5), new THREE.Quaternion(), v(1.5, 1.5, 1.5)) }, ...make(16, ring(6, 80), [0.5, 1.1], 1.4, 3, 1)], [[0, 3]], 0);
    taken.push({ x: 24.6, z: -17.5, y: 0, matrix: new THREE.Matrix4() });
    for (const [name, share, size] of [["tree_a", 0.45, [0.85, 1.3]], ["tree_b", 0.33, [0.85, 1.25]], ["tree_c", 0.22, [0.8, 1.2]]] as const)
      this.plant("trees", [`${name}_LOD0`, `${name}_LOD1`], make(Math.round(max.trees * share), ring(4, 185), [size[0], size[1]], 1.8, 5, 0.45), [[0, 1], [1, 3]]);
    this.plant("all", ["palm_a_LOD0", "palm_a_LOD1"], make(22, ring(30, 90), [0.85, 1.2], 1.4, 5, 0.3, 0.1), [[0, 2], [2, 3]]);
    const near = (list: [number, number, number][]) => list.map(([x, z, s]) => ({ x, z, y: y(x, z), matrix: new THREE.Matrix4().compose(v(x, y(x, z) - 0.05, z), new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), x), v(s, s, s)) }));
    this.plant("all", ["broadleaf"], near([[22.5, 9.5, 1.1], [23.6, 11, 0.9], [36, 21, 1], [38, 23, 1.2], [66, 14, 1.1], [31, -21, 1]]), [[0, 3]], 0.05);
    this.plant("all", ["bush"], near([[20.4, -6.4, 1.3], [21.4, -8, 1.1], [27.4, 18.4, 1.3], [28.8, 19.6, 1.1], [13.4, 8.6, 1]]), [[0, 3]], 0);
    this.plant("plants", ["bush"], make(Math.round(max.plants * 0.13), ring(3, 78), [0.6, 1.4], 0.7, 0), [[0, 2.5]]);
    this.plant("plants", ["fern"], make(Math.round(max.plants * 0.27), ring(2, 76), [0.7, 1.4], 0.3, 0), [[0, 1.5]], 0.03);
    this.plant("plants", ["grass"], make(Math.round(max.plants * 0.6), ring(1, 76), [0.6, 1.4], 0, 0), [[0, 1.5]], 0.09);
  }
}
