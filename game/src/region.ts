import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { regionFiles } from "./files";
import type { Flames } from "./flames";
import { presets, type Mood, type Preset, type Quality, type RegionId, type Thing } from "./types";

export type Assets = { models: Record<string, GLTF>; textures: Record<string, THREE.Texture>; json: Record<string, unknown>; data: Record<string, ArrayBuffer> };

/** Loads everything a region needs. It reports real bytes and can be cancelled. */
export async function loadAssets(region: RegionId, base: string, signal: AbortSignal, progress: (done: number, total: number) => void): Promise<Assets> {
  const list = regionFiles(region);
  const total = list.reduce((a, [, size]) => a + size, 0);
  let done = 0;
  const get = async (name: string) => {
    const res = await fetch(`${base}${name.endsWith(".json") ? "data" : "assets"}/${name}`, { signal });
    if (!res.ok) throw new Error(`${name}: ${res.status}`);
    if (!res.body) return res.arrayBuffer();
    const chunks: Uint8Array[] = [];
    const reader = res.body.getReader();
    for (;;) {
      const { done: end, value } = await reader.read();
      if (end) break;
      chunks.push(value);
      done += value.length;
      progress(done, total);
    }
    return new Blob(chunks as BlobPart[]).arrayBuffer();
  };
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const texture = (bitmap: ImageBitmap, colour: boolean) => {
    const t = new THREE.Texture(bitmap);
    t.flipY = false;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const a: Assets = { models: {}, textures: {}, json: {}, data: {} };
  await Promise.all(
    list.map(async ([name]) => {
      const data = await get(name);
      if (name.endsWith(".glb")) a.models[name.slice(0, -4)] = await loader.parseAsync(data, "");
      else if (name.endsWith(".webp")) a.textures[name] = texture(await createImageBitmap(new Blob([data]), { imageOrientation: "flipY" }), name.includes("color"));
      else if (name.endsWith(".json")) a.json[name] = JSON.parse(new TextDecoder().decode(data));
      else a.data[name] = data;
    }),
  );
  return a;
}

/** One place in the game: what it looks like, where the ground is, and what stops the player. */
export abstract class Region {
  readonly scene = new THREE.Scene();
  abstract readonly height: (x: number, z: number) => number;
  /** A light mesh that stops the player and the camera. It is not drawn. */
  abstract readonly collider: THREE.Mesh;
  abstract readonly cameraDistance: number;
  /** Where the camera aims, above the player's feet. */
  readonly eyeHeight: number = 1.55;
  /** How far from the centre the player can walk. */
  readonly edge: number = 95;
  outside(x: number, z: number) { return Math.hypot(x, z) > this.edge; }
  /** Trunks and people, as circles. */
  readonly solid: { x: number; z: number; r: number; off?: boolean }[] = [];
  /** Water that is too deep to walk in. */
  deep(_x: number, _z: number) { return false; }
  protected preset: Preset = presets.medium;
  /** For players who want less movement. */
  still = false;

  constructor(protected readonly a: Assets, readonly sun: THREE.DirectionalLight | THREE.SpotLight) {
    this.scene.add(sun, sun.target);
  }

  /** Soft light from all around, taken from a sky or a room colour. */
  protected light(renderer: THREE.WebGLRenderer, dome: THREE.Object3D, floor: number, floorY: number, strength: number) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const probe = new THREE.Scene();
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 24), new THREE.MeshBasicMaterial({ color: floor }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = floorY;
    probe.add(dome, ground);
    this.scene.environment = pmrem.fromScene(probe, 0.03, 0.1, 1000).texture;
    this.scene.environmentIntensity = strength;
    pmrem.dispose();
    ground.geometry.dispose();
    ground.material.dispose();
  }

  /** Where a thing of the mission stands, and its model. `shown` hides what was picked up. */
  readonly things = new Map<string, { data: Thing; at: THREE.Vector3; model: THREE.Object3D | null }>();
  /** The place that shots and people can be measured from, besides people. Only the shore has a ship. */
  readonly ship: THREE.Object3D | null = null;
  /** The part of the ship that tilts with the waves. People on board belong to it. */
  readonly boards: THREE.Object3D | null = null;
  /** Steering, only at sea. Says what just happened. */
  steer(_steer: number, _dt: number): "good" | "side" | "land" | null { return null; }
  /** For the helmsman, in radians: where the light on the shore lies, and where the next great wave comes from. More than 0 is to the right. */
  helm(): { light: number; wave: number | null } { return { light: 0, wave: null }; }
  /** Height of the deck above the middle of the ship. */
  deck(_z: number) { return 0; }
  /** Changes light, sky and sea. */
  mood(_m: Mood, _atOnce: boolean) {}
  /** Something that a scene asks for by name. */
  event(_name: string) {}
  /** Shows the parts of the camp that are built, at the chosen place. */
  camp(_place: string | null, _built: string[]): void {}
  /** Makes the place fit a step, whatever a scene moved before. */
  settle(_step: string, _past: (id: string) => boolean) {}
  /** A step has begun without a cut. `past` tells which steps are done. */
  passed(_past: (id: string) => boolean) {}
  /** Where people play drums and flutes. */
  readonly music: { x: number; y: number; z: number } | null = null;
  /** Fires and lamps, in places that have them. */
  readonly flames: Flames | null = null;

  /** A model from any of the place's files. */
  model(name: string) {
    for (const g of Object.values(this.a.models)) { const o = g.scene.getObjectByName(name); if (o) return o; }
    throw new Error(`No model "${name}"`);
  }
  /** Something for a hand. A lamp or a torch burns. */
  carry(name: string): THREE.Object3D {
    const g = new THREE.Group();
    g.add(this.model(name).clone());
    if (["lamp", "torch"].includes(name)) {
      g.add(this.model(`${name}_flame`).clone());
      const at = new THREE.Group();
      at.name = "flame";
      if (name === "lamp") { at.position.set(0, 0.16, 0.14); this.flames?.add(at, 0.9, 7); } else { at.position.set(0, 0.44, 0); this.flames?.add(at, 1.7, 11); }
      g.add(at);
    }
    if (["letter", "spindle"].includes(name)) g.rotation.set(0, Math.PI / 2, 0);
    return g;
  }
  protected put(list: Thing[]) {
    for (const data of list) {
      const at = new THREE.Vector3(data.x, this.height(data.x, data.z) + (data.y ?? 0), data.z);
      let model: THREE.Object3D | null = null;
      if (data.model) {
        model = new THREE.Group();
        model.add(this.model(data.model).clone());
        model.position.copy(at);
        model.rotation.y = THREE.MathUtils.degToRad(data.heading ?? 0);
        model.traverse((m) => { m.castShadow = m.receiveShadow = true; });
        this.scene.add(model);
      }
      this.things.set(data.id, { data, at, model });
    }
  }

  setQuality(q: Quality) {
    this.preset = presets[q];
    const size = this.preset.shadow;
    this.sun.castShadow = size > 0;
    if (size && this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
  }

  abstract update(seconds: number, dt: number, focus: THREE.Vector3, eye: THREE.Vector3): void;

  dispose() {
    const done = new Set<{ dispose(): void }>();
    const drop = (o: THREE.Object3D) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      done.add(mesh.geometry);
      for (const m of [mesh.material].flat()) {
        for (const v of Object.values(m)) if (v instanceof THREE.Texture) done.add(v);
        done.add(m);
      }
      if (o instanceof THREE.InstancedMesh) done.add(o);
      if (o instanceof THREE.SkinnedMesh) done.add(o.skeleton);
    };
    this.scene.traverse(drop);
    for (const g of Object.values(this.a.models)) g.scene.traverse(drop);
    drop(this.collider);
    if (this.scene.environment) done.add(this.scene.environment);
    this.sun.shadow.map?.dispose();
    done.forEach((d) => d.dispose());
    this.scene.clear();
  }
}
