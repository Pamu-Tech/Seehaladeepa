import * as THREE from "three";
import { glow } from "./sparks";

const LAMPS = 3;
type Flame = { at: THREE.Object3D; size: number; power: number; halo: THREE.Sprite; lit: boolean };
/**
 * Fires, torches and lamps. Every flame glows, but only the nearest three really light the ground, because each real light makes every pixel dearer.
 */
export class Flames {
  private readonly all: Flame[] = [];
  private readonly lamps = Array.from({ length: LAMPS }, () => new THREE.PointLight(0xff8a3c, 0, 15, 1.5));
  private readonly here = new THREE.Vector3();
  constructor(scene: THREE.Scene) { scene.add(...this.lamps); }

  /** `at` may move, like a torch in a hand. */
  add(at: THREE.Object3D, size: number, power: number, colour: THREE.ColorRepresentation = new THREE.Color(0.9, 0.38, 0.1)) {
    const halo = glow(colour, size);
    at.add(halo);
    const f = { at, size, power, halo, lit: true };
    this.all.push(f);
    return f;
  }
  drop(at: THREE.Object3D) {
    const i = this.all.findIndex((f) => f.at === at);
    if (i < 0) return;
    this.all[i].halo.removeFromParent();
    this.all.splice(i, 1);
  }
  update(t: number, focus: THREE.Vector3) {
    const near = this.all.filter((f) => f.lit && shown(f.at)).map((f) => ({ f, far: this.here.setFromMatrixPosition(f.at.matrixWorld).distanceTo(focus) - f.power * 0.2 })).sort((a, b) => a.far - b.far);
    for (const [i, f] of this.all.entries()) f.halo.scale.setScalar(f.size * (1 + 0.1 * Math.sin(t * 9 + i * 2.1) * Math.sin(t * 5.3 + i)));
    this.lamps.forEach((l, i) => {
      const n = near[i];
      l.intensity = n ? n.f.power * (0.9 + 0.12 * Math.sin(t * 11 + i) * Math.sin(t * 7.3)) * THREE.MathUtils.smoothstep(46 - n.far, 0, 10) : 0;
      if (n) l.position.setFromMatrixPosition(n.f.at.matrixWorld);
    });
  }
}
function shown(o: THREE.Object3D | null) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
