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

export type Spot = { x: number; z: number; y: number; matrix: THREE.Matrix4 };
type Share = "trees" | "plants" | "all";
type Kind = { share: Share; spots: Spot[]; levels: { meshes: THREE.InstancedMesh[]; local: THREE.Matrix4[]; from: number; to: number }[] };

/** What every open-air place shares: a sky, a sun whose shadow follows the player, wind, and plants that get simpler with distance. */
export abstract class Outdoors extends Region {
  private readonly kinds: Kind[] = [];
  private readonly wind = { value: 0 };
  private readonly swaying = new Set<THREE.Material>();
  private lastSort = new THREE.Vector3(1e9, 0, 0);

  /** `towards` points from the ground to the sun. */
  constructor(a: Assets, sun: THREE.DirectionalLight, private readonly towards: THREE.Vector3) {
    super(a, sun);
    sun.shadow.camera = new THREE.OrthographicCamera(-34, 34, 34, -34, 1, 190);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.08;
  }

  protected sky(haze: THREE.Color, top: THREE.Color, glow: THREE.Color) {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { sun: { value: this.towards }, haze: { value: haze }, top: { value: top }, glow: { value: glow } },
      vertexShader: "varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 sun; uniform vec3 haze; uniform vec3 top; uniform vec3 glow; varying vec3 v;
        void main(){ vec3 d = normalize(v); float s = max(dot(d, sun), 0.0);
          vec3 c = mix(haze * 1.15, top, smoothstep(0.02, 0.6, d.y));
          c += glow * (pow(s, 6.0) * 0.28 + pow(s, 260.0) * 6.0);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const s = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), m);
    s.frustumCulled = false;
    s.renderOrder = -1;
    return s;
  }

  private sway(m: THREE.Material) {
    if (!(m as THREE.MeshStandardMaterial).alphaTest || this.swaying.has(m)) return;
    this.swaying.add(m);
    m.side = THREE.DoubleSide;
    m.onBeforeCompile = (s) => {
      s.uniforms.uWind = this.wind;
      s.vertexShader = "uniform float uWind;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec2 wp = instanceMatrix[3].xz;
          transformed.xz += vec2( sin( uWind * 1.3 + wp.x + uv.x * 5.0 ), cos( uWind * 1.1 + wp.y + uv.y * 5.0 ) ) * 0.035 / length( instanceMatrix[0].xyz );
        #endif`);
      // Leaves glow a little when the sun is behind them, and both faces are lit alike.
      s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.333 ) ) ), diffuseColor.rgb, 0.78 ) * vec3( 1.12, 0.95, 0.75 );").replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n normal = normalize( vNormal );").replace("#include <opaque_fragment>", "outgoingLight += diffuseColor.rgb * vec3( 0.13, 0.12, 0.03 );\n#include <opaque_fragment>");
    };
  }

  /** Draws many copies of one plant. Each name is one level of detail, and `bands` says between which distances it shows. */
  protected plant(share: Share, names: string[], spots: Spot[], bands: [number, number][], material?: THREE.Material) {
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
        p.forEach((m) => this.sway(m.material as THREE.Material));
        const meshes = p.map((m) => {
          const im = new THREE.InstancedMesh(m.geometry, material ?? m.material, spots.length);
          im.count = 0;
          im.frustumCulled = false;
          im.castShadow = i === 0;
          im.receiveShadow = i < 2;
          this.scene.add(im);
          return im;
        });
        return { meshes, local: p.map((m) => m.matrixWorld.clone()), from: bands[i][0], to: bands[i][1] };
      }),
    });
  }

  override setQuality(q: Quality) {
    super.setQuality(q);
    this.lastSort.set(1e9, 0, 0);
  }

  override update(seconds: number, focus: THREE.Vector3, eye: THREE.Vector3) {
    super.update(seconds, focus, eye);
    this.wind.value = this.still ? 0 : seconds;
    // Move the shadow in whole steps, so its edges do not shimmer.
    const g = 68 / (this.preset.shadow || 1024) * 8;
    this.sun.target.position.set(Math.round(focus.x / g) * g, 0, Math.round(focus.z / g) * g);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.towards, 95);
    if (this.lastSort.distanceToSquared(eye) > 9) this.sort(eye);
  }

  /** Gives each plant the level of detail its distance needs. Runs only after the camera has moved 3 m. */
  private sort(eye: THREE.Vector3) {
    this.lastSort.copy(eye);
    const edges = [0, this.preset.near, this.preset.mid, 1e9];
    const edge = (k: number) => (Number.isInteger(k) ? edges[k] : (edges[Math.floor(k)] + edges[Math.ceil(k)]) / 2);
    const m = new THREE.Matrix4();
    for (const kind of this.kinds) {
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
          level.meshes.forEach((mesh, k) => mesh.setMatrixAt(n, m.multiplyMatrices(p.matrix, level.local[k])));
          n++;
        }
        for (const mesh of level.meshes) {
          mesh.count = n;
          mesh.visible = n > 0;
          mesh.instanceMatrix.needsUpdate = true;
        }
      }
    }
  }
}
