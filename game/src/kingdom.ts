import * as THREE from "three";
import { smooth } from "./ground";
import { c, Open, v } from "./open";
import type { Assets } from "./region";
import { presets, type MissionFile } from "./types";

/**
 * Tambapanni and the five settlements, drawn close together so that a child can walk between them.
 * The chronicles give names and two rivers. How everything looks is invented, and the game says so.
 * x is east, z is south. The sea lies in the west.
 */
const HALL = { x: -18, z: 30 };
const SITE = { x: 18, z: -4 };
const kadamba = (x: number) => -19 + 5 * Math.sin(x * 0.05);
const gambhira = (x: number) => -64 + 4 * Math.sin(x * 0.045 + 1);
const coast = (z: number) => -60 + 2.5 * Math.sin(z * 0.06);
const inRiver = (x: number, z: number) => Math.min(Math.abs(z - kadamba(x)), Math.abs(z - gambhira(x)));
const ways: [number, number][][] = [
  [[-56, 14], [-40, 14], [-18, 14], [0, 10], [14, 1], [30, 1], [66, 8]], [[-18, 25], [-18, 14]], [[2, 9], [6, -8], [8, -34], [14, -46]], [[14, -46], [40, -40], [64, -36]], [[-2, 11], [20, 28], [50, 40]],
];
function path(x: number, z: number) {
  let d = Infinity;
  for (const way of ways) for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1], way[i]];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
    d = Math.min(d, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return d;
}
function land(x: number, z: number) {
  const shore = x - coast(z);
  let h = 1.15 + (Math.sin(x * 0.09 + z * 0.05) + Math.sin(z * 0.1 - x * 0.06)) * 0.28;
  h += (1.0 - h) * (1 - smooth(10, 18, Math.hypot((x - HALL.x) * 0.8, z - HALL.z)));
  h += 3.4 * Math.exp(-(((x - 36) / 9) ** 2 + ((z - 25) / 7) ** 2)); // The rocky hill
  h -= 0.75 * Math.exp(-(((x + 40) / 8) ** 2 + ((z + 5) / 6) ** 2)); // The marsh
  h += (0.15 - h) * (1 - smooth(1.6, 5.2, inRiver(x, z)));
  h = h * smooth(-3, 14, shore) - 2.6 * (1 - smooth(-22, 2, shore));
  return h + 20 * smooth(110, 260, Math.hypot(Math.max(0, x), z * 0.9));
}
/** The raised floor of the hall, with steps on its north side. */
function floor(x: number, z: number) {
  const [dx, dz] = [Math.abs(x - HALL.x), HALL.z - z];
  if (dx < 5.8 && Math.abs(dz) < 3.9) return 0.61;
  if (dx < 1.8 && dz >= 3.9 && dz < 5.2) return 0.61 * (1 - (dz - 3.9) / 1.3);
  return 0;
}
type Solid = { x: number; z: number; r: number; off?: boolean };
type Village = { group: THREE.Group; solid: Solid[] };

export class Kingdom extends Open {
  readonly height = (x: number, z: number) => land(x, z) + floor(x, z);
  readonly collider = new THREE.Mesh(new THREE.BoxGeometry(11, 5, 0.6).translate(HALL.x, 3, HALL.z + 3.5), new THREE.MeshBasicMaterial());
  readonly cameraDistance = 4.2;
  override readonly edge = 92;
  override deep(x: number, z: number) { return x < coast(z) - 1 && !(Math.abs(z - 14) < 0.9 && x > -63.6); }
  private readonly villages: Record<string, Village> = {};
  private readonly hut: THREE.Group[] = [];
  private readonly hutSolid: Solid = { x: SITE.x, z: SITE.z, r: 2.4, off: true };
  private readonly cloth: THREE.Group;
  private readonly later: boolean;
  private shown = -1;

