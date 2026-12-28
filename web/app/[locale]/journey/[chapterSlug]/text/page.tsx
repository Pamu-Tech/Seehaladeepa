import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { chapters, evidence, map } from "@/content";
import { bundleFor } from "@/domain/evidence/integrity";
import { chapterClaimIds } from "@/domain/story/validate";
import { mapClaimIds } from "@/lib/map-claims";
import { formatDate } from "@/domain/dates";
import { Blocks } from "@/components/evidence/Blocks";
import { EvidenceProvider } from "@/components/evidence/EvidenceProvider";
import { FallbackNotice } from "@/components/layout/Shell";
import { PanelView } from "@/components/story/Panels";
import { phases } from "@/components/timeline/TimeSection";
import { pageContext } from "@/lib/page";
import { pageMetadata } from "@/lib/site";

type Props = PageProps<"/[locale]/journey/[chapterSlug]/text">;
export const generateStaticParams = () => chapters.map((c) => ({ chapterSlug: c.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, t } = await pageContext(params);
  const { chapterSlug } = await params;
  const chapter = chapters.find((c) => c.id === chapterSlug);
  if (!chapter) notFound();
  return pageMetadata({ locale, path: `/journey/${chapter.id}/text`, title: `${chapter.title}. ${t.journey.textVersion}`, description: chapter.synopsis, contentLocales: [chapter.contentLocale] });
}

/** The whole chapter as one page. It is complete without JavaScript. */
export default async function ChapterText({ params }: Props) {
  const { locale, t } = await pageContext(params);
  const { chapterSlug } = await params;
  const chapter = chapters.find((c) => c.id === chapterSlug);
  if (!chapter) notFound();
  return (
    <EvidenceProvider bundle={bundleFor([...chapterClaimIds(chapter), ...mapClaimIds], evidence)}>
      <div className="wrap page prose">
        <h1 lang="en">{chapter.title}</h1>
        <FallbackNotice t={t} />
        <p className="lead" lang="en">{chapter.synopsis}</p>
        <p><Link href={`/${locale}/journey/${chapter.id}`}>{t.library.play}</Link></p>
        {chapter.nodes.map((n) => (
          <section key={n.id} id={n.id}>
            <h2 lang="en">{n.title}</h2>
            <Blocks blocks={n.blocks} />
            {n.panel?.kind === "depth" ? (
              <ul>
                <li>{t.section.arrival}: {formatDate({ kind: "calendar", earliest: -543, latest: -543, precision: "year", approximate: true }, locale)}</li>
                {phases.map((p) => <li key={p.oldest}>{t.map.cave}: {formatDate({ kind: "cal-bp", ...p, approximate: true }, locale)}</li>)}
              </ul>
            ) : n.panel ? (
              <PanelView panel={n.panel} map={map} expanded />
            ) : null}
            <Blocks blocks={n.after} />
            {n.challenge?.kind === "single" && (
              <>
                <h3 lang="en">{n.challenge.question}</h3>
                {n.challenge.options.map((o) => (
                  <details key={o.id}><summary lang="en">{o.text}</summary><p><strong>{o.correct ? t.story.right : t.story.tryAgain}</strong> <span lang="en">{o.feedback}</span></p></details>
                ))}
              </>
            )}
            {n.challenge?.kind === "timeline" && (
              <>
                <p lang="en">{n.challenge.success}</p>
                <ul>{n.challenge.items.map((i) => <li key={i.id}><span lang="en">{i.label}</span>. {formatDate(i.date, locale)}. {i.lane === "event" ? t.story.laneEvent : t.story.laneText}</li>)}</ul>
              </>
            )}
          </section>
        ))}
        <section>
          <h2>{t.story.takeaways}</h2>
          {(["told", "known", "open"] as const).filter((k) => chapter.takeaways[k].length > 0).map((k) => <section key={k}><h3>{t.story[k]}</h3><Blocks blocks={chapter.takeaways[k]} /></section>)}
        </section>
      </div>
    </EvidenceProvider>
  );
}
