/**
 * Historical dates.
 *
 * Convention: signed years with no year zero. -543 is 543 BCE, 1 is 1 CE, and
 * 0 is rejected. Calibrated radiocarbon ranges are kept as "cal BP" (calibrated
 * years before 1950 CE) and are never silently rewritten as calendar years.
 */
export type Locale = "en" | "si" | "ta";

export type CalendarDate = {
  kind: "calendar";
  earliest: number;
  latest: number;
  precision: "year" | "range" | "century";
  approximate: boolean;
};
export type CalBpDate = {
  kind: "cal-bp";
  /** The older bound, so the larger number. */
  oldest: number;
  youngest: number;
  approximate: boolean;
};
export type UnknownDate = { kind: "unknown" };
export type HistoricalDate = CalendarDate | CalBpDate | UnknownDate;

/** Years before 1950 CE, older bound first. Used for ordering and drawing only. */
export type OrderRange = { oldest: number; youngest: number };

export function assertYear(year: number): number {
  if (!Number.isInteger(year)) throw new RangeError(`Year must be a whole number: ${year}`);
  if (year === 0) throw new RangeError("There is no year 0 between 1 BCE and 1 CE");
  return year;
}

/** Years elapsed between two signed years, allowing for the missing year zero. */
export function yearsBetween(from: number, to: number): number {
  const astronomical = (y: number) => (assertYear(y) < 0 ? y + 1 : y);
  return astronomical(to) - astronomical(from);
}

/** centuryRange(14) is 1301–1400 CE. centuryRange(-6) is 600–501 BCE. */
export function centuryRange(century: number): { earliest: number; latest: number } {
  assertYear(century);
  return century > 0
    ? { earliest: (century - 1) * 100 + 1, latest: century * 100 }
    : { earliest: century * 100, latest: (century + 1) * 100 - 1 };
}

export function toOrderRange(date: HistoricalDate): OrderRange | null {
  if (date.kind === "unknown") return null;
  if (date.kind === "cal-bp") return { oldest: date.oldest, youngest: date.youngest };
  return { oldest: yearsBetween(date.earliest, 1950), youngest: yearsBetween(date.latest, 1950) };
}

/**
 * -1 when a is certainly earlier, 1 when it is certainly later, and 0 when the
 * ranges overlap or either is unknown, so the order cannot be claimed.
 */
export function compareDates(a: HistoricalDate, b: HistoricalDate): -1 | 0 | 1 {
  const x = toOrderRange(a);
  const y = toOrderRange(b);
  if (!x || !y) return 0;
  if (x.youngest > y.oldest) return -1;
  if (y.youngest > x.oldest) return 1;
  return 0;
}

/** Positions where an item is certainly later than the one that follows it. */
export function orderConflicts(dates: HistoricalDate[]): [number, number][] {
  const conflicts: [number, number][] = [];
  for (let i = 0; i < dates.length; i++)
    for (let j = i + 1; j < dates.length; j++)
      if (compareDates(dates[i], dates[j]) === 1) conflicts.push([i, j]);
  return conflicts;
}

/**
 * 48000 becomes "48,000", which is right in all three languages below 100,000. Building
 * Intl.NumberFormat instead cost about 95 ms on the first tap of a slow phone.
 */
export const formatNumber = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");

const words = {
  en: {
    about: (s: string) => `c. ${s}`,
    bce: (s: string) => `${s} BCE`,
    ce: (s: string) => `${s} CE`,
    bp: (s: string) => `${s} years ago`,
    unknown: "Date unknown",
  },
  si: {
    about: (s: string) => `${s} පමණ`,
    bce: (s: string) => `ක්‍රි.පූ. ${s}`,
    ce: (s: string) => `ක්‍රි.ව. ${s}`,
    bp: (s: string) => `වසර ${s} කට පෙර`,
    unknown: "දිනය නොදනී",
  },
  ta: {
    about: (s: string) => `சுமார் ${s}`,
    bce: (s: string) => `கி.மு. ${s}`,
    ce: (s: string) => `கி.பி. ${s}`,
    bp: (s: string) => `${s} ஆண்டுகளுக்கு முன்`,
    unknown: "காலம் தெரியவில்லை",
  },
} as const;

function centuryLabel(year: number, locale: Locale): string {
  const c = Math.ceil(Math.abs(year) / 100);
  if (locale === "si") return `${c} වන සියවස`;
  if (locale === "ta") return `${c} ஆம் நூற்றாண்டு`;
  const suffix = c % 100 >= 11 && c % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][c % 10] ?? "th");
  return `${c}${suffix} century`;
}

export function formatDate(date: HistoricalDate, locale: Locale = "en"): string {
  const w = words[locale];
  if (date.kind === "unknown") return w.unknown;
  let text: string;
  if (date.kind === "cal-bp") {
    const range =
      date.oldest === date.youngest
        ? formatNumber(date.oldest)
        : `${formatNumber(date.oldest)}–${formatNumber(date.youngest)}`;
    text = w.bp(range);
  } else {
    const era = (y: number, s: string) => (y < 0 ? w.bce(s) : w.ce(s));
    const show = (y: number) => (date.precision === "century" ? centuryLabel(y, locale) : String(Math.abs(y)));
    const a = show(date.earliest);
    const b = show(date.latest);
    if (a === b && date.earliest < 0 === date.latest < 0) text = era(date.earliest, a);
    else if (date.earliest < 0 !== date.latest < 0) text = `${era(date.earliest, a)} – ${era(date.latest, b)}`;
    else if (locale === "en" && date.precision === "century") text = era(date.earliest, `${a.replace(" century", "")}–${b}`);
    else text = era(date.earliest, `${a}–${b}`);
  }
  return date.approximate ? w.about(text) : text;
}
