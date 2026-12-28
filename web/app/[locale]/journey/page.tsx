import type { Metadata } from "next";
import { campaign, chapters } from "@/content";
import { missionRefs } from "@/domain/campaign";
import { FallbackNotice } from "@/components/layout/Shell";
import { CampaignMap } from "@/components/story/CampaignMap";
import { pageContext } from "@/lib/page";
import { playLinks } from "@/lib/play";
import { pageMetadata } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[locale]/journey">): Promise<Metadata> {
  const { locale, t } = await pageContext(params);
  return pageMetadata({ locale, path: "/journey", title: t.journey.heading, description: t.journey.intro });
}

export default async function Journey({ params }: PageProps<"/[locale]/journey">) {
  const { t } = await pageContext(params);
  const briefings = chapters.map(({ id, synopsis, place, dateLabel, minutes, objectives, nodes }) => ({ id, synopsis, place, dateLabel, minutes, objectives, scenes: nodes.length }));
  const play = playLinks();
  return (
    <div className="wrap page">
      <h1>{t.journey.heading}</h1>
      <p className="lead">{t.journey.intro}</p>
      <p>{t.home.seasonsIntro}</p>
      <FallbackNotice t={t} />
      {play.archive && (
        <p className="actions">
          <a className="button" href={play.archive}>{t.journey.playArchive}</a>
          <span className="hint">{t.journey.playNote}</span>
        </p>
      )}
      <CampaignMap play={play} campaign={campaign} refs={missionRefs(campaign, chapters)} briefings={briefings} />
    </div>
  );
}
