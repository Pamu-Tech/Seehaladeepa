import * as THREE from "three";
import { Sound } from "./audio";
import { Crowd } from "./crowd";
import { button, el, icon, settingsForm, sources } from "./dom";
import { drawMap } from "./map";
import * as rules from "./mission";
import { Mouse } from "./mouse";
import { Panel } from "./panel";
import { places } from "./places";
import { Player } from "./player";
import type { Assets, Region } from "./region";
import type { Store } from "./save";
import { Camera, Story } from "./scene";
import { glow, Sparks, softDot } from "./sparks";
import { percentile } from "./stats";
import { Talk } from "./talk";
import { presets, type Act, type Line, type MissionFile, type Quality, type Scene, type Shot, type Step } from "./types";
import { View } from "./view";

export type Exit = { to: "front" | "next" | "again" | "story"; problem?: string };
export type Options = { mission: MissionFile; assets: Assets; base: string; store: Store; /** Shows only this scene, and saves nothing. */ replay?: string; signal: AbortSignal; /** Time to download what comes after this mission. */ soon(): void; exit(e: Exit): void };
const rad = THREE.MathUtils.degToRad;
const deg = THREE.MathUtils.radToDeg;
const FOV = 58;

/** Runs one mission in one place. Everything that differs between missions is in the mission's data file. */
export class Game {
  private readonly view: View;
  private readonly region: Region;
  private readonly player: Player;
  private readonly crowd: Crowd;
  private readonly camera: Camera;
  private readonly sound: Sound;
  private readonly panel: Panel;
  private readonly mouse: Mouse;
  private readonly talk: Talk;
  private readonly sparks = new Sparks(0.16);
  private readonly lights: { group: THREE.Group; column: THREE.Mesh; spot: THREE.Sprite }[] = [];
  private readonly bundle = new THREE.Group();
  private readonly timer = new THREE.Timer();
  private readonly off = new AbortController();
  private readonly m: MissionFile;
  private readonly store: Store;
  private state: rules.State;
  private quality: Quality;
  private story: Story | null = null;
  /** A short look at something in the middle of play. */
  private glance: { shot: Shot; t: number } | null = null;
  /** The camera glides back to the player after a scene. */
  private glide: { from: THREE.Vector3; turn: THREE.Quaternion; fov: number; left: number } | null = null;
  /** A movement of the player that must end before play goes on. */
  private busy: { clip: string; left: number; then: () => void } | null = null;
  private near: string | null = null;
  /** What comes next, once the last words of a step were said. */
  private held: (() => void) | null = null;
  /** Following a call: when it sounds again, and where the player began. */
  private trail = { call: 0, from: [0, 0] as [number, number], rings: [] as THREE.Mesh[] };
  private readonly turning = new Map<THREE.Object3D, number>();
  private waiting = 0;
  private hinted = false;
  private seconds = 0;
  private savedAt = 0;
  private releasedAt = 0;
  private toldBlocked = false;
  private frames: number[] = [];
  private readonly forward = new THREE.Vector3();

  static async create(box: HTMLElement, o: Options) {
    const g = new Game(box, o);
    // Prepare every shader first, so the first steps do not stutter.
    try {
      await g.view.renderer.compileAsync(g.region.scene, g.view.camera);
      o.signal.throwIfAborted();
    } catch (e) {
      g.close();
      throw e;
    }
    return g;
  }

  private constructor(private readonly box: HTMLElement, private readonly o: Options) {
    const { mission: m, assets: a, store } = o;
    this.m = m;
    this.store = store;
    box.replaceChildren();
    this.quality = store.save.settings.quality === "auto" ? "medium" : store.save.settings.quality;
    this.view = new View(box, this.quality !== "low");
    this.region = new places[m.region](this.view.renderer, a, m);
    this.state = o.replay ? { ...rules.start(m), step: m.steps.find((s) => s.kind === "scene" && s.scene === o.replay)!.id } : rules.restore(m, store.save.checkpoints[m.id]);
    if (this.state.step === rules.END) this.state = rules.start(m); // A finished mission is played again from the beginning.
    this.player = new Player(a.models[m.people.find((p) => p.id === m.player)!.model], a.models[`moves_${m.people.find((p) => p.id === m.player)!.moves}`], this.region, m.spawn);
    this.crowd = new Crowd(m, a, this.region, this.player);
    this.camera = new Camera(this.crowd, this.region);
    this.region.scene.add(this.sparks.points);
    this.bundle.position.set(0, 1.06, 0.42);
    this.player.body.add(this.bundle);
    this.sound = new Sound(o.base, m.region, this.region.things.get("stream")?.at ?? null, this.region.music);
    this.talk = new Talk((l) => { this.sound.voice(l?.audio); this.sound.duck(!!l); });
    this.panel = new Panel(box, this.canvas, {
      act: () => this.use(),
      next: () => { this.talk.next(); this.canvas.focus(); },
      skip: () => this.skip(),
      menu: () => this.menu(),
      hint: () => { this.hint(); this.canvas.focus(); },
      pause: (on) => { this.player.keys.clear(); this.player.view.stop(); this.mouse.pause(on); this.sound.pause(on); },
      sound: (n) => this.sound.effect(n),
    });
    this.mouse = new Mouse(this.canvas, {
      move: (dx, dy) => { if (!this.story && !this.glance) this.player.look(dx, dy, this.settings.sensitivity, this.settings.invert); },
      // Browsers use the Escape key themselves while the mouse is captured, so losing the mouse is the sign to pause.
      lost: () => { this.releasedAt = performance.now(); if (!this.panel.open) this.menu(); },
      changed: (on) => this.panel.captured(on),
    }, this.off.signal);
    this.apply();
    this.listen();
    this.enter(true);
    this.region.update(0, 0, this.player.at, this.view.camera.position);
  }