  constructor(renderer: THREE.WebGLRenderer, a: Assets, m: MissionFile) {
    super(renderer, a, m.part === 5 ? "golden" : "clear");
    this.later = m.part === 5;
    const grass = c(0.15, 0.25, 0.035), dry = c(0.30, 0.27, 0.07), dark = c(0.05, 0.12, 0.02), sand = c(0.66, 0.46, 0.22), worn = c(0.48, 0.28, 0.13), red = c(0.43, 0.10, 0.03), mud = c(0.15, 0.11, 0.055), rock = c(0.33, 0.29, 0.24);
    const field = this.ground(0, 420, (x, z, patch, k) => {
      const shore = x - coast(z);
      k.copy(grass).lerp(dry, 0.45 * patch).lerp(dark, smooth(75, 140, Math.hypot(x, z)) * 0.75);
      k.lerp(worn, (1 - smooth(8, 15, Math.hypot((x + 17) * 0.75, z - 16) + patch * 3)) * 0.75).lerp(worn, (1 - smooth(0.7, 2, path(x, z) + patch * 0.6)) * 0.85);
      k.lerp(rock, (1 - smooth(5, 11, Math.hypot(x - 36, (z - 25) * 1.2))) * 0.8).lerp(mud, 1 - smooth(4, 8, Math.hypot(x + 40, (z + 5) * 1.3)));
      k.lerp(mud, (1 - smooth(2.2, 4, inRiver(x, z))) * 0.8);
      k.lerp(red, (1 - smooth(8, 16, shore + patch * 5)) * 0.7).lerp(sand, 1 - smooth(1, 8, shore + patch * 2));
    });
    // The drawn land lies under the floor of the hall.
    const p = field.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, land(p.getX(i), p.getZ(i)));
    field.geometry.computeVertexNormals();
    const sea = this.calm(new THREE.PlaneGeometry(420, 700).rotateX(-Math.PI / 2), 0.25);
    sea.position.set(-262, 0.02, 0);
    const pool = this.calm(new THREE.CircleGeometry(1, 30).rotateX(-Math.PI / 2).scale(6.4, 1, 4.6), 0, c(0.8, 0.45, 0.25));
    pool.position.set(-40, 0.52, -5);
    this.scene.add(field, sea, pool, this.river(-66, 150, kadamba, () => 0.5, 2.9), this.river(-66, 150, gambhira, () => 0.5, 3));

    this.palace();
    this.cloth = this.stand("hall_cloth", HALL.x, HALL.z, 180, 1, 0, -0.61);
    const home = this.village("tambapanni", [["long_house", -39, 24, 70, 1], ["hut", -36, 6, 60, 1], ["hut", -3, 21, -80, 1], ["hut", -30, 1, 20, 0.95], ["granary", -7, 29, -100, 1], ["field", 2, 30, 0, 1]], [[-3, 26.6, 4], [-42, 17.5, 80]]);
    home.group.visible = true;
    this.village("anuradhagama", [["hut", 27, -5.5, -40, 1], ["hut", 35, -3.5, -20, 0.95], ["hut", 25, 8, -150, 1], ["granary", 19, 10, 160, 0.95], ["field", 40, 6, 5, 1.1], ["field", 33, 10, 5, 1]], [[30, 6.2, 5], [36.6, 11, 85]]);
    this.village("upatissagama", [["long_house", 20, -53, -30, 0.9], ["hut", 10, -54, 25, 1], ["hut", 23, -43, -110, 0.95], ["field", 2, -52, 10, 1], ["granary", 5, -42, 100, 0.9]], [[2, -48, 10]]);
    this.village("ujjeni", [["hut", 66, -40, -20, 1], ["hut", 72, -34, -70, 0.95], ["long_house", 60, -46, 20, 0.85], ["field", 66, -29, 15, 1.1]], [[66, -25, 15]]);
    this.village("uruvela", [["hut", 72, 6, -90, 1], ["hut", 68, 14, -130, 1], ["hut", 66, -2, -40, 0.95], ["field", 76, 14, 0, 1.1]], [[60.5, 11, 80]]);
    this.village("vijita", [["hut", 54, 44, -140, 1], ["long_house", 46, 48, 180, 0.9], ["hut", 58, 37, -100, 0.95], ["field", 50, 54, 0, 1]], [[43, 41, 60]]);
    // More houses for the later years.
    this.village("later", [["hut", -45, 32, 60, 1], ["hut", 8, 21, -120, 1], ["hut", 11, -10.5, 20, 0.95], ["field", 12, 30, 0, 1.1], ["hut", -26, -6, 10, 0.9], ["hut", 32, -46, -60, 1]], [[12, 26, 0]]);
    if (this.later) for (const w of Object.values(this.villages)) w.group.visible = true;
    for (const n of ["hut_1", "hut_2", "hut_3"]) { const g = this.stand(n, SITE.x, SITE.z, 200); g.visible = this.later; this.hut.push(g); }
    this.solid.push(this.hutSolid);
    this.sync();

