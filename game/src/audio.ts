import type { Mood, RegionId } from "./types";

export type Effect = "click" | "open" | "goal" | "item" | "pick" | "build" | "wave" | "good" | "done" | "portal" | "stone";
type Bed = { gain: GainNode; level: number };
/**
 * Places, weather and small sounds. The sea and the forest are recordings, and the rest is made here from noise and tones.
 * A recorded voice makes everything else softer. The drums and the flute are our own simple tunes, made here from tones.
 */
export class Sound {
  private readonly ctx = new AudioContext();
  private readonly all = this.ctx.createGain();
  private readonly around = this.ctx.createGain();
  private readonly beds = new Map<string, Bed>();
  private readonly player = new Audio();
  private readonly warmed = new Set<string>();
  private stopped = false;
  private volume = 0.8;
  private muted = false;

  constructor(private readonly base: string, private readonly region: RegionId, stream: { x: number; y: number; z: number } | null, music: { x: number; y: number; z: number } | null) {
    this.all.connect(this.ctx.destination);
    this.around.connect(this.all);
    this.ctx.createMediaElementSource(this.player).connect(this.all);
    if (region === "library") return;
    void this.file("sea", "sea.m4a");
    void this.file("forest", "forest.m4a");
    this.noise("storm", 420, 0.6);
    this.noise("rain", 5200, 0.4);
    if (stream) this.noise("stream", 1300, 1.2, this.panner(stream, 4, 1.4));
    this.loop(insects(this.ctx)).connect(this.bed("insects"));
    this.noise("cave", 150, 0.8);
    if (music) this.loop(feast(this.ctx)).connect(this.bed("music", this.panner(music, 16, 1.1)));
  }
  private panner(p: { x: number; y: number; z: number }, near: number, fall: number) {
    const at = this.ctx.createPanner();
    at.panningModel = "HRTF";
    at.refDistance = near;
    at.rolloffFactor = fall;
    at.positionX.value = p.x; at.positionY.value = p.y; at.positionZ.value = p.z;
    at.connect(this.around);
    return at;
  }
  /** A soft call of two tones that comes from somewhere, like an owl far away. */
  call(p: { x: number; y: number; z: number }) {
    if (this.muted || this.stopped) return;
    const to = this.panner(p, 7, 0.7);
    for (const [tone, from, length] of [[620, 0, 0.22], [494, 0.28, 0.55]]) this.tone(tone, from, length, 0.5, "sine", to);
    setTimeout(() => to.disconnect(), 2500);
  }
  /** The feast's drums, louder or silent whatever the light is. */
  drums(level: number) { const b = this.beds.get("music"); if (b) b.gain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.8); }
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
    const dark = m === "night" || m === "feast" || m === "dusk";
    const inside = m === "cave";
    const shore = this.region === "landing" || (this.region === "kingdom" && !inside);
    at("sea", sea ? 0.7 : shore ? (this.region === "landing" ? 0.5 : 0.22) : 0);
    at("forest", sea || inside ? 0 : dark && this.region !== "landing" ? 0.08 : 0.35);
    at("insects", dark && this.region !== "landing" ? 0.5 : 0);
    at("cave", inside ? 0.8 : 0);
    this.drums(m === "feast" ? 1 : 0);
    at("storm", m === "storm" ? 0.9 : inside ? 0 : 0.06);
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
    this.player.src = `${this.base}voice/${file}`;
    this.player.play().catch((e) => console.warn("The voice did not play, so the captions run on their own", e));
  }
  get speaking() { return !!this.player.src && !this.player.paused && !this.player.ended && !this.player.error; }
  get voiceTime() { return this.player.currentTime; }
  /** Fetches the next recordings, so that a voice starts together with its caption. A failure only means a later start. */
  warm(files: string[]) { for (const f of files) if (!this.warmed.has(f)) { this.warmed.add(f); void fetch(`${this.base}voice/${f}`).then((r) => r.arrayBuffer()).catch(() => this.warmed.delete(f)); } }

  effect(e: Effect) {
    if (this.muted || !this.volume || this.stopped) return;
    const notes: Record<Effect, [number, number, number][]> = { // Tone, start and length
      click: [[520, 0, 0.05]], open: [[392, 0, 0.12], [523, 0.07, 0.16]], goal: [[523, 0, 0.16], [659, 0.12, 0.28]], pick: [[440, 0, 0.07], [660, 0.06, 0.1]],
      item: [[523, 0, 0.14], [659, 0.11, 0.14], [784, 0.22, 0.4]], good: [[587, 0, 0.12], [784, 0.1, 0.25]], done: [[392, 0, 0.2], [523, 0.16, 0.2], [659, 0.32, 0.2], [784, 0.48, 0.7]],
      build: [[165, 0, 0.09], [147, 0.2, 0.09]], wave: [[90, 0, 0.5]], stone: [[74, 0, 0.35], [62, 0.1, 0.4]], portal: [[196, 0, 1.4], [294, 0.3, 1.4], [392, 0.6, 1.6]],
    };
    for (const [tone, from, length] of notes[e]) this.tone(tone, from, length, e === "click" ? 0.05 : 0.13, e === "build" || e === "wave" || e === "stone" ? "triangle" : "sine", this.all);
  }
  private tone(tone: number, from: number, length: number, loud: number, type: OscillatorType, to: AudioNode) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime + from;
    o.type = type;
    o.frequency.value = tone;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0005, t + length);
    o.connect(g).connect(to);
    o.start(t);
    o.stop(t + length + 0.05);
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

