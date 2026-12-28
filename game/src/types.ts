export type Text = { text: string; claimIds: string[] };
export type Line = { en: string; si: string; claimIds: string[]; startMs?: number; endMs?: number };
export type PersonData = { id: string; model: "guide"; name: string; x: number; z: number; heading: number };
export type Evidence = { id: string; label: string; verb: string; x: number; y: number; z: number; look: string; claimIds: string[] };
export type Option = { id: string; text: string; correct: boolean; feedback: string; claimIds: string[] };
type Base = { id: string; goal: string };
export type Step = Base &
  (
    | { kind: "move" }
    | { kind: "look" }
    | { kind: "reach"; x: number; z: number; radius: number }
    | { kind: "talk"; person: string; lines: Line[]; audio?: string }
    | { kind: "inspect"; items: string[] }
    | { kind: "sort"; person: string; prompt: string; labels: { id: string; text: string }[]; items: { evidence: string; label: string; text: string; hint: string }[] }
    | { kind: "question"; person: string; question: { text: string; options: Option[] } }
  );
export type Claim = { statement: string; assessment: string; limitations: string; sources: { title: string; url: string; locator: string }[] };
export type RegionId = "archive" | "fa-hien-lena";
/** A mission after `scripts/build-content.mjs` has joined it with the website's claims. */
export type MissionFile = {
  schemaVersion: 2;
  id: string;
  revision: number;
  region: RegionId;
  title: string;
  synopsis: string;
  place: string;
  minutes: [number, number];
  reconstruction: string;
  /** An extra. It never opens or blocks another mission. */
  optional: boolean;
  next: string | null;
  chapter: { id: string; version: number; entry: string } | null;
  spawn: { x: number; z: number; heading: number };
  people: PersonData[];
  props: { asset: string; x: number; z: number; heading: number; radius: number; light?: boolean }[];
  evidence: Evidence[];
  steps: Step[];
  debrief: { told: Text[]; known: Text[]; open: Text[] };
  claims: Record<string, Claim>;
};
export type TerrainFile = { sizeMetres: number; points: number; minHeight: number; maxHeight: number; credit: string };

export const qualities = ["low", "medium", "high"] as const;
export type Quality = (typeof qualities)[number];
export type Preset = { pixelRatio: number; shadow: number; trees: number; plants: number; near: number; mid: number; shafts: boolean; bloom: boolean };
/** Low has no moving shadows and draws fewer pixels. The land, the rooms and the evidence are the same in all three. */
export const presets: Record<Quality, Preset> = {
  low: { pixelRatio: 0.75, shadow: 0, trees: 1100, plants: 260, near: 14, mid: 60, shafts: false, bloom: false },
  medium: { pixelRatio: 1, shadow: 1024, trees: 2200, plants: 700, near: 30, mid: 110, shafts: true, bloom: false },
  high: { pixelRatio: 1.5, shadow: 2048, trees: 3200, plants: 1300, near: 55, mid: 170, shafts: true, bloom: true },
};
