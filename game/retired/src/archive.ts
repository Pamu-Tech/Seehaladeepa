import * as THREE from "three";
import { Region, type Assets } from "./region";
import type { MissionFile } from "./types";

/** The invented reading room where the game begins. */
export class Archive extends Region {
  readonly height = () => 0;
  readonly collider: THREE.Mesh;
  readonly cameraDistance = 2.5;
  override readonly edge = 20;

  constructor(renderer: THREE.WebGLRenderer, a: Assets, mission: MissionFile) {
    const main = new THREE.SpotLight(0xffe2b8, 55, 14, 1.05, 0.7, 1.7);
    super(a, main);
    this.scene.background = new THREE.Color(0x0a0806);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 16, 8), new THREE.MeshBasicMaterial({ color: 0x8a6a48, side: THREE.BackSide }));
    this.light(renderer, dome, 0x4a3018, -2, 0.8);
    const model = a.models.archive.scene;
    model.updateMatrixWorld(true);
    this.collider = model.getObjectByName("archive_solid") as THREE.Mesh;
    this.collider.removeFromParent();
    this.collider.matrixWorldAutoUpdate = false;
    model.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    this.scene.add(model);

    // The centre lamp casts the one shadow. The others only add light.
    main.position.set(0, 3.7, 0.9);
    main.target.position.set(0, 0, -0.9);
    main.shadow.bias = -0.0008;
    main.shadow.normalBias = 0.03;
    main.shadow.camera.near = 0.4;
    for (const x of [-2.9, 0, 2.9]) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.7, 2.1) }));
      bulb.position.set(x, 2.58, -0.6);
      this.scene.add(bulb);
      if (!x) continue;
      const lamp = new THREE.PointLight(0xffd9a8, 7, 9, 1.4);
      lamp.position.set(x, 2.45, -0.6);
      this.scene.add(lamp);
    }
    // One light on the map, and one by the door so that the player is not a dark shape.
    for (const [z, strength] of [[-2.6, 5], [3.4, 9]]) {
      const fill = new THREE.PointLight(0xffe8c8, strength, 8, 1.4);
      fill.position.set(0, 3.3, z);
      this.scene.add(fill);
    }
    this.props(mission);
    this.mark(mission);
  }
}
