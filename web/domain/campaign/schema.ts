import { z } from "zod";

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
/** A mission without a chapter is only a plan and is always shown as "Coming soon". */
export const campaignSchema = z.object({
  schemaVersion: z.literal(1),
  seasons: z
    .array(z.object({ id, title: z.string(), theme: z.string(), missions: z.array(z.object({ id, title: z.string(), chapterId: id.nullable() })).min(1) }))
    .min(1),
});
export type Campaign = z.infer<typeof campaignSchema>;
