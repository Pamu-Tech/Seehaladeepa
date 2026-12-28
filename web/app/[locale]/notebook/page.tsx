import type { Metadata } from "next";
import { evidence } from "@/content";
import { EvidenceProvider } from "@/components/evidence/EvidenceProvider";
import { NotebookView } from "@/components/library/NotebookView";
import { pageContext } from "@/lib/page";
import { pageMetadata } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[locale]/notebook">): Promise<Metadata> {
  const { locale, t } = await pageContext(params);
  return { ...pageMetadata({ locale, path: "/notebook", title: t.notebook.heading, description: t.notebook.intro }), robots: { index: false } };
}

export default async function Notebook({ params }: PageProps<"/[locale]/notebook">) {
  const { t } = await pageContext(params);
  return (
    <EvidenceProvider bundle={{ ...evidence, claims: [] }}>
      <div className="wrap page">
        <h1>{t.notebook.heading}</h1>
        <p className="lead">{t.notebook.intro}</p>
        <NotebookView />
      </div>
    </EvidenceProvider>
  );
}
