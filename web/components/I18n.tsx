"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { Messages } from "@/lib/i18n";
import type { Locale } from "@/lib/locales";

const Context = createContext<{ locale: Locale; t: Messages } | null>(null);

export function I18nProvider({ locale, messages, children }: { locale: Locale; messages: Messages; children: ReactNode }) {
  return <Context value={{ locale, t: messages }}>{children}</Context>;
}
export function useI18n() {
  const value = useContext(Context);
  if (!value) throw new Error("useI18n needs an I18nProvider");
  return value;
}
