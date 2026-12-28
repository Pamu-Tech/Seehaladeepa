import { isCaptureJump } from "./look";

type Hooks = { move(dx: number, dy: number): void; lost(): void; changed(captured: boolean): void };

/** Captures the mouse on a click. Where the browser refuses, holding a button and dragging still turns. */
export class Mouse {
  private since = 0;
  private wanted = false;
  private paused = false;

  constructor(private readonly canvas: HTMLCanvasElement, hooks: Hooks, signal: AbortSignal) {
    canvas.addEventListener("pointerdown", (e) => {
      canvas.focus({ preventScroll: true });
      if (this.captured) return;
      canvas.setPointerCapture(e.pointerId);
      if (e.pointerType !== "mouse") return;
      this.wanted = true;
      this.capture();
    }, { signal });
    canvas.addEventListener("pointermove", (e) => {
      if (this.paused || !(this.captured || canvas.hasPointerCapture(e.pointerId))) return;
      if (this.captured && isCaptureJump(e.movementX, e.movementY, performance.now() - this.since)) return;
      hooks.move(e.movementX, e.movementY);
    }, { signal });
    document.addEventListener("pointerlockchange", () => {
      if (this.captured) {
        this.since = performance.now();
        if (this.paused) return document.exitPointerLock(); // A menu opened while the browser was still answering.
      }
      hooks.changed(this.captured);
      if (!this.captured && !this.paused) hooks.lost();
    }, { signal });
  }
  get captured() { return document.pointerLockElement === this.canvas; }

  private capture() {
    try {
      // Older browsers return nothing here. A refusal is normal, for example right after Escape.
      (this.canvas.requestPointerLock() as Promise<void> | undefined)?.catch(() => {});
    } catch { /* No pointer lock at all: dragging still works. */ }
  }
  /** Lets go of the mouse while something is open, and takes it back afterwards if the player had it captured. */
  pause(on: boolean) {
    this.paused = on;
    if (on && this.captured) document.exitPointerLock();
    if (!on && this.wanted && !this.captured) this.capture();
  }
  close() {
    this.paused = true;
    if (this.captured) document.exitPointerLock();
  }
}
