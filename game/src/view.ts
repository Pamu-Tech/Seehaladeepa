import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { presets, type Quality } from "./types";

/** Draws one frame. Only the high setting pays for the glow. */
export class View {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(58, 1, 0.1, 1200);
  private composer: EffectComposer | null = null;
  private quality: Quality = "medium";
  private size: [number, number, number] = [1, 1, 1];
  /** Totals for the last whole frame, shadows and glow included. */
  drawn = { calls: 0, triangles: 0 };

  constructor(box: HTMLElement, sharp: boolean) {
    this.renderer = new THREE.WebGLRenderer({ antialias: sharp, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;
    box.append(this.renderer.domElement);
  }
  set(scene: THREE.Scene, quality: Quality, width: number, height: number, ratio: number) {
    this.quality = quality;
    if (presets[quality].bloom && !this.composer) {
      const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
      this.composer = new EffectComposer(this.renderer, target);
      this.composer.addPass(new RenderPass(scene, this.camera));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.28, 0.5, 1.1));
      this.composer.addPass(new OutputPass());
    }
    this.resize(width, height, ratio);
  }
  resize(width: number, height: number, ratio = this.size[2]) {
    this.size = [width, height, ratio];
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height);
    this.composer?.setPixelRatio(ratio);
    this.composer?.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
  draw(scene: THREE.Scene) {
    this.renderer.info.reset();
    if (this.composer && presets[this.quality].bloom) this.composer.render();
    else this.renderer.render(scene, this.camera);
    this.drawn = { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles };
  }
  get gpu() {
    const gl = this.renderer.getContext();
    const more = gl.getExtension("WEBGL_debug_renderer_info");
    return String(gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  }
  dispose() {
    this.composer?.passes.forEach((p) => p.dispose());
    this.composer?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
