"use client";
import Link from "@/components/Link";
import { useState } from "react";
import { missionStates, type Campaign, type MissionRef } from "@/domain/campaign";
import { fill } from "@/lib/format";
import { progressStore } from "@/lib/store";
import { useI18n } from "../I18n";

export type Briefing = { id: string; synopsis: string; place: string; dateLabel: string; minutes: [number, number]; objectives: string[]; scenes: number };

export function CampaignMap({ campaign, refs, briefings, play }: { campaign: Campaign; refs: MissionRef[]; briefings: Briefing[]; play: Record<string, string> }) {
  const { locale, t } = useI18n();
  const [free, setFree] = useState(false);
  const states = missionStates(refs, progressStore.use(), free);
  const titles = campaign.seasons.flatMap((s) => s.missions);
  const main = refs.filter((r) => !r.optional);
  const previousTitle = (id: string) => titles.find((m) => m.chapterId === main[main.findIndex((r) => r.id === id) - 1]?.id)?.title ?? "";
  const has3d = Object.keys(play).length > 0;
  const label = { done: t.journey.done, "in-progress": t.journey.progress, ready: t.journey.ready };
  return (
    <>
      {main.length > 1 && <label className="switch"><input type="checkbox" checked={free} onChange={(e) => setFree(e.target.checked)} /> {t.journey.freeExplore}</label>}
      <ol className="campaign">
        {campaign.seasons.map((season) => (
          <li key={season.id} id={season.id} data-planned={!season.missions.some((m) => m.chapterId)} data-optional={season.optional}>
            <h2><span lang="en">{season.title}</span>{season.optional && <span className="optional"> {t.journey.optional}</span>}</h2>
            <p lang="en">{season.theme}.</p>
            {season.optional && play.archive && (
              <p className="actions">
                <a className="button quiet" href={play.archive}>{t.journey.playArchive}</a>
                <span className="hint">{t.journey.playNote}</span>
              </p>
            )}
            {season.missions.every((m) => m.kingdom) && <p className="hint">{t.journey.overlap}</p>}
            <ol className="missions" data-side-by-side={season.missions.every((m) => m.kingdom)}>
              {season.missions.map((m) => {
                const b = briefings.find((x) => x.id === m.chapterId);
                const state = m.chapterId ? states[m.chapterId] : "soon";
                if (!b || state === "soon") return <li key={m.id} data-state="soon"><span lang="en">{m.kingdom && <strong>{m.kingdom}</strong>}{m.title}{m.note && <span className="note">{m.note}</span>}</span> <span className="hint">{t.journey.soon}</span></li>;
                return (
                  <li key={m.id} data-state={state}>
                    <h3 lang="en">{m.title}</h3>
                    {m.note && <p className="note" lang="en">{m.note}</p>}
                    <p className="mission-state">{state === "locked" ? fill(t.journey.locked, { title: previousTitle(b.id) }) : label[state]}</p>
                    <p lang="en">{b.synopsis}</p>
                    {!season.optional && <dl>
                      <div><dt>{t.journey.date}</dt><dd lang="en">{b.dateLabel}</dd></div>
                      <div><dt>{t.journey.place}</dt><dd lang="en">{b.place}</dd></div>
                      <div><dt>{t.journey.objectives}</dt><dd><ul lang="en">{b.objectives.map((o) => <li key={o}>{o}</li>)}</ul></dd></div>
                    </dl>}
                    <p className="hint">{fill(t.journey.scenes, { n: b.scenes })}. {fill(t.home.minutes, { a: b.minutes[0], b: b.minutes[1] })}</p>
                    <div className="actions">
                      {state !== "locked" && <Link className={season.optional ? "button quiet" : "button"} href={`/${locale}/journey/${b.id}`}>{state === "done" ? t.journey.again : t.journey.open}<span className="visually-hidden" lang="en">: {m.title}</span></Link>}
                      {state !== "locked" && play[b.id] && <a className={season.optional ? "button quiet" : "button"} href={play[b.id]}>{t.journey.play3d}<span className="visually-hidden" lang="en">: {m.title}</span></a>}
                      {has3d && !play[b.id] && <span className="hint">{t.journey.play3dSoon}</span>}
                      <Link href={`/${locale}/journey/${b.id}/text`}>{t.journey.textVersion}<span className="visually-hidden" lang="en">: {m.title}</span></Link>
                    </div>
                  </li>
                );
              })}
            </ol>
          </li>
        ))}
      </ol>
    </>
  );
}
