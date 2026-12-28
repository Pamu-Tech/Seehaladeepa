import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { articles, evidence } from "@/content";
import { bundleFor } from "@/domain/evidence/integrity";
import { articleClaimIds } from "@/domain/story/validate";
import { Blocks } from "@/components/evidence/Blocks";
import { EvidenceProvider } from "@/components/evidence/EvidenceProvider";
import { FallbackNotice } from "@/components/layout/Shell";
import { pageContext } from "@/lib/page";
import { pageMetadata } from "@/lib/site";

type Props = PageProps<"/[locale]/library/[slug]">;
export const generateStaticParams = () => articles.map((a) => ({ slug: a.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await pageContext(params);
  const { slug } = await params;
  const a = articles.find((x) => x.id === slug);
  if (!a) notFound();
  return pageMetadata({ locale, path: `/library/${a.id}`, title: a.title, description: a.summary, contentLocales: [a.contentLocale] });
}

export default async function ArticlePage({ params }: Props) {
  const { locale, t } = await pageContext(params);
  const { slug } = await params;
  const a = articles.find((x) => x.id === slug);
  if (!a) notFound();
  const used = new Set(articleClaimIds(a));
  const passages = new Set(evidence.claims.filter((c) => used.has(c.id)).flatMap((c) => c.evidence.map((e) => e.passageId)));
  const sourceIds = new Set(evidence.passages.filter((p) => passages.has(p.id)).map((p) => p.sourceId));
  return (
    <EvidenceProvider bundle={bundleFor(articleClaimIds(a), evidence)}>
      <article className="wrap page article">
        <header>
          <h1 lang="en">{a.title}</h1>
          <p className="lead" lang="en">{a.summary}</p>
          <FallbackNotice t={t} />
          <p className="hint">{t.evidence.draft} {t.library.updated}: <time dateTime={a.updated}>{a.updated}</time></p>
          <Link className="button" href={`/${locale}/journey/${a.relatedChapter}`}>{t.library.play}</Link>
        </header>
        <aside>
          <nav aria-label={t.library.contents}>
            <h2>{t.library.contents}</h2>
            <ul>{a.sections.map((s) => <li key={s.id}><a href={`#${s.id}`} lang="en">{s.heading}</a></li>)}</ul>
          </nav>
          <h2>{t.library.names}</h2>
          <dl className="names">
            {a.names.map((n) => (
              <div key={n.label}>
                <dt lang="en">{n.label}</dt>
                <dd><span lang="si">{n.si}</span>, <span lang="ta">{n.ta}</span>. {t.library.pali}: <span lang="pi-Latn">{n.pali}</span></dd>
              </div>
            ))}
          </dl>
        </aside>
        <div className="prose">
          {a.sections.map((s) => <section key={s.id} id={s.id}><h2 lang="en">{s.heading}</h2><Blocks blocks={s.blocks} /></section>)}
          <section>
            <h2>{t.library.sources}</h2>
            <ul>
              {evidence.sources.filter((s) => sourceIds.has(s.id)).map((s) => (
                <li key={s.id}><Link href={`/${locale}/evidence/${s.id}`} lang="en">{s.title}</Link>. <span lang="en">{s.author ? `${s.author}. ` : ""}{s.edition}.</span> {t.verification[s.verification]}.</li>
              ))}
            </ul>
          </section>
        </div>
      </article>
    </EvidenceProvider>
  );
}
