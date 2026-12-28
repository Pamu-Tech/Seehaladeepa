import { z } from "zod";
import { dateSchema, reviewSchema } from "../evidence/schema";

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

/** A "fact" says something about the past or a source and must cite claims. A "guide" line only directs the visitor. */
export const blockSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("fact"), text: z.string().min(1), claimIds: z.array(id).min(1) }),
  z.object({ kind: z.literal("guide"), text: z.string().min(1) }),
]);

export const scenes = ["archive", "cave", "manuscript", "voyage", "pond", "desk", "coast"] as const;

const choiceSchema = z.object({
  id,
  label: z.string().min(1),
  target: id,
  /** Stored so the ending can return to it. It never changes the history shown. */
  remember: z.string().optional(),
  /** Scenes that must have been visited before this choice opens. */
  requiresVisited: z.array(id).default([]),
  hideWhenTargetVisited: z.boolean().default(false),
});

const singleChallenge = z.object({
  kind: z.literal("single"),
  id,
  question: z.string(),
  options: z
    .array(z.object({ id, text: z.string(), correct: z.boolean(), feedback: z.string(), claimIds: z.array(id).min(1) }))
    .min(2),
});
const timelineChallenge = z.object({
  kind: z.literal("timeline"),
  id,
  question: z.string(),
  success: z.string(),
  items: z
    .array(
      z.object({
        id,
        label: z.string(),
        date: dateSchema,
        lane: z.enum(["event", "text"]),
        claimIds: z.array(id).min(1),
      }),
    )
    .min(2),
});
export const challengeSchema = z.discriminatedUnion("kind", [singleChallenge, timelineChallenge]);

const panelSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("depth") }),
  z.object({ kind: z.literal("map") }),
  z.object({
    kind: z.literal("hotspots"),
    prompt: z.string(),
    spots: z.array(z.object({ id, label: z.string(), x: z.number(), y: z.number(), blocks: z.array(blockSchema).min(1) })).min(2),
  }),
  z.object({
    kind: z.literal("comparison"),
    left: z.string(),
    right: z.string(),
    rows: z.array(z.object({ topic: z.string(), left: z.string(), right: z.string(), claimIds: z.array(id).min(1) })).min(1),
  }),
  z.object({
    kind: z.literal("case-file"),
    items: z.array(z.object({ title: z.string(), known: z.string(), missing: z.string(), claimIds: z.array(id).min(1) })).min(1),
  }),
]);

export const nodeSchema = z
  .object({
    id,
    title: z.string(),
    scene: z.enum(scenes),
    sceneAlt: z.string().min(1),
    blocks: z.array(blockSchema).min(1),
    panel: panelSchema.optional(),
    challenge: challengeSchema.optional(),
    after: z.array(blockSchema).default([]),
    choices: z.array(choiceSchema).default([]),
    terminal: z.boolean().default(false),
  })
  .refine((n) => n.terminal === (n.choices.length === 0), "A scene has choices or is terminal, never both or neither");

export const chapterSchema = z.object({
  schemaVersion: z.literal(1),
  id,
  version: z.number().int().positive(),
  contentLocale: z.enum(["en", "si", "ta"]),
  title: z.string(),
  synopsis: z.string(),
  objectives: z.array(z.string()).min(1),
  place: z.string(),
  dateLabel: z.string(),
  minutes: z.tuple([z.number(), z.number()]),
  entry: id,
  nodes: z.array(nodeSchema).min(1),
  takeaways: z.object({ told: z.array(blockSchema), known: z.array(blockSchema), open: z.array(blockSchema) }),
  relatedArticle: id.nullable(),
  review: reviewSchema,
});

export const articleSchema = z.object({
  id,
  contentLocale: z.enum(["en", "si", "ta"]),
  title: z.string(),
  summary: z.string(),
  aliases: z.array(z.string()),
  names: z.array(z.object({ label: z.string(), si: z.string(), ta: z.string(), pali: z.string() })),
  sections: z.array(z.object({ id, heading: z.string(), blocks: z.array(blockSchema).min(1) })).min(1),
  relatedChapter: id,
  updated: z.string(),
  review: reviewSchema,
});

export type Block = z.infer<typeof blockSchema>;
export type Chapter = z.infer<typeof chapterSchema>;
export type StoryNode = z.infer<typeof nodeSchema>;
export type Choice = StoryNode["choices"][number];
export type Challenge = z.infer<typeof challengeSchema>;
export type SingleChallenge = Extract<Challenge, { kind: "single" }>;
export type TimelineChallenge = Extract<Challenge, { kind: "timeline" }>;
export type Panel = NonNullable<StoryNode["panel"]>;
export type Scene = (typeof scenes)[number];
export type Article = z.infer<typeof articleSchema>;
