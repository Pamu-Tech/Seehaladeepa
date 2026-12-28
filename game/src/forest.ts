import * as THREE from "three";
import { Region, type Assets } from "./region";
import { makeHeight } from "./terrain";
import { presets, type MissionFile, type Quality, type TerrainFile } from "./types";

const FOG = new THREE.Color(0xa9bda6);
const SUN = new THREE.Vector3(0.62, 0.55, 0.38).normalize(); // A morning sun, because the mouth faces east.

/** Mist that thins out with height, for every material. */
function useHeightFog() {
  const c = THREE.ShaderChunk as Record<string, string>;
  if (c.fog_vertex.includes("vFogY")) return;
  c.fog_pars_vertex = c.fog_pars_vertex.replace("varying float vFogDepth;", "varying float vFogDepth;\n\tvarying float vFogY;");
  c.fog_vertex = c.fog_vertex.replace("vFogDepth = - mvPosition.z;", "vFogDepth = - mvPosition.z;\n\tvFogY = cameraPosition.y + ( transpose( mat3( viewMatrix ) ) * mvPosition.xyz ).y;");
  c.fog_pars_fragment = c.fog_pars_fragment.replace("varying float vFogDepth;", "varying float vFogDepth;\n\tvarying float vFogY;");
  c.fog_fragment = c.fog_fragment.replace("gl_FragColor.rgb = mix", "fogFactor *= mix( 1.0, 0.72, smoothstep( 0.0, 70.0, vFogY ) );\n\tgl_FragColor.rgb = mix");
}

