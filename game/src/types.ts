/** How far a line or a scene follows the old books. */
export const marks = ["source", "simplified", "invented"] as const;
export type Mark = (typeof marks)[number];
export type V3 = [number, number, number];
export type Mood = "room" | "voyage" | "storm" | "clear" | "evening" | "dusk" | "morning" | "night" | "feast" | "dawn" | "cave" | "golden";
export type Feel = "smile" | "worry" | "raise";

/** One spoken line. Without `audio` the captions run on the game's clock, and the player is told that the voice is missing. */
export type Line = { who: string; si: string; en: string; mark: Mark; claimIds: string[]; audio?: string; /** How long the recording lasts. */ seconds?: number; feel?: Feel };
/** One camera move. `on` measures from a person or from the ship (x to its left, z ahead), and not from the world's centre. */
export type Shot = { seconds: number; from: V3; to?: V3; look: V3; lookTo?: V3; lens?: number; on?: string };
/** Something that happens at a moment in a scene. A person walks to `to`, plays a movement or turns, or the place reacts to an `event`. `title` writes a name over the picture, in English and Sinhala. */
export type Act = { at: number; who?: string; play?: string; to?: [number, number]; seconds?: number; heading?: number; feel?: Feel; event?: string; mood?: Mood; title?: [string, string]; /** Puts something into a hand, or takes it away. */ holds?: string | null };
export type Scene = { id: string; title: string; about: string; mark: Mark; claimIds: string[]; shots: Shot[]; lines: (Line & { at: number })[]; acts: Act[] };

/** Where someone is. `on: "ship"` counts from the middle of the ship's deck, and `on: "camp"` from the camp that the player chose. */
export type Place = { x: number; z: number; heading: number; play?: string; on?: "ship" | "camp"; /** A model from the kit of small things, in the right hand. */ holds?: string };
export type PersonData = { id: string; model: string; moves: "m" | "f"; name: string; /** Told of in a book, or invented for the game. */ figure: boolean; /** Hair turned grey by the years. */ grey?: boolean };
/** Something that the player can open, use, pick up or stand at. `look` names a model in the place's kit. */
export type Thing = { id: string; label: string; verb: string; x: number; z: number; y?: number; reach?: number; model?: string; heading?: number; card?: Card; /** The steps in which it is there. Without them, it always is. */ from?: string; until?: string };
export type Card = { title: string; kind: string; tells: string; note: string; claimIds: string[]; after: Line[] };

type Base = { id: string; goal: string; say?: Line[]; after?: Line[]; hint?: { seconds: number; line?: Line; text?: string }; mood?: Mood; /** Who stands where from now on. Null takes someone away. */ people?: Record<string, Place | null>; /** Found when the step is done. */ gives?: string; /** What the player holds from now on, and how they move. */ holds?: string | null; gait?: "sneak" | null };
/** Somebody with a torch who must not see the player. They stand still or walk between two places. */
export type Watch = { who: string; reach: number; walk?: [[number, number], [number, number]]; seconds?: number };
export type Step = Base &
  (
    | { kind: "scene"; scene: string }
    | { kind: "look" | "move" | "steer" | "card" }
    | { kind: "open" | "gather"; things: string[] }
    | { kind: "use"; thing: string; /** The camera looks here for a moment after the thing is used. */ view?: Shot }
    | { kind: "help"; men: string[]; x: number; z: number; radius: number }
    | { kind: "reach"; x: number; z: number; radius: number }
    | { kind: "choose"; things: string[] }
    | { kind: "build"; stages: string[]; verbs: string[]; /** Where, if the player did not choose the place. */ thing?: string }
    /** Things to look at. `ordered` shows one after the other, like a trail. */
    | { kind: "find"; things: string[]; ordered?: boolean; says: Record<string, Line[]>; views?: Record<string, Shot> }
    /** Things to use in the right order. A wrong one only starts the row again. */
    | { kind: "order"; things: string[]; wrong: Line[] }
    /** One of them is right. The others explain why they are not. */
    | { kind: "pick"; things: string[]; right: string; says: Record<string, Line[]> }
    /** Stones that turn by a quarter. The number says how many turns each one needs. */
    | { kind: "turn"; things: string[]; turns: Record<string, number> }
    | { kind: "meet"; men: string[]; says: Record<string, Line[]> }
    /** Follows somebody's call from point to point. */
    | { kind: "trail"; guide: string; points: [number, number][]; call: string; watchers?: Watch[]; caught?: Line }
    /** The player says where each person stands. There are more places than people. */
    | { kind: "post"; men: string[]; things: string[] }
    /** A journey on the map, as a glowing line. */
    | { kind: "map"; title: string; text: string; button: string; path: [number, number][]; marks: { at: [number, number]; name: string; unsure?: boolean }[]; claimIds: string[] }
  );
export type Item = { id: string; name: string; text: string; mark: Mark; claimIds: string[]; icon: string };
export type Claim = { statement: string; assessment: string; limitations: string; sources: { title: string; url: string; locator: string }[] };
export type RegionId = "library" | "landing" | "forest" | "city" | "kingdom";

/** A mission after `scripts/build-content.mjs` has joined it with the website's claims. */
export type MissionFile = {
  schemaVersion: 3;
  id: string;
  revision: number;
  region: RegionId;
  king: string;
  part: number;
  title: string;
  synopsis: string;
  goals: string[];
  minutes: [number, number];
  player: string;
  spawn: Place;
  people: PersonData[];
  things: Thing[];
  items: Item[];
  scenes: Scene[];
  steps: Step[];
  /** "What the books say", shown at the end. */
  books: { title: string; lines: { text: string; claimIds: string[] }[] }[];
  done: { title: string; text: string; /** For the last part of a story. */ last?: string };
  next: string | null;
  claims: Record<string, Claim>;
};
/** What the light front page needs to know. */
export type Listed = Pick<MissionFile, "id" | "king" | "part" | "title" | "synopsis" | "goals" | "minutes" | "region" | "next" | "items"> & { scenes: { id: string; title: string }[]; steps: string[]; books: { id: string; title: string }[] };
export type King = { id: string; title: string; idea: string; icon: string };

export const qualities = ["low", "medium", "high"] as const;
export type Quality = (typeof qualities)[number];
export type Preset = { pixelRatio: number; shadow: number; trees: number; plants: number; near: number; mid: number; bloom: boolean; water: number };
/** Low has no moving shadows and draws fewer pixels. The land, the people and the story are the same in all three. */
export const presets: Record<Quality, Preset> = {
  low: { pixelRatio: 0.75, shadow: 0, trees: 260, plants: 500, near: 13, mid: 60, bloom: false, water: 90 },
  medium: { pixelRatio: 1, shadow: 1024, trees: 420, plants: 1100, near: 26, mid: 110, bloom: false, water: 130 },
  high: { pixelRatio: 1.5, shadow: 2048, trees: 600, plants: 1900, near: 44, mid: 170, bloom: true, water: 170 },
};
