import Link from "@/components/Link";
import type { ReactNode } from "react";
import type { Messages } from "@/lib/i18n";
import type { Locale } from "@/lib/locales";
import { LanguageNav, MainNav } from "./Nav";

export function Shell({ locale, t, children }: { locale: Locale; t: Messages; children: ReactNode }) {
  return (
    <>
      <a className="skip" href="#main">{t.skip}</a>
      <header>
        <p className="demo-banner">{t.demoBanner} {t.uiDraft}</p>
        <div className="site-header">
          <Link className="wordmark" href={`/${locale}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h20" /><path d="M2 9.5h20" /><path d="M2 12h20" /><path d="M2 19h20" strokeWidth="4" /></svg>
            {t.siteName}
          </Link>
          <MainNav />
          <LanguageNav />
        </div>
      </header>
      <main id="main" tabIndex={-1}>{children}</main>
      <footer className="site-footer">
        <p>{t.tagline}</p>
        <Link href={`/${locale}/about`}>{t.nav.about}</Link>
      </footer>
    </>
  );
}

/** Marks content that is shown in English because no translation exists yet. */
export function FallbackNotice({ t }: { t: Messages }) {
  return t.fallbackNotice ? <p className="fallback-notice">{t.fallbackNotice}</p> : null;
}
