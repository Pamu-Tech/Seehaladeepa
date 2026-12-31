import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { Look } from "./look";
import type { Region } from "./region";
import type { Feel } from "./types";

/** How much each point of the skin belongs to a hand, so that red earth can colour the palms and fingers. */
function markHands(mesh: THREE.SkinnedMesh) {
  const g = mesh.geometry;
  if (g.hasAttribute("hand")) return;
  const isHand = mesh.skeleton.bones.map((b) => (/^(hand|index|middle|ring|pinky|thumb)_/.test(b.name) ? 1 : 0));
  const { skinIndex, skinWeight } = g.attributes;
  const out = new Float32Array(skinIndex.count);
  for (let i = 0; i < out.length; i++) for (let k = 0; k < 4; k++) out[i] += isHand[skinIndex.getComponent(i, k)] * skinWeight.getComponent(i, k);
  g.setAttribute("hand", new THREE.BufferAttribute(out, 1));
}

/** A person with a face. People of the same build share one file of movements. */
export class Person {
  readonly body: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly clips = new Map<string, THREE.AnimationAction>();
  private readonly faces: THREE.Mesh[] = [];
  private readonly meshes: THREE.Object3D[] = [];
  private readonly mood = { open: 0, smile: 0, worry: 0, raise: 0 };
  /** Open fingers, as the model was made. The movements all close them. */
  private readonly fingers: { bone: THREE.Object3D; open: THREE.Quaternion }[] = [];
  private readonly arms: { bone: THREE.Object3D; side: number }[] = [];
  private readonly red = { value: 0 };
  private hand: THREE.Object3D | null = null;
  /** What is in the right hand, by name. */
  holding: string | null = null;
  private held: THREE.Object3D | null = null;
  private now = "";
  private clock = Math.random() * 5;
  private blinkAt = 1 + Math.random() * 3;
  /** Set each frame while this person speaks. */
  talking = false;
  feel: Feel | null = null;

  constructor(gltf: GLTF, moves: GLTF, rest = "idle", grey = false) {
    // Several people can share one file, so each gets its own copy of the skeleton.
    this.body = new THREE.Group();
    this.body.add(clone(gltf.scene));
    this.body.traverse((o) => {
      if (/^(index|middle|ring|pinky|thumb)_/.test(o.name)) this.fingers.push({ bone: o, open: o.quaternion.clone() });
      if (o.name === "hand_r") this.hand = o;
      if (/^lowerarm_/.test(o.name)) this.arms.push({ bone: o, side: o.name.endsWith("_l") ? 1 : -1 });
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (grey && /hair|Eyebrows/.test((m.material as THREE.Material).name)) {
        const own = (m.material as THREE.MeshStandardMaterial).clone();
        own.color.setRGB(0.42, 0.40, 0.38);
        own.vertexColors = false;
        m.material = own;
      }
      if ((m.material as THREE.Material).name === "skin") {
        markHands(m as THREE.SkinnedMesh);
        const own = (m.material as THREE.Material).clone();
        own.onBeforeCompile = (s) => {
          s.uniforms.uRed = this.red;
          s.vertexShader = "attribute float hand;\nvarying float vHand;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vHand = hand;");
          s.fragmentShader = "uniform float uRed;\nvarying float vHand;\n" + s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.62, 0.075, 0.02 ), uRed * smoothstep( 0.25, 0.9, vHand ) );");
        };
        own.customProgramCacheKey = () => "red hands";
        m.material = own;
      }
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      this.meshes.push(m);
      if (m.morphTargetDictionary) this.faces.push(m);
    });
    this.mixer = new THREE.AnimationMixer(this.body);
    for (const c of moves.animations) this.clips.set(c.name, this.mixer.clipAction(c));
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
    if (before) next.crossFadeFrom(before, 0.28, false);
    this.now = name;
  }
  get playing() { return this.now; }
  /** Puts something into the right hand, or takes it away. It stays upright whatever the arm does. Returns what was there. */
  hold(name: string | null, what: THREE.Object3D | null) {
    const before = this.held;
    before?.removeFromParent();
    this.holding = name;
    this.held = what;
    if (what) this.body.add(what);
    return before;
  }
  /** People out of sight cost nothing. */
  show(on: boolean) { for (const m of this.meshes) m.visible = on; }
  update(dt: number) {
    this.mixer.update(dt);
    // Looking at one's hands: open them, turn the palms up, and show the red earth.
    this.red.value += ((this.now === "hands" ? 1 : 0) - this.red.value) * (1 - Math.exp(-dt * 6));
    if (this.red.value > 0.01) {
      for (const f of this.fingers) f.bone.quaternion.slerp(f.open, this.red.value * 0.85);
      for (const a of this.arms) a.bone.rotateY(a.side * PALM_UP * this.red.value);
    }
    if (this.held && this.hand) {
      this.hand.updateWorldMatrix(true, false);
      this.held.position.set(0.02, -0.05, 0.06).applyMatrix4(this.hand.matrixWorld);
      this.body.worldToLocal(this.held.position);
    }
    this.clock += dt;
    // Blinks take a fifth of a second. The mouth moves while somebody speaks, but does not form the words.
    if (this.clock > this.blinkAt + 0.2) this.blinkAt = this.clock + 1.6 + Math.random() * 3.4;
    const blink = this.clock > this.blinkAt ? Math.sin(((this.clock - this.blinkAt) / 0.2) * Math.PI) : 0;
    const t = this.clock;
    const ease = 1 - Math.exp(-dt * 9);
    const to = (k: "open" | "smile" | "worry" | "raise", v: number, s = ease) => { this.mood[k] += (v - this.mood[k]) * s; };
    to("open", this.talking ? 0.12 + 0.5 * Math.abs(Math.sin(t * 8.3) * Math.sin(t * 5.1 + 1)) : 0, 1 - Math.exp(-dt * 22));
    to("smile", this.feel === "smile" ? 0.75 : this.feel ? 0 : 0.18);
    to("worry", this.feel === "worry" ? 0.85 : 0);
    to("raise", this.feel === "raise" ? 0.8 : this.talking ? 0.2 + 0.2 * Math.sin(t * 1.7) : 0);
    for (const m of this.faces) {
      const names = m.morphTargetDictionary!;
      const set = (k: string, v: number) => { if (k in names) m.morphTargetInfluences![names[k]] = v; };
      set("blink", blink);
      for (const [k, v] of Object.entries(this.mood)) set(k, v);
    }
  }
  /** Turns the shorter way round, in radians per second. */
  turn(to: number, step: number) {
    const d = Math.atan2(Math.sin(to - this.body.rotation.y), Math.cos(to - this.body.rotation.y));
    this.body.rotation.y += Math.sign(d) * Math.min(Math.abs(d), step);
  }
}

