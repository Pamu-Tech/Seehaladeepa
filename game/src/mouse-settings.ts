import { cleanSensitivity, sensitivityRange } from "./look";
import type { Settings } from "./save";

/** The same mouse controls on the front page and in the pause menu. Every change counts at once. */
export function mouseSettings(parent: HTMLElement, settings: Settings, changed: () => void) {
  const add = <K extends keyof HTMLElementTagNameMap>(to: HTMLElement, tag: K, text = "") => { const e = document.createElement(tag); e.textContent = text; to.append(e); return e; };
  const row = add(parent, "div");
  row.className = "setting";
  const label = add(row, "label", "Mouse sensitivity ");
  const slider = add(label, "input");
  slider.type = "range";
  Object.assign(slider, { min: String(sensitivityRange.min), max: String(sensitivityRange.max), step: String(sensitivityRange.step) });
  const number = add(row, "output");
  const set = (v: number) => {
    settings.sensitivity = cleanSensitivity(v);
    slider.value = String(settings.sensitivity);
    number.textContent = settings.sensitivity.toFixed(1);
  };
  set(settings.sensitivity);
  slider.oninput = () => { set(Number(slider.value)); changed(); };
  const reset = add(row, "button", "Reset");
  reset.type = "button";
  reset.setAttribute("aria-label", "Reset mouse sensitivity");
  reset.onclick = () => { set(sensitivityRange.usual); changed(); };
  const flip = add(parent, "label");
  flip.className = "setting";
  const box = add(flip, "input");
  box.type = "checkbox";
  box.checked = settings.invert;
  box.onchange = () => { settings.invert = box.checked; changed(); };
  flip.append(" Invert up/down");
}
