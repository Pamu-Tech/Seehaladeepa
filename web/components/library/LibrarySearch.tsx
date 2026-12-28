"use client";
import Link from "@/components/Link";
import { useState } from "react";
import { search, type SearchEntry } from "@/domain/search";
import { fill } from "@/lib/format";
import { useI18n } from "../I18n";

export function LibrarySearch({ entries }: { entries: SearchEntry[] }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const found = search(entries, query.slice(0, 100));
  return (
    <>
      <form role="search" onSubmit={(e) => e.preventDefault()} className="search">
        <label htmlFor="q">{t.library.search}</label>
        <input id="q" type="search" value={query} maxLength={100} placeholder={t.library.placeholder} onChange={(e) => setQuery(e.target.value)} />
      </form>
      <p role="status" className="hint">{found.length === 0 ? t.library.none : found.length === 1 ? t.library.one : fill(t.library.results, { n: found.length })}</p>
      <ul className="source-list">
        {found.map((e) => (
          <li key={e.href}>
            <h2><Link href={e.href} lang="en">{e.title}</Link></h2>
            <p className="source-line">{t.library[e.kind]}</p>
            <p lang="en">{e.text}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
