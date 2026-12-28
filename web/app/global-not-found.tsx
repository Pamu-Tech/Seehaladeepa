import type { Metadata } from "next";
import "./fonts.css";
import "./globals.css";
import { basePath } from "@/lib/site";
import { getMessages } from "@/lib/i18n";
import { locales } from "@/lib/locales";

export const metadata: Metadata = { title: "Page not found | Seehaladeepa", robots: { index: false } };

/** An unknown address has no reliable language, so all three are shown. */
export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body>
        <main className="wrap page">
          {locales.map((l, i) => {
            const t = getMessages(l);
            return (
              <section key={l} lang={l}>
                {i === 0 ? <h1>{t.notFound.heading}</h1> : <h2>{t.notFound.heading}</h2>}
                <p>{t.notFound.text}</p>
                <p><a href={`${basePath}/${l}`}>{t.notFound.home}</a></p>
              </section>
            );
          })}
        </main>
      </body>
    </html>
  );
}
