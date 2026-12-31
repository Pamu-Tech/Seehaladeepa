import { readingTime } from "./mission";
import type { Line } from "./types";

/** Lines said during play, one after the other. Lines of a step that is over are dropped if nobody has begun them. No 3D code. */
export class Talk {
  now: Line | null = null;
  private left = 0;
  private queue: { line: Line; tag: string | null }[] = [];

  /** `begun` is told of each line, so that a recording can start. */
  constructor(private readonly begun: (l: Line | null) => void = () => {}) {}
  add(lines: Line[] = [], tag: string | null = null) {
    this.queue.push(...lines.map((line) => ({ line, tag })));
    if (!this.now) this.next();
  }
  drop(tag: string) { this.queue = this.queue.filter((q) => q.tag !== tag); }
  next() {
    this.now = this.queue.shift()?.line ?? null;
    this.left = this.now ? readingTime(this.now) : 0;
    this.begun(this.now);
  }
  /** `speaking` holds the line while its recording still runs. */
  update(dt: number, speaking = false) {
    if (!this.now) return;
    this.left -= dt * 1000;
    // A recording that never arrives must not stop the story.
    if (this.left <= 0 && (!speaking || this.left < -10_000)) this.next();
  }
  clear() { this.queue = []; if (this.now) { this.now = null; this.begun(null); } }
}
