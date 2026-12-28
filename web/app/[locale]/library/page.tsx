import type { Metadata } from "next";
import { articles, chapters, evidence } from "@/content";
import type { SearchEntry } from "@/domain/search";
import { LibrarySearch } from "@/components/library/LibrarySearch";
import { FallbackNotice } from "@/components/layout/Shell";
import { pageContext } from "@/lib/page";
import { pageMetadata } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[locale]/library">): Promise<Metadata> {
  const { locale, t } = await pageContext(params);
  return pageMetadata({ locale, path: "/library", title: t.library.heading, description: t.library.intro });
}

export default async function Library({ params }: PageProps<"/[locale]/library">) {
  const { locale, t } = await pageContext(params);
  const entries: SearchEntry[] = [
    ...articles.map((a) => ({ href: `/${locale}/library/${a.id}`, kind: "article" as const, title: a.title, aliases: a.aliases, text: a.summary })),
    ...chapters.map((c) => ({ href: `/${locale}/journey/${c.id}`, kind: "chapter" as const, title: c.title, aliases: articles.find((a) => a.relatedChapter === c.id)?.aliases ?? [], text: c.synopsis })),
    ...evidence.sources.map((s) => ({
      href: `/${locale}/evidence/${s.id}`,
      kind: "source" as const,
      title: s.title,
      aliases: [s.author ?? "", ...evidence.passages.filter((p) => p.sourceId === s.id).map((p) => `${p.locator} ${p.paraphrase}`)],
      text: s.canShow,
    })),
  ];
  return (
    <div className="wrap page">
      <h1>{t.library.heading}</h1>
      <p className="lead">{t.library.intro}</p>
      <FallbackNotice t={t} />
      <LibrarySearch entries={entries} />
    </div>
  );
}
