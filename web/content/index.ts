import "server-only";
import { z } from "zod";
import { articleSchema, chapterSchema } from "@/domain/story/schema";
import { claimSchema, passageSchema, sourceSchema, type EvidenceBundle } from "@/domain/evidence/schema";
import { evidenceErrors } from "@/domain/evidence/integrity";
import { campaignErrors } from "@/domain/campaign";
import { campaignSchema } from "@/domain/campaign/schema";
import { articleClaimIds, chapterErrors } from "@/domain/story/validate";
import sourcesJson from "./fixtures/sources.json";
import passagesJson from "./fixtures/passages.json";
import claimsJson from "./fixtures/claims.json";
import campaignJson from "./fixtures/campaign.json";
import prologueJson from "./fixtures/chapter-forgotten-island.json";
import chapterJson from "./fixtures/chapter-vijaya-kuveni.json";
import articleJson from "./fixtures/article-vijaya-and-kuveni.json";
import mapJson from "./fixtures/map.json";

/** The read-only demo adapter. M2 replaces this module with published database revisions. */
export const evidence: EvidenceBundle = {
  sources: z.array(sourceSchema).parse(sourcesJson),
  passages: z.array(passageSchema).parse(passagesJson),
  claims: z.array(claimSchema).parse(claimsJson),
};
export const chapters = [prologueJson, chapterJson].map((c) => chapterSchema.parse(c));
export const campaign = campaignSchema.parse(campaignJson);
export const articles = [articleSchema.parse(articleJson)];
export const map = mapJson;

const known = new Set(evidence.claims.map((c) => c.id));
const errors = [
  ...evidenceErrors(evidence),
  ...chapters.flatMap((c) => chapterErrors(c, known)),
  ...campaignErrors(campaign, chapters.map((c) => c.id)),
  ...articles.flatMap((a) =>
    articleClaimIds(a)
      .filter((id) => !known.has(id))
      .map((id) => `Article "${a.id}" cites unknown claim "${id}"`),
  ),
];
if (errors.length) throw new Error(`Content is not safe to show:\n- ${errors.join("\n- ")}`);
