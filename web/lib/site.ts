import type { Metadata } from "next";
import { reviewedLocales, type Locale } from "./locales";

/** For links that Next.js does not prefix by itself, such as a plain <a>. */
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** Full public address including the path, for example https://example.org/seehaladeepa. */
export const siteUrl = `${process.env.SITE_ORIGIN ?? "http://localhost:3000"}${basePath}`;
/** Anything except an explicit "public" keeps the site out of search engines. */
export const isPublic = process.env.SITE_MODE === "public";

/**
 * Metadata for one page. `contentLocales` lists the languages the page body really
 * exists in, so a fallback page points search engines at the genuine version.
 */
export function pageMetadata(o: { locale: Locale; path: string; title: string; description: string; contentLocales?: readonly Locale[] }): Metadata {
  const available = (o.contentLocales ?? reviewedLocales).filter((l) => reviewedLocales.includes(l));
  const home = available.includes(o.locale) ? o.locale : (available[0] ?? "en");
  return {
    title: o.title,
    description: o.description,
    alternates: { canonical: `/${home}${o.path}`, languages: Object.fromEntries(available.map((l) => [l, `/${l}${o.path}`])) },
    openGraph: { title: o.title, description: o.description, url: `/${home}${o.path}`, locale: o.locale },
  };
}
