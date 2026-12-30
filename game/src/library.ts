import * as THREE from "three";
import { Region, type Assets } from "./region";
import { makeSky, skyColour } from "./sky";
import { glow } from "./sparks";
import type { MissionFile, Mood } from "./types";
import { none, seaHeight, seaShader } from "./waves";

/** Far away from the room, so that both can stand in one scene. */
const FAR = 2000;

/** The invented history room, and the sea that its books turn into. */
export class Library extends Region {
  readonly height = () => 0;
  readonly collider: THREE.Mesh;
  readonly cameraDistance = 3.5;
  override readonly eyeHeight = 1.4;
  override readonly edge = 20;
  private readonly room = new THREE.Group();
  private readonly past = new THREE.Group();
  private readonly portal: THREE.ShaderMaterial;
  private readonly doorLight = new THREE.PointLight(0xffc46a, 0, 9, 1.4);
  private readonly pages: THREE.InstancedMesh;
  private readonly map: { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; land: Path2D; island: Path2D };
  private readonly mapLight = new THREE.PointLight(0xffd58a, 0, 5, 1.6);
  private readonly t = { value: 0 };
  private readonly change = { value: 0 };
  private readonly boat = new THREE.Group();
  private open = 0;
  private wantOpen = 0;
  private lit = 0;
  private wantLit = 0;
  private flying = -1;
  private sinceSea = -1;
  private drawn = -1;

