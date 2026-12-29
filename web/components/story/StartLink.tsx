"use client";
import Link from "@/components/Link";
import { missionStates, type MissionRef } from "@/domain/campaign";
import { progressStore } from "@/lib/store";
import { useI18n } from "../I18n";

/** Goes to the first unfinished main mission, and says "Continue" only when a visit is already under way. */
export function StartLink({ missions }: { missions: MissionRef[] }) {
  const { locale, t } = useI18n();
  const states = missionStates(missions, progressStore.use());
  const current = missions.find((m) => !m.optional && states[m.id] !== "done");
  const started = Object.values(states).some((s) => s === "done" || s === "in-progress");
  return <Link className="button" href={current ? `/${locale}/journey/${current.id}` : `/${locale}/journey`}>{started ? t.home.continue : t.home.start}</Link>;
}
