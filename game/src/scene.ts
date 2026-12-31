import * as THREE from "three";
import type { Crowd } from "./crowd";
import { lengthOf, lineAt, shotAt } from "./mission";
import type { Region } from "./region";
import type { Act, Line, Scene, Shot, V3 } from "./types";

/** Puts the camera where a shot wants it. */
export class Camera {
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(private readonly crowd: Crowd, private readonly region: Region) {}
  place(camera: THREE.PerspectiveCamera, shot: Shot, share: number, still: boolean) {
    // With less movement, each shot is one quiet picture from the middle of its path.
    const k = still ? 0.5 : share * share * (3 - 2 * share) * 0.65 + share * 0.35;
    // Heights in the open count from the ground, or from the sea.
    const point = (v: V3, out: THREE.Vector3) => out.set(v[0], v[1] + (shot.on ? 0 : Math.max(0, this.region.height(v[0], v[2]))), v[2]);
    point(shot.from, this.from).lerp(point(shot.to ?? shot.from, this.to), k);
    const look = point(shot.look, new THREE.Vector3()).lerp(point(shot.lookTo ?? shot.look, this.to), k);
    if (shot.on) {
      let yaw: number;
      if (shot.on === "ship") { this.at.copy(this.region.ship!.position); yaw = this.region.ship!.rotation.y; } else yaw = this.crowd.frame(shot.on, this.at);
      this.from.applyAxisAngle(this.up, yaw).add(this.at);
      look.applyAxisAngle(this.up, yaw).add(this.at);
    }
    camera.position.copy(this.from);
    camera.lookAt(look);
    this.lens(camera, shot.lens ?? 50);
  }
  lens(camera: THREE.PerspectiveCamera, lens: number) {
    if (Math.abs(camera.fov - lens) < 0.01) return;
    camera.fov = lens;
    camera.updateProjectionMatrix();
  }
}

/** One story scene in real time. It can be paused by not calling `update`, and skipped by not finishing it. */
export class Story {
  private t = 0;
  private done = 0;
  line: Line | null = null;
  shot = -1;
  private readonly acts: Act[];

  constructor(readonly scene: Scene, private readonly crowd: Crowd, private readonly camera: Camera, private readonly event: (a: Act) => void) {
    this.acts = [...scene.acts].sort((a, b) => a.at - b.at);
  }
  get share() { return this.t / lengthOf(this.scene); }

  /** Returns false when the scene is over. */
  update(dt: number, camera: THREE.PerspectiveCamera, still: boolean) {
    while (this.done < this.acts.length && this.acts[this.done].at <= this.t) this.act(this.acts[this.done++]);
    this.line = lineAt(this.scene, this.t);
    const now = shotAt(this.scene, this.t);
    this.shot = now.index;
    this.camera.place(camera, now.shot, now.share, still);
    this.t += dt;
    return this.t < lengthOf(this.scene);
  }
  private act(a: Act) {
    if (a.event || a.title || a.mood) this.event(a);
    if (!a.who) return;
    const p = this.crowd.get(a.who);
    if (a.to) this.crowd.lead(a.who, a.to, a.seconds ?? 0);
    if (a.heading !== undefined) p.person.body.rotation.y = THREE.MathUtils.degToRad(a.heading);
    if (a.play) { p.goal = null; p.rest = a.play; p.person.play(a.play); }
    if (a.feel) p.feel = a.feel;
    if (a.holds !== undefined) this.crowd.hold(a.who, a.holds);
  }
}
