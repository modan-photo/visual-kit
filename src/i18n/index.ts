/**
 * Lightweight framework-free i18n for tool chrome (EN default, ZH secondary).
 * Usage: `t(locale, "ps.copy")`, `t(locale, "ps.slots", { count: 8 })`.
 */

import { MESSAGES, type MessageKey } from "./messages";

export type I18nLocale = "en" | "zh";
export type { MessageKey } from "./messages";

export const DEFAULT_LOCALE: I18nLocale = "en";

export type MessageParams = Record<string, string | number>;

export function resolveLocale(locale: string | undefined | null): I18nLocale {
  return locale === "zh" ? "zh" : DEFAULT_LOCALE;
}

/** Translate `key`, interpolating `{name}` params; falls back to EN, then to the key. */
export function t(
  locale: string | undefined | null,
  key: MessageKey,
  params?: MessageParams,
): string {
  const dict = MESSAGES[resolveLocale(locale)];
  const template = dict[key] ?? MESSAGES[DEFAULT_LOCALE][key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** Returns `key` if it exists in the dictionary (for dynamic manifest keys). */
export function hasMessage(key: string): key is MessageKey {
  return key in MESSAGES[DEFAULT_LOCALE];
}

/** Translate a dynamic key (e.g. `ToolManifest.titleKey`), falling back to `fallback`. */
export function tDynamic(
  locale: string | undefined | null,
  key: string,
  fallback = key,
): string {
  return hasMessage(key) ? t(locale, key) : fallback;
}
