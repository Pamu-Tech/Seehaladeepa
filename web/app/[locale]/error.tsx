"use client";
import { useI18n } from "@/components/I18n";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useI18n();
  return (
    <div className="wrap page">
      <h1>{t.error.heading}</h1>
      <p>{t.error.text}</p>
      <button type="button" className="button" onClick={reset}>{t.error.retry}</button>
    </div>
  );
}