  start(startMs: number) {
    this.box.dataset.startMs = String(Math.round(startMs));
    this.timer.connect(document);
    this.view.renderer.setAnimationLoop(() => this.frame());
    this.canvas.focus();
    if (this.store.damaged) { this.store.damaged = false; this.panel.toast("Your old save could not be read, so the journey starts again.", 7); }
    // For automatic tests and screenshots: jump to a place, and read where things are.
    if (new URLSearchParams(location.search).has("tour")) {
      (window as unknown as Record<string, unknown>).__game = {
        at: () => [this.player.at.x, this.player.at.z],
        go: (x: number, z: number, degrees: number) => { this.player.place(x, z); this.player.face(rad(degrees)); },
        view: () => ({ yaw: this.player.yaw, pitch: this.player.view.pitch, body: this.player.body.rotation.y }),
        helm: () => this.region.helm(),
        drawn: () => this.view.drawn,
        near: () => this.near,
        voice: () => ({ time: this.sound.voiceTime, on: this.sound.speaking }),
        region: this.region,
        todo: () => this.targets().map((t) => ({ id: t.id, x: t.at.x, z: t.at.z, reach: t.reach })),
        /** Lets the story run on without waiting, in steps of a tenth of a second. */
        run: (seconds: number) => { const id = this.state.step; for (let t = 0; t < seconds && !this.panel.open && !this.off.signal.aborted && this.state.step === id; t += 0.1) { this.seconds += 0.1; this.advance(0.1); } },
      };
    }
  }
  private get canvas() { return this.view.renderer.domElement; }
  private get step(): Step | null { return rules.current(this.m, this.state); }
  private get settings() { return this.store.save.settings; }
  private get still() { return this.settings.calm || matchMedia("(prefers-reduced-motion: reduce)").matches; }

  // --- Steps

  /** Takes a new state. Every step is a checkpoint. */
  private set(next: rules.State) {
    if (next === this.state) return;
    const before = this.step;
    const moved = next.step !== this.state.step;
    this.state = moved ? { ...next, at: null } : { ...next, at: this.here() };
    if (this.o.replay) return this.leave({ to: "story" });
    if (!moved) { this.keep(); return this.show(); }
    if (before) {
      this.talk.drop(before.id);
      this.talk.add(before.after);
    }
    this.keep(true);
    const go = () => (this.step ? this.enter(false) : this.finished());
    const on = () => (before?.gives ? this.found(before.gives, go) : go());
    // A scene or a panel waits until everybody has finished speaking.
    if (this.talk.now && before?.kind !== "scene" && (!this.step || ["scene", "card", "map"].includes(this.step.kind))) { this.held = on; this.quiet(); } else on();
  }
  /** Nothing to do while the last words are said. */
  private quiet() { this.near = null; this.panel.act(null); this.panel.hint(null); this.panel.call(null, 0); this.clearRings(); }
  private past = (id: string) => { const at = (x: string) => this.m.steps.findIndex((s) => s.id === x); return at(id) >= 0 && (!this.step || at(id) < at(this.step.id)); };
  private here(): [number, number, number] { return [this.player.at.x, this.player.at.z, deg(this.player.yaw)]; }
  private keep(tell = false) {
    if (this.o.replay) return;
    this.savedAt = this.seconds;
    if (this.store.keep(this.state)) { if (tell && this.step?.kind !== "scene") this.panel.toast("Saved"); return; }
    if (this.toldBlocked) return;
    this.toldBlocked = true;
    this.panel.toast("This browser does not let the game save. You can play, but your place is lost when you close the page.", 9);
  }

