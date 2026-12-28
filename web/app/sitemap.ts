import type { MetadataRoute } from "next";
import { articles, chapters, evidence } from "@/content";
import { publicationBlockers } from "@/domain/evidence/integrity";
import { articleClaimIds, chapterClaimIds } from "@/domain/story/validate";
import { isPublic, siteUrl } from "@/lib/site";

/** Lists reviewed pages only. While everything is a draft, this is empty. */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!isPublic) return [];
  const ready = (reviewed: boolean, claims: string[]) => reviewed && publicationBlockers(claims, evidence).length === 0;
  return [
    ...chapters.filter((c) => ready(c.review.status === "reviewed", chapterClaimIds(c))).map((c) => ({ url: `${siteUrl}/${c.contentLocale}/journey/${c.id}` })),
    ...articles.filter((a) => ready(a.review.status === "reviewed", articleClaimIds(a))).map((a) => ({ url: `${siteUrl}/${a.contentLocale}/library/${a.id}`, lastModified: a.updated })),
  ];
}
