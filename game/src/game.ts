import * as THREE from "three";
import { Sound } from "./audio";
import * as rules from "./mission";
import { Mouse } from "./mouse";
import { mouseSettings } from "./mouse-settings";
import { Panel, el } from "./panel";
import { places } from "./places";
import { Person, Player } from "./player";
import type { Assets, Region } from "./region";
import { loadSettings, loadState, saveSettings, saveState, tellWebsite } from "./save";
import { percentile } from "./stats";
import { presets, type Evidence, type MissionFile, type PersonData, type Quality, type Step } from "./types";
import { View } from "./view";

export type Exit = { to: "front" | "next"; problem?: string };
const assessments: Record<string, string> = { "well-supported": "Well supported", "attested-in-text": "Told in a text", contested: "Contested", uncertain: "Uncertain", hypothesis: "Hypothesis", interpretation: "Interpretation" };

/** Runs one mission in one region. Everything that differs between missions is in the mission's data file. */
export class Game {
  private readonly view: View;
  private readonly region: Region;
  private readonly player: Player;
  private readonly people = new Map<string, { data: PersonData; person: Person }>();
  private readonly sound: Sound;
  private readonly panel: Panel;
  private readonly mouse: Mouse;
  private releasedAt = 0;
  private readonly timer = new THREE.Timer();
  private readonly off = new AbortController();
  private readonly settings = loadSettings();
  private state: rules.State;
  private quality: Quality;
  private auto: boolean;
  private near: { kind: "person" | "evidence" | "stand"; id: string } | null = null;
  private speaker: string | null = null;
  private seconds = 0;
  private savedAt = 0;
  private frames: number[] = [];

  static async create(box: HTMLElement, m: MissionFile, a: Assets, base: string, quality: Quality | "auto", signal: AbortSignal, exit: (e: Exit) => void) {
    const g = new Game(box, m, a, base, quality, exit);
    // Prepare every shader first, so the first steps do not stutter.
    try {
      await g.view.renderer.compileAsync(g.region.scene, g.view.camera);
      signal.throwIfAborted();
    } catch (e) {
      g.close();
      throw e;
    }
    return g;
  }

  private constructor(private readonly box: HTMLElement, private readonly m: MissionFile, a: Assets, base: string, quality: Quality | "auto", private readonly exit: (e: Exit) => void) {
    box.replaceChildren();
    this.auto = quality === "auto";
    this.quality = quality === "auto" ? "medium" : quality;
    this.view = new View(box, this.quality !== "low");
    this.region = new places[m.region].make(this.view.renderer, a, m);
    this.state = loadState(m);
    const at = this.state.at;
    this.player = new Player(a.models.explorer, this.region, at ? { x: at[0], z: at[1], heading: at[2] } : m.spawn);
    this.region.scene.add(this.player.body);
    for (const data of m.people) {
      const person = new Person(a.models[data.model], data.rest);
      person.body.position.set(data.x, this.region.height(data.x, data.z), data.z);
      person.body.rotation.y = THREE.MathUtils.degToRad(data.heading);
      this.region.place(person.body, 0.35, data.telling);
      this.people.set(data.id, { data, person });
    }
    this.sound = new Sound(base, places[m.region].background);
    this.sound.mute(this.settings.muted);
    this.panel = new Panel(box, this.canvas, {
      act: () => this.use(),
      next: () => { this.sound.next(); this.canvas.focus(); },
      menu: () => this.menu(),
      notebook: () => this.notebook(),
      pause: (on) => { this.player.keys.clear(); this.player.view.stop(); this.mouse.pause(on); this.sound.pause(on); },
    });
    this.mouse = new Mouse(this.canvas, {
      move: (dx, dy) => this.player.look(dx, dy, this.settings.sensitivity, this.settings.invert),
      // Browsers use the Escape key themselves while the mouse is captured, so losing the mouse is the sign to pause.
      lost: () => { this.releasedAt = performance.now(); if (!this.panel.open) this.menu(); },
      changed: (on) => this.panel.captured(on),
    }, this.off.signal);
    this.panel.size(this.settings.captionSize);
    this.applyQuality();
    this.player.camera(this.view.camera, 0, true);
    this.region.update(0, this.player.at, this.view.camera.position);
    this.listen();
    this.show();
  }