function random(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

type Scatter = { x: number; z: number; y: number; matrix: THREE.Matrix4 };
type Kind = { spots: Scatter[]; levels: { meshes: THREE.InstancedMesh[]; local: THREE.Matrix4[]; from: number; to: number }[] };

/** The land around Fa-Hien Lena. */
export class Forest extends Region {
  readonly height: (x: number, z: number) => number;
  readonly collider: THREE.Mesh;
  readonly cameraDistance = 4.2;
  private readonly kinds: Kind[] = [];
  private readonly wind = { value: 0 };
  private readonly shafts = new THREE.Group();
  private lastSort = new THREE.Vector3(1e9, 0, 0);

  constructor(renderer: THREE.WebGLRenderer, a: Assets, mission: MissionFile) {
    super(a, new THREE.DirectionalLight(0xffe2b4, 3.6));
    useHeightFog();
    const { scene } = this;
    this.height = makeHeight(a.json["terrain.json"] as TerrainFile, new Uint16Array(a.data["terrain.bin"])).height;
    scene.fog = new THREE.FogExp2(FOG, 0.0052);

    const sky = this.sky();
    this.light(renderer, sky.clone(), 0x1a2312, -4, 1.15);
    scene.add(sky);

    this.sun.shadow.camera = new THREE.OrthographicCamera(-34, 34, 34, -34, 1, 190);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.08;

    scene.add(this.ground());
    const shelter = a.models.shelter.scene;
    const near = shelter.getObjectByName("shelter_LOD0") as THREE.Mesh;
    this.collider = shelter.getObjectByName("shelter_LOD1") as THREE.Mesh;
    near.castShadow = near.receiveShadow = true;
    this.triplanar(near.material as THREE.MeshStandardMaterial);
    scene.add(shelter);
    shelter.updateMatrixWorld(true);
    this.collider.removeFromParent(); // Kept only for collisions and for the camera.
    this.collider.matrixWorldAutoUpdate = false;

    this.props(mission);
    this.mark(mission);
    this.plants(near.material as THREE.Material);
    this.lightShafts();
  }

  private sky() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { sun: { value: SUN }, haze: { value: FOG } },
      vertexShader: "varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 sun; uniform vec3 haze; varying vec3 v;
        void main(){ vec3 d = normalize(v); float s = max(dot(d, sun), 0.0);
          vec3 c = mix(haze * 1.15, vec3(0.22, 0.42, 0.62), smoothstep(0.02, 0.6, d.y));
          c += vec3(1.0, 0.72, 0.42) * (pow(s, 6.0) * 0.28 + pow(s, 260.0) * 6.0);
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

  /** One surface: fine near the shelter, coarse towards the edge, with no seams to hide. */
  private ground() {
    const n = 176;
    const half = (this.a.json["terrain.json"] as TerrainFile).sizeMetres / 2 - 2;
    const line = Array.from({ length: n + 1 }, (_, i) => {
      const u = (i / n) * 2 - 1;
      return Math.sign(u) * (Math.abs(u) * 0.12 + Math.abs(u) ** 3 * 0.88) * half;
    });
    const pos = new Float32Array((n + 1) ** 2 * 3);
    const tint = new Float32Array((n + 1) ** 2 * 3);
    const c = new THREE.Color();
    for (let r = 0, k = 0; r <= n; r++)
      for (let q = 0; q <= n; q++, k += 3) {
        const x = line[q];
        const z = line[r];
        pos[k] = x;
        pos[k + 1] = this.height(x, z);
        pos[k + 2] = z;
        const far = THREE.MathUtils.smoothstep(Math.hypot(x, z), 45, 150);
        const dry = THREE.MathUtils.smoothstep(x, 8, -2) * (1 - THREE.MathUtils.smoothstep(Math.abs(z), 13, 18));
        c.setRGB(0.95, 0.92, 0.85).lerp(new THREE.Color(0.34, 0.5, 0.2), far * 0.85 + (1 - dry) * 0.18).lerp(new THREE.Color(1.25, 1.12, 0.95), dry * 0.6);
        c.multiplyScalar(0.88 + 0.12 * Math.sin(x * 0.19) * Math.sin(z * 0.23));
        tint.set([c.r, c.g, c.b], k);
      }
    const index: number[] = [];
    for (let r = 0; r < n; r++)
      for (let q = 0; q < n; q++) {
        const i = r * (n + 1) + q;
        index.push(i, i + n + 1, i + 1, i + 1, i + n + 1, i + n + 2);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(tint, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(pos.length / 3 * 2).map((_, i) => (i % 2 ? pos[((i - 1) / 2) * 3 + 2] : pos[(i / 2) * 3]) / 2.4), 2));
    g.setIndex(index);
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ map: this.a.textures["ground_color.webp"], normalMap: this.a.textures["ground_normal.webp"], vertexColors: true, roughness: 1 });
    // A second, larger copy of the texture breaks up the repeat.
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.333 ) ) ), diffuseColor.rgb, 0.62 ) * ( 0.8 + 3.0 * texture2D( map, vMapUv * 0.137 ).g );");
    };
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    return mesh;
  }

  /** Projects the rock texture from three sides. A flat projection smears on steep faces. */
  private triplanar(m: THREE.MeshStandardMaterial) {
    m.onBeforeCompile = (s) => {
      s.vertexShader = "varying vec3 vRockP; varying vec3 vRockN;\n" + s.vertexShader.replace("#include <fog_vertex>", `#include <fog_vertex>
        mat4 rockM = modelMatrix;
        #ifdef USE_INSTANCING
          rockM = rockM * instanceMatrix;
        #endif
        vRockP = ( rockM * vec4( transformed, 1.0 ) ).xyz; vRockN = normalize( mat3( rockM ) * objectNormal );`);
      s.fragmentShader = "varying vec3 vRockP; varying vec3 vRockN;\n" + s.fragmentShader
        .replace("#include <map_fragment>", `
          // Two sizes at different angles, so the repeat does not show as a grid.
          vec3 rockP = vRockP / 4.6;
          vec3 rockQ = mat3( 0.8, 0.36, -0.48, -0.6, 0.48, -0.64, 0.0, 0.8, 0.6 ) * vRockP / 1.9;
          vec3 rockW = pow( abs( normalize( vRockN ) ), vec3( 5.0 ) );
          rockW /= rockW.x + rockW.y + rockW.z;
          vec3 rock = texture2D( map, rockP.zy ).rgb * rockW.x + texture2D( map, rockP.xz ).rgb * rockW.y + texture2D( map, rockP.xy ).rgb * rockW.z;
          vec3 fine = texture2D( map, rockQ.zy ).rgb * rockW.x + texture2D( map, rockQ.xz ).rgb * rockW.y + texture2D( map, rockQ.xy ).rgb * rockW.z;
          diffuseColor.rgb *= mix( rock, fine, 0.55 ) * 1.1;`)
        .replace("#include <normal_fragment_maps>", `
          #ifdef USE_NORMALMAP_TANGENTSPACE
            vec2 nX = texture2D( normalMap, rockP.zy ).xy * 2.0 - 1.0;
            vec2 nY = texture2D( normalMap, rockP.xz ).xy * 2.0 - 1.0;
            vec2 nZ = texture2D( normalMap, rockP.xy ).xy * 2.0 - 1.0;
            vec3 bump = vec3( 0.0, nX.y, nX.x ) * rockW.x + vec3( nY.x, 0.0, nY.y ) * rockW.y + vec3( nZ.xy, 0.0 ) * rockW.z;
            normal = normalize( normal + mat3( viewMatrix ) * bump * 0.9 );
          #endif`);
    };
  }

  private sway(m: THREE.Material) {
    if (!(m as THREE.MeshStandardMaterial).alphaTest) return;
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

  private plants(stone: THREE.Material) {
    const src = this.a.models.forest.scene;
    src.updateMatrixWorld(true);
    const parts = (name: string) => {
      const list: THREE.Mesh[] = [];
      src.getObjectByName(name)!.traverse((o) => { if ((o as THREE.Mesh).isMesh) list.push(o as THREE.Mesh); });
      list.forEach((m) => this.sway(m.material as THREE.Material));
      return list;
    };
    const r = random(4711);
    const up = new THREE.Vector3(0, 1, 0);
    const clear = (x: number, z: number) => x > -34 && x < 15 && Math.abs(z) < 18; // the shelter and the space in front
    const trunks: Scatter[] = [];
    const make = (count: number, place: () => [number, number], size: [number, number], sink: number, apart = 0) => {
      const out: Scatter[] = [];
      while (out.length < count) {
        const [x, z] = place();
        if (clear(x, z) || (Math.abs(z) < 47 && x < 4 && x > -30)) continue;
        if (Math.abs(z - 6 - Math.sin(x * 0.16) * 1.5) < 2.6 && x > 0 && x < 56) continue; // the path in
        // Trees keep their distance near the path, where people can see the gaps.
        if (apart && Math.hypot(x, z) < 90 && trunks.some((t) => Math.hypot(t.x - x, t.z - z) < apart)) continue;
        const y = this.height(x, z) - sink;
        const s = size[0] + r() * (size[1] - size[0]);
        const one = { x, y, z, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(up, r() * Math.PI * 2), new THREE.Vector3(s, s * (0.9 + r() * 0.25), s)) };
        out.push(one);
        if (apart) trunks.push(one);
      }
      return out;
    };
    const ring = (from: number, to: number, power: number): (() => [number, number]) => () => {
      const d = from + (to - from) * r() ** power;
      const a = r() * Math.PI * 2;
      return [10 + Math.cos(a) * d, Math.sin(a) * d];
    };
    const max = presets.high;
    const add = (names: string[], spots: Scatter[], bands: [number, number][]) => {
      this.kinds.push({
        spots,
        levels: names.map((n, i) => {
          const p = parts(n);
          const meshes = p.map((m) => {
            const im = new THREE.InstancedMesh(m.geometry, n === "boulder" ? stone : m.material, spots.length);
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
    };
    for (const [name, share] of [["tree_a", 0.4], ["tree_b", 0.3], ["tree_c", 0.3]] as const) {
      const spots = make(Math.round(max.trees * share), ring(14, 620, 1.35), [0.7, 1.15], 0.3, 5.2);
      add([0, 1, 2].map((l) => `${name}_LOD${l}`), spots, [[0, 1], [1, 2], [2, 3]]);
      for (const s of spots) if (Math.hypot(s.x, s.z) < 70) this.solid.push({ x: s.x, z: s.z, r: 0.75 });
    }
    add(["fern"], make(Math.round(max.plants * 0.55), ring(16, 85, 0.8), [0.8, 1.7], 0.05), [[0, 1.5]]);
    add(["shrub"], make(Math.round(max.plants * 0.4), ring(18, 90, 0.8), [0.8, 1.9], 0.05), [[0, 1.5]]);
    add(["boulder"], make(70, ring(18, 75, 0.7), [0.35, 1.5], 0.2), [[0, 3]]);
  }

  /** Sunbeams through the trees, drawn as a few soft sheets. True volume light would cost far more. */
  private lightShafts() {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: "varying vec2 u; varying float d; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position,1.0); d = -p.z; gl_Position = projectionMatrix * p; }",
      fragmentShader: "varying vec2 u; varying float d; void main(){ float a = smoothstep(0.0,0.5,u.x)*smoothstep(1.0,0.5,u.x)*smoothstep(0.0,0.35,u.y)*smoothstep(1.0,0.6,u.y); gl_FragColor = vec4(vec3(1.0,0.86,0.58)*a*0.075*smoothstep(2.0,9.0,d),1.0); }",
    });
    const r = random(99);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), SUN);
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.6 + r() * 3, 30), m);
      s.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI));
      s.position.set(9 + r() * 18, 8, -16 + r() * 32);
      this.shafts.add(s);
    }
    this.scene.add(this.shafts);
  }

  override setQuality(q: Quality) {
    super.setQuality(q);
    this.shafts.visible = this.preset.shafts;
    this.lastSort.set(1e9, 0, 0);
  }

  override update(seconds: number, focus: THREE.Vector3, eye: THREE.Vector3) {
    super.update(seconds, focus, eye);
    this.wind.value = this.still ? 0 : seconds;
    // Move the shadow in whole steps, so its edges do not shimmer.
    const g = 68 / (this.preset.shadow || 1024) * 8;
    this.sun.target.position.set(Math.round(focus.x / g) * g, 0, Math.round(focus.z / g) * g);
    this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, 95);
    if (this.lastSort.distanceToSquared(eye) > 9) this.sort(eye);
  }

  /** Gives each plant the level of detail its distance needs. Runs only after the camera has moved 3 m. */
  private sort(eye: THREE.Vector3) {
    this.lastSort.copy(eye);
    const edges = [0, this.preset.near, this.preset.mid, 1e9];
    const edge = (k: number) => (Number.isInteger(k) ? edges[k] : (edges[Math.floor(k)] + edges[Math.ceil(k)]) / 2);
    const m = new THREE.Matrix4();
    this.kinds.forEach((kind, i) => {
      const share = i < 3 ? this.preset.trees / presets.high.trees : i < 5 ? this.preset.plants / presets.high.plants : 1;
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
    });
  }
}
