import type { Cue } from "./mission";
import type { Settings } from "./save";

export function el(parent: HTMLElement, tag: string, text: string, cls = "") {
  const e = document.createElement(tag);
  e.textContent = text;
  if (cls) e.className = cls;
  parent.append(e);
  return e;
}
type Hooks = { act(): void; next(): void; menu(): void; notebook(): void; pause(on: boolean): void };

/** Everything written on top of the 3D picture. It knows nothing about the mission or the scene. */
export class Panel {
  private readonly goalLine: HTMLElement;
  private readonly actButton: HTMLButtonElement;
  private readonly caption: HTMLElement;
  private readonly nextButton: HTMLButtonElement;
  private readonly mouseHint: HTMLElement;
  private readonly shown: HTMLElement;
  private dialog: HTMLDialogElement | null = null;

  constructor(private readonly box: HTMLElement, private readonly canvas: HTMLCanvasElement, private readonly hooks: Hooks) {
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "application");
    canvas.setAttribute("aria-label", "3D scene. Click to look with the mouse, and press Escape to let go. Move with W A S D or the arrow keys, turn with Q and R, act with E, open the notebook with N, pause with Escape.");
    this.goalLine = el(box, "p", "", "hud goal");
    this.goalLine.setAttribute("role", "status");
    this.shown = el(box, "p", "", "hud telling");
    this.shown.hidden = true;
    const tools = el(box, "div", "", "hud tools");
    this.button(tools, "Notebook", hooks.notebook, "");
    this.button(tools, "Pause", hooks.menu, "");
    this.actButton = this.button(el(box, "div", "", "hud act"), "", hooks.act);
    this.actButton.hidden = true;
    const lines = el(box, "div", "", "hud lines");
    this.caption = el(lines, "p", "");
    this.caption.hidden = true;
    this.nextButton = this.button(lines, "Next (E)", hooks.next, "");
    this.nextButton.hidden = true;
    this.mouseHint = el(box, "p", "Click the scene to look with the mouse", "hud keys");
  }
  captured(on: boolean) { this.mouseHint.hidden = on; }
  get open() { return this.dialog !== null; }

  button(d: HTMLElement, text: string, f: () => void, cls = "main") {
    const b = el(d, "button", text, cls) as HTMLButtonElement;
    b.type = "button";
    b.onclick = f;
    return b;
  }
  choice<T extends string>(d: HTMLElement, name: string, value: T, list: [T, string][], f: (v: T) => void) {
    const l = el(d, "label", `${name} `, "setting");
    const s = document.createElement("select");
    for (const [v, t] of list) s.add(new Option(t, v, false, v === value));
    s.onchange = () => f(s.value as T);
    l.append(s);
  }
  size(v: string) { this.box.style.setProperty("--caption", v); }
  goal(text: string) { if (this.goalLine.textContent !== text) this.goalLine.textContent = text; }
  /** Whose telling the place shows now. */
  telling(text: string | null) { this.shown.hidden = !text; if (text && this.shown.textContent !== text) this.shown.textContent = text; }
  act(text: string | null) {
    this.actButton.hidden = !text;
    if (text) this.actButton.textContent = text;
  }
  line(cue: Cue | null, mode: Settings["caption"], who: string, talking: boolean) {
    this.nextButton.hidden = !talking;
    const id = cue ? cue.startMs + cue.en + mode : "";
    if (this.caption.dataset.id === id) return;
    this.caption.dataset.id = id;
    this.caption.hidden = !cue;
    this.caption.replaceChildren();
    if (!cue) return;
    el(this.caption, "b", `${who}: `);
    const si = mode !== "en" && cue.si;
    if (si) el(this.caption, "span", cue.si).lang = "si";
    if (si && mode === "both") el(this.caption, "br", "");
    if (mode !== "si" || !si) el(this.caption, "span", cue.en).lang = "en";
  }

  /** Any open panel stops the world, the sound and the mission clock. */
  show(title: string, fill: (d: HTMLDialogElement, close: () => void) => void, closed?: () => void) {
    const old = this.dialog;
    const d = document.createElement("dialog");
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
    fill(d, () => { d.close(); done(); });
    this.box.append(d);
    if (!old) this.hooks.pause(true);
    d.showModal();
  }
  close() {
    const d = this.dialog;
    this.dialog = null;
    d?.close();
  }
}
