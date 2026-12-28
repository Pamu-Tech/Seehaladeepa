import { cueAt, cuesOf, nextCue, type Cue } from "./mission";
import type { Line } from "./types";

/**
 * Background sound and one speaker at a time, with separate volumes.
 * With a recording, captions follow the recording's own clock. Without one, they follow the game's clock.
 */
export class Sound {
  private readonly ctx = new AudioContext();
  private readonly bed = this.ctx.createGain();
  private readonly voice = this.ctx.createGain();
  private readonly pan = this.ctx.createPanner();
  private readonly player = new Audio();
  private cues: Cue[] = [];
  private clock = 0;
  private recorded = false;
  private stopped = false;
  private done: (() => void) | null = null;
  muted = false;

  constructor(private readonly base: string, background: string | null) {
    this.bed.gain.value = 0.55;
    this.bed.connect(this.ctx.destination);
    this.voice.gain.value = 0.9;
    this.pan.refDistance = 3;
    this.voice.connect(this.pan).connect(this.ctx.destination);
    this.ctx.createMediaElementSource(this.player).connect(this.voice);
    if (background) void this.start(`${base}assets/${background}`);
  }
  /** Sound is an extra. If it fails, the captions and the mission still work. */
  private async start(url: string) {
    try {
      const buffer = await this.ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
      if (this.stopped) return;
      const s = this.ctx.createBufferSource();
      s.buffer = buffer;
      s.loop = true;
      s.connect(this.bed);
      s.start();
    } catch (e) {
      console.warn("Background sound is not available", e);
    }
  }
  mute(on: boolean) {
    this.muted = on;
    this.bed.gain.setTargetAtTime(on ? 0 : 0.55, this.ctx.currentTime, 0.1);
    this.voice.gain.setTargetAtTime(on ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }
  say(lines: Line[], file: string | undefined, at: { x: number; y: number; z: number }, done: () => void) {
    this.pan.positionX.value = at.x;
    this.pan.positionY.value = at.y;
    this.pan.positionZ.value = at.z;
    this.cues = cuesOf(lines);
    this.clock = 0;
    this.done = done;
    this.recorded = !!file;
    this.duck(true);
    if (!file) return;
    this.player.src = `${this.base}assets/${file}`;
    this.player.play().catch((e) => {
      console.warn("The voice did not play, so the captions run on their own", e);
      this.recorded = false;
    });
  }
  private duck(on: boolean) { if (!this.muted) this.bed.gain.setTargetAtTime(on ? 0.2 : 0.55, this.ctx.currentTime, 0.3); }
  get talking() { return this.done !== null; }
  get cue(): Cue | null { return this.talking ? cueAt(this.cues, this.clock) : null; }
  update(seconds: number) {
    if (!this.done) return;
    this.clock = this.recorded ? this.player.currentTime * 1000 : this.clock + seconds * 1000;
    if (this.clock >= this.cues[this.cues.length - 1].endMs || (this.recorded && this.player.ended)) this.finish();
  }
  next() {
    if (!this.done) return;
    const to = nextCue(this.cues, this.clock);
    if (to >= this.cues[this.cues.length - 1].endMs) return this.finish();
    this.clock = to;
    if (this.recorded) this.player.currentTime = to / 1000 + 0.01;
  }
  private finish() {
    const done = this.done;
    this.stop();
    done?.();
  }
  /** Ends the talk without counting it as heard. */
  stop() { this.done = null; this.player.pause(); this.duck(false); }
  hear(p: { x: number; y: number; z: number }, yaw: number) {
    const l = this.ctx.listener;
    if (!l.positionX) return; // Older Firefox
    l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
    l.forwardX.value = Math.sin(yaw); l.forwardZ.value = Math.cos(yaw); l.forwardY.value = 0;
  }
  pause(on: boolean) {
    if (this.stopped) return; // A closing panel reports late, after the game has gone.
    if (on) { this.player.pause(); void this.ctx.suspend(); }
    else { void this.ctx.resume(); if (this.talking && this.recorded) void this.player.play(); }
  }
  close() { this.stop(); this.stopped = true; this.player.removeAttribute("src"); void this.ctx.close(); }
}
