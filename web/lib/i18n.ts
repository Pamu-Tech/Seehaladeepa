import "server-only";
import en from "@/content/messages/en.json";
import si from "@/content/messages/si.json";
import ta from "@/content/messages/ta.json";
import type { Locale } from "./locales";

/** Server only: each page sends the browser one language, not three. */
export type Messages = typeof en;
const all: Record<Locale, Messages> = { en, si, ta };
export const getMessages = (locale: Locale): Messages => all[locale];
