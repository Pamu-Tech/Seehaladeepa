import type { Metadata } from "next";
import Link from "@/components/Link";
import { campaign, chapters, evidence, map } from "@/content";
import { Assessment } from "@/components/evidence/Assessment";
import { SceneArt } from "@/components/story/SceneArt";
import { missionRefs } from "@/domain/campaign";
import { StartLink } from "@/components/story/StartLink";
import { TimeSection } from "@/components/timeline/TimeSection";
import { FallbackNotice } from "@/components/layout/Shell";
import { fill } from "@/lib/format";
import { pageContext } from "@/lib/page";
import { pageMetadata } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale, t } = await pageContext(params);
  return { ...pageMetadata({ locale, path: "", title: t.siteName, description: t.tagline }), title: { absolute: t.siteName } };
}

/** Hills, a lagoon and palms standing on the cut. Decoration only. */
function Surface() {
  return (
    <svg className="hero-surface" viewBox="0 0 760 240" aria-hidden="true">
      <path d="M60 240C150 176 230 168 310 186S450 130 540 128s150 30 220 14V240z" fill="#c4cfb4" />
      <path d="M190 240C290 196 390 208 480 192s190-22 280-34V240z" fill="#7f9c84" />
      <path d="M0 240C160 226 330 230 470 222s200-6 290-16V240z" fill="#284b3c" />
      {[[612, 222, 1], [668, 218, 0.78], [540, 226, 0.6]].map(([x, y, s]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          <path d="M0 0C10 -50 -8 -92 12 -150" stroke="#3a2c1a" strokeWidth="8" fill="none" />
          {[-160, -128, -84, -34, 6, 34].map((a) => <path key={a} d="M0 0C24 -18 56 -14 76 8 52 -2 24 2 0 0z" fill="#1b362b" transform={`translate(12 -150) rotate(${a})`} />)}
        </g>
      ))}
    </svg>
  );
}

const featured = ["early-occupation", "kuvanna-meeting", "seal-marriage-reading"];

export default async function Home({ params }: PageProps<"/[locale]">) {
  const { locale, t } = await pageContext(params);
  const chapter = chapters.find((c) => c.id === "vijaya-kuveni")!;
  return (
    <>
      <section className="hero">
        <div className="hero-sky">
          <h1>{t.home.title}</h1>
          <p>{t.tagline}</p>
          <div className="actions">
            <StartLink missions={missionRefs(campaign, chapters)} />
            <Link className="button quiet" href={`/${locale}/library`}>{t.home.explore}</Link>
          </div>
        </div>
        <figure className="hero-ground" aria-label={t.home.sectionLabel}>
          <Surface />
          <TimeSection t={t} />
          <figcaption>{t.home.sectionNote}</figcaption>
        </figure>
      </section>

      <section className="wrap featured">
        <SceneArt scene="pond" alt={chapter.nodes.find((n) => n.scene === "pond")!.sceneAlt} island={map.island} />
        <div>
          <h2>{t.home.featuredHeading}</h2>
          <FallbackNotice t={t} />
          <h3 lang="en">{chapter.title}</h3>
          <p lang="en">{chapter.synopsis}</p>
          <p className="hint">{fill(t.home.minutes, { a: chapter.minutes[0], b: chapter.minutes[1] })}</p>
          <Link className="button" href={`/${locale}/journey/${chapter.id}`}>{t.journey.open}</Link>
        </div>
      </section>

      <section className="wrap">
        <h2>{t.home.evidenceHeading}</h2>
        <p>{t.home.evidenceIntro}</p>
        <ul className="three">
          {featured.map((id) => {
            const claim = evidence.claims.find((c) => c.id === id)!;
            const passage = evidence.passages.find((p) => p.id === claim.evidence[0].passageId)!;
            return (
              <li key={id}>
                <Assessment value={claim.assessment} t={t} />
                <p lang="en">{claim.statement}</p>
                <Link href={`/${locale}/evidence/${passage.sourceId}#${id}`}>{t.evidence.check}<span className="visually-hidden">: <span lang="en">{claim.statement}</span></span></Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="wrap">
        <h2>{t.home.seasonsHeading}</h2>
        <p>{t.home.seasonsIntro}</p>
        <ol className="eras">
          {campaign.seasons.map((season) => (
            <li key={season.id}>
              <span lang="en"><strong>{season.title}</strong>. {season.theme}.</span>
              <Link href={`/${locale}/journey#${season.id}`}>{season.missions.some((m) => m.chapterId) ? t.journey.ready : t.journey.soon}<span className="visually-hidden" lang="en">: {season.title}</span></Link>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
