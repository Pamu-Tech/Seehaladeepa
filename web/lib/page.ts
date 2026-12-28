import { notFound } from "next/navigation";
import { getMessages } from "./i18n";
import { isLocale } from "./locales";

export async function pageContext(params: Promise<{ locale: string }>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { locale, t: getMessages(locale) };
}
