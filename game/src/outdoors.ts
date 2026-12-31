import * as THREE from "three";
import { Region, type Assets } from "./region";
import { presets, type Quality } from "./types";

/** Mist that thins out with height, for every material. */
export function useHeightFog() {
  const c = THREE.ShaderChunk as Record<string, string>;
  if (c.fog_vertex.includes("vFogY")) return;
  c.fog_pars_vertex = c.fog_pars_vertex.replace("varying float vFogDepth;", "varying float vFogDepth;\n\tvarying float vFogY;");
  c.fog_vertex = c.fog_vertex.replace("vFogDepth = - mvPosition.z;", "vFogDepth = - mvPosition.z;\n\tvFogY = cameraPosition.y + ( transpose( mat3( viewMatrix ) ) * mvPosition.xyz ).y;");
  c.fog_pars_fragment = c.fog_pars_fragment.replace("varying float vFogDepth;", "varying float vFogDepth;\n\tvarying float vFogY;");
  c.fog_fragment = c.fog_fragment.replace("gl_FragColor.rgb = mix", "fogFactor *= mix( 1.0, 0.72, smoothstep( 0.0, 70.0, vFogY ) );\n\tgl_FragColor.rgb = mix");
}

export function random(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Positions of the copies that are in view, as a picture. The usual buffer makes some graphics drivers wait 0.2 s after every change. */
class Copies {
  readonly map: THREE.DataTexture;
  readonly uniform: { value: THREE.DataTexture };
  constructor(most: number) {
    this.map = new THREE.DataTexture(new Float32Array(WIDE * 4 * 4 * Math.max(1, Math.ceil(most / WIDE))), WIDE * 4, Math.max(1, Math.ceil(most / WIDE)), THREE.RGBAFormat, THREE.FloatType);
    this.map.needsUpdate = true;
    this.uniform = { value: this.map };
  }
  set(n: number, m: THREE.Matrix4) { m.toArray(this.map.image.data as Float32Array, n * 16); }
}
const WIDE = 64;
const fetchCopy = `uniform highp sampler2D uCopies;
  mat4 copyAt() { ivec2 c = ivec2( ( gl_InstanceID % ${WIDE} ) * 4, gl_InstanceID / ${WIDE} ); return mat4( texelFetch( uCopies, c, 0 ), texelFetch( uCopies, c + ivec2( 1, 0 ), 0 ), texelFetch( uCopies, c + ivec2( 2, 0 ), 0 ), texelFetch( uCopies, c + ivec2( 3, 0 ), 0 ) ); }
  #define instanceMatrix copyAt()
`;

export type Spot = { x: number; z: number; y: number; matrix: THREE.Matrix4 };
type Share = "trees" | "plants" | "all";
type Kind = { share: Share; spots: Spot[]; levels: { meshes: THREE.InstancedMesh[]; copies: Copies[]; local: THREE.Matrix4[]; from: number; to: number }[] };

/** What every open-air place shares: a sky, a sun whose shadow follows the player, wind, and plants that get simpler with distance. */
export abstract class Outdoors extends Region {
  private readonly kinds: Kind[] = [];
  private readonly wind = { value: 0 };
  protected readonly gust = { value: 1 };
  private lastSort = new THREE.Vector3(1e9, 0, 0);
  private waiting: Kind[] = [];

  /** `towards` points from the ground to the sun. */
  constructor(a: Assets, sun: THREE.DirectionalLight, protected readonly towards: THREE.Vector3) {
    super(a, sun);
    sun.shadow.camera = new THREE.OrthographicCamera(-34, 34, 34, -34, 1, 190);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.08;
  }

  /** The material for one set of copies. Leaves bend more the higher they are, so trunks stand still. */
  private dress<M extends THREE.Material>(m: M, copies: Copies, amount: number): M {
    const own = m.clone() as M;
    own.onBeforeCompile = (s) => {
      s.uniforms.uWind = this.wind;
      s.uniforms.uGust = this.gust;
      s.uniforms.uCopies = copies.uniform;
      s.vertexShader = "uniform float uWind, uGust;\n" + fetchCopy + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        vec2 wp = instanceMatrix[3].xz;
        float up = max( 0.0, ( instanceMatrix * vec4( transformed, 1.0 ) ).y - instanceMatrix[3].y );
        transformed.xz += vec2( sin( uWind * 1.3 + wp.x + up ), cos( uWind * 1.1 + wp.y + up * 1.3 ) ) * min( up, 7.0 ) * ${amount.toFixed(3)} * uGust / length( instanceMatrix[0].xyz );`);
    };
    own.customProgramCacheKey = () => `copies ${amount}`;
    return own;
  }

  /** Draws many copies of one plant. Each name is one level of detail, and `bands` says between which distances it shows. */
  protected plant(share: Share, names: string[], spots: Spot[], bands: [number, number][], sway = 0.012) {
    const find = (name: string) => {
      for (const g of Object.values(this.a.models)) { const o = g.scene.getObjectByName(name); if (o) { g.scene.updateMatrixWorld(true); return o; } }
      throw new Error(`No model "${name}"`);
    };
    this.kinds.push({
      share,
      spots,
      levels: names.map((n, i) => {
        const p: THREE.Mesh[] = [];
        find(n).traverse((o) => { if ((o as THREE.Mesh).isMesh) p.push(o as THREE.Mesh); });
        const copies = p.map(() => new Copies(spots.length));
        const meshes = p.map((m, k) => {
          const im = new THREE.InstancedMesh(m.geometry, this.dress(m.material as THREE.Material, copies[k], sway), spots.length);
          im.count = 0;
          im.frustumCulled = false;
          im.castShadow = i === 0;
          im.customDepthMaterial = this.dress(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), copies[k], sway);
          im.receiveShadow = i < 2;
          this.scene.add(im);
          return im;
        });
        return { meshes, copies, local: p.map((m) => m.matrixWorld.clone()), from: bands[i][0], to: bands[i][1] };
      }),
    });
  }

  override setQuality(q: Quality) {
    super.setQuality(q);
    this.lastSort.set(1e9, 0, 0);
  }

  update(seconds: number, _dt: number, focus: THREE.Vector3, eye: THREE.Vector3) {
    this.wind.value = this.still ? 0 : seconds;
    // Move the shadow in whole steps, so its edges do not shimmer.
    const g = 68 / (this.preset.shadow || 1024) * 8;
    this.sun.target.position.set(Math.round(focus.x / g) * g, 0, Math.round(focus.z / g) * g);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.towards, 95);
    // Rooms under the ground lie far to the east, and nothing grows there.
    if (eye.x > 500) {
      if (this.lastSort.x < 1e8) for (const k of this.kinds) for (const l of k.levels) for (const m of l.meshes) m.visible = false;
      this.lastSort.set(1e9, 0, 0);
      this.waiting = [];
      return;
    }
    const moved = this.lastSort.distanceToSquared(eye);
    if (moved > 9) {
      this.lastSort.copy(eye);
      this.waiting = [...this.kinds];
      // After a jump everything must be right at once. While walking, one kind each frame, or the graphics chip would stall.
      if (moved > 400) while (this.waiting.length) this.sort(this.waiting.pop()!);
    }
    const next = this.waiting.pop();
    if (next) this.sort(next);
  }

  /** Gives each plant of one kind the level of detail that its distance needs. */
  private sort(kind: Kind) {
    const eye = this.lastSort;
    const edges = [0, this.preset.near, this.preset.mid, 1e9];
    const edge = (k: number) => (Number.isInteger(k) ? edges[k] : (edges[Math.floor(k)] + edges[Math.ceil(k)]) / 2);
    const m = new THREE.Matrix4();
    const share = kind.share === "all" ? 1 : this.preset[kind.share] / presets.high[kind.share];
    const count = Math.round(kind.spots.length * share);
    for (const level of kind.levels) {
      const a = edge(level.from) ** 2;
      const b = edge(level.to) ** 2;
      let n = 0;
      for (let s = 0; s < count; s++) {
        const p = kind.spots[s];
        const d = (p.x - eye.x) ** 2 + (p.z - eye.z) ** 2;
        if (d < a || d >= b) continue;
        level.copies.forEach((c, k) => c.set(n, m.multiplyMatrices(p.matrix, level.local[k])));
        n++;
      }
      level.meshes.forEach((mesh, k) => {
        mesh.count = n;
        mesh.visible = n > 0;
        if (n) level.copies[k].map.needsUpdate = true;
      });
    }
  }
}
