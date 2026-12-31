import * as THREE from "three";
import { Crowd } from "./crowd";
import { peopleAt } from "./mission";
import { places } from "./places";
import { Person } from "./player";
import type { Assets } from "./region";
import { percentile, summary } from "./stats";
import type { MissionFile, Quality } from "./types";
import { View } from "./view";

export type BenchResult = {
  scene: string; engine: string; gpu: string; browser: string; date: string; width: number; height: number; loadMs: number; downloadBytes: number | null; memoryMB: number | null;
  runs: (ReturnType<typeof summary> & { quality: Quality; prepareMs: number; scriptP95Ms: number; maxTriangles: number; maxDrawCalls: number; hidden: boolean })[];
};

const minFrames = 3;
const size = { warmUpSeconds: 2, seconds: 20, width: 1280, height: 720 };
/** The same flight every time, so that results from different computers and versions can be compared. Beach, camp, stream, old tree and coast, with everybody there. */
const path: { eye: [number, number, number]; look: [number, number, number] }[] = [
  { eye: [2, 3, 22], look: [20, 1, 2] }, { eye: [16, 2.4, 10], look: [30, 2, -4] }, { eye: [24, 2.6, 6], look: [33, 1.4, 16] }, { eye: [30, 2.4, -8], look: [33, 0.5, -24] },
  { eye: [44, 2.6, 8], look: [58, 3, 1] }, { eye: [40, 3, 2], look: [0, 2, 0] }, { eye: [24, 34, 40], look: [30, 0, -10] },
];

export async function benchmark(box: HTMLElement, mission: MissionFile, a: Assets, list: Quality[], loadMs: number, signal: AbortSignal, seconds?: number, width?: number): Promise<BenchResult> {
  // The results name the size, so a smaller picture is never mistaken for the usual one.
  const b = { ...size, ...(width && { width, height: Math.round((width * 9) / 16) }) };
  const length = seconds ?? b.seconds;
  const view = new View(box, true);
  const world = new places[mission.region](view.renderer, a, mission);
  const player = new Person(a.models[mission.player], a.models.moves_m);
  const crowd = new Crowd(mission, a, world, player);
  world.settle("tree", () => true);
  world.mood("clear", true);
  world.camp("camp-trees", ["shelter_1", "shelter_2", "shelter_3"]);
  crowd.site.copy(world.things.get("camp-trees")!.at);
  for (const [id, p] of Object.entries(peopleAt(mission, "tree"))) crowd.put(id, p, true);
  const eye = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p.eye)));
  const look = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p.look)));
  const runs: BenchResult["runs"] = [];
  const focus = new THREE.Vector3();
  const forward = new THREE.Vector3();
  try {
    for (const quality of list) {
      const from = performance.now();
      world.setQuality(quality);
      view.set(world.scene, quality, b.width, b.height, quality === "low" ? 0.75 : 1);
      world.update(0, 0, focus, eye.getPoint(0));
      await view.renderer.compileAsync(world.scene, view.camera);
      const prepareMs = Math.round(performance.now() - from);
      const frames: number[] = [];
      const script: number[] = [];
      let maxTriangles = 0;
      let maxDrawCalls = 0;
      let hidden = false;
      await new Promise<void>((done, fail) => {
        const begun = performance.now();
        let last = begun;
        const tick = () => {
          if (signal.aborted) return fail(signal.reason);
          const now = performance.now();
          const t = (now - begun) / 1000 - b.warmUpSeconds;
          // One frame can outlast the whole run on a very slow machine, so always measure a few.
          if (t > length && frames.length >= minFrames) return done();
          hidden ||= document.hidden;
          const dt = Math.min(0.1, (now - last) / 1000);
          const k = Math.min(1, Math.max(0, t / length));
          view.camera.position.copy(eye.getPoint(k));
          focus.copy(look.getPoint(k));
          view.camera.lookAt(focus);
          view.camera.getWorldDirection(forward);
          crowd.update(dt, null, null, null, view.camera.position, forward);
          world.update(now / 1000, dt, view.camera.position, view.camera.position);
          view.draw(world.scene);
          if (t > 0) {
            frames.push(now - last);
            script.push(performance.now() - now);
            maxTriangles = Math.max(maxTriangles, view.drawn.triangles);
            maxDrawCalls = Math.max(maxDrawCalls, view.drawn.calls);
          }
          last = now;
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      runs.push({ quality, prepareMs, ...summary(frames), scriptP95Ms: Math.round(percentile(script, 0.95) * 100) / 100, maxTriangles, maxDrawCalls, hidden });
    }
    const sizes = performance.getEntriesByType("resource").map((r) => (r as PerformanceResourceTiming).encodedBodySize);
    const memory = (performance as { memory?: { usedJSHeapSize: number } }).memory;
    return {
      scene: mission.id, engine: `three.js r${THREE.REVISION}`, gpu: view.gpu, browser: navigator.userAgent, date: new Date().toISOString(), width: b.width, height: b.height, loadMs,
      downloadBytes: sizes.length ? sizes.reduce((x, y) => x + y, 0) : null,
      memoryMB: memory ? Math.round(memory.usedJSHeapSize / 1e6) : null, // The script's own memory only, not the graphics card's.
      runs,
    };
  } finally {
    world.dispose();
    view.dispose();
  }
}
