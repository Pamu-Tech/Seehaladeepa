import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { Look } from "./look";
import type { Region } from "./region";

export class Person {
  readonly body: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly clips = new Map<string, THREE.AnimationAction>();
  private now = "";

  constructor(gltf: GLTF, rest = "idle") {
    // Several people can share one file, so each gets its own copy of the skeleton.
    this.body = clone(gltf.scene);
    this.body.traverse((o) => { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; });
    this.mixer = new THREE.AnimationMixer(this.body);
    for (const c of gltf.animations) this.clips.set(c.name, this.mixer.clipAction(c));
    this.play(rest);
  }
  /** Speed 1 is normal, and -1 plays the steps backwards. */
  play(name: string, speed = 1) {
    this.clips.get(name)?.setEffectiveTimeScale(speed);
    if (name === this.now) return;
    const next = this.clips.get(name);
    if (!next) throw new Error(`No animation "${name}"`);
    next.reset().setEffectiveTimeScale(speed).play();
    const before = this.clips.get(this.now);
    if (before) next.crossFadeFrom(before, 0.22, false);
    this.now = name;
  }
  update(dt: number) { this.mixer.update(dt); }
  /** Turns the shorter way round, in radians per second. */
  turn(to: number, step: number) {
    const d = Math.atan2(Math.sin(to - this.body.rotation.y), Math.cos(to - this.body.rotation.y));
    this.body.rotation.y += Math.sign(d) * Math.min(Math.abs(d), step);
  }
}

const RADIUS = 0.38;

export class Player extends Person {
  /** The character always faces where the player looks. */
  readonly view = new Look();
  readonly keys = new Set<string>();
  private readonly ray = new THREE.Raycaster();
  private readonly eye = new THREE.Vector3();
  private distance: number;
  /** How far the player has walked and turned, for the tutorial. */
  walked = 0;
  ran = 0;
  turned = 0;

  constructor(gltf: GLTF, private readonly world: Region, spawn: { x: number; z: number; heading: number }) {
    super(gltf);
    this.distance = world.cameraDistance;
    this.place(spawn.x, spawn.z);
    this.face(THREE.MathUtils.degToRad(spawn.heading));
  }
  get at() { return this.body.position; }
  get yaw() { return this.view.yaw; }
  face(yaw: number) { this.view.face(yaw); this.body.rotation.y = yaw; }
  place(x: number, z: number) { this.at.set(x, this.world.height(x, z), z); }

  private hits(from: THREE.Vector3, dir: THREE.Vector3, far: number) {
    this.ray.set(from, dir);
    this.ray.far = far;
    return this.ray.intersectObject(this.world.collider, false)[0]?.distance ?? null;
  }

  move(dt: number, frozen: boolean) {
    const k = (...c: string[]) => (c.some((x) => this.keys.has(x)) ? 1 : 0);
    const turn = frozen ? 0 : (k("KeyQ") - k("KeyR")) * 1.8 * dt; // Looking around without a mouse
    this.view.turn(turn);
    this.turned += Math.abs(turn);
    this.view.update(dt);
    this.body.rotation.y = this.yaw;
    const right = k("KeyD", "ArrowRight") - k("KeyA", "ArrowLeft");
    const ahead = k("KeyW", "ArrowUp") - k("KeyS", "ArrowDown");
    const moving = right !== 0 || ahead !== 0;
    if (frozen || !moving) {
      this.play("idle");
      return this.update(dt);
    }
    const run = ahead > 0 && k("ShiftLeft", "ShiftRight") > 0;
    const heading = Math.atan2(-right, ahead) + this.yaw;
    const dir = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
    // Models face +z in the engine, and yaw 0 looks along +z.
    const before = this.walked;
    let left = (run ? 4.6 : 1.9) * dt;
    while (left > 0) {
      const d = Math.min(left, 0.15);
      left -= d;
      this.stepOnce(dir, d);
    }
    if (run) this.ran += Math.max(0, this.walked - before);
    this.play(run ? "run" : "walk", ahead < 0 ? -1 : 1);
    this.update(dt);
  }

  private stepOnce(dir: THREE.Vector3, d: number) {
    const p = this.at;
    const chest = new THREE.Vector3(p.x, p.y + 0.9, p.z);
    const go = dir.clone();
    const near = this.hits(chest, go, RADIUS + d);
    if (near !== null) {
      // Slide along the rock.
      const n = this.ray.intersectObject(this.world.collider, false)[0].face!.normal.clone().transformDirection(this.world.collider.matrixWorld).setY(0).normalize();
      if (n.dot(go) > 0) n.negate();
      go.addScaledVector(n, -go.dot(n));
      if (go.lengthSq() < 1e-4 || this.hits(chest, go.clone().normalize(), RADIUS + d) !== null) return;
    }
    let x = p.x + go.x * d;
    let z = p.z + go.z * d;
    for (const s of this.world.solid) {
      if (s.off) continue;
      const dx = x - s.x;
      const dz = z - s.z;
      const min = s.r + RADIUS;
      const q = dx * dx + dz * dz;
      if (q < min * min && q > 1e-6) {
        const f = min / Math.sqrt(q);
        x = s.x + dx * f;
        z = s.z + dz * f;
      }
    }
    // Along the water's edge, not into it.
    const w = this.world;
    if (w.deep(x, z) && !w.deep(p.x, p.z)) { if (!w.deep(x, p.z)) z = p.z; else if (!w.deep(p.x, z)) x = p.x; else return; }
    // Too steep to climb, or the edge of the area.
    if (this.world.height(x, z) - p.y > Math.hypot(x - p.x, z - p.z) * 1.1 + 0.02 || Math.hypot(x, z) > this.world.edge) return;
    this.walked += Math.hypot(x - p.x, z - p.z);
    this.place(x, z);
  }

  look(dx: number, dy: number, sensitivity: number, invert: boolean) { this.turned += this.view.mouse(dx, dy, sensitivity, invert); }

  /** The camera sits behind the shoulder and comes closer when rock or ground is in the way. */
  camera(camera: THREE.PerspectiveCamera, dt: number, still: boolean) {
    const head = new THREE.Vector3(this.at.x, this.at.y + 1.55, this.at.z);
    const { yaw, pitch } = this.view;
    const back = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const free = this.hits(head, back, this.world.cameraDistance + 0.4);
    const want = free === null ? this.world.cameraDistance : Math.max(0.7, free - 0.35);
    this.distance = want < this.distance || still ? want : Math.min(want, this.distance + dt * 3);
    this.eye.copy(head).addScaledVector(back, this.distance);
    this.eye.y = Math.max(this.eye.y, this.world.height(this.eye.x, this.eye.z) + 0.35);
    camera.position.copy(this.eye);
    camera.lookAt(head.addScaledVector(back, -2));
  }
}