  start(startMs: number) {
    this.box.dataset.startMs = String(Math.round(startMs));
    this.timer.connect(document);
    this.view.renderer.setAnimationLoop(() => this.frame());
    this.canvas.focus();
    // For screenshots and automatic tests: jump to a place, and read the position.
    if (new URLSearchParams(location.search).has("tour")) {
      const w = window as unknown as Record<string, unknown>;
      w.__at = () => [this.player.at.x, this.player.at.z];
      w.__go = (x: number, z: number, degrees: number) => { this.player.place(x, z); this.player.face(THREE.MathUtils.degToRad(degrees)); };
      w.__view = () => ({ yaw: this.player.yaw, pitch: this.player.view.pitch, body: this.player.body.rotation.y });
    }
    if (!rules.current(this.m, this.state)) this.debrief();
  }
  private get canvas() { return this.view.renderer.domElement; }
  private get step(): Step | null { return rules.current(this.m, this.state); }

  /** Takes a new state. Every change is saved with the place where the player stands. */
  private set(next: rules.State) {
    if (next === this.state) return;
    const moved = next.step !== this.state.step;
    this.state = { ...next, at: [this.player.at.x, this.player.at.z, THREE.MathUtils.radToDeg(this.player.yaw)] };
    saveState(this.state);
    if (!moved) return this.show();
    this.player.walked = this.player.ran = this.player.turned = 0;
    this.show();
    if (this.state.step === rules.END && this.m.chapter) tellWebsite(this.m.chapter);
  }

  private show() {
    const s = this.step;
    this.region.tell(this.state.telling);
    const telling = this.told();
    this.panel.telling(telling ? `Shown as told in the ${telling.name}` : null);
    const left = s?.kind === "inspect" ? s.items.filter((i) => !this.state.seen.includes(i)).length : 0;
    this.panel.goal(s ? s.goal + (s.kind === "inspect" && s.items.length > 1 ? ` ${left} left.` : "") : "Mission complete. Look around as long as you like.");
    this.box.dataset.step = this.state.step;
    for (const [id, marker] of this.region.markers) marker.visible = this.settings.markers && this.wanted(id);
    this.near = null;
    this.panel.act(null);
  }
  private told() { return this.m.tellings?.list.find((t) => t.id === this.state.telling); }
  /** The place can be changed from the step that asks for it, and at any time after that. */
  private get canTell() {
    const first = this.m.steps.findIndex((s) => s.kind === "tell");
    const now = this.m.steps.findIndex((s) => s.id === this.state.step);
    return !!this.m.tellings && (now < 0 || first <= now);
  }
  /** Whether the current step needs this person, place or piece of evidence. */
  private wanted(id: string): boolean {
    const s = this.step;
    if (!s) return false;
    if (id === this.m.tellings?.stand.id) {
      // Also when the player changed the place back too early, and what is left to find is not there now.
      return s.kind === "tell" || (s.kind === "inspect" && !this.m.evidence.some((e) => this.wanted(e.id)));
    }
    if (s.kind === "inspect") return s.items.includes(id) && !this.state.seen.includes(id) && this.m.evidence.some((e) => e.id === id && rules.present(this.state, e));
    if (s.kind === "reach") return s.id === id;
    return "person" in s && s.person === id && this.speaker !== id;
  }
  /** Evidence can be opened from the step that asks for it, and at any time after that. */
  private open(e: Evidence) {
    if (!rules.present(this.state, e)) return false;
    const now = this.m.steps.findIndex((s) => s.id === this.state.step);
    const first = this.m.steps.findIndex((s) => s.kind === "inspect" && s.items.includes(e.id));
    return now < 0 || first <= now;
  }

  private applyQuality() {
    const p = presets[this.quality];
    this.region.setQuality(this.quality);
    // Low draws fewer pixels than the window has, high up to one and a half times as many on sharp screens.
    this.view.set(this.region.scene, this.quality, innerWidth, innerHeight, Math.min(devicePixelRatio, 1.5, Math.max(1, p.pixelRatio)) * Math.min(1, p.pixelRatio));
    this.box.dataset.quality = this.quality;
  }

  private listen() {
    const on = (t: EventTarget, n: string, f: (e: never) => void) => t.addEventListener(n, f as EventListener, { signal: this.off.signal });
    on(window, "keydown", (e: KeyboardEvent) => {
      // The key press that let go of the mouse must not also close the menu it opened.
      if (this.panel.open && e.code === "Escape" && performance.now() - this.releasedAt < 200) e.preventDefault();
      if (this.panel.open || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === "Escape") {
        e.preventDefault(); // Or the same key press would close the panel it opens.
        return this.menu();
      }
      if (e.target !== this.canvas && e.target !== document.body) return;
      if (e.code === "KeyE" && !e.repeat) return this.sound.talking ? this.sound.next() : this.use();
      if (e.code === "KeyN" && !e.repeat) return this.notebook();
      if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
      this.player.keys.add(e.code);
    });
    on(window, "keyup", (e: KeyboardEvent) => this.player.keys.delete(e.code));
    on(window, "blur", () => this.player.keys.clear());
    on(window, "resize", () => this.view.resize(innerWidth, innerHeight));
    on(document, "visibilitychange", () => { if (document.hidden && !this.panel.open) this.menu(); });
    on(this.canvas, "webglcontextlost", (e: Event) => {
      e.preventDefault();
      this.leave({ to: "front", problem: "The graphics card stopped the 3D view. Your progress is saved. Choose Low quality and enter again, or read the mission instead." });
    });
  }

