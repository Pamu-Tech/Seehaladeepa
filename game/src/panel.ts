import { button, el, icon } from "./dom";
import type { Settings } from "./save";
import type { Line } from "./types";

type Hooks = { act(): void; next(): void; skip(): void; menu(): void; hint(): void; pause(on: boolean): void; sound(name: "click" | "open"): void };

/** Everything written on top of the 3D picture. It knows nothing about the mission or the scene. */
export class Panel {
  private readonly goalBox: HTMLElement;
  private readonly goalText: HTMLElement;
  private readonly countText: HTMLElement;
  private readonly actButton: HTMLButtonElement;
  private readonly caption: HTMLElement;
  private readonly nextButton: HTMLButtonElement;
  private readonly mouseHint: HTMLElement;
  private readonly hintBox: HTMLElement;
  private readonly toastBox: HTMLElement;
  private readonly name: HTMLElement;
  private readonly helm: HTMLElement;
  private readonly light: HTMLElement;
  private readonly wave: HTMLElement;
  private readonly veil: HTMLElement;
  private dialog: HTMLDialogElement | null = null;
  private toastEnds = 0;
  private shown = "";

  constructor(private readonly box: HTMLElement, private readonly canvas: HTMLCanvasElement, private readonly hooks: Hooks) {
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "application");
    canvas.setAttribute("aria-label", "3D scene. Click to look with the mouse, and press Escape to pause. Walk with W A S D or the arrow keys, turn with Q and R, act with E, ask for a hint with H.");
    this.veil = el(box, "div", "", "veil");
    el(box, "div", "", "bar top");
    el(box, "div", "", "bar bottom");
    this.goalBox = el(box, "div", "", "hud goal play");
    this.goalBox.setAttribute("role", "status");
    this.goalBox.append(icon("sun"));
    const words = el(this.goalBox, "div");
    this.goalText = el(words, "p");
    this.countText = el(words, "p", "", "count");
    const tools = el(box, "div", "", "hud tools");
    button(tools, "Hint (H)", hooks.hint, "play");
    button(tools, "Pause", hooks.menu);
    this.helm = el(box, "div", "", "hud helm play");
    this.light = el(this.helm, "p");
    this.wave = el(this.helm, "p", "", "wave");
    this.name = el(box, "div", "", "hud name");
    this.name.hidden = true;
    this.toastBox = el(box, "p", "", "hud toast");
    this.toastBox.setAttribute("role", "status");
    this.toastBox.hidden = true;
    this.hintBox = el(box, "p", "", "hud hint play");
    this.hintBox.setAttribute("role", "status");
    this.hintBox.hidden = true;
    this.actButton = button(el(box, "div", "", "hud act play"), "", hooks.act, "main");
    this.actButton.hidden = true;
    const lines = el(box, "div", "", "hud lines");
    this.caption = el(lines, "p");
    this.caption.hidden = true;
    this.nextButton = button(lines, "Next", hooks.next, "next play");
    this.nextButton.hidden = true;
    const skip = el(box, "div", "", "hud skip story");
    button(skip, "Skip scene", hooks.skip);
    this.mouseHint = el(box, "p", "Click the picture to look with the mouse", "hud keys play");
    this.steering(null);
  }
  captured(on: boolean) { this.mouseHint.hidden = on; }
  get open() { return this.dialog !== null; }
  /** Scenes hide the goal and the buttons of play. */
  scene(on: boolean) { this.box.classList.toggle("in-scene", on); }
  /** Covers the picture for a moment, so that a change of place is not a jump. */
  cover() { this.veil.classList.remove("lift"); void this.veil.offsetWidth; this.veil.classList.add("lift"); }

  size(v: string) { this.box.style.setProperty("--caption", v); }
  goal(text: string, count = "") {
    if (this.countText.textContent !== count) this.countText.textContent = count;
    if (this.goalText.textContent === text) return;
    this.goalText.textContent = text;
    this.goalBox.classList.remove("new");
    void this.goalBox.offsetWidth; // Starts the small movement again.
    this.goalBox.classList.add("new");
  }
  act(text: string | null) {
    this.actButton.hidden = !text;
    if (text && this.actButton.textContent !== text) this.actButton.textContent = text;
  }
  hint(text: string | null) { this.hintBox.hidden = !text; if (text) this.hintBox.textContent = text; }
  toast(text: string, seconds = 2.6) { this.toastBox.textContent = text; this.toastBox.hidden = false; this.toastEnds = seconds; }
  title(big: string, small: string) {
    this.name.replaceChildren();
    el(this.name, "b", big);
    el(this.name, "span", small).lang = "si";
    this.name.hidden = false;
  }
  untitle() { this.name.hidden = true; }
  update(dt: number) { if (this.toastEnds > 0 && (this.toastEnds -= dt) <= 0) this.toastBox.hidden = true; }

  /** What the helmsman needs: where the light is, and which way the next great wave comes. */
  steering(h: { light: number; wave: number | null } | null) {
    this.helm.hidden = !h;
    if (!h) return;
    const say = (e: HTMLElement, key: string, name: string, text: string) => { if (e.dataset.key !== key) { e.dataset.key = key; e.replaceChildren(icon(name), text); } };
    const side = (a: number, free: number) => (a > free ? "right" : a < -free ? "left" : "up");
    const l = side(h.light, 0.25);
    say(this.light, l, l, l === "up" ? "The light is ahead" : `The light is to the ${l}`);
    this.wave.hidden = h.wave === null;
    if (h.wave === null) return;
    const w = side(h.wave, 0.3);
    say(this.wave, w, w, w === "up" ? "Big wave! Hold the ship like this" : `Big wave! Turn ${w} (${w === "left" ? "A" : "D"})`);
  }

  /** Where a call comes from, for players who do not hear it. `angle` is in radians, more than 0 to the left. */
  call(name: string | null, angle: number) {
    this.helm.hidden = !name;
    this.wave.hidden = true;
    if (!name) return;
    const a = Math.atan2(Math.sin(angle), Math.cos(angle));
    const way = Math.abs(a) < 0.5 ? "ahead" : Math.abs(a) > 2.3 ? "behind you" : a > 0 ? "to the left" : "to the right";
    const text = `${name} calls: ${way}`;
    if (this.light.dataset.key === text) return;
    this.light.dataset.key = text;
    this.light.replaceChildren(icon(way === "ahead" ? "up" : way === "to the left" ? "left" : way === "to the right" ? "right" : "down"), text);
  }

  line(l: Line | null, mode: Settings["caption"], who: string, story: boolean) {
    this.nextButton.hidden = !l || story;
    const id = l && mode !== "off" ? `${mode}${who}${l.en}` : "";
    if (this.shown === id) return;
    this.shown = id;
    this.caption.hidden = !id;
    this.caption.replaceChildren();
    if (!l || !id) return;
    el(this.caption, "b", who);
    if (mode !== "en") el(this.caption, "span", l.si, "say").lang = "si";
    if (mode !== "si") el(this.caption, "span", l.en, "say").lang = "en";
    if (!l.audio) el(this.caption, "small", "Voice not recorded yet");
  }

  /** Any open panel stops the world, the story and the clock. Only one is open at a time. */
  show(title: string, fill: (d: HTMLDialogElement, close: () => void) => void, closed?: () => void, cls = "") {
    const old = this.dialog;
    const d = document.createElement("dialog");
    if (cls) d.className = cls;
    this.dialog = d;
    old?.close();
    old?.remove();
    const h = el(d, "h2", title);
    h.id = "panel-title";
    d.setAttribute("aria-labelledby", h.id);
    // The browser reports a closed dialog a little later. Buttons do not wait for that, or key presses in between are lost.
    const done = () => {
      d.remove();
      if (this.dialog !== d) return;
      this.dialog = null;
      this.hooks.pause(false);
      this.canvas.focus();
      closed?.();
    };
    d.onclose = done;
    fill(d, () => { this.hooks.sound("click"); d.close(); done(); });
    this.box.append(d);
    if (!old) this.hooks.pause(true);
    this.hooks.sound("open");
    d.showModal();
  }
  close() {
    const d = this.dialog;
    this.dialog = null;
    d?.close();
  }
}
