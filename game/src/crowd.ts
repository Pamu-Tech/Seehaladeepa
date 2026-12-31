import * as THREE from "three";
import { Person } from "./player";
import type { Assets, Region } from "./region";
import type { Feel, MissionFile, Place } from "./types";

type Member = {
  id: string; person: Person; here: boolean; rest: string; follow: number;
  /** Walks to a place by himself. */
  goal: { x: number; z: number; heading: number; play: string } | null;
  /** Moved by a scene, in a given time. */
  led: { from: [number, number]; to: [number, number]; at: number; seconds: number } | null;
  /** Walks to and fro. */
  pace?: { walk: [[number, number], [number, number]]; seconds: number; t: number } | null;
  feel: Feel | null; walking: boolean;
};
const rad = THREE.MathUtils.degToRad;

/** Everybody in a mission: where they stand, walk, sit and look, and who follows the player. */
export class Crowd {
  readonly all = new Map<string, Member>();
  /** The camp that the player chose. */
  site = new THREE.Vector3();
  private readonly way = new THREE.Vector3();

  constructor(m: MissionFile, a: Assets, private readonly region: Region, player: Person) {
    for (const p of m.people) {
      const person = p.id === m.player ? player : new Person(a.models[p.model], a.models[`moves_${p.moves}`], "idle", p.grey);
      person.body.visible = false;
      region.scene.add(person.body);
      this.all.set(p.id, { id: p.id, person, here: false, rest: "idle", follow: -1, goal: null, led: null, feel: null, walking: false });
    }
  }
  get(id: string) { const p = this.all.get(id); if (!p) throw new Error(`No person "${id}"`); return p; }

  /** Gives someone a place. `atOnce` is for cuts; otherwise the person walks there. */
  put(id: string, place: Place | null, atOnce: boolean) {
    const p = this.get(id);
    const { body } = p.person;
    p.led = null;
    p.goal = null;
    p.pace = null;
    p.feel = null;
    this.hold(id, place?.holds ?? null);
    if (!place) { p.here = body.visible = false; p.follow = -1; return; }
    const follow = place.play === "follow";
    if (follow) { if (p.follow < 0) p.follow = [...this.all.values()].filter((x) => x.follow >= 0).length; } else p.follow = -1;
    const parent = place.on === "ship" ? this.region.boards! : this.region.scene;
    const x = place.x + (place.on === "camp" ? this.site.x : 0);
    const z = place.z + (place.on === "camp" ? this.site.z : 0);
    const snap = atOnce || !p.here || body.parent !== parent || place.on === "ship";
    p.here = body.visible = true;
    p.rest = follow ? "idle" : (place.play ?? "idle");
    if (!snap) { if (!follow) p.goal = { x, z, heading: rad(place.heading), play: p.rest }; return; }
    parent.add(body);
    body.position.set(x, place.on === "ship" ? this.region.deck(z) : this.region.height(x, z), z);
    body.rotation.set(0, rad(place.heading), 0);
    p.person.play(p.rest);
  }
  /** Gives somebody a lamp, a torch or a letter. */
  hold(id: string, name: string | null) {
    const { person } = this.get(id);
    if (person.holding === name) return;
    const before = person.hold(name, name ? this.region.carry(name) : null);
    if (before) this.region.flames?.drop(before.getObjectByName("flame") ?? before);
  }
  /** Joins the player, as the last of the line. */
  join(id: string) {
    const p = this.get(id);
    p.goal = null;
    p.rest = "idle";
    p.follow = Math.max(-1, ...[...this.all.values()].map((x) => x.follow)) + 1;
  }
  lead(id: string, to: [number, number], seconds: number) {
    const p = this.get(id);
    const { position: at } = p.person.body;
    if (seconds > 0) { p.led = { from: [at.x, at.z], to, at: 0, seconds }; return; }
    this.region.scene.add(p.person.body);
    p.here = p.person.body.visible = true;
    at.set(to[0], this.region.height(...to), to[1]);
  }
  /** Walks to and fro between two places, with a short stop at each end. */
  pace(id: string, walk: [[number, number], [number, number]], seconds: number) { this.get(id).pace = { walk, seconds, t: Math.random() * seconds }; }
  /** Where somebody stands in the world, and which way they face. Works on the rolling ship too. */
  frame(id: string, out: THREE.Vector3) {
    const { body } = this.get(id).person;
    body.updateWorldMatrix(true, false);
    this.way.setFromMatrixColumn(body.matrixWorld, 2);
    out.setFromMatrixPosition(body.matrixWorld);
    return Math.atan2(this.way.x, this.way.z);
  }