  private frame() {
    this.timer.update();
    const real = this.timer.getDelta();
    const dt = Math.min(real, 0.1);
    if (!this.panel.open) {
      this.seconds += dt;
      this.player.move(dt, false);
      this.sound.update(dt);
      for (const [id, { data, person }] of this.people) {
        const talking = this.speaker === id;
        if (talking && !this.people.get(id)!.data.rest) person.turn(Math.atan2(this.player.at.x - person.body.position.x, this.player.at.z - person.body.position.z), 3 * dt);
        person.play(talking ? (data.speak ?? "talk") : (data.rest ?? "idle"));
        person.update(dt);
      }
      this.player.camera(this.view.camera, dt, false);
      this.region.update(this.seconds, this.player.at, this.view.camera.position);
      this.sound.hear(this.view.camera.position, this.player.yaw);
      this.watch();
      this.look();
      this.panel.line(this.sound.cue, this.settings.caption, this.speaker ? this.who(this.speaker) : "", this.sound.talking);
      if (real < 1) this.tune(real * 1000);
      if (this.seconds - this.savedAt > 10) this.keepPlace();
    }
    this.view.draw(this.region.scene);
  }
  private keepPlace() {
    this.savedAt = this.seconds;
    this.state = { ...this.state, at: [this.player.at.x, this.player.at.z, THREE.MathUtils.radToDeg(this.player.yaw)] };
    saveState(this.state);
  }

  /** Steps that finish by moving, looking or arriving. */
  private watch() {
    const s = this.step;
    if (!s) return;
    const p = this.player;
    if ((s.kind === "move" && p.walked > 2) || (s.kind === "run" && p.ran > 6) || (s.kind === "look" && p.turned > 1.2) || (s.kind === "reach" && Math.hypot(p.at.x - s.x, p.at.z - s.z) < s.radius)) this.set(rules.finish(this.m, this.state, s.id));
  }

  /** On Automatic, goes to Low when most frames in the last few seconds were slow. It never moves back up. */
  private tune(ms: number) {
    if (!this.auto || this.quality === "low" || this.seconds < 2) return;
    this.frames.push(ms);
    if (this.frames.length < 120) return;
    const slow = percentile(this.frames, 0.5) > 28;
    this.frames = [];
    if (!slow) return;
    this.quality = "low";
    this.applyQuality();
  }

  /** Finds what the player can act on. Things the current step needs come first. */
  private look() {
    let best = Infinity;
    let found: typeof this.near = null;
    if (!this.sound.talking) {
      const { reach } = places[this.m.region];
      const consider = (kind: "person" | "evidence" | "stand", id: string, x: number, z: number) => {
        const far = Math.hypot(this.player.at.x - x, this.player.at.z - z);
        const score = far - (this.wanted(id) ? 10 : 0);
        if (far < reach && score < best) { best = score; found = { kind, id }; }
      };
      for (const { data } of this.people.values()) if (!data.silent && rules.present(this.state, data)) consider("person", data.id, data.x, data.z);
      if (this.canTell) { const { id, x, z } = this.m.tellings!.stand; consider("stand", id, x, z); }
      for (const e of this.m.evidence) if (this.open(e)) consider("evidence", e.id, e.x, e.z);
    }
    const now = found as typeof this.near;
    if (now?.id === this.near?.id) return;
    this.near = now;
    if (!now) return this.panel.act(null);
    if (now.kind === "stand") return this.panel.act(`Press E to use ${this.m.tellings!.stand.label.toLowerCase()}`);
    const e = this.m.evidence.find((x) => x.id === now.id);
    if (e) return this.panel.act(`Press E to ${e.verb} ${e.label[0].toLowerCase()}${e.label.slice(1)}`);
    const { name, figure } = this.people.get(now.id)!.data;
    this.panel.act(`Press E to talk to ${figure ? name : `the ${name.toLowerCase()}`}`);
  }
  /** Captions always say when a figure from a story is speaking. */
  private who(id: string) {
    const { name, figure } = this.people.get(id)!.data;
    return figure ? `${name[0].toUpperCase()}${name.slice(1)}, a figure from the story` : name;
  }

