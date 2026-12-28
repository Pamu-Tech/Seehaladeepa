import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { campaign, chapters, evidence, map } from "@/content";
import { bundleFor } from "@/domain/evidence/integrity";
import { chapterClaimIds } from "@/domain/story/validate";
import { mapClaimIds } from "@/lib/map-claims";
import { nextMission } from "@/domain/campaign";
import { FallbackNotice } from "@/components/layout/Shell";
import { StoryPlayer } from "@/components/story/StoryPlayer";
import { pageContext } from "@/lib/page";
import { pageMetadata } from "@/lib/site";

type Props = PageProps<"/[locale]/journey/[chapterSlug]">;
export const generateStaticParams = () => chapters.map((c) => ({ chapterSlug: c.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await pageContext(params);
  const { chapterSlug } = await params;
  const chapter = chapters.find((c) => c.id === chapterSlug);
  if (!chapter) notFound();
  return pageMetadata({ locale, path: `/journey/${chapter.id}`, title: chapter.title, description: chapter.synopsis, contentLocales: [chapter.contentLocale] });
}

export default async function ChapterPage({ params }: Props) {
  const { t } = await pageContext(params);
  const { chapterSlug } = await params;
  const chapter = chapters.find((c) => c.id === chapterSlug);
  if (!chapter) notFound();
  const usesMap = chapter.nodes.some((n) => n.panel?.kind === "map");
  return (
    <div className="story-page">
      <FallbackNotice t={t} />
      <StoryPlayer chapter={chapter} bundle={bundleFor([...chapterClaimIds(chapter), ...(usesMap ? mapClaimIds : [])], evidence)} map={usesMap ? map : { ...map, land: "" }} next={nextMission(campaign, chapter.id)} />
    </div>
  );
}
