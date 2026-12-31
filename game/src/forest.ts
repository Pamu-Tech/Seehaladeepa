import * as THREE from "three";
import { smooth } from "./ground";
import { c, Open, rough, v } from "./open";
import type { Assets } from "./region";
import { presets, type MissionFile } from "./types";

/**
 * The invented forest of the second part, with a pond, a tree and a hidden door, and the chamber under the ground.
 * x is east and z is south. The chamber lies far to the east in the same world, so that a scene can cut to it.
 */
const POND = { x: 42, z: -6, rx: 11, rz: 8.5 };
const TREE = { x: 47, z: -25 };
const MOUND = { x: 66, z: -21, turn: -62 };
const CAMP = { x: -30, z: 6 };
const HALL = 1000;
/** Rooms as circles and tunnels as thick lines, in metres from the middle of the first hall. Tunnels go on towards +z. */
const rooms: [number, number, number][] = [[0, 0, 5.6], [-10, 21, 6.2], [-10, 41, 7.4], [10, 12.5, 2.6], [1.5, 16, 2.6]];
const tunnels: [number, number, number, number, number][] = [[0, 0, 0, -7.5, 2.1], [0, 0, 7, 9, 1.9], [7, 9, 10, 12.5, 1.9], [0, 0, 1.5, 14, 1.9], [0, 0, -7, 9, 2.0], [-7, 9, -10, 18, 2.0], [-10, 21, -10, 41, 2.1]];