  private use() {
    if (!this.near || this.panel.open) return;
    if (this.near.kind === "evidence") return this.evidence(this.m.evidence.find((e) => e.id === this.near!.id)!);
    if (this.near.kind === "stand") return this.choose();
    const { id } = this.near;
    const s = this.step;
    const mine = s && "person" in s && s.person === id;
    if (mine && s.kind === "sort") return this.sort(s);
    if (mine && s.kind === "question") return this.ask(s);
    if (mine && s.kind === "talk") return this.talk(id, s.lines, s.audio, () => { this.set(rules.finish(this.m, this.state, s.id)); if (!this.step) this.debrief(); });
    this.talk(id, [{ en: s ? s.goal : "You have done what you came for.", si: "", claimIds: [] }], undefined, () => {});
  }

  private talk(id: string, lines: Parameters<Sound["say"]>[0], audio: string | undefined, done: () => void) {
    const { person } = this.people.get(id)!;
    this.speaker = id;
    this.sound.say(lines, audio, { x: person.body.position.x, y: person.body.position.y + 1.6, z: person.body.position.z }, () => {
      this.speaker = null;
      this.show();
      done();
    });
    this.show();
  }

  /** Changes which source the place is shown after. */
  private choose() {
    const { prompt, list } = this.m.tellings!;
    this.panel.show(prompt, (d, close) => {
      for (const t of list) {
        const now = t.id === this.state.telling;
        el(d, "h3", now ? `${t.name}, shown now` : t.name);
        el(d, "p", t.note);
        const wanted = this.step?.kind === "tell" && this.step.telling === t.id;
        if (!now || wanted) this.panel.button(d, `Show the ${t.name}`, () => { close(); this.set(rules.tell(this.m, this.state, t.id)); });
      }
      this.panel.button(d, "Close", close, "");
    });
  }

  /** A statement with how sure it is, what it cannot tell, and where it comes from. */
  private claim(d: HTMLElement, id: string) {
    const c = this.m.claims[id];
    const box = el(d, "div", "", "claim");
    el(box, "p", c.statement);
    el(box, "p", assessments[c.assessment] ?? c.assessment, "tag");
    el(box, "p", c.limitations, "small");
    const more = document.createElement("details");
    box.append(more);
    el(more, "summary", c.sources.length > 1 ? `${c.sources.length} sources` : "Source");
    for (const s of c.sources) {
      const p = el(more, "p", "", "small");
      const a = el(p, "a", s.title) as HTMLAnchorElement;
      a.href = s.url;
      a.target = "_blank";
      a.rel = "noopener";
      p.append(`. ${s.locator}`);
    }
  }

  private evidence(e: Evidence) {
    this.panel.show(e.label, (d, close) => {
      el(d, "p", e.look);
      if (e.empty) el(d, "p", e.empty, "empty");
      for (const id of e.claimIds) this.claim(d, id);
      this.panel.button(d, this.state.seen.includes(e.id) ? "Close" : "Add to notebook", () => { close(); this.set(rules.see(this.m, this.state, e.id)); });
    });
  }

  private notebook() {
    this.panel.show("Notebook", (d, close) => {
      const seen = this.m.evidence.filter((e) => this.state.seen.includes(e.id));
      if (!seen.length) el(d, "p", "Nothing here yet. Evidence you look at is kept in this notebook.");
      for (const e of seen) { el(d, "h3", e.label); for (const id of e.claimIds) this.claim(d, id); }
      this.panel.button(d, "Close", close);
    });
  }

  private sort(s: Extract<Step, { kind: "sort" }>) {
    this.panel.show(s.prompt, (d, close) => {
      const out = el(d, "p", "", "small");
      out.setAttribute("role", "status");
      const rows = s.items.map((i) => {
        const set = document.createElement("fieldset");
        el(set, "legend", i.text);
        for (const l of s.labels) {
          const label = el(set, "label", "", "pick");
          const r = document.createElement("input");
          r.type = "radio";
          r.name = i.evidence;
          r.value = l.id;
          label.append(r, l.text);
        }
        const hint = el(set, "p", "", "small");
        d.append(set);
        return { i, set, hint };
      });
      const check = this.panel.button(d, "Check", () => {
        const placed = Object.fromEntries(rows.map(({ i, set }) => [i.evidence, set.querySelector<HTMLInputElement>("input:checked")?.value ?? ""]));
        const r = rules.sort(this.m, this.state, placed);
        for (const { i, hint } of rows) hint.textContent = placed[i.evidence] ? i.hint : "Choose one.";
        out.textContent = r.wrong.length ? `${s.items.length - r.wrong.length} of ${s.items.length} fit. Read the hints and try again.` : "All of them fit.";
        this.set(r.state);
        if (r.wrong.length) return;
        for (const { set } of rows) set.disabled = true;
        check.remove();
        this.panel.button(d, "Continue", close).focus();
      });
    });
  }

