import type { Metadata } from "next";
import { chapters, evidence, map } from "@/content";
import { bundleFor } from "@/domain/evidence/integrity";
import { mapClaimIds } from "@/lib/map-claims";
import { EvidenceProvider } from "@/components/evidence/EvidenceProvider";
import { FallbackNotice } from "@/components/layout/Shell";
import { DepthSlider } from "@/components/timeline/DepthSlider";
import { RouteMap } from "@/components/timeline/RouteMap";
import { TwoClocks, type ClockItem } from "@/components/timeline/TwoClocks";
import { pageContext } from "@/lib/page";
import { pageMetadata } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[locale]/timeline">): Promise<Metadata> {
  const { locale, t } = await pageContext(params);
  return pageMetadata({ locale, path: "/timeline", title: t.timeline.heading, description: t.timeline.intro });
}

export default async function Timeline({ params }: PageProps<"/[locale]/timeline">) {
  const { t } = await pageContext(params);
  const fromChapters: ClockItem[] = chapters.flatMap((c) => c.nodes).flatMap((n) => (n.challenge?.kind === "timeline" ? n.challenge.items : []));
  const slab = evidence.claims.find((c) => c.id === "later-royal-memory")!;
  const items: ClockItem[] = [...fromChapters, { id: slab.id, label: "A king at Polonnaruwa names Vijaya as an ancestor", date: slab.eventDate!, lane: "text", claimIds: [slab.id] }];
  return (
    <EvidenceProvider bundle={bundleFor([...items.flatMap((i) => i.claimIds), ...mapClaimIds], evidence)}>
      <div className="wrap page">
        <h1>{t.timeline.heading}</h1>
        <p className="lead">{t.timeline.intro}</p>
        <FallbackNotice t={t} />
        <TwoClocks items={items} heading="h2" />
        <section><h2>{t.home.sectionLabel}</h2><DepthSlider /></section>
        <section><h2>{t.map.heading}</h2><RouteMap map={map} /></section>
      </div>
    </EvidenceProvider>
  );
}
