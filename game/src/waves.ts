/** The sea's movement, the same in the water's shader and for the ship. Lengths in metres, no 3D code. */
export const swell = [[0.9, 0.44, 0.1, 0.9], [0.35, -0.94, 0.17, 1.25], [-0.75, 0.66, 0.29, 1.7], [0.99, 0.14, 0.055, 0.62]] as const; // direction x, z, how close together, speed
const share = [0.34, 0.22, 0.11, 0.5];
/** One great wave that rolls towards the ship: where its crest is, where it goes and how high it is. */
export type Ridge = { x: number; z: number; dx: number; dz: number; height: number };
export const none: Ridge = { x: 0, z: 0, dx: 1, dz: 0, height: 0 };

export function seaHeight(x: number, z: number, t: number, power: number, r: Ridge) {
  let h = 0;
  swell.forEach(([dx, dz, k, w], i) => { h += share[i] * Math.sin((dx * x + dz * z) * k + t * w); });
  const along = (x - r.x) * r.dx + (z - r.z) * r.dz;
  return h * power + r.height * Math.exp(-((along / 9) ** 2));
}
export const seaShader = `
  uniform float t, power; uniform vec4 ridge; uniform float crest;
  float seaHeight(vec2 p){
    float h = ${swell.map(([dx, dz, k, w], i) => `${share[i].toFixed(2)} * sin((${dx.toFixed(3)} * p.x + ${dz.toFixed(3)} * p.y) * ${k.toFixed(3)} + t * ${w.toFixed(3)})`).join(" + ")};
    float along = dot(p - ridge.xy, ridge.zw) / 9.0;
    return h * power + crest * exp(-along * along);
  }`;

/** Steering through the storm, without any 3D code. Heading 0 is towards the light on the shore. The ship can never sink. */
export type Voyage = { x: number; z: number; heading: number; turn: number; push: number; waves: number; met: number };
export const voyageFrom = { x: -470, z: 70, end: -165 };
const comes = [0.5, -0.55, 0.3, -0.35]; // Where each great wave comes from, in radians from the way to the shore.
const every = 78; // Metres between great waves.
export const setSail = (): Voyage => ({ x: voyageFrom.x, z: voyageFrom.z, heading: -0.5, turn: 0, push: 0, waves: 0, met: 0 });
/** `steer` is -1 for left, 1 for right. Returns what just happened, if anything. */
export function sail(v: Voyage, steer: number, dt: number): "good" | "side" | null {
  v.turn += (steer * 0.42 - v.turn) * Math.min(1, dt * 2.2);
  v.heading += v.turn * dt;
  // Wind and helmsman help a little, so that nobody sails in circles.
  if (Math.abs(v.heading) > 1.15) v.heading -= Math.sign(v.heading) * dt * 0.6;
  v.push = Math.max(0, v.push - dt * 0.45);
  const speed = 8.2 * (1 - 0.75 * Math.min(1, v.push));
  v.x += Math.max(0.6, Math.cos(v.heading)) * speed * dt;
  v.z += Math.sin(v.heading) * speed * dt;
  v.z = Math.max(-110, Math.min(110, v.z));
  if (v.x < voyageFrom.x + every * (v.waves + 0.75) || v.waves >= comes.length) return null;
  const off = Math.abs(v.heading - comes[v.waves++]);
  if (off < 0.42) { v.met++; return "good"; }
  v.push = 1;
  return "side";
}
/** The great wave ahead. It reaches the ship at the moment when `sail` judges it. */
export function ridgeFor(v: Voyage): Ridge {
  if (v.waves >= comes.length) return none;
  const left = voyageFrom.x + every * (v.waves + 0.75) - v.x;
  if (left > 62) return none;
  const a = comes[v.waves];
  const dx = -Math.cos(a), dz = -Math.sin(a); // It rolls against the ship.
  const far = left * 1.7;
  return { x: v.x - dx * far, z: v.z - dz * far, dx, dz, height: 3.4 * smoothIn(62, 40, left) };
}
const smoothIn = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Where the next great wave comes from, once it can be seen. */
export const nextWave = (v: Voyage) => (v.waves < comes.length && voyageFrom.x + every * (v.waves + 0.75) - v.x < 62 ? comes[v.waves] : null);
/** Where the light on the shore lies, from the ship. */
export const towardsShore = (v: Voyage) => Math.atan2(-v.z, -v.x);
export const sailed = (v: Voyage) => v.x >= voyageFrom.end;