  private ask(s: Extract<Step, { kind: "question" }>) {
    this.panel.show(s.question.text, (d, close) => {
      const out = el(d, "p", "");
      out.setAttribute("role", "status");
      for (const o of s.question.options)
        this.panel.button(d, o.text, () => {
          const r = rules.answer(this.m, this.state, o.id);
          out.textContent = r.option.feedback;
          this.set(r.state);
          if (!r.option.correct) return;
          d.querySelectorAll(".choice").forEach((b) => b.remove());
          this.panel.button(d, "See what you know now", close).focus();
        }, "choice");
    }, () => { if (!this.step) this.debrief(); });
  }

  private debrief() {
    this.panel.show("What you know now", (d, close) => {
      for (const [title, list] of [["Told in the texts", this.m.debrief.told], ["Supported by evidence", this.m.debrief.known], ["Still open", this.m.debrief.open]] as const) {
        if (!list.length) continue;
        el(d, "h3", title);
        const ul = document.createElement("ul");
        for (const t of list) el(ul, "li", t.text);
        d.append(ul);
      }
      el(d, "p", this.m.reconstruction, "small");
      if (this.m.soon) el(d, "p", `Next king: ${this.m.soon}. Coming soon.`);
      if (this.m.next) this.panel.button(d, "Go to the next mission", () => { close(); this.leave({ to: "next" }); });
      this.panel.button(d, "Keep looking around", close, "");
      this.panel.button(d, "Leave", () => { close(); this.leave({ to: "front" }); }, "");
    });
  }

  private menu() {
    this.panel.show("Paused", (d, close) => {
      const keep = () => saveSettings(this.settings);
      this.panel.choice(d, "Subtitles", this.settings.caption, [["en", "English"], ["si", "Sinhala (draft)"], ["both", "Both"]], (v) => { this.settings.caption = v; keep(); });
      this.panel.choice(d, "Subtitle size", this.settings.captionSize, [["1", "Normal"], ["1.3", "Large"], ["1.6", "Largest"]], (v) => { this.settings.captionSize = v; this.panel.size(v); keep(); });
      this.panel.choice(d, "Picture quality", this.quality, [["low", "Low"], ["medium", "Medium"], ["high", "High"]], (v) => { this.auto = false; this.quality = v; this.applyQuality(); });
      this.panel.choice(d, "Sound", this.settings.muted ? "off" : "on", [["on", "On"], ["off", "Off"]], (v) => { this.settings.muted = v === "off"; this.sound.mute(this.settings.muted); keep(); });
      this.panel.choice(d, "Goal markers", this.settings.markers ? "on" : "off", [["on", "On"], ["off", "Off"]], (v) => { this.settings.markers = v === "on"; keep(); this.show(); });
      mouseSettings(d, this.settings, keep);
      el(d, "p", "Look: click the scene, then move the mouse. Escape lets go of it. Without a mouse: Q and R. Walk: W A S D or arrows. Run: Shift. Act: E. Notebook: N.", "small");
      this.panel.button(d, "Continue", close);
      if (!this.step) this.panel.button(d, "What you know now", () => this.debrief(), "");
      this.panel.button(d, "Start again", () => {
        const { x, z, heading } = this.m.spawn;
        this.sound.stop();
        this.speaker = null;
        this.player.place(x, z);
        this.player.face(THREE.MathUtils.degToRad(heading));
        this.set(rules.start(this.m));
        close();
      }, "");
      this.panel.button(d, "Leave", () => { close(); this.leave({ to: "front" }); }, "");
    });
  }

  private leave(e: Exit) {
    if (this.off.signal.aborted) return;
    this.keepPlace();
    this.close();
    this.exit(e);
  }
  close() {
    if (this.off.signal.aborted) return;
    this.mouse.close();
    this.off.abort();
    this.view.renderer.setAnimationLoop(null);
    this.timer.dispose();
    this.sound.close();
    this.panel.close();
    this.region.dispose();
    this.view.dispose();
    this.box.replaceChildren();
  }
}
