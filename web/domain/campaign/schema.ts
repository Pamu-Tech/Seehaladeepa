import { z } from "zod";

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
/** A mission without a chapter is only a plan and is always shown as "Coming soon". */
export const campaignSchema = z.object({
  schemaVersion: z.literal(2),
  seasons: z
    .array(
      z.object({
        id,
        title: z.string(),
        theme: z.string(),
        /** An extra that never opens or blocks another mission. */
        optional: z.boolean().default(false),
        /** Give every mission in a group a kingdom to show those kingdoms side by side, because they overlapped. */
        missions: z.array(z.object({ id, title: z.string(), note: z.string().optional(), kingdom: z.string().optional(), chapterId: id.nullable() })).min(1),
      }),
    )
    .min(1),
});
export type Campaign = z.infer<typeof campaignSchema>;
