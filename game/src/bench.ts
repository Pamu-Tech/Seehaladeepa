import * as THREE from "three";
import { Forest } from "./forest";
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

/** The same flight every time, so that results from different computers and versions can be compared. */
const path = {
  warmUpSeconds: 2, seconds: 20, width: 1280, height: 720,
  path: [
    { eye: [46, 9, 26], look: [0, 7, 0] }, { eye: [26, 3, 10], look: [-4, 5, 0] }, { eye: [8, 2.2, 3], look: [-8, 3, 1] },
    { eye: [-3, 2, -5], look: [20, 4, 8] }, { eye: [16, 2.4, -14], look: [60, 6, -30] }, { eye: [38, 26, -34], look: [160, -20, 60] },
  ] as { eye: [number, number, number]; look: [number, number, number] }[],
};

export async function benchmark(box: HTMLElement, mission: MissionFile, a: Assets, list: Quality[], loadMs: number, signal: AbortSignal, seconds?: number, width?: number): Promise<BenchResult> {
  // The results name the size, so a smaller picture is never mistaken for the usual one.
  const b = width ? { ...path, width, height: Math.round((width * 9) / 16) } : path;
  const length = seconds ?? b.seconds;
  const view = new View(box, true);
  const world = new Forest(view.renderer, a, mission);
  const people = [a.models.explorer, a.models.guide].map((m) => new Person(m));
  [[9, 4], [3.2, -4.6]].forEach(([x, z], i) => people[i].body.position.set(x, world.height(x, z), z));
  people[0].play("walk");
  people[1].play("talk");
  world.scene.add(...people.map((p) => p.body));
  const eye = new THREE.CatmullRomCurve3(b.path.map((p) => new THREE.Vector3(...p.eye)));
  const look = new THREE.CatmullRomCurve3(b.path.map((p) => new THREE.Vector3(...p.look)));
  const runs: BenchResult["runs"] = [];
  const focus = new THREE.Vector3();
  try {
    for (const quality of list) {
      const from = performance.now();
      world.setQuality(quality);
      view.set(world.scene, quality, b.width, b.height, 1);
      world.update(0, focus, eye.getPoint(0));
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
          const k = Math.min(1, Math.max(0, t / length));
          view.camera.position.copy(eye.getPoint(k));
          focus.copy(look.getPoint(k));
          view.camera.lookAt(focus);
          people.forEach((p) => p.update((now - last) / 1000));
          world.update(now / 1000, focus.copy(view.camera.position), view.camera.position);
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
