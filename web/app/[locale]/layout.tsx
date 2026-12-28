import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import "../fonts.css";
import "../globals.css";
import { I18nProvider } from "@/components/I18n";
import { Shell } from "@/components/layout/Shell";
import { getMessages } from "@/lib/i18n";
import { isLocale, locales } from "@/lib/locales";
import { isPublic, siteUrl } from "@/lib/site";

export const dynamicParams = false;
export const generateStaticParams = () => locales.map((locale) => ({ locale }));
export const viewport: Viewport = { themeColor: "#284b3c" };

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getMessages(locale);
  return {
    metadataBase: new URL(siteUrl),
    title: { default: t.siteName, template: `%s | ${t.siteName}` },
    description: t.tagline,
    robots: isPublic ? undefined : { index: false, follow: false },
  };
}

export default async function LocaleLayout({ params, children }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getMessages(locale);
  return (
    <html lang={locale}>
      <body>
        <I18nProvider locale={locale} messages={t}>
          <Shell locale={locale} t={t}>{children}</Shell>
        </I18nProvider>
      </body>
    </html>
  );
}
