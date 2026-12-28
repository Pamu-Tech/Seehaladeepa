"use client";
import Link from "@/components/Link";
import { useState } from "react";
import { formatDate } from "@/domain/dates";
import { useI18n } from "../I18n";
import { useEvidence } from "./EvidenceProvider";

export function SourceList() {
  const { locale, t } = useI18n();
  const { sources } = useEvidence();
  const [type, setType] = useState("all");
  const types = [...new Set(sources.map((s) => s.type))];
  return (
    <>
      <label className="filter">
        {t.evidence.filter}
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="all">{t.evidence.all}</option>
          {types.map((x) => <option key={x} value={x}>{t.sourceType[x]}</option>)}
        </select>
      </label>
      <ul className="source-list">
        {sources.filter((s) => type === "all" || s.type === type).map((s) => (
          <li key={s.id}>
            <h3><Link href={`/${locale}/evidence/${s.id}`} lang="en">{s.title}</Link></h3>
            <p className="source-line">{t.sourceType[s.type]}. {formatDate(s.workDate, locale)}. {t.verification[s.verification]}.</p>
            <p lang="en">{s.canShow}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
