export type Text = { text: string; claimIds: string[] };
export type Line = { en: string; si: string; claimIds: string[]; startMs?: number; endMs?: number };
/** `telling`: only there while the place is shown as that source tells it. */
type Told = { telling?: string };
export type PersonData = Told & {
  id: string; model: string; name: string; x: number; z: number; heading: number;
  /** A figure from a chronicle's story, and not a claim that this person lived or looked so. */
  figure?: boolean;
  /** Part of the scene. The player cannot talk to them. */
  silent?: boolean;
  /** Names of the movements, where they are not "idle" and "talk". */
  rest?: string; speak?: string;
};
/** `empty`: a frame with no picture in it, and the reason. */
export type Evidence = Told & { id: string; label: string; verb: string; x: number; y: number; z: number; look: string; empty?: string; claimIds: string[] };
/** The ways in which one place can be shown, and where the player changes between them. */
export type Tellings = { stand: { id: string; label: string; x: number; y: number; z: number }; prompt: string; list: { id: string; name: string; note: string; claimIds: string[] }[] };
export type Option = { id: string; text: string; correct: boolean; feedback: string; claimIds: string[] };
type Base = { id: string; goal: string };
export type Step = Base &
  (
    | { kind: "move" }
    | { kind: "look" }
    | { kind: "run" }
    | { kind: "tell"; telling: string }
    | { kind: "reach"; x: number; z: number; radius: number }
    | { kind: "talk"; person: string; lines: Line[]; audio?: string }
    | { kind: "inspect"; items: string[] }
    | { kind: "sort"; person: string; prompt: string; labels: { id: string; text: string }[]; items: { evidence: string; label: string; text: string; hint: string }[] }
    | { kind: "question"; person: string; question: { text: string; options: Option[] } }
  );
export type Claim = { statement: string; assessment: string; limitations: string; sources: { title: string; url: string; locator: string }[] };
export type RegionId = "archive" | "fa-hien-lena" | "shore";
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
  /** The name of the next main mission, while it is not built. */
  soon: string | null;
  chapter: { id: string; version: number; entry: string } | null;
  spawn: { x: number; z: number; heading: number };
  people: PersonData[];
  tellings?: Tellings;
  props: (Told & { asset: string; x: number; z: number; heading: number; radius: number; light?: boolean })[];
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
