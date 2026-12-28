import type { Metadata } from "next";
import { evidence } from "@/content";
import { CompareTool } from "@/components/evidence/CompareTool";
import { EvidenceProvider } from "@/components/evidence/EvidenceProvider";
import { SourceList } from "@/components/evidence/SourceList";
import { FallbackNotice } from "@/components/layout/Shell";
import { pageContext } from "@/lib/page";
import { pageMetadata } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[locale]/evidence">): Promise<Metadata> {
  const { locale, t } = await pageContext(params);
  return pageMetadata({ locale, path: "/evidence", title: t.evidence.heading, description: t.evidence.intro });
}

export default async function Evidence({ params }: PageProps<"/[locale]/evidence">) {
  const { t } = await pageContext(params);
  return (
    <EvidenceProvider bundle={{ ...evidence, claims: [] }}>
      <div className="wrap page">
        <h1>{t.evidence.heading}</h1>
        <p className="lead">{t.evidence.intro}</p>
        <FallbackNotice t={t} />
        <CompareTool />
        <section><h2>{t.evidence.all}</h2><SourceList /></section>
      </div>
    </EvidenceProvider>
  );
}