const PALM_UP = -1.7;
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
  /** Holding wood, leaves or rope. */
  carrying = false;
  /** Walking bent and quietly. */
  sneaking = false;
  private get stance(): { rest: string; walk: string; speed: number } {
    if (this.carrying) return { rest: "carry", walk: "carrywalk", speed: 3 };
    if (this.sneaking) return { rest: "idle", walk: "sneak", speed: 2.6 };
    if (this.holding === "lamp" || this.holding === "torch") return { rest: "lamp", walk: "lampwalk", speed: 2.7 };
    return { rest: "idle", walk: "walk", speed: 2.5 };
  }

  constructor(gltf: GLTF, moves: GLTF, private readonly world: Region, spawn: { x: number; z: number; heading: number }) {
    super(gltf, moves);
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
      this.play(this.stance.rest);
      return;
    }
    const run = !this.carrying && ahead > 0 && k("ShiftLeft", "ShiftRight") > 0;
    const heading = Math.atan2(-right, ahead) + this.yaw;
    const dir = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
    // Models face +z in the engine, and yaw 0 looks along +z.
    const before = this.walked;
    let left = (run ? 5 : this.stance.speed) * dt;
    while (left > 0) {
      const d = Math.min(left, 0.15);
      left -= d;
      this.stepOnce(dir, d);
    }
    if (run) this.ran += Math.max(0, this.walked - before);
    this.play(run ? "run" : this.stance.walk, ahead < 0 ? -1 : this.carrying ? 1.3 : 1);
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
    if (this.world.height(x, z) - p.y > Math.hypot(x - p.x, z - p.z) * 1.1 + 0.02 || this.world.outside(x, z)) return;
    this.walked += Math.hypot(x - p.x, z - p.z);
    this.place(x, z);
  }

  look(dx: number, dy: number, sensitivity: number, invert: boolean) { this.turned += this.view.mouse(dx, dy, sensitivity, invert); }

  /** The camera sits behind the shoulder and comes closer when rock or ground is in the way. */
  camera(camera: THREE.PerspectiveCamera, dt: number, still: boolean) {
    const head = new THREE.Vector3(this.at.x, this.at.y + this.world.eyeHeight, this.at.z);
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
