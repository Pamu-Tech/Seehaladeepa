"use client";
import { compareDates, formatDate, type HistoricalDate } from "@/domain/dates";
import { useI18n } from "../I18n";
import { EvidenceLink } from "../evidence/Blocks";

export type ClockItem = { id: string; label: string; date: HistoricalDate; lane: "event" | "text"; claimIds: string[] };

export function TwoClocks({ items, heading: Heading = "h3" }: { items: ClockItem[]; heading?: "h2" | "h3" }) {
  const { locale, t } = useI18n();
  const lane = (l: ClockItem["lane"]) => items.filter((i) => i.lane === l).sort((a, b) => compareDates(a.date, b.date));
  return (
    <div className="two-clocks">
      {(["event", "text"] as const).map((l) => (
        <section key={l} data-lane={l}>
          <Heading>{l === "event" ? t.timeline.events : t.timeline.texts}</Heading>
          <ol>
            {lane(l).map((i) => (
              <li key={i.id}>
                <span className="when">{formatDate(i.date, locale)}</span>
                <span lang="en">{i.label}</span>
                <EvidenceLink claimIds={i.claimIds} about={i.label} />
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
