export type SearchEntry = {
  href: string;
  kind: "article" | "chapter" | "source";
  title: string;
  aliases: string[];
  text: string;
};

/** Folds case and Latin diacritics (Kuvaṇṇā → kuvanna) and leaves Sinhala and Tamil vowel signs alone. */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/\u200d|\u200c/g, "")
    .trim();
}

export function search(entries: SearchEntry[], query: string): SearchEntry[] {
  const terms = fold(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return entries;
  const score = (e: SearchEntry) => {
    const title = fold(e.title);
    const names = fold(e.aliases.join(" "));
    const text = fold(e.text);
    let total = 0;
    for (const t of terms) {
      const s = title.includes(t) ? 4 : names.includes(t) ? 3 : text.includes(t) ? 1 : 0;
      if (!s) return 0;
      total += s;
    }
    return total;
  };
  return entries
    .map((entry) => ({ entry, s: score(entry) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((r) => r.entry);
}