  /** Sets the stage for the current step. `cold` is true when the mission is opened here. */
  private enter(cold: boolean) {
    const s = this.step!;
    const wasScene = !!this.story;
    const cut = cold || wasScene || s.kind === "scene" || s.kind === "steer";
    this.story = null;
    this.waiting = 0;
    this.hinted = false;
    this.panel.hint(null);
    this.panel.untitle();
    this.player.walked = this.player.ran = this.player.turned = 0;
    if (this.m.part === 0 ? s.id === "map" : this.m.steps.indexOf(s) === this.m.steps.length - 4) this.o.soon();
    if (["door", "map"].includes(s.id) && this.m.part === 0 && !cold) this.sound.effect("portal");

    if (cut || this.m.region === "library") this.region.settle(s.id, this.past);
    this.region.passed(this.past);
    this.sound.warm([...JSON.stringify([s, this.m.scenes.find((x) => s.kind === "scene" && x.id === s.scene)]).matchAll(/"audio":"([^"]+)"/g)].map((x) => x[1]));
    const mood = rules.moodAt(this.m, s.id);
    this.region.mood(mood, cut);
    this.sound.mood(mood);
    const site = this.state.choice && this.region.things.get(this.state.choice);
    if (site) this.crowd.site.copy(site.at);
    // After a cut everybody stands where the story needs them. Otherwise people walk to their new places.
    const people = cut ? rules.peopleAt(this.m, s.id) : (s.people ?? {});
    for (const [id, place] of Object.entries(people)) {
      if (id === this.m.player && !cut) continue;
      this.crowd.put(id, place, cut);
    }
    const { holds, gait } = rules.manner(this.m, s.id);
    this.crowd.hold(this.m.player, s.kind === "scene" ? (rules.peopleAt(this.m, s.id)[this.m.player]?.holds ?? null) : holds);
    this.player.sneaking = gait === "sneak";
    this.quiet();
    if (s.kind === "post") this.state.got.forEach((id, i) => this.place(s.men[i], id, true));
    if (s.kind === "help") for (const id of this.state.got) this.crowd.join(id);
    if (cut && s.kind !== "steer") {
      const { body } = this.player;
      if (!this.crowd.get(this.m.player).here) this.crowd.put(this.m.player, this.m.spawn, true);
      if (cold && this.state.at && s.kind !== "scene") { this.player.place(this.state.at[0], this.state.at[1]); this.player.face(rad(this.state.at[2])); }
      else this.player.face(body.rotation.y);
      this.player.view.pitch = 0.12;
      this.player.view.stop();
      // Followers start near the player, and do not run in from far away.
      for (const p of this.crowd.all.values()) if (p.follow >= 0 && cold) { const b = p.person.body.position; b.set(this.player.at.x + 1.2 - p.follow, 0, this.player.at.z + 1.6); b.y = this.region.height(b.x, b.z); }
    }
    if (s.kind === "trail") { this.trail = { call: 1, from: [this.player.at.x, this.player.at.z], rings: [] }; this.watchers(s); }
    if (s.kind === "steer") { this.player.face(0); this.player.view.pitch = 0.3; this.player.view.stop(); }

    if (s.kind === "scene") {
      this.talk.clear();
      const scene = this.m.scenes.find((x) => x.id === s.scene)!;
      this.story = new Story(scene, this.crowd, this.camera, (act) => this.event(act, scene));
      if (this.m.part === 0 && scene.id === "travel") this.sound.effect("portal");
      this.panel.cover();
    } else if (wasScene) this.back(this.m.region === "library" || !this.closeBy());
    this.talk.add(s.say, s.id);
    this.show();
    if (s.kind === "card") this.books();
    if (s.kind === "map") this.map(s);
  }
  private closeBy() { return this.view.camera.position.distanceTo(this.player.at) < 45 && this.step?.kind !== "steer"; }
  /** From a scene to the player: a glide when near, and a short veil when far. */
  private back(veil: boolean) {
    const c = this.view.camera;
    if (veil || this.still) { this.panel.cover(); this.camera.lens(c, FOV); }
    else this.glide = { from: c.position.clone(), turn: c.quaternion.clone(), fov: c.fov, left: 1.4 };
  }

  private event({ event: name, title, who, mood }: Act, scene: Scene) {
    if (mood) { this.region.mood(mood, true); this.sound.mood(mood); }
    if (title) this.panel.title(...title);
    if (!name) return;
    if (name === "untitle") return this.panel.untitle();
    if (name === "shine") return this.shine(who ?? this.m.player, 60, new THREE.Color(1, 0.72, 0.3));
    if (name === "drums" || name === "hush") return this.sound.drums(name === "drums" ? 1 : 0);
    if (name === "thread") return this.shine(this.m.player, 26, new THREE.Color(1, 0.72, 0.3));
    if (name === "vanish") { this.shine("holyman", 150, new THREE.Color(1, 0.86, 0.5)); this.crowd.put("holyman", null, true); return; }
    this.region.event(name);
    if (name === "sea" && scene.id === "travel") { for (const p of this.crowd.all.values()) p.person.body.visible = false; this.panel.cover(); }
  }
  private shine(who: string, count: number, colour: THREE.Color) {
    const at = new THREE.Vector3();
    this.crowd.frame(who, at);
    at.y += 0.7;
    this.sparks.burst(at, count, colour, 0.9, 0.9, -0.3, 1.9);
    this.sound.effect("item");
  }
  private skip() {
    if (!this.story || this.panel.open) return;
    this.endScene();
    this.canvas.focus();
  }
  private endScene() {
    const { scene } = this.story!;
    if (!this.o.replay) this.store.add("scenes", scene.id);
    this.set(rules.finish(this.m, this.state, this.state.step));
  }

  /** What the player reads and sees about the current step. */
  private show() {
    const s = this.step;
    const left = rules.wanted(this.m, this.state);
    this.box.dataset.step = this.state.step;
    this.panel.scene(!!this.story);
    if (!s) return;
    const all = s.kind === "gather" || s.kind === "open" ? s.things.length : s.kind === "help" ? s.men.length : s.kind === "build" ? s.stages.length : s.kind === "find" || s.kind === "order" || s.kind === "turn" ? s.things.length : s.kind === "meet" || s.kind === "post" ? s.men.length : s.kind === "trail" ? s.points.length : 0;
    const have = s.kind === "turn" ? all - left.length : s.kind === "trail" || s.kind === "post" || s.kind === "find" ? this.state.got.length : all - left.length;
    this.panel.goal(s.goal, all ? `${have} of ${all}` : "");
    this.region.camp(this.state.choice, rules.built(this.m, this.state));
    // Things that were picked up are gone, also after the page is opened again.
    const now = this.m.steps.indexOf(s);
    this.bundle.clear();
    const built = this.m.steps.findIndex((x) => x.kind === "build");
    for (const t of this.region.things.values()) if (t.model) t.model.visible = rules.present(this.m, t.data, s.id);
    for (const [i, x] of this.m.steps.entries()) {
      // Threads that were pulled hang lower, and turned stones stay turned.
      if (x.kind === "order") for (const id of x.things) { const t = this.region.things.get(id)!; if (t.model) t.model.position.y = t.at.y - (i < now || (i === now && !left.includes(id)) ? 0.42 : 0); }
      if (x.kind === "turn") for (const id of x.things) { const t = this.region.things.get(id)!; const need = i < now ? 0 : i === now ? x.turns[id] - rules.turned(this.state, id) : x.turns[id]; if (t.model) this.turning.set(t.model.children[0], (need * Math.PI) / 2); }
      if (x.kind !== "gather") continue;
      for (const id of x.things) {
        const t = this.region.things.get(id)!;
        const taken = i < now || (i === now && !left.includes(id));
        if (t.model) t.model.visible = !taken && rules.present(this.m, t.data, s.id);
        if (!taken || !t.model || now > built || (now === built && this.state.got.length)) continue;
        const c = t.model.children[0].clone();
        const size = new THREE.Box3().setFromObject(c).getSize(new THREE.Vector3());
        const g = new THREE.Group();
        g.add(c);
        g.scale.setScalar(0.62 / Math.max(size.x, size.z));
        if (size.z > size.x) g.rotation.y = Math.PI / 2;
        g.position.y = this.bundle.children.length * 0.07;
        this.bundle.add(g);
      }
    }
    this.player.carrying = this.bundle.children.length > 0;
    this.near = null;
    this.panel.act(null);
    if (s.kind === "steer") this.panel.steering(this.region.helm());
    else if (s.kind !== "trail") this.panel.steering(null);
    // The guide goes ahead to the next point and waits there.
    if (s.kind === "trail") { const p = s.points[Math.min(this.state.got.length, s.points.length - 1)]; const back = s.points[this.state.got.length - 1] ?? this.trail.from; this.crowd.put(s.guide, { x: p[0], z: p[1], heading: deg(Math.atan2(back[0] - p[0], back[1] - p[1])) }, false); }
  }

  // --- Settings and input

  /** Settings count at once. */
  private apply() {
    const s = this.settings;
    if (s.quality !== "auto") this.quality = s.quality;
    this.region.still = this.still;
    this.panel.size(s.captionSize);
    this.sound.set(s.volume, s.muted);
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
      if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
      if (!e.repeat) {
        if (e.code === "KeyE") return this.near ? this.use() : this.talk.next();
        if (e.code === "Enter") return this.talk.next();
        if (e.code === "KeyH") return this.hint();
      }
      this.player.keys.add(e.code);
    });
    on(window, "keyup", (e: KeyboardEvent) => this.player.keys.delete(e.code));
    on(window, "blur", () => this.player.keys.clear());
    on(window, "resize", () => this.view.resize(innerWidth, innerHeight));
    on(document, "visibilitychange", () => { if (document.hidden && !this.panel.open) this.menu(); });
    on(this.canvas, "webglcontextlost", (e: Event) => {
      e.preventDefault();
      this.leave({ to: "front", problem: "The graphics card stopped the 3D view. Your progress is saved. Choose Low picture quality and enter again, or read the mission instead." });
    });
  }

  // --- Each frame

  private frame() {
    this.timer.update();
    const real = this.timer.getDelta();
    const dt = Math.min(real, 0.1);
    if (!this.panel.open) {
      this.seconds += dt;
      this.advance(dt);
      if (this.off.signal.aborted) return;
      if (real < 1) this.tune(real * 1000);
    }
    this.view.draw(this.region.scene);
  }
  private advance(dt: number) {
    const c = this.view.camera;
    const s = this.step;
    this.talk.update(dt, this.sound.speaking);
    if (this.held && !this.talk.now) { const on = this.held; this.held = null; on(); if (this.panel.open || this.off.signal.aborted) return; }
    for (const [o, to] of this.turning) { const d = Math.atan2(Math.sin(to - o.rotation.z), Math.cos(to - o.rotation.z)); o.rotation.z = Math.abs(d) < 0.004 ? to : o.rotation.z + d * Math.min(1, dt * 7); }
    const line = this.story ? this.story.line : this.talk.now;
    c.getWorldDirection(this.forward);
    const free = !this.story && s?.kind !== "steer";
    if (free) this.player.move(dt, !!this.busy || !!this.glance);
    if (this.busy && (this.busy.left -= dt) <= 0) { const { then } = this.busy; this.busy = null; then(); if (this.off.signal.aborted) return; }
    if (this.busy) this.player.play(this.busy.clip);
    this.crowd.update(dt, free ? this.m.player : null, line && (!line.audio || this.sound.speaking) ? line.who : null, line?.feel ?? null, c.position, this.forward);

    if (this.story) {
      const { story } = this;
      const shot = story.shot;
      const more = story.update(dt, c, this.still);
      if (story.line !== line) { this.sound.voice(story.line?.audio); this.sound.duck(!!story.line); }
      // A new picture is a new look at the crowd, so nobody is missing in its first frame.
      if (story.shot !== shot) for (const p of this.crowd.all.values()) p.person.show(true);
      if (!more) { this.endScene(); if (this.off.signal.aborted) return; }
    } else if (s?.kind === "steer") this.sail(dt);
    else if (this.glance) {
      this.glance.t += dt;
      this.camera.place(c, this.glance.shot, Math.min(1, this.glance.t / this.glance.shot.seconds), this.still);
      if (this.glance.t > this.glance.shot.seconds) { this.glance = null; this.back(false); }
    } else {
      this.camera.lens(c, FOV);
      this.player.camera(c, dt, false);
      this.watch(dt);
      if (this.off.signal.aborted) return;
      this.look();
    }
    if (this.glide && !this.story) {
      this.glide.left -= dt;
      const k = Math.max(0, this.glide.left / 1.4);
      const e = k * k * (3 - 2 * k);
      c.position.lerp(this.glide.from, e);
      c.quaternion.slerp(this.glide.turn, e);
      this.camera.lens(c, FOV + (this.glide.fov - FOV) * e);
      if (this.glide.left <= 0) this.glide = null;
    } else this.glide = null;

    const focus = this.story || s?.kind === "steer" ? this.focus(c) : this.player.at;
    this.region.update(this.seconds, dt, focus, c.position);
    this.sound.hear(c.position, this.forward);
    this.sparks.update(dt);
    this.shineLights();
    const now = this.story ? this.story.line : this.talk.now;
    this.panel.line(now, this.settings.caption, now ? this.who(now.who) : "", !!this.story);
    this.panel.update(dt);
    if (this.seconds - this.savedAt > 10 && free) { this.state = { ...this.state, at: this.here() }; this.keep(); }
  }
  /** Where the shadows are needed: in front of the camera. */
  private focus(c: THREE.PerspectiveCamera) {
    const flat = this.forward.clone().setY(0).normalize();
    return flat.multiplyScalar(14).add(c.position).setY(0);
  }
  private who(id: string) { return id === "narrator" ? "Narrator" : this.m.people.find((p) => p.id === id)!.name; }

  /** At the oar: A and D steer, and the camera stands behind the ship. */
  private sail(dt: number) {
    const k = (...c: string[]) => (c.some((x) => this.player.keys.has(x)) ? 1 : 0);
    const what = this.region.steer(k("KeyD", "ArrowRight") - k("KeyA", "ArrowLeft"), dt);
    if (what === "good") { this.panel.toast("Well done! Straight into the wave."); this.sound.effect("wave"); this.sound.effect("good"); }
    if (what === "side") { this.panel.toast("The wave hit the side and slowed us. Turn towards the next one."); this.sound.effect("wave"); }
    this.panel.steering(this.region.helm());
    this.player.view.turn((k("KeyQ") - k("KeyR")) * 1.5 * dt);
    this.player.view.update(dt);
    const ship = this.region.ship!;
    const yaw = ship.rotation.y + this.player.yaw;
    const pitch = Math.max(0.12, this.player.view.pitch);
    const c = this.view.camera;
    const far = 15;
    const at = new THREE.Vector3(ship.position.x - Math.sin(yaw) * Math.cos(pitch) * far, ship.position.y * 0.4 + 2.5 + Math.sin(pitch) * far, ship.position.z - Math.cos(yaw) * Math.cos(pitch) * far);
    c.position.lerp(at, this.seconds < 0.3 || c.position.distanceTo(at) > 30 ? 1 : 1 - Math.exp(-dt * 4));
    c.lookAt(ship.position.x + Math.sin(yaw) * 6, ship.position.y * 0.5 + 3, ship.position.z + Math.cos(yaw) * 6);
    this.camera.lens(c, FOV);
    this.wait(dt);
    if (what === "land") this.set(rules.finish(this.m, this.state, this.state.step));
  }

  /** Steps that finish by moving, looking or arriving. */
  private watch(dt: number) {
    const s = this.step;
    if (!s || this.busy || this.glance || this.held) return;
    const p = this.player;
    if (s.kind === "trail") this.follow(s, dt);
    if (this.step !== s) return;
    const far = "radius" in s ? Math.hypot(p.at.x - s.x, p.at.z - s.z) : Infinity;
    const there = (s.kind === "reach" && far < s.radius) || (s.kind === "help" && far < s.radius && !rules.wanted(this.m, this.state).length);
    if ((s.kind === "move" && p.walked > 2) || (s.kind === "look" && p.turned > 1.2) || there) {
      this.sound.effect("goal");
      return this.set(rules.finish(this.m, this.state, s.id));
    }
    this.wait(dt);
  }
  /** Walking after a call in the dark. Nobody is hurt when a torch finds the player: the walk goes on from the last point. */
  private follow(s: Extract<Step, { kind: "trail" }>, dt: number) {
    const guide = this.crowd.get(s.guide).person.body.position;
    const here = this.player.at;
    const [x, z] = s.points[Math.min(this.state.got.length, s.points.length - 1)];
    this.trail.call -= dt;
    if (this.trail.call <= 0) { this.trail.call = 3.4; this.sound.call(guide); this.sparks.burst(guide.clone().setY(guide.y + 1.7), 8, new THREE.Color(0.55, 0.8, 1), 0.7, 0.5, -0.2, 1.3); }
    this.panel.call(this.who(s.guide), Math.atan2(guide.x - here.x, guide.z - here.z) - this.player.yaw);
    s.watchers?.forEach((w, i) => {
      const { body } = this.crowd.get(w.who).person;
      const ring = this.trail.rings[i];
      ring.position.set(body.position.x, body.position.y + 0.05, body.position.z);
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.13 + 0.04 * Math.sin(this.seconds * 3);
      if (Math.hypot(body.position.x - here.x, body.position.z - here.z) > w.reach) return;
      const at = s.points[this.state.got.length - 1] ?? this.trail.from;
      this.panel.cover();
      this.player.place(...at);
      this.player.keys.clear();
      if (this.talk.now !== s.caught) this.talk.add([s.caught!], s.id);
    });
    if (Math.hypot(x - here.x, z - here.z) < 2.4) { this.sound.effect("goal"); this.set(rules.take(this.m, this.state, `point-${this.state.got.length}`)); }
  }
  /** Shows how far each torch shines, and starts the walk of those who carry them. */
  private watchers(s: Extract<Step, { kind: "trail" }>) {
    for (const w of s.watchers ?? []) {
      const ring = new THREE.Mesh(new THREE.CircleGeometry(w.reach, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softDot(), color: new THREE.Color(1, 0.5, 0.15), transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      ring.scale.setScalar(1.25);
      this.region.scene.add(ring);
      this.trail.rings.push(ring);
      if (w.walk) this.crowd.pace(w.who, w.walk, w.seconds ?? 8);
    }
  }
  private clearRings() { for (const r of this.trail.rings) { r.removeFromParent(); r.geometry.dispose(); (r.material as THREE.Material).dispose(); } this.trail.rings = []; }
  /** Sends somebody to the place that the player chose. */
  private place(who: string, thing: string, atOnce: boolean) { const { data } = this.region.things.get(thing)!; this.crowd.put(who, { x: data.x, z: data.z, heading: data.heading ?? 0 }, atOnce); }

  private wait(dt: number) {
    const h = this.step?.hint;
    if (!h || this.talk.now) return;
    this.waiting += dt;
    if (this.waiting > h.seconds && !this.hinted) this.hint();
  }
  private hint() {
    const h = this.step?.hint;
    if (!h || this.story || this.panel.open) return;
    if (h.line) { if (this.talk.now !== h.line) this.talk.add([h.line], this.state.step); }
    this.panel.hint(h.text ?? h.line!.en);
    this.hinted = true;
    this.waiting = 0;
  }

  /** On Automatic, goes to Low when most frames in the last few seconds were slow. It never moves back up. */
  private tune(ms: number) {
    if (this.settings.quality !== "auto" || this.quality === "low" || this.seconds < 2) return;
    this.frames.push(ms);
    if (this.frames.length < 120) return;
    const slow = percentile(this.frames, 0.5) > 28;
    this.frames = [];
    if (!slow) return;
    this.quality = "low";
    this.apply();
  }

  // --- Things to do

  private targets(): { id: string; at: THREE.Vector3; reach: number; text: string }[] {
    const s = this.step;
    if (!s || this.story || this.held) return [];
    if (s.kind === "meet") return rules.wanted(this.m, this.state).map((id) => { const { position: p } = this.crowd.get(id).person.body; return { id, at: p.clone().setY(p.y + 1.5), reach: 2.6, text: `Press E to talk to ${this.who(id)}` }; });
    if (s.kind === "trail") return [];
    if (s.kind === "help") return rules.wanted(this.m, this.state).map((id) => ({ id, at: this.crowd.get(id).person.body.position.clone().setY(this.crowd.get(id).person.body.position.y + 1.3), reach: 2.4, text: "Press E to help him stand up" }));
    const thing = (id: string, text?: string) => { const { at, data } = this.region.things.get(id)!; return { id, at, reach: data.reach ?? 1.9, text: text ?? `Press E to ${data.verb} ${data.label}` }; };
    if (s.kind === "build") { const [next] = rules.wanted(this.m, this.state); const i = s.stages.indexOf(next); return [{ ...thing(s.thing ?? this.state.choice!, `Press E to ${s.verbs[i]}`), id: next, reach: 4.6 }]; }
    if (s.kind === "post") { const man = this.who(s.men[this.state.got.length]); return rules.wanted(this.m, this.state).map((id) => thing(id, `Press E to send ${man} ${this.region.things.get(id)!.data.label}`)); }
    // All stones can be turned, also those that are right already.
    if (s.kind === "turn") return s.things.map((id) => thing(id));
    if (s.kind === "order") return s.things.filter((id) => !this.state.got.includes(id)).map((id) => thing(id));
    return rules.wanted(this.m, this.state).map((id) => thing(id));
  }
  private look() {
    let best: { id: string; text: string } | null = null;
    let least = Infinity;
    if (!this.busy && !this.glance)
      for (const t of this.targets()) {
        const far = Math.hypot(this.player.at.x - t.at.x, this.player.at.z - t.at.z);
        if (far < t.reach && far < least) { least = far; best = t; }
      }
    this.near = best?.id ?? null;
    this.panel.act(best?.text ?? null);
  }
  /** Golden lights on what the step waits for, and on a place once the player asked for a hint. */
  private shineLights() {
    const s = this.step;
    const spots = this.settings.markers && !this.story && !this.glance && !this.busy ? this.targets().map((t) => t.at.clone()) : [];
    if (s && "radius" in s && !this.story && this.settings.markers && ((s.kind === "help" && !spots.length) || (s.kind === "reach" && this.hinted))) spots.push(new THREE.Vector3(s.x, this.region.height(s.x, s.z) + 0.6, s.z));
    if (s?.kind === "build" && spots[0]) spots[0].y += 1.6;
    while (this.lights.length < spots.length) {
      const group = new THREE.Group();
      const spot = glow(new THREE.Color(1, 0.74, 0.28), 0.8, false);
      const column = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 5).translate(0, 2.5, 0), new THREE.MeshBasicMaterial({ map: softDot(), color: new THREE.Color(1, 0.55, 0.12), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      // Only the upper half of the soft dot, so that the light stands on the thing and fades upwards.
      const uv = column.geometry.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setY(i, 0.5 + uv.getY(i) * 0.5);
      group.add(spot, column);
      this.region.scene.add(group);
      this.lights.push({ group, column, spot });
    }
    const outside = this.m.region !== "library";
    this.lights.forEach(({ group, column, spot }, i) => {
      group.visible = i < spots.length;
      if (!group.visible) return;
      group.position.copy(spots[i]);
      spot.position.y = 0.35 + (this.still ? 0 : Math.sin(this.seconds * 2 + i) * 0.06);
      // Softer when the camera comes close, or the light would fill the picture.
      const near = THREE.MathUtils.smoothstep(this.view.camera.position.distanceTo(spots[i]), 1.5, 6);
      (spot.material as THREE.SpriteMaterial).opacity = 0.25 + 0.75 * near;
      (column.material as THREE.MeshBasicMaterial).opacity = 0.4 * near;
      column.visible = outside;
      column.rotation.y = Math.atan2(this.view.camera.position.x - spots[i].x, this.view.camera.position.z - spots[i].z);
    });
  }

  /** The player turns to a thing, moves, and then it happens. */
  private does(clip: string, seconds: number, at: THREE.Vector3, then: () => void) {
    this.player.face(Math.atan2(at.x - this.player.at.x, at.z - this.player.at.z));
    this.busy = { clip, left: seconds, then };
    this.near = null;
    this.panel.act(null);
  }
  private use() {
    const id = this.near;
    const s = this.step;
    if (!id || !s || this.panel.open || this.busy || this.story) return;
    const at = this.targets().find((t) => t.id === id)!.at;
    const take = () => this.set(rules.take(this.m, this.state, id));
    this.panel.hint(null);
    this.waiting = 0;
    if (s.kind === "open") return this.book(id, take);
    const speak = (lines: Line[]) => { this.talk.clear(); this.talk.add(lines); };
    if (s.kind === "meet") {
      const { person } = this.crowd.get(id);
      person.body.rotation.y = Math.atan2(this.player.at.x - person.body.position.x, this.player.at.z - person.body.position.z);
      return this.does("talk", 0.5, at, () => { speak(s.says[id]); this.sound.effect("good"); take(); });
    }
    if (s.kind === "find") {
      return this.does(this.region.things.get(id)!.at.y > this.player.at.y + 0.7 ? "reach" : "pickup", 0.8, at, () => {
        speak(s.says[id]);
        this.sound.effect("item");
        const view = s.views?.[id];
        if (view) { this.glance = { shot: view, t: 0 }; this.panel.act(null); }
        take();
      });
    }
    if (s.kind === "pick") return this.does("idle", 0.9, at, () => { speak(s.says[id]); this.sound.effect(id === s.right ? "good" : "click"); take(); });
    if (s.kind === "order") {
      const right = s.things[this.state.got.length] === id;
      return this.does("reach", 0.6, at, () => { if (!right) speak(s.wrong); this.sound.effect(right ? "good" : "click"); this.sparks.burst(at.clone(), right ? 30 : 6, new THREE.Color(1, 0.75, 0.35), 0.7, 0.6, 0.4, 1); take(); });
    }
    if (s.kind === "turn") return this.does("push", 0.55, at, () => { this.sound.effect("stone"); const had = rules.wanted(this.m, this.state).length; take(); if (this.step !== s || rules.wanted(this.m, this.state).length < had) this.sound.effect("good"); });
    if (s.kind === "post") return this.does("point", 0.8, at, () => { this.place(s.men[this.state.got.length], id, false); this.sound.effect("good"); take(); });
    if (s.kind === "gather") return this.does("pickup", 0.75, at, () => { this.sound.effect("pick"); take(); });
    if (s.kind === "help") return this.does("reach", 1.1, at, () => { this.sound.effect("good"); this.crowd.join(id); take(); });
    if (s.kind === "build") return this.does("work", 1.7, at, () => { this.sound.effect("build"); take(); });
    if (s.kind === "use" && id === "stream") return this.does("pickup", 1.2, at, () => { this.sparks.burst(at.clone().setY(at.y + 0.5), 40, new THREE.Color(0.6, 0.9, 1), 1.2, 2, 6, 0.9); this.sound.effect("wave"); take(); });
    if (s.kind === "use" && s.view) { this.glance = { shot: s.view, t: 0 }; this.panel.act(null); }
    this.sound.effect("goal");
    take();
  }

  // --- Panels

  private book(id: string, take: () => void) {
    const { card } = this.region.things.get(id)!.data;
    const c = card!;
    this.panel.show(c.title, (d, close) => {
      el(d, "p", c.kind, "kind");
      el(d, "p", c.tells);
      if (c.note) el(d, "p", c.note, "note");
      sources(d, this.m.claims, c.claimIds);
      button(d, "Close the book", close, "main");
    }, () => {
      const fresh = this.store.add("books", id);
      if (fresh) this.sound.effect("item");
      this.talk.clear(); this.talk.add(c.after);
      take();
    }, "leaf book");
  }
  private found(id: string, then: () => void) {
    const i = this.m.items.find((x) => x.id === id)!;
    this.store.add("items", id);
    this.sound.effect("item");
    this.panel.show("You found something!", (d, close) => {
      d.insertBefore(icon(i.icon, "icon big"), d.firstChild);
      el(d, "h3", i.name);
      el(d, "p", i.text);
      sources(d, this.m.claims, i.claimIds);
      button(d, "Keep it", close, "main");
    }, then, "found");
  }
  /** "What the books say", after the story. */
  private books(closed = () => this.set(rules.finish(this.m, this.state, this.state.step))) {
    this.panel.show("What the books say", (d, close) => {
      for (const b of this.m.books) {
        el(d, "h3", b.title);
        const ul = el(d, "ul");
        for (const l of b.lines) el(ul, "li", l.text);
        if (b.lines.some((l) => l.claimIds.length)) sources(d, this.m.claims, [...new Set(b.lines.flatMap((l) => l.claimIds))]);
      }
      button(d, "Continue", close, "main");
    }, closed, "leaf wide");
  }

  /** A journey on the map. The line grows, and then the story goes on. */
  private map(s: Extract<Step, { kind: "map" }>) {
    this.panel.show(s.title, (d, close) => {
      el(d, "p", s.text);
      const go = drawMap(d, this.o.assets.json["map.json"] as { land: string }, s, this.still);
      const b = button(d, s.button, () => { b.disabled = true; this.sound.effect("portal"); go(() => { b.disabled = false; b.textContent = "Continue"; b.onclick = close; b.focus(); }); }, "main");
      sources(d, this.m.claims, s.claimIds);
    }, () => this.set(rules.finish(this.m, this.state, s.id)), "leaf wide");
  }

  private finished() {
    this.box.dataset.step = this.state.step;
    if (this.m.part === 0) return this.leave({ to: "next" });
    this.sound.effect("done");
    this.story = null;
    this.panel.scene(false);
    const items = this.m.items;
    this.panel.show("Mission complete", (d, close) => {
      d.insertBefore(icon("sun", "icon big"), d.firstChild);
      el(d, "h3", this.m.done.title);
      el(d, "p", this.m.done.text);
      const row = el(d, "div", "", "found-row");
      for (const i of items) { const s = el(row, "span"); s.append(icon(i.icon), i.name); }
      el(d, "p", this.store.working ? "Saved on this device." : "This browser does not let the game save.", "small");
      if (this.m.done.last) { el(d, "p", this.m.done.last, "note"); }
      if (this.m.next) button(d, "Next part", () => this.leave({ to: "next" }), "main");
      else if (!this.m.done.last) el(d, "p", `Part ${this.m.part + 1} is coming soon.`, "note");
      button(d, "What the books say", () => this.books(() => this.finished()));
      button(d, "Play again", () => this.leave({ to: "again" }));
      button(d, "Go to the start page", close, this.m.next ? "" : "main");
    }, () => this.leave({ to: "front" }), "found");
  }

  private menu() {
    this.panel.show("Paused", (d, close) => {
      button(d, "Continue", close, "main");
      if (!this.o.replay) {
        button(d, "Start this mission again", () => { close(); this.leave({ to: "again" }); });
        const items = this.m.items.filter((i) => this.store.save.items.includes(i.id));
        if (items.length) { const row = el(d, "div", "", "found-row"); for (const i of items) { const s = el(row, "span"); s.append(icon(i.icon), i.name); } }
      }
      button(d, "Leave", () => { close(); this.leave({ to: this.o.replay ? "story" : "front" }); });
      const more = el(d, "details");
      more.open = true;
      el(more, "summary", "Settings");
      settingsForm(more, this.settings, () => { this.store.write(); this.apply(); });
      el(d, "p", "Look: click the picture, then move the mouse. Escape lets go of it. Without a mouse: Q and R. Walk: W A S D or arrows. Run: Shift. Do something: E. Hint: H.", "small");
      if (!this.store.working) el(d, "p", "This browser does not let the game save.", "note");
    });
  }

  private leave(e: Exit) {
    if (this.off.signal.aborted) return;
    if (!this.o.replay && this.step && this.step.kind !== "scene" && this.step.kind !== "steer") { this.state = { ...this.state, at: this.here() }; this.keep(); }
    this.close();
    this.o.exit(e);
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
    this.box.className = "";
  }
}
