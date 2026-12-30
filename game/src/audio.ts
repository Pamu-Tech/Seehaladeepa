import type { Mood, RegionId } from "./types";

export type Effect = "click" | "open" | "goal" | "item" | "pick" | "build" | "wave" | "good" | "done" | "portal";
type Bed = { gain: GainNode; level: number };
/**
 * Places, weather and small sounds. The sea and the forest are recordings, and the rest is made here from noise and tones.
 * A recorded voice makes everything else softer. There is no music yet.
 */
export class Sound {
  private readonly ctx = new AudioContext();
  private readonly all = this.ctx.createGain();
  private readonly around = this.ctx.createGain();
  private readonly beds = new Map<string, Bed>();
  private readonly player = new Audio();
  private stopped = false;
  private volume = 0.8;
  private muted = false;

  constructor(private readonly base: string, region: RegionId, stream: { x: number; y: number; z: number } | null) {
    this.all.connect(this.ctx.destination);
    this.around.connect(this.all);
    this.ctx.createMediaElementSource(this.player).connect(this.all);
    if (region === "library") return;
    void this.file("sea", "sea.m4a");
    void this.file("forest", "forest.m4a");
    this.noise("storm", 420, 0.6);
    this.noise("rain", 5200, 0.4);
    if (stream) {
      const at = this.ctx.createPanner();
      at.refDistance = 4;
      at.rolloffFactor = 1.4;
      at.positionX.value = stream.x; at.positionY.value = stream.y; at.positionZ.value = stream.z;
      at.connect(this.around);
      this.noise("stream", 1300, 1.2, at);
    }
  }
  private bed(name: string, to: AudioNode = this.around) {
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.connect(to);
    const b = { gain, level: this.beds.get(name)?.level ?? 0 };
    this.beds.set(name, b);
    return gain;
  }
  /** Sound is an extra. If it fails, the captions and the mission still work. */
  private async file(name: string, file: string) {
    const gain = this.bed(name);
    try {
      const buffer = await this.ctx.decodeAudioData(await (await fetch(`${this.base}assets/${file}`)).arrayBuffer());
      if (!this.stopped) this.loop(buffer).connect(gain);
    } catch (e) { if (!this.stopped) console.warn("Background sound is not available", e); }
  }
  private loop(buffer: AudioBuffer) {
    const s = this.ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    s.start();
    return s;
  }
  /** Water, wind and rain: filtered noise that swells and falls. */
  private noise(name: string, frequency: number, narrow: number, to?: AudioNode) {
    const n = this.ctx.sampleRate * 4;
    const buffer = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.min(1, i / 2000, (n - i) / 2000);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = narrow;
    const slow = this.ctx.createOscillator();
    const much = this.ctx.createGain();
    slow.frequency.value = name === "stream" ? 2.3 : 0.17;
    much.gain.value = frequency * 0.3;
    slow.connect(much).connect(filter.frequency);
    slow.start();
    this.loop(buffer).connect(filter).connect(this.bed(name, to));
  }
  mood(m: Mood) {
    const at = (name: string, level: number) => { const b = this.beds.get(name); if (b) { b.level = level; b.gain.gain.setTargetAtTime(level, this.ctx.currentTime, 1.2); } };
    const sea = m === "voyage" || m === "storm";
    at("sea", sea ? 0.7 : 0.5);
    at("forest", sea ? 0 : 0.35);
    at("storm", m === "storm" ? 0.9 : 0.06);
    at("rain", m === "storm" ? 0.22 : 0);
    at("stream", sea ? 0 : 0.9);
  }
  set(volume: number, muted: boolean) {
    this.volume = volume;
    this.muted = muted;
    this.all.gain.setTargetAtTime(muted ? 0 : volume, this.ctx.currentTime, 0.05);
  }
  /** Softer while somebody speaks. */
  duck(on: boolean) { this.around.gain.setTargetAtTime(on ? 0.45 : 1, this.ctx.currentTime, 0.25); }

  /** Plays the recording of a line, if it has one. */
  voice(file: string | undefined) {
    this.player.pause();
    this.player.removeAttribute("src");
    if (!file) return;
    this.player.src = `${this.base}assets/${file}`;
    this.player.play().catch((e) => console.warn("The voice did not play, so the captions run on their own", e));
  }
  get speaking() { return !!this.player.src && !this.player.paused && !this.player.ended; }

  effect(e: Effect) {
    if (this.muted || !this.volume || this.stopped) return;
    const notes: Record<Effect, [number, number, number][]> = { // Tone, start and length
      click: [[520, 0, 0.05]], open: [[392, 0, 0.12], [523, 0.07, 0.16]], goal: [[523, 0, 0.16], [659, 0.12, 0.28]], pick: [[440, 0, 0.07], [660, 0.06, 0.1]],
      item: [[523, 0, 0.14], [659, 0.11, 0.14], [784, 0.22, 0.4]], good: [[587, 0, 0.12], [784, 0.1, 0.25]], done: [[392, 0, 0.2], [523, 0.16, 0.2], [659, 0.32, 0.2], [784, 0.48, 0.7]],
      build: [[165, 0, 0.09], [147, 0.2, 0.09]], wave: [[90, 0, 0.5]], portal: [[196, 0, 1.4], [294, 0.3, 1.4], [392, 0.6, 1.6]],
    };
    for (const [tone, from, length] of notes[e]) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const t = this.ctx.currentTime + from;
      o.type = e === "build" || e === "wave" ? "triangle" : "sine";
      o.frequency.value = tone;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(e === "click" ? 0.05 : 0.13, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0005, t + length);
      o.connect(g).connect(this.all);
      o.start(t);
      o.stop(t + length + 0.05);
    }
  }
  hear(p: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }) {
    const l = this.ctx.listener;
    if (!l.positionX) return; // Older Firefox
    l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
    l.forwardX.value = dir.x; l.forwardY.value = dir.y; l.forwardZ.value = dir.z;
  }
  /** While something is open the voice waits. The small sounds of the menus can still be heard. */
  pause(on: boolean) {
    if (this.stopped) return;
    if (on) this.player.pause();
    else { void this.ctx.resume(); if (this.player.src && !this.player.ended) void this.player.play().catch(() => {}); }
    this.around.gain.setTargetAtTime(on ? 0.15 : 1, this.ctx.currentTime, 0.2);
  }
  close() { this.stopped = true; this.player.pause(); this.player.removeAttribute("src"); void this.ctx.close(); }
}