/** How far a point is outside the walls. Less than 0 is inside. */
function wall(x: number, z: number) {
  const px = x - HALL;
  let d = Infinity;
  for (const [rx, rz, r] of rooms) d = Math.min(d, Math.hypot(px - rx, z - rz) - r);
  for (const [ax, az, bx, bz, r] of tunnels) {
    const [dx, dz] = [bx - ax, bz - az];
    const t = THREE.MathUtils.clamp(((px - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    d = Math.min(d, Math.hypot(px - ax - dx * t, z - az - dz * t) - r);
  }
  return d;
}
const under = (x: number) => x > HALL / 2;
const pond = (x: number, z: number) => Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz) + 0.05 * Math.sin(Math.atan2(z - POND.z, x - POND.x) * 5);
/** The way from the camp to the pond, and on to the tree and the mound. */
const way: [number, number][] = [[-30, 10], [-18, 5], [-8, -1], [3, -3], [13, 2], [22, 1], [30, -3]];
const further: [number, number][] = [[35, -14], [41, -20], [53, -19], [62, -18.5]];
function near(list: [number, number][], x: number, z: number) {
  let d = Infinity;
  for (let i = 1; i < list.length; i++) {
    const [a, b] = [list[i - 1], list[i]];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
    d = Math.min(d, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return d;
}
const path = (x: number, z: number) => Math.min(near(way, x, z), near(further, x, z));

function forestHeight(x: number, z: number) {
  if (under(x)) return 0;
  const p = pond(x, z);
  let h = 0.55 + (Math.sin(x * 0.11 + z * 0.07) + Math.sin(z * 0.13 - x * 0.06)) * 0.38 * smooth(1.0, 2.4, p);
  h += (Math.sin(x * 0.41 + z * 0.33) + Math.sin(z * 0.37 - x * 0.29)) * 0.09 * smooth(1.5, 5, path(x, z));
  h = h * smooth(0.95, 1.35, p) - 1.5 * (1 - smooth(0.35, 1.18, p));
  return h + 16 * smooth(85, 230, Math.hypot(x, z));
}

type Gate = { model: THREE.Object3D; blocks: { x: number; z: number; r: number; off?: boolean }[]; lift: number; open: number; want: number; after: string };

export class Forest extends Open {
  readonly height = forestHeight;
  readonly collider: THREE.Mesh;
  override deep(x: number, z: number) { return under(x) ? wall(x, z) > -0.85 : pond(x, z) < 0.93; }
  override outside(x: number, z: number) { return !under(x) && Math.hypot(x - 12, z) > 78; }
  override readonly edge = 90;
  private inside = false;
  get cameraDistance() { return this.inside ? 2.9 : 4.2; }
  private readonly gates: Gate[] = [];
  private readonly threads: THREE.Object3D;
  private readonly threadBlocks: { x: number; z: number; r: number; off?: boolean }[] = [];
  private readonly meal: THREE.Object3D;
  private threadsGone = 0;
  private threadsLeave = false;

  constructor(renderer: THREE.WebGLRenderer, a: Assets, m: MissionFile) {
    super(renderer, a, "morning");
    const { scene } = this;
    const moss = c(0.10, 0.20, 0.03), leaf = c(0.21, 0.17, 0.05), dark = c(0.045, 0.10, 0.02), trodden = c(0.36, 0.22, 0.10), mud = c(0.13, 0.10, 0.05);
    scene.add(this.ground(14, 380, (x, z, patch, k) => {
      k.copy(moss).lerp(leaf, 0.75 * patch).lerp(dark, smooth(60, 120, Math.hypot(x, z)) * 0.7);
      k.lerp(trodden, (1 - smooth(0.7, 2.2, near(way, x, z) + patch * 0.6)) * 0.85).lerp(trodden, (1 - smooth(0.6, 1.8, near(further, x, z) + patch * 0.8)) * 0.35);
      k.lerp(mud, 1 - smooth(0.98, 1.22, pond(x, z)));
    }));
    const disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(POND.rx * 1.22, 1, POND.rz * 1.22);
    const water = this.calm(disc, 0, c(0.9, 0.42, 0.28));
    water.position.set(POND.x, 0, POND.z);
    scene.add(water);

    // The camp of the first part, a morning later.
    for (const n of ["shelter_1", "shelter_2", "shelter_3"]) this.stand(n, CAMP.x, CAMP.z, 0, 1, n === "shelter_1" ? 1.9 : 0);
    this.stand("pot", CAMP.x - 2.3, CAMP.z + 1.6);
    this.bonfire(CAMP.x, CAMP.z + 4.2, 1, 6);
    this.stand("old_tree", TREE.x, TREE.z, 30, 0.95, 1.6);
    const mound = this.stand("mound", MOUND.x, MOUND.z, MOUND.turn, 1, 0, -0.1);
    const spot = (x: number, z: number, r: number) => { const p = mound.localToWorld(v(x, 0, z)); this.solid.push({ x: p.x, z: p.z, r }); };
    mound.updateMatrixWorld();
    for (const [x, z, r] of [[-2.2, -0.6, 1.5], [2.2, -0.5, 1.5], [0, -1.8, 2.2], [-3.6, -1.2, 1], [3.7, -1, 1], [0, 0.4, 0.8]]) spot(x, z, r);
    this.gate(this.stand("slab", MOUND.x, MOUND.z, MOUND.turn, 1, 0, -0.1), [], 2.1, "threads");
    this.stand("fireplace", 41.6, -18.4);
    this.meal = this.bonfire(41.6, -18.4, 1, 9);

    this.collider = this.chamber();
    this.furnish();
    this.threads = this.stand("threads", HALL - 10, 31.5);
    for (const x of [-0.9, 0, 0.9]) { const s = { x: HALL - 10 + x, z: 31.5, r: 0.55 }; this.threadBlocks.push(s); this.solid.push(s); }

    this.put(m.things);
    this.flock(Array.from({ length: 5 }, (_, i) => [POND.x + i * 2 - 4, POND.z + (i % 2) * 3, 7 + i, 8 + i, i * 1.7]));
    this.flutter(Array.from({ length: 9 }, (_, i) => [-22 + i * 8.5, -4 + ((i * 53) % 17) - 6]));
    this.plants(m);
  }

  // --- Under the ground

  /** One mesh for walls and roof. It is drawn, and it also stops the camera. */
  private chamber() {
    const step = 0.45, x0 = HALL - 19, x1 = HALL + 15, z0 = -11, z1 = 50;
    const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step);
    const pos: number[] = [], tint: number[] = [], index: number[] = [];
    const id = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
    const rock = c(0.27, 0.25, 0.23), pale = c(0.42, 0.37, 0.31), k = new THREE.Color();
    const d = (i: number, j: number) => wall(x0 + i * step, z0 + j * step);
    const at = (i: number, j: number) => {
      const n = j * (nx + 1) + i;
      if (id[n] >= 0) return id[n];
      const x = x0 + i * step, z = z0 + j * step, w = d(i, j);
      const bumps = Math.sin(x * 2.1 + Math.sin(z * 1.3) * 1.5) * Math.sin(z * 2.4) * 0.16 + Math.sin(x * 0.7 + z * 0.9) * 0.2;
      const y = w < 0 ? 3.5 * Math.sqrt(Math.min(1, -w / 1.9)) + Math.min(1.2, Math.max(0, -w - 1.9) * 0.35) + bumps * Math.min(1, -w) : -w * 3;
      pos.push(x, y, z);
      k.copy(rock).lerp(pale, 0.5 + 0.5 * Math.sin(y * 3.2 + x * 0.4)).multiplyScalar(0.75 + 0.35 * Math.min(1, y / 3));
      tint.push(k.r, k.g, k.b);
      return (id[n] = pos.length / 3 - 1);
    };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (Math.min(d(i, j), d(i + 1, j), d(i, j + 1), d(i + 1, j + 1)) > 0.05) continue;
      const [a, b, e, f] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
      index.push(a, b, e, b, f, e); // Seen from below
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, rough(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 64).rotateX(-Math.PI / 2).translate(HALL - 2, 0, 19.5), rough(new THREE.MeshStandardMaterial({ color: c(0.25, 0.20, 0.16), roughness: 1 })));
    floor.receiveShadow = true;
    this.scene.add(mesh, floor);
    mesh.updateMatrixWorld();
    return mesh;
  }
  private furnish() {
    const at = (name: string, x: number, z: number, turn = 0, size = 1, solid = 0, lift = 0) => this.stand(name, HALL + x, z, turn, size, solid, lift);
    for (const [x, z] of [[-3.6, -2.6], [3.6, -2.6], [-6.6, 17.2], [-12.6, 16.6], [-14.6, 38], [-5.4, 38]]) at("pillar", x, z, x * 40, 0.92, 0.6);
    for (const [x, z, s] of [[4.2, 1.8, 0.9], [4.5, 2.7, 0.7], [-15, 23, 1], [-14.4, 24.2, 0.8], [-15.4, 43.5, 1], [-14.6, 44.8, 0.85], [-5.2, 45, 1], [10.6, 13.6, 0.9], [2.2, 17, 0.8]]) at("jar", x, z, x * 70, s, 0.5 * s);
    for (const [x, z] of [[-4.6, 44], [-5.6, 46], [-13.4, 46.2]]) at("sack", x, z, x * 50, 1, 0.3);
    for (const [x, z, y] of [[-1.5, 2.2, 3.6], [2, -1.5, 3.7], [-8, 20, 3.8], [-12, 23, 3.7], [-9, 43, 3.9], [-13, 40, 3.8], [0, -5.4, 2.9], [-8.2, 13.5, 3]]) at("hanging_roots", x, z, x * 90, 0.9, 0, y);
    for (const [x, z] of [[-4.6, 1.4], [3, -3.8], [6.3, 6.8], [1.9, 9], [-5.6, 6.0], [-8.6, 14], [-15, 20.4], [-4.8, 20.6], [-8.6, 28], [-16, 41], [-4.0, 41.5], [-10, 47], [11, 11]]) at("glow_caps", x, z, x * 33, 1.25);
    // Stone frames at the three tunnels, and doors in two of them.
    for (const [x, z, t] of [[4.5, 5.6, 38], [0.7, 6.6, 6], [-4.3, 5.7, -37]]) at("arch", x, z, t + 180, 0.9);
    at("arch", -10, 27.4, 180, 0.95);
    at("arch", -10, 31.5, 180, 0.95);
    this.gate(at("gate", -4.6, 6.1, -37 + 180, 0.9), [[-5.3, 5.6], [-4.6, 6.1], [-3.9, 6.6]], 2.9, "listen");
    this.gate(at("gate", -10, 27.5, 180, 0.95), [[-10.9, 27.5], [-10, 27.5], [-9.1, 27.5]], 2.9, "stones");
    for (const [x, z] of [[-6, 22.4], [-14, 22.4], [-14.4, 18.4]]) this.solid.push({ x: HALL + x, z, r: 0.75 });
    // Two old lamps that somebody keeps burning.
    for (const [x, z] of [[-3.3, -0.8], [-12.6, 24.6], [-7.6, 21.4], [-10, 45.5]]) {
      const g = this.carry("lamp");
      g.position.set(HALL + x, 0.02, z);
      g.scale.setScalar(1.4);
      this.scene.add(g);
    }
    // Daylight falls through the way in.
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.7, 5.2, 20, 1, true), new THREE.MeshBasicMaterial({ color: c(0.55, 0.62, 0.5), transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.set(HALL, 2.4, -7);
    const day = new THREE.Group();
    day.position.set(HALL, 2.6, -6.6);
    this.scene.add(beam, day);
    this.flames.add(day, 2.2, 8, c(0.35, 0.42, 0.32));
  }
  private gate(model: THREE.Object3D, blocks: [number, number][], lift: number, after: string) {
    const solid = blocks.map(([x, z]) => { const s = { x: HALL + x, z, r: 0.6, off: false }; this.solid.push(s); return s; });
    model.userData.y = model.position.y;
    this.gates.push({ model, blocks: solid, lift, open: 0, want: 0, after });
  }

  // --- The story

  override passed(past: (id: string) => boolean) {
    for (const g of this.gates) { g.want = past(g.after) ? 1 : 0; g.blocks.forEach((b) => { b.off = g.want > 0; }); }
    this.meal.visible = past("fire");
    this.threadsLeave = past("oath");
    for (const b of this.threadBlocks) b.off = this.threadsLeave;
  }
  override settle(_step: string, past: (id: string) => boolean) {
    this.passed(past);
    for (const g of this.gates) g.open = g.want;
    this.threadsGone = this.threadsLeave ? 1 : 0;
    this.move(0);
  }
  override event(name: string) {
    if (name === "threads-go") { this.threadsLeave = true; this.sparks.burst(v(HALL - 10, 1.2, 31.5), 160, c(1, 0.72, 0.28), 1.6, 1.4, -0.1, 2.2); }
    if (name === "slab") for (const g of this.gates) if (g.after === "threads") g.want = 1;
  }
  private move(dt: number) {
    for (const g of this.gates) {
      g.open += Math.sign(g.want - g.open) * Math.min(Math.abs(g.want - g.open), dt * 0.45);
      g.model.position.y = (g.model.userData.y as number) - g.lift * smooth(0, 1, g.open);
    }
    this.threadsGone = Math.min(1, this.threadsGone + (this.threadsLeave ? dt * 0.6 : 0));
    this.threads.scale.y = Math.max(0.001, 1 - this.threadsGone);
    this.threads.visible = this.threadsGone < 1;
  }

  override update(seconds: number, dt: number, focus: THREE.Vector3, eye: THREE.Vector3) {
    this.inside = under(eye.x) || under(focus.x);
    this.move(dt);
    super.update(seconds, dt, focus, eye);
  }

  // --- Plants

  private plants(m: MissionFile) {
    const points = [...m.things.filter((t) => t.x < 500).map((t) => ({ x: t.x, z: t.z, room: 1.3 })), { x: CAMP.x, z: CAMP.z + 2, room: 8 }, { ...TREE, room: 6.5 }, { x: MOUND.x - 1.5, z: MOUND.z + 1, room: 6.5 }, { x: 43, z: -20, room: 4 }];
    const free = (x: number, z: number, room: number) => pond(x, z) > 1.3 + room * 0.1 && path(x, z) > 1.1 + room * 0.7 && points.every((p) => Math.hypot(p.x - x, p.z - z) > p.room + room);
    const { r, make, one } = this.sower(4021, free);
    const ring = (inner: number, outer: number, power = 1) => (): [number, number] => { const a = r() * 6.283, q = inner + (outer - inner) * r() ** power; return [12 + Math.cos(a) * q, Math.sin(a) * q]; };
    const max = presets.high;
    for (const [name, share, size] of [["tree_a", 0.45, [0.85, 1.3]], ["tree_b", 0.33, [0.85, 1.25]], ["tree_c", 0.22, [0.8, 1.2]]] as const)
      this.plant("trees", [`${name}_LOD0`, `${name}_LOD1`], make(Math.round(max.trees * share), ring(3, 190, 0.85), [size[0], size[1]], 1.6, 4.6, 0.45), [[0, 1], [1, 3]]);
    this.plant("all", ["palm_a_LOD0", "palm_a_LOD1"], make(12, ring(10, 80), [0.8, 1.1], 1.6, 5, 0.3, 0.1), [[0, 2], [2, 3]]);
    this.plant("all", ["rock_a"], make(26, ring(4, 80), [0.3, 0.8], 0.8, 0), [[0, 3]], 0);
    this.plant("all", ["rock_b"], make(12, ring(14, 80), [0.5, 1.1], 1.4, 3, 1), [[0, 3]], 0);
    const shore = (from: number, to: number) => (): [number, number] => { const a = r() * 6.283, q = from + (to - from) * r(); return [POND.x + Math.cos(a) * POND.rx * q, POND.z + Math.sin(a) * POND.rz * q]; };
    // Reeds and lotus belong to the water, where nothing else may grow. The side towards the tree stays open.
    const wet = (n: number, from: number, to: number, size: [number, number], open: boolean) => Array.from({ length: n }, () => { for (;;) { const [x, z] = shore(from, to)(); if (!open || !(x < POND.x + 4 && z < POND.z - 3) && !(x < POND.x - 7 && z > POND.z - 4)) { const s = one(x, z, size[0] + r() * (size[1] - size[0]), r() * 6.283); return s; } } });
    this.plant("all", ["reeds"], wet(46, 0.98, 1.16, [0.8, 1.35], true), [[0, 3]], 0.05);
    const leaves = wet(26, 0.1, 0.92, [0.8, 1.3], false);
    for (const s of leaves) s.matrix.setPosition(s.x, 0.0, s.z);
    this.plant("all", ["lotus"], leaves, [[0, 3]], 0);
    this.plant("plants", ["bush"], make(Math.round(max.plants * 0.13), ring(3, 75), [0.6, 1.4], 0.7, 0), [[0, 2.5]]);
    this.plant("plants", ["fern"], make(Math.round(max.plants * 0.27), ring(2, 72), [0.7, 1.4], 0.3, 0), [[0, 1.5]], 0.03);
    this.plant("plants", ["grass"], make(Math.round(max.plants * 0.55), ring(1, 72), [0.6, 1.4], 0, 0), [[0, 1.5]], 0.09);
    this.plant("plants", ["flowers"], make(Math.round(max.plants * 0.05), ring(4, 65), [0.8, 1.3], 0.2, 0), [[0, 1.5]], 0.09);
  }
}