  constructor(renderer: THREE.WebGLRenderer, a: Assets, m: MissionFile) {
    const main = new THREE.SpotLight(0xffdcab, 70, 16, 1.15, 0.8, 1.5);
    super(a, main);
    const { scene } = this;
    scene.background = new THREE.Color(0x0b1024);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 16, 8), new THREE.MeshBasicMaterial({ color: 0xa98a66, side: THREE.BackSide }));
    this.light(renderer, dome, 0x5a3c22, -2, 0.75);
    scene.add(this.room, this.past);

    const model = a.models.library.scene;
    model.updateMatrixWorld(true);
    this.collider = model.getObjectByName("library_solid") as THREE.Mesh;
    this.collider.removeFromParent();
    this.collider.matrixWorldAutoUpdate = false;
    this.put(model, m.things);
    for (const t of m.things) if (t.model) model.getObjectByName(t.model)?.removeFromParent();
    model.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    this.room.add(model);
    for (const t of m.things) if (t.model) this.solid.push({ x: t.x, z: t.z, r: 0.42 });

    main.position.set(0, 4.3, 1.4);
    main.target.position.set(0, 0, -0.6);
    main.shadow.bias = -0.0006;
    main.shadow.normalBias = 0.03;
    main.shadow.camera.near = 0.4;
    // Lamps, warm and still. Only the main light casts shadows.
    for (const [x, z, y] of [[-2.3, -4.35, 1.55], [2.3, -4.35, 1.55], [-5.7, -0.1, 1.55], [5.6, 4.4, 1.55]]) {
      const flame = glow(new THREE.Color(1, 0.62, 0.25), 0.55);
      flame.position.set(x, y, z);
      this.room.add(flame);
    }
    for (const [x, z, power] of [[-4.6, 0, 16], [4.4, 3.4, 14], [0, 4.4, 10], [0, -3.6, 9]]) {
      const lamp = new THREE.PointLight(0xffb469, power, 11, 1.4);
      lamp.position.set(x, 2.3, z);
      this.room.add(lamp);
    }
    // Daylight through the three windows.
    const day = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.5, 1.9) });
    const beam = new THREE.MeshBasicMaterial({ color: 0xbfd8ff, transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (const z of [-2.6, 0, 2.6]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.2), day);
      w.rotation.y = -Math.PI / 2;
      w.position.set(6.62, 2.55, z);
      const b = new THREE.Mesh(new THREE.BufferGeometry(), beam);
      b.geometry.setAttribute("position", new THREE.Float32BufferAttribute([6.4, 3.5, z - 0.5, 6.4, 3.5, z + 0.5, 1.6, 0.02, z + 1.0, 1.6, 0.02, z, 6.4, 1.6, z - 0.5, 6.4, 1.6, z + 0.5, 3.9, 0.02, z + 0.8, 3.9, 0.02, z - 0.1], 3));
      b.geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
      this.room.add(w, b);
    }

    // The time door.
    this.portal = new THREE.ShaderMaterial({
      uniforms: { t: this.t, open: { value: 0 } },
      vertexShader: "varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float t, open; varying vec2 p;
        void main(){ vec2 q = p - vec2(0.0, 0.15); float r = length(q), a = atan(q.y, q.x);
          float swirl = sin(a * 3.0 + r * 5.0 - t * 1.6) * 0.5 + 0.5; float fine = sin(a * 7.0 - r * 9.0 + t * 2.3) * 0.5 + 0.5;
          vec3 night = mix(vec3(0.012, 0.03, 0.10), vec3(0.03, 0.09, 0.22), swirl);
          vec3 day = mix(vec3(0.05, 0.42, 0.62), vec3(1.25, 0.72, 0.22), pow(swirl * 0.7 + fine * 0.3, 1.6)) + vec3(1.3, 1.0, 0.6) * exp(-r * 2.2);
          float star = step(0.9965, fract(sin(dot(floor(p * 26.0), vec2(12.9, 78.2))) * 43758.5));
          gl_FragColor = vec4(mix(night + star * 0.5 * (0.6 + 0.4 * sin(t * 2.0 + p.x * 40.0)), day, open), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const door = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.1), this.portal);
    door.position.set(0, 1.95, -5.32);
    this.doorLight.position.set(0, 1.9, -4.2);
    this.room.add(door, this.doorLight);

    // The great map, drawn from the website's own coastline.
    const map = a.json["map.json"] as { land: string; island: string };
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 672;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    this.map = { canvas, texture, land: new Path2D(map.land), island: new Path2D(map.island) };
    this.draw(0);
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(2.76, 1.81), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 }));
    paper.rotation.x = -Math.PI / 2;
    paper.position.set(0, 0.805, -0.2);
    paper.receiveShadow = true;
    this.mapLight.position.set(0, 1.7, -0.2);
    this.room.add(paper, this.mapLight);

    // Loose pages for the journey.
    this.pages = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.42, 0.06, 6, 1), new THREE.MeshStandardMaterial({ color: 0xb98f4c, side: THREE.DoubleSide, roughness: 0.9, emissive: 0x3a2408 }), 260);
    this.pages.frustumCulled = false;
    this.pages.visible = false;
    this.room.add(this.pages);
    this.makePast();
  }

  /** The leaves of a book become a sea, and the sea carries a ship. */
  private makePast() {
    const sun = { value: new THREE.Vector3(-0.35, 0.35, -0.85).normalize() };
    const sky = { sun, haze: { value: new THREE.Color(0.62, 0.5, 0.42) }, top: { value: new THREE.Color(0.05, 0.16, 0.42) }, glow: { value: new THREE.Color(1, 0.6, 0.24) }, cover: { value: 0.35 }, cloud: { value: new THREE.Color(0.85, 0.7, 0.6) }, t: this.t };
    const uniforms = { ...sky, power: { value: 1.1 }, ridge: { value: new THREE.Vector4(0, 0, 1, 0) }, crest: { value: 0 }, change: this.change };
    const g = new THREE.PlaneGeometry(520, 520, 150, 150).rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `${seaShader} uniform float change; varying vec3 p; varying float lift;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vec2 q = w.xz - vec2(${FAR}.0, 0.0);
          float leaf = sin(q.x * 0.09 + t * 0.9) * 2.6 + sin(q.y * 0.05 + t * 0.6) * 1.8;
          lift = mix(leaf, seaHeight(w.xz), change); w.y += lift; p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${seaShader} ${skyColour} uniform float change; varying vec3 p; varying float lift;
        void main(){ vec3 e = p - cameraPosition; float far = length(e); e /= far;
          float h = seaHeight(p.xz);
          vec2 slope = vec2(seaHeight(p.xz + vec2(0.6, 0.0)) - h, seaHeight(p.xz + vec2(0.0, 0.6)) - h) / 0.6 * change;
          vec2 small = vec2(sin(p.x * 1.9 + t * 1.6 + sin(p.z * 1.1)), sin(p.z * 1.6 - t * 1.2 + sin(p.x * 1.3))) * 0.08 * change / (1.0 + far * 0.03);
          vec3 up = normalize(vec3(-slope.x + small.x, 1.0, -slope.y + small.y));
          // Long narrow palm leaves with a cord hole. They carry lines without any real writing.
          vec2 q = vec2(p.x / 34.0, p.z / 5.5); q.x += 0.5 * mod(floor(q.y), 2.0); vec2 f = fract(q);
          float edge = smoothstep(0.0, 0.05, f.y) * smoothstep(1.0, 0.95, f.y) * smoothstep(0.0, 0.01, f.x) * smoothstep(1.0, 0.99, f.x);
          float ink = step(0.18, f.y) * step(f.y, 0.82) * smoothstep(0.35, 0.5, abs(fract(f.y * 7.0) - 0.5)) * step(0.3, fract(sin(floor(f.x * 70.0) * 12.9 + floor(q.y) * 7.0) * 43758.5));
          vec3 leaf = mix(vec3(0.10, 0.045, 0.012), vec3(0.62, 0.36, 0.11), edge) * (1.0 - 0.45 * ink * edge) * (0.55 + 0.6 * max(dot(up, sun), 0.0));
          vec3 r = reflect(e, up); r.y = abs(r.y);
          vec3 sea = mix(mix(vec3(0.01, 0.13, 0.24), vec3(0.06, 0.42, 0.46), smoothstep(-1.0, 1.6, lift)), skyColour(r), 0.05 + 0.7 * pow(1.0 - max(dot(-e, up), 0.0), 4.0)) + glow * pow(max(dot(r, sun), 0.0), 90.0) * 0.8;
          vec3 col = mix(leaf, sea, smoothstep(0.0, 1.0, change * 1.5 - 0.25 + 0.25 * sin(p.x * 0.05 + p.z * 0.07)));
          col = mix(col, skyColour(normalize(vec3(e.x, 0.0, e.z))), 1.0 - exp(-far * far * 0.000012));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const sheet = new THREE.Mesh(g, m);
    sheet.position.set(FAR, 0, -40);
    sheet.frustumCulled = false;
    const dome = makeSky(sky);
    // Soft clouds to fly through.
    for (let i = 0; i < 26; i++) {
      const s = glow(new THREE.Color(0.9, 0.8, 0.7), 26 + (i % 5) * 7, false);
      (s.material as THREE.SpriteMaterial).blending = THREE.NormalBlending;
      (s.material as THREE.SpriteMaterial).opacity = 0.07;
      s.position.set(FAR + ((i * 47) % 90) - 45, 30 + ((i * 29) % 30), 50 - ((i * 31) % 90));
      this.past.add(s);
    }
    const hull = new THREE.Group();
    hull.rotation.y = -Math.PI / 2;
    hull.add(this.a.models.ship.scene);
    this.boat.add(hull);
    this.boat.position.set(FAR, 0, -76);
    this.boat.rotation.y = Math.PI * 0.86;
    const day = new THREE.DirectionalLight(0xffd9a0, 3);
    day.position.set(FAR - 35, 35, 60);
    day.target.position.set(FAR, 0, -76);
    this.past.add(dome, sheet, this.boat, day, day.target);
    this.past.visible = false;
  }

  /** `share` is how much of the journey line is drawn. The exact route and landing place are unknown, so the line only links the ports that the books name. */
  private draw(share: number) {
    if (Math.abs(share - this.drawn) < 0.012 && share < 1) return;
    if (share === this.drawn) return;
    this.drawn = share;
    const { canvas, texture, land, island } = this.map;
    const g = canvas.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const sea = g.createLinearGradient(0, 0, 0, 672);
    sea.addColorStop(0, "#c9a566");
    sea.addColorStop(1, "#b98f50");
    g.fillStyle = sea;
    g.fillRect(0, 0, 1024, 672);
    for (let y = 26; y < 672; y += 52) { g.fillStyle = "rgba(80,45,15,.20)"; g.fillRect(0, y, 1024, 2); } // The leaves that the map is made of
    // The map itself stands in the middle, with a plain border of leaf on both sides.
    g.save();
    g.beginPath();
    g.rect(160, 14, 704, 644);
    g.clip();
    g.fillStyle = "#6f9a9c";
    g.fillRect(160, 14, 704, 644);
    g.setTransform(1.1, 0, 0, 1.1, 160, -26);
    g.fillStyle = "#8f5f2c";
    g.strokeStyle = "#4a2a10";
    g.lineWidth = 1.6;
    g.fill(land); g.stroke(land);
    g.fillStyle = share > 0 ? "#e2a43a" : "#a26d31";
    g.fill(island); g.stroke(island);
    if (share > 0) this.route(g, share);
    g.restore();
    g.strokeStyle = "#4a2a10";
    g.lineWidth = 3;
    for (const x of [160, 864]) { g.beginPath(); g.moveTo(x, 14); g.lineTo(x, 658); g.stroke(); }
    for (const x of [82, 942]) { // A simple sun wheel, our own ornament
      g.beginPath(); g.arc(x, 336, 38, 0, 7); g.stroke();
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * 12, 336 + Math.sin(a) * 12); g.lineTo(x + Math.cos(a) * 54, 336 + Math.sin(a) * 54); g.stroke(); }
    }
    g.strokeStyle = "#4a2a10";
    g.lineWidth = 14;
    g.strokeRect(7, 7, 1010, 658);
    texture.needsUpdate = true;
  }

  /** The journey, as a glowing line. It ends in a wide ring, because nobody knows where the ship landed. */
  private route(g: CanvasRenderingContext2D, share: number) {
    const line = new THREE.CatmullRomCurve3(([[137, 166], [118, 200], [126, 230], [130, 300], [150, 380], [190, 470], [235, 545], [280, 545], [308, 520]] as const).map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(90);
    const shown = line.slice(0, Math.max(2, Math.round(line.length * share)));
    for (const [width, colour] of [[13, "rgba(255,190,70,.28)"], [7, "rgba(255,205,100,.6)"], [2.6, "#fff3c4"]] as const) {
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.lineCap = g.lineJoin = "round";
      g.beginPath();
      shown.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      g.stroke();
    }
    if (share < 0.95) return;
    g.setLineDash([7, 6]);
    g.beginPath(); g.arc(312, 516, 30, 0, 7); g.stroke();
    g.setLineDash([]);
  }

  override mood(_m: Mood) {}
  override event(name: string) {
    if (name === "pages") { this.flying = 0; this.wantOpen = this.open = 1; }
    if (name === "sea") { this.sinceSea = 0; this.room.visible = false; this.past.visible = true; for (const t of this.things.values()) if (t.model) t.model.visible = false; }
  }
  override settle(step: string) {
    this.wantLit = ["map", "door", "travel", "done"].includes(step) ? 1 : 0;
    this.wantOpen = ["door", "travel", "done"].includes(step) ? 1 : 0;
    this.flying = this.sinceSea = -1;
    this.pages.visible = false;
    this.room.visible = true;
    this.past.visible = false;
    for (const t of this.things.values()) if (t.model) t.model.visible = true;
  }

  update(seconds: number, dt: number) {
    this.t.value = seconds;
    const ease = 1 - Math.exp(-dt * 1.4);
    this.open += (this.wantOpen - this.open) * ease;
    this.lit += (this.wantLit - this.lit) * ease;
    this.portal.uniforms.open.value = this.open;
    this.doorLight.intensity = this.open * (16 + 3 * Math.sin(seconds * 2));
    this.mapLight.intensity = this.lit * 2.2;
    if (this.room.visible) this.draw(this.lit > 0.98 ? 1 : this.lit);
    if (this.flying >= 0 && this.sinceSea < 0) this.fly((this.flying += dt));
    if (this.sinceSea < 0) return;
    this.sinceSea += dt;
    const k = Math.min(1, Math.max(0, (this.sinceSea - 1.2) / 5.5));
    this.change.value = k * k * (3 - 2 * k);
    const { x, z } = this.boat.position;
    const h = (px: number, pz: number) => seaHeight(px, pz, seconds, 1.1, none);
    this.boat.position.y = h(x, z) * 0.8 + 0.1;
    this.boat.rotation.x = (h(x, z - 5) - h(x, z + 5)) * 0.06 * (this.still ? 0.3 : 1);
    this.boat.rotation.z = (h(x + 2, z) - h(x - 2, z)) * 0.1 * (this.still ? 0.3 : 1);
    this.boat.visible = this.change.value > 0.3;
  }
  /** Pages rise from the four books, turn in a ring and stream into the door. */
  private fly(t: number) {
    this.pages.visible = true;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const from = [[-3.1, -1.9], [3.1, -1.9], [-3.1, 1.9], [3.1, 1.9]];
    const at = new THREE.Vector3();
    for (let i = 0; i < this.pages.count; i++) {
      const s = Math.max(0, t - (i / this.pages.count) * 3.4);
      const [x, z] = from[i % 4];
      const up = Math.min(1, s / 1.4);
      const go = Math.min(1, Math.max(0, (s - 1.1) / 2.8)) ** 2;
      const a = Math.atan2(z, x) + s * 1.1;
      const r = Math.hypot(x, z) * (1 - 0.35 * up);
      const y = 1.05 + up * (0.9 + 0.9 * Math.sin(i * 1.7) ** 2) + 0.12 * Math.sin(s * 3 + i);
      at.set(Math.cos(a) * r * (1 - go), y * (1 - go) + 1.9 * go, Math.sin(a) * r * (1 - go) - 5.3 * go);
      e.set(Math.sin(s * 2.3 + i) * 0.7, a + i, Math.cos(s * 1.9 + i * 2) * 0.6);
      const size = s <= 0 || go >= 1 ? 0 : 1 - go * 0.5;
      this.pages.setMatrixAt(i, m.compose(at, q.setFromEuler(e), new THREE.Vector3(size, size, size)));
    }
    this.pages.instanceMatrix.needsUpdate = true;
  }
}
