"use client";
import Link from "@/components/Link";
import { usePathname } from "next/navigation";
import { useI18n } from "../I18n";
import { basePath } from "@/lib/site";
import { localeNames, locales } from "@/lib/locales";

const items = ["journey", "timeline", "evidence", "library", "notebook"] as const;

export function MainNav() {
  const { locale, t } = useI18n();
  const path = usePathname();
  return (
    <nav className="main-nav" aria-label={t.nav.label}>
      <ul>
        {items.map((item) => {
          const href = `/${locale}/${item}`;
          return (
            <li key={item}>
              <Link href={href} aria-current={path === href ? "page" : path.startsWith(`${href}/`) ? "true" : undefined}>
                {t.nav[item]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function LanguageNav() {
  const { locale, t } = useI18n();
  const path = usePathname();
  const rest = path.split("/").slice(2).join("/");
  return (
    <nav className="language-nav" aria-label={t.nav.language}>
      <ul>
        {locales.map((l) => (
          <li key={l}>
            {/* A full page load, so the document language changes with the text. */}
            <a href={`${basePath}/${l}${rest ? `/${rest}` : ""}`} lang={l} hrefLang={l} aria-current={l === locale ? "true" : undefined}>
              {localeNames[l]}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
