"use client";
import { useSyncExternalStore } from "react";

/**
 * Small localStorage store. Values stay on the visitor's device. When storage is
 * blocked or full, the value lives in memory so the visit still works.
 */
function createStore<T>(key: string, read: (raw: unknown) => T, empty: T) {
  const listeners = new Set<() => void>();
  let cached: { raw: string | null; value: T } = { raw: null, value: empty };
  let memory: string | null = null;
  let blocked = false;

  const rawValue = () => {
    if (blocked) return memory;
    try {
      return window.localStorage.getItem(key);
    } catch {
      blocked = true;
      return memory;
    }
  };
  const get = (): T => {
    const raw = rawValue();
    if (raw !== cached.raw) {
      let value = empty;
      if (raw !== null) {
        try {
          value = read(JSON.parse(raw));
        } catch {
          value = empty;
        }
      }
      cached = { raw, value };
    }
    return cached.value;
  };
  const write = (raw: string | null) => {
    memory = raw;
    try {
      if (raw === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, raw);
    } catch {
      blocked = true;
    }
    listeners.forEach((l) => l());
  };
  const subscribe = (listener: () => void) => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === key || e.key === null) listener();
    };
    listeners.add(listener);
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  };
  return {
    get,
    set: (value: T) => write(JSON.stringify(value)),
    clear: () => write(null),
    use: () => useSyncExternalStore(subscribe, get, () => empty),
  };
}

export type Note = { passageId: string; note: string; addedAt: string };
export type Notebook = { notes: Note[]; pins: string[] };

const isNote = (n: unknown): n is Note =>
  typeof n === "object" && n !== null && typeof (n as Note).passageId === "string" && typeof (n as Note).note === "string" && typeof (n as Note).addedAt === "string";

export const notebookStore = createStore<Notebook>(
  "seehaladeepa:notebook",
  (raw) => {
    const r = raw as Partial<Notebook> | null;
    return {
      notes: Array.isArray(r?.notes) ? r.notes.filter(isNote) : [],
      pins: Array.isArray(r?.pins) ? r.pins.filter((p) => typeof p === "string").slice(0, 2) : [],
    };
  },
  { notes: [], pins: [] },
);

/** Raw saved progress by chapter id. The story engine decides whether it is usable. */
export const progressStore = createStore<Record<string, unknown>>(
  "seehaladeepa:progress",
  (raw) => (typeof raw === "object" && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}),
  {},
);

const noop = () => () => {};
/** False on the server and during hydration, then true. */
export const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);
