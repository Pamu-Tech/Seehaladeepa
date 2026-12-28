import type { Metadata } from "next";
import { assessments } from "@/domain/evidence/schema";
import { Assessment } from "@/components/evidence/Assessment";
import { pageContext } from "@/lib/page";
import { pageMetadata } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[locale]/about">): Promise<Metadata> {
  const { locale, t } = await pageContext(params);
  return pageMetadata({ locale, path: "/about", title: t.about.heading, description: t.about.sections[0].text });
}

export default async function About({ params }: PageProps<"/[locale]/about">) {
  const { t } = await pageContext(params);
  return (
    <div className="wrap page prose">
      <h1>{t.about.heading}</h1>
      {t.about.sections.map((s) => <section key={s.heading}><h2>{s.heading}</h2><p>{s.text}</p></section>)}
      <section>
        <h2>{t.about.labels}</h2>
        <dl className="label-key">{assessments.map((a) => <div key={a}><dt><Assessment value={a} t={t} /></dt><dd>{t.assessmentHelp[a]}</dd></div>)}</dl>
      </section>
    </div>
  );
}