/** Eight seconds of night insects: high tones in short trains. */
function insects(ctx: AudioContext) {
  const rate = ctx.sampleRate, n = rate * 8;
  const b = ctx.createBuffer(1, n, rate);
  const d = b.getChannelData(0);
  for (const [tone, trill, slow, loud] of [[4300, 32, 1.25, 0.05], [3650, 24, 0.75, 0.035], [5200, 40, 2, 0.018]])
    for (let i = 0; i < n; i++) { const t = i / rate; d[i] += Math.sin(6.28318 * tone * t) * Math.max(0, Math.sin(6.28318 * trill * t)) * Math.max(0, Math.sin(6.28318 * slow * t)) ** 0.5 * loud; }
  return b;
}
/** A feast far away: barrel drums in groups of seven beats, and a flute in five notes. The tune is ours, and copies no known piece. */
function feast(ctx: AudioContext) {
  const rate = ctx.sampleRate, beat = 0.21, beats = 56;
  const n = Math.round(rate * beat * beats);
  const b = ctx.createBuffer(1, n, rate);
  const d = b.getChannelData(0);
  const add = (at: number, length: number, f: (t: number) => number) => { const from = Math.round(at * rate); for (let i = 0; i < length * rate; i++) d[(from + i) % n] += f(i / rate); };
  const low = (at: number, k: number) => add(at, 0.5, (t) => Math.sin(6.28318 * (62 * t + 1.6 * (1 - Math.exp(-t * 28)))) * Math.exp(-t * 9) * 0.5 * k);
  const high = (at: number, k: number) => add(at, 0.16, (t) => (Math.sin(6.28318 * 210 * t) * 0.6 + (Math.random() - 0.5) * 0.5) * Math.exp(-t * 34) * 0.3 * k);
  for (let i = 0; i < beats; i++) {
    const p = i % 7;
    if (p === 0 || p === 3) low(i * beat, p ? 0.75 : 1);
    if ([0, 2, 3, 5, 6].includes(p)) high(i * beat, p === 5 ? 1 : 0.6);
    if (i % 14 > 11) high((i + 0.5) * beat, 0.5);
  }
  const notes = [440, 495, 523, 659, 740];
  for (const [at, note, long] of [[0, 3, 5], [5, 2, 2], [7, 1, 4], [11, 2, 3], [14, 0, 7], [28, 4, 4], [32, 3, 3], [35, 2, 4], [39, 1, 3], [42, 2, 3], [45, 1, 4], [49, 0, 7]])
    add(at * beat, long * beat, (t) => { const e = Math.min(1, t * 12, (long * beat - t) * 8); return (Math.sin(6.28318 * notes[note] * t + 0.5 * Math.sin(t * 32) * Math.min(1, t * 2)) + 0.18 * Math.sin(6.28318 * 2 * notes[note] * t)) * 0.085 * Math.max(0, e); });
  return b;
}
