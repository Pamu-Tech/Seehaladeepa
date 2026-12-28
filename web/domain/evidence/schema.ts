import { z } from "zod";

const year = z.number().int().refine((y) => y !== 0, "There is no year 0");
export const dateSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("calendar"),
      earliest: year,
      latest: year,
      precision: z.enum(["year", "range", "century"]),
      approximate: z.boolean(),
    })
    .refine((d) => d.earliest <= d.latest, "earliest must not be after latest"),
  z
    .object({
      kind: z.literal("cal-bp"),
      oldest: z.number().int().positive(),
      youngest: z.number().int().positive(),
      approximate: z.boolean(),
    })
    .refine((d) => d.oldest >= d.youngest, "oldest must be the larger number"),
  z.object({ kind: z.literal("unknown") }),
]);

export const sourceTypes = [
  "chronicle",
  "commentary",
  "inscription",
  "archaeology",
  "scholarship",
  "catalogue",
  "lead",
  "map-data",
] as const;

/** How far this project has actually got with a source. Never set by guesswork. */
export const verificationStates = ["read-online", "read-in-part", "record-only", "not-read"] as const;

export const assessments = [
  "well-supported",
  "attested-in-text",
  "contested",
  "uncertain",
  "hypothesis",
  "interpretation",
] as const;

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const reviewSchema = z
  .object({ status: z.enum(["draft", "in-review", "reviewed"]), reviewer: z.string().min(1).nullable() })
  .refine((r) => r.status !== "reviewed" || r.reviewer !== null, "A reviewed record must name its reviewer");

export const sourceSchema = z.object({
  id,
  registerId: z.string(),
  type: z.enum(sourceTypes),
  title: z.string(),
  author: z.string().nullable(),
  language: z.string(),
  /** When the work itself was composed or published, never the date of the events in it. */
  workDate: dateSchema,
  edition: z.string(),
  url: z.url(),
  accessDate: isoDay,
  verification: z.enum(verificationStates),
  verificationNote: z.string(),
  canShow: z.string(),
  cannotShow: z.string(),
  rights: z.object({ status: z.enum(["open-licence", "public-domain", "link-only", "unresolved"]), note: z.string() }),
});

export const passageSchema = z.object({
  id,
  sourceId: id,
  locator: z.string().min(1),
  paraphrase: z.string().min(1),
  checkedOn: isoDay.nullable(),
});

export const claimSchema = z.object({
  id,
  revision: z.number().int().positive(),
  statement: z.string().min(1),
  assessment: z.enum(assessments),
  eventDate: dateSchema.nullable(),
  limitations: z.string().min(1),
  evidence: z
    .array(
      z.object({
        passageId: id,
        relation: z.enum(["supports", "contradicts", "contextualises", "mentions"]),
      }),
    )
    .min(1, "Every claim needs at least one passage"),
  review: reviewSchema,
});

export type Source = z.infer<typeof sourceSchema>;
export type Passage = z.infer<typeof passageSchema>;
export type Claim = z.infer<typeof claimSchema>;
export type Assessment = (typeof assessments)[number];
export type Verification = (typeof verificationStates)[number];
export type EvidenceBundle = { sources: Source[]; passages: Passage[]; claims: Claim[] };