    this.stand("jetty", -57.4, 14, -90, 1, 0, 0.55 - land(-57.4, 14));
    for (const [x, z, t] of [[-63, 18, 12], [-56, 24, 80], [-57, 28, 60]]) this.stand("boat", x, z, t, 1.1, x < -60 ? 0 : 1.6, x < -60 ? -0.28 - land(x, z) : -0.05);
    for (const [x, z] of [[-24, 22], [-12, 22], [-45, 15.6], [-9, 13.4]]) {
      const g = this.stand("lamp_post", x, z, 200, 1, 0.25);
      g.add(this.model("lantern").clone());
      const at = new THREE.Group();
      at.position.set(0, 2.1, 0.27);
      g.add(at);
      this.flames.add(at, 1.1, 5);
    }
    this.collider.updateMatrixWorld();
    this.put(m.things);
    this.flock(Array.from({ length: 8 }, (_, i) => (i < 5 ? [-52 - i * 3, 10 + i * 5, 7 + i, 9 + i * 1.4, i * 1.3] : [20 + i * 4, -20 - i * 3, 11 + i, 12, i * 2])));
    this.flutter(Array.from({ length: 9 }, (_, i) => [-30 + i * 8, -2 + ((i * 41) % 24)]));
    this.plants(m);
  }

  private palace() {
    const at = (name: string, x: number, z: number, turn: number, lift: number) => this.stand(name, HALL.x - x, HALL.z - z, turn, 1, 0, lift);
    at("hall", 0, 0, 180, -0.61);
    at("seat", 0, -2.1, 180, 0);
    this.solid.push({ x: HALL.x, z: HALL.z + 2.1, r: 1 });
    for (let x = -5.4; x <= 5.5; x += 0.9) this.solid.push({ x: HALL.x + x, z: HALL.z + 3.5, r: 0.55 });
    for (const s of [-1, 1]) {
      for (let z = -3.4; z <= 3.4; z += 0.8) this.solid.push({ x: HALL.x + s * 5.3, z: HALL.z + z, r: 0.5 });
      for (const x of [5.1, 4.2, 3.3, 2.4]) this.solid.push({ x: HALL.x + s * x, z: HALL.z - 3.9, r: 0.42 }); // Only the steps lead up.
      for (const x of [3, 5.1]) this.solid.push({ x: HALL.x + s * x, z: HALL.z + 0.9, r: 0.3 });
    }
  }
  /** Houses, fields and fences that appear together. */
  private village(name: string, list: [string, number, number, number, number][], fences: [number, number, number][]) {
    const group = new THREE.Group();
    this.scene.add(group);
    const from = this.solid.length;
    const room: Record<string, number> = { hut: 2.5, long_house: 3.4, granary: 1.7, field: 0 };
    for (const [n, x, z, turn, size] of list) group.attach(this.stand(n, x, z, turn, size, room[n]));
    for (const [x, z, turn] of fences) group.attach(this.stand("fence", x, z, turn, 1, 0.9));
    group.visible = false;
    return (this.villages[name] = { group, solid: this.solid.slice(from) });
  }
  private sync() { for (const w of Object.values(this.villages)) for (const s of w.solid) s.off = !w.group.visible; }

  // --- The story

  override camp(_place: string | null, built: string[]) {
    if (this.later) { this.hutSolid.off = false; return; }
    this.hut.forEach((g, i) => { g.visible = i < built.length; });
    this.hutSolid.off = !built.length;
    if (this.shown >= 0 && built.length > this.shown) this.sparks.burst(v(SITE.x, land(SITE.x, SITE.z) + 0.4, SITE.z), 40, c(0.5, 0.36, 0.2), 3, 1.6, 1.5, 1.1);
    this.shown = built.length;
  }
  override passed(past: (id: string) => boolean) {
    this.cloth.visible = this.later || past("spindle");
    if (this.later) return;
    const on: Record<string, boolean> = { tambapanni: true, anuradhagama: past("build"), upatissagama: past("ministers"), ujjeni: past("ministers"), uruvela: past("ministers"), vijita: past("ministers"), later: false };
    for (const [n, w] of Object.entries(this.villages)) w.group.visible = on[n];
    this.sync();
  }
  override settle(_step: string, past: (id: string) => boolean) { this.passed(past); }
  override event(name: string) { if (name === "petals") for (const x of [-3, 0, 3]) this.sparks.burst(v(HALL.x + x, land(HALL.x, HALL.z) + 3.4, HALL.z - 1), 70, c(1, 0.62, 0.22), 1.4, 0.5, 0.5, 4); }

  // --- Plants

  private plants(m: MissionFile) {
    const spots = [...m.things.map((t) => ({ x: t.x, z: t.z, room: 1.6 })), ...Object.values(this.villages).flatMap((w) => w.group.children.map((g) => ({ x: g.position.x, z: g.position.z, room: 4.2 }))), { x: SITE.x, z: SITE.z, room: 5 }, { ...HALL, room: 9 }, { x: -17, z: 15, room: 11 }, { x: 14, z: -46, room: 5 }, { x: -40, z: -5, room: 7 }, { x: -54, z: 14, room: 5 }];
    const free = (x: number, z: number, room: number) => x - coast(z) > 5 + room && inRiver(x, z) > 3.6 + room && path(x, z) > 1.2 + room * 0.8 && spots.every((p) => Math.hypot(p.x - x, p.z - z) > p.room + room);
    const { r, make } = this.sower(3307, free);
    const ring = (inner: number, outer: number, power = 0.8) => (): [number, number] => { const a = r() * 6.283, q = inner + (outer - inner) * r() ** power; return [Math.cos(a) * q, Math.sin(a) * q]; };
    const shore = (from: number, to: number) => (): [number, number] => { const z = (r() * 2 - 1) * 120; return [coast(z) + from + (to - from) * r(), z]; };
    const max = presets.high;
    this.plant("all", ["palm_a_LOD0", "palm_a_LOD1"], [...make(34, shore(6, 20), [0.85, 1.25], 1.2, 4.5, 0.3, 0.1), ...make(22, ring(12, 80), [0.8, 1.15], 1.2, 5, 0.3, 0.1)], [[0, 2], [2, 3]]);
    this.plant("all", ["palm_b_LOD0", "palm_b_LOD1"], make(24, shore(5, 24), [0.8, 1.2], 1.2, 4.5, 0.3, 0.1), [[0, 2], [2, 3]]);
    this.plant("all", ["rock_b"], [...make(9, () => [36 + (r() - 0.5) * 16, 25 + (r() - 0.5) * 12], [0.5, 1.2], 0.3, 2.4, 1), ...make(8, ring(20, 85), [0.4, 1], 1.4, 3, 1)], [[0, 3]], 0);
    this.plant("all", ["rock_a"], [...make(14, () => [36 + (r() - 0.5) * 18, 25 + (r() - 0.5) * 14], [0.3, 0.8], 0.2, 0), ...make(16, ring(8, 85), [0.25, 0.7], 0.6, 0)], [[0, 3]], 0);
    for (const [name, share, size] of [["tree_a", 0.42, [0.85, 1.3]], ["tree_b", 0.34, [0.85, 1.25]], ["tree_c", 0.24, [0.8, 1.2]]] as const)
      this.plant("trees", [`${name}_LOD0`, `${name}_LOD1`], make(Math.round(max.trees * share), ring(22, 210, 0.75), [size[0], size[1]], 2, 5.4, 0.45), [[0, 1], [1, 3]]);
    this.plant("all", ["broadleaf"], make(30, ring(8, 75), [0.7, 1.2], 0.7, 2.5), [[0, 3]], 0.05);
    this.plant("plants", ["bush"], make(Math.round(max.plants * 0.1), ring(6, 90), [0.6, 1.4], 0.7, 0), [[0, 2.5]]);
    this.plant("plants", ["fern"], make(Math.round(max.plants * 0.14), ring(12, 85), [0.7, 1.3], 0.3, 0), [[0, 1.5]], 0.03);
    this.plant("plants", ["grass"], make(Math.round(max.plants * 0.68), ring(3, 85), [0.6, 1.5], 0, 0), [[0, 1.5]], 0.09);
    this.plant("plants", ["flowers"], make(Math.round(max.plants * 0.08), ring(4, 80), [0.8, 1.3], 0.2, 0), [[0, 1.5]], 0.09);
  }
}
