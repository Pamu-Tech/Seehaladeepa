import * as THREE from "three";

/** A soft round dot, drawn once and shared by every glow. */
let dot: THREE.Texture | null = null;
export function softDot() {
  if (dot) return dot;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.35, "rgba(255,255,255,.45)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  dot = new THREE.CanvasTexture(c);
  return dot;
}
export function glow(colour: THREE.ColorRepresentation, size: number, fog = true) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: colour, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog }));
  s.scale.setScalar(size);
  return s;
}

const MAX = 260;
/** Small drops, dust and lights that fly for a moment. All of them are one drawing. */
export class Sparks {
  readonly points: THREE.Points;
  private readonly pos = new Float32Array(MAX * 3);
  private readonly col = new Float32Array(MAX * 3);
  private readonly speed = new Float32Array(MAX * 3);
  private readonly life = new Float32Array(MAX);
  private readonly fall = new Float32Array(MAX);
  private next = 0;
  private alive = 0;

  constructor(size: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size, map: softDot(), vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    this.points.frustumCulled = false;
    this.points.visible = false;
  }
  /** `gravity` below 0 lets them rise. */
  burst(at: THREE.Vector3, count: number, colour: THREE.Color, spread: number, up: number, gravity: number, seconds: number) {
    for (let i = 0; i < count; i++) {
      const k = this.next++ % MAX;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * spread;
      this.pos.set([at.x + Math.cos(a) * r * 0.25, at.y + Math.random() * 0.2, at.z + Math.sin(a) * r * 0.25], k * 3);
      this.speed.set([Math.cos(a) * r, up * (0.5 + Math.random() * 0.7), Math.sin(a) * r], k * 3);
      this.col.set([colour.r, colour.g, colour.b], k * 3);
      this.life[k] = seconds * (0.6 + Math.random() * 0.5);
      this.fall[k] = gravity;
    }
    this.alive = Math.max(this.alive, seconds * 1.1);
  }
  update(dt: number) {
    this.points.visible = this.alive > 0;
    if (this.alive <= 0) return;
    this.alive -= dt;
    for (let k = 0; k < MAX; k++) {
      this.life[k] -= dt;
      if (this.life[k] <= 0) { this.pos[k * 3 + 1] = -999; continue; }
      this.speed[k * 3 + 1] -= this.fall[k] * dt;
      for (let i = 0; i < 3; i++) this.pos[k * 3 + i] += this.speed[k * 3 + i] * dt;
      if (this.life[k] < 0.4) for (let i = 0; i < 3; i++) this.col[k * 3 + i] *= 1 - dt * 5;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}