  /** `leader` is the person the player moves, who is left alone here. */
  update(dt: number, leader: string | null, speaker: string | null, feel: Feel | null, eye: THREE.Vector3, forward: THREE.Vector3) {
    const front = leader ? this.get(leader).person.body : null;
    for (const p of this.all.values()) {
      if (!p.here) continue;
      const { body } = p.person;
      p.person.talking = speaker === p.id;
      p.person.feel = p.person.talking && feel ? feel : p.feel;
      if (p.id !== leader) this.step(p, dt, front);
      // Nobody sees those behind the camera, so they are not drawn.
      this.way.setFromMatrixPosition(body.matrixWorld).sub(eye);
      const seen = this.way.dot(forward) > -4 && this.way.lengthSq() < 160 ** 2;
      p.person.show(seen);
      if (seen) p.person.update(dt);
    }
  }
  private step(p: Member, dt: number, front: THREE.Object3D | null) {
    const { body } = p.person;
    if (p.led) {
      const l = p.led;
      l.at = Math.min(l.seconds, l.at + dt);
      const k = l.at / l.seconds;
      const [dx, dz] = [l.to[0] - l.from[0], l.to[1] - l.from[1]];
      const speed = Math.hypot(dx, dz) / l.seconds;
      const x = l.from[0] + dx * k, z = l.from[1] + dz * k;
      body.position.set(x, this.region.height(x, z), z);
      p.person.turn(Math.atan2(dx, dz), dt * 6);
      p.person.play(speed > 3.2 ? "run" : "walk", speed > 3.2 ? speed / 4.6 : speed / 1.7);
      if (k >= 1) { p.led = null; p.person.play((p.rest = "idle")); }
      return;
    }
    if (p.pace) {
      const { walk: [a, b], seconds } = p.pace;
      p.pace.t += dt;
      const turn = Math.floor(p.pace.t / seconds) % 2;
      const [from, to] = turn ? [b, a] : [a, b];
      const k = THREE.MathUtils.clamp(((p.pace.t % seconds) / seconds) * 1.25, 0, 1);
      const x = from[0] + (to[0] - from[0]) * k, z = from[1] + (to[1] - from[1]) * k;
      body.position.set(x, this.region.height(x, z), z);
      p.person.turn(Math.atan2(to[0] - from[0], to[1] - from[1]), dt * 4);
      p.person.play(k < 1 ? (p.person.holding ? "lampwalk" : "walk") : p.person.holding ? "lamp" : "idle", k < 1 ? 0.8 : 1);
      return;
    }
    let to: { x: number; z: number } | null = p.goal;
    let near = 0.25;
    if (!to && p.follow >= 0 && front) {
      // Side by side behind the player, two in a row.
      const back = 1.7 + Math.floor(p.follow / 2) * 1.3;
      const side = (p.follow % 2 ? 1 : -1) * 0.85;
      const yaw = front.rotation.y;
      to = { x: front.position.x - Math.sin(yaw) * back + Math.cos(yaw) * side, z: front.position.z - Math.cos(yaw) * back - Math.sin(yaw) * side };
      near = p.walking ? 0.35 : 1.3;
    }
    if (!to) return;
    const dx = to.x - body.position.x, dz = to.z - body.position.z;
    const far = Math.hypot(dx, dz);
    p.walking = far > near;
    if (!p.walking) {
      if (p.goal) { p.person.turn(p.goal.heading, dt * 5); p.person.play(p.goal.play); if (Math.abs(Math.sin((body.rotation.y - p.goal.heading) / 2)) < 0.03) p.goal = null; }
      else p.person.play("idle");
      return;
    }
    const run = far > 4.5;
    const go = Math.min(far, (run ? 5.4 : 2.4) * dt);
    let x = body.position.x + (dx / far) * go, z = body.position.z + (dz / far) * go;
    for (const s of this.region.solid) {
      if (s.off) continue;
      const q = Math.hypot(x - s.x, z - s.z), min = s.r + 0.3;
      if (q >= min || q < 1e-4) continue;
      // Round a trunk, and never stuck in front of it.
      const turn = Math.sign((x - s.x) * dz - (z - s.z) * dx) || 1;
      const a = Math.atan2(z - s.z, x - s.x) - turn * (go / min);
      x = s.x + Math.cos(a) * min; z = s.z + Math.sin(a) * min;
    }
    p.person.turn(Math.atan2(x - body.position.x, z - body.position.z), dt * 9);
    body.position.set(x, this.region.height(x, z), z);
    p.person.play(run ? "run" : "walk", run ? 1.15 : 1.3);
  }
}
