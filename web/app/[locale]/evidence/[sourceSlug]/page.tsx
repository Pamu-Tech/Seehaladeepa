import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { evidence } from "@/content";
import { formatDate } from "@/domain/dates";
import { Assessment } from "@/components/evidence/Assessment";
import { FallbackNotice } from "@/components/layout/Shell";
import { pageContext } from "@/lib/page";
import { pageMetadata } from "@/lib/site";

type Props = PageProps<"/[locale]/evidence/[sourceSlug]">;
export const generateStaticParams = () => evidence.sources.map((s) => ({ sourceSlug: s.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await pageContext(params);
  const { sourceSlug } = await params;
  const source = evidence.sources.find((s) => s.id === sourceSlug);
  if (!source) notFound();
  return pageMetadata({ locale, path: `/evidence/${source.id}`, title: source.title, description: source.canShow, contentLocales: ["en"] });
}

export default async function SourcePage({ params }: Props) {
  const { locale, t } = await pageContext(params);
  const { sourceSlug } = await params;
  const s = evidence.sources.find((x) => x.id === sourceSlug);
  if (!s) notFound();
  const e = t.evidence;
  const passages = evidence.passages.filter((p) => p.sourceId === s.id);
  const ids = new Set(passages.map((p) => p.id));
  const claims = evidence.claims.filter((c) => c.evidence.some((x) => ids.has(x.passageId)));
  return (
    <div className="wrap page source-page">
      <p className="source-line">{t.sourceType[s.type]}. {t.verification[s.verification]}.</p>
      <h1 lang="en">{s.title}</h1>
      <FallbackNotice t={t} />
      <p><a className="button" href={s.url} target="_blank" rel="noreferrer">{e.original}</a></p>
      <div className="can-cannot">
        <section><h2>{e.canShow}</h2><p lang="en">{s.canShow}</p></section>
        <section><h2>{e.cannotShow}</h2><p lang="en">{s.cannotShow}</p></section>
      </div>
      <dl className="record">
        <div><dt>{e.author}</dt><dd lang={s.author ? "en" : undefined}>{s.author ?? e.unknownAuthor}</dd></div>
        <div><dt>{e.written}</dt><dd>{formatDate(s.workDate, locale)}</dd></div>
        <div><dt>{e.edition}</dt><dd lang="en">{s.edition}</dd></div>
        <div><dt>{e.language}</dt><dd lang="en">{s.language}</dd></div>
        <div><dt>{e.checking}</dt><dd lang="en">{s.verificationNote}</dd></div>
        <div><dt>{e.accessed}</dt><dd><time dateTime={s.accessDate}>{s.accessDate}</time></dd></div>
        <div><dt>{e.rights}</dt><dd lang="en">{s.rights.note}</dd></div>
        <div><dt>{e.review}</dt><dd>{e.draft}</dd></div>
      </dl>
      <section>
        <h2>{e.passagesHeading}</h2>
        {passages.map((p) => (
          <article key={p.id} id={p.id} className="passage">
            {p.checkedOn === null && <p className="relation" data-relation="mentions">{e.notSeen}</p>}
            <p lang="en">{p.paraphrase}</p>
            <dl><div><dt>{e.locator}</dt><dd lang="en">{p.locator}</dd></div></dl>
          </article>
        ))}
      </section>
      <section>
        <h2>{e.claimsHeading}</h2>
        {claims.map((c) => (
          <article key={c.id} id={c.id} className="passage">
            <Assessment value={c.assessment} t={t} />
            <p lang="en"><strong>{c.statement}</strong></p>
            <p><strong>{e.limits}</strong> <span lang="en">{c.limitations}</span></p>
          </article>
        ))}
      </section>
    </div>
  );
}
