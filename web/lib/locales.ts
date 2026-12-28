import type { Locale } from "@/domain/dates";

export type { Locale };
export const locales = ["en", "si", "ta"] as const satisfies readonly Locale[];
export const localeNames: Record<Locale, string> = { en: "English", si: "සිංහල", ta: "தமிழ்" };
/** Interface languages a named person has checked. Only these may be advertised to search engines. */
export const reviewedLocales: readonly Locale[] = ["en"];
export const isLocale = (value: string): value is Locale => (locales as readonly string[]).includes(value);
