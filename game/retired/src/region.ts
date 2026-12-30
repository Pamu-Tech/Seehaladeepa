import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { regionFiles } from "./files";
import { presets, type MissionFile, type Preset, type Quality, type RegionId } from "./types";

export type Assets = { models: Record<string, GLTF>; textures: Record<string, THREE.Texture>; json: Record<string, unknown>; data: Record<string, ArrayBuffer> };

/** Loads everything a region needs. It reports real bytes and can be cancelled. */
export async function loadAssets(region: RegionId, base: string, signal: AbortSignal, progress: (done: number, total: number) => void): Promise<Assets> {
  const list = regionFiles(region);
  const total = list.reduce((a, [, size]) => a + size, 0);
  let done = 0;
  const get = async (name: string) => {
    const res = await fetch(`${base}assets/${name}`, { signal });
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
  /** How far from the centre the player can walk. */
  readonly edge: number = 95;
  /** Trunks, tables and people, as circles. */
  readonly solid: { x: number; z: number; r: number; off?: boolean }[] = [];
  /** Water that is too deep to walk in. */
  deep(_x: number, _z: number) { return false; }
  /** Things that are there in only one telling. */
  private readonly told: { telling: string; object: THREE.Object3D; solid: { off?: boolean } }[] = [];
  readonly markers = new Map<string, THREE.Object3D>();
  protected preset: Preset = presets.medium;
  /** For people who ask their computer for less movement. */
  protected readonly still = matchMedia("(prefers-reduced-motion: reduce)").matches;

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

  /** Adds a person or a thing that stops the player. With a telling, it is only there in that telling. */
  place(object: THREE.Object3D, r: number, telling?: string) {
    const solid = { x: object.position.x, z: object.position.z, r, off: false };
    this.solid.push(solid);
    this.scene.add(object);
    if (telling) this.told.push({ telling, object, solid });
  }
  tell(telling: string | undefined) {
    for (const t of this.told) { t.object.visible = t.telling === telling; t.solid.off = !t.object.visible; }
  }

  protected glow(x: number, z: number): THREE.Object3D[] {
    const lamp = new THREE.PointLight(0xffc27a, 60, 24, 1.8);
    lamp.position.set(x - 0.3, 2.1, z);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.28, 0.15), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 2) }));
    glow.position.set(x - 0.04, 2.0, z);
    return [lamp, glow];
  }

  protected props(mission: MissionFile, kit = this.a.models.dig) {
    for (const p of mission.props) {
      const o = kit.scene.getObjectByName(p.asset);
      if (!o) throw new Error(`No model "${p.asset}"`);
      const holder = new THREE.Group();
      holder.add(o.clone());
      holder.position.set(p.x, this.height(p.x, p.z), p.z);
      holder.rotation.y = THREE.MathUtils.degToRad(p.heading);
      holder.traverse((m) => { m.castShadow = m.receiveShadow = true; });
      this.place(holder, p.radius, p.telling);
      if (p.light) this.scene.add(...this.glow(p.x, p.z));
    }
  }

  /** A small light above each piece of evidence and each person. The mission decides which ones show. */
  protected mark(mission: MissionFile) {
    const geometry = new THREE.OctahedronGeometry(0.09);
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.5), fog: false });
    const add = (id: string, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(x, y, z);
      m.visible = false;
      this.scene.add(m);
      this.markers.set(id, m);
    };
    for (const e of mission.evidence) add(e.id, e.x, e.y + 0.4, e.z);
    if (mission.tellings) { const { id, x, y, z } = mission.tellings.stand; add(id, x, y + 0.4, z); }
    for (const p of mission.people) if (!p.silent) add(p.id, p.x, this.height(p.x, p.z) + 2.15, p.z);
    for (const s of mission.steps) if (s.kind === "reach") add(s.id, s.x, this.height(s.x, s.z) + 2.2, s.z);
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

  update(seconds: number, _focus: THREE.Vector3, _eye: THREE.Vector3) {
    if (!this.still) for (const m of this.markers.values()) m.rotation.y = seconds;
  }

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
