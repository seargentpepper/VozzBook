import en from './en.json';
import es from './es.json';

export type MessageKey = keyof typeof es;
export type Dictionary = Record<MessageKey, string>;

export interface LocaleDefinition {
  code: string;
  label: string;
  nativeName: string;
  messages: Dictionary;
}

/**
 * Community Language Registry:
 * To contribute a new translation via GitHub Pull Request:
 * 1. Copy `src/locales/en.json` to `src/locales/<lang>.json` and translate all values.
 * 2. Import and register it below in `AVAILABLE_LOCALES`.
 */
export const AVAILABLE_LOCALES = [
  {
    code: 'es',
    label: 'ES',
    nativeName: 'Español',
    messages: es,
  },
  {
    code: 'en',
    label: 'EN',
    nativeName: 'English',
    messages: en,
  },
] as const satisfies readonly LocaleDefinition[];

export type LocaleCode = (typeof AVAILABLE_LOCALES)[number]['code'];

const LOCALE_MAP: Record<string, Dictionary> = Object.fromEntries(
  AVAILABLE_LOCALES.map((item) => [item.code, item.messages]),
);

export function normalizeLocale(raw?: string | null): LocaleCode {
  const lower = (raw ?? '').trim().toLowerCase();
  const exact = AVAILABLE_LOCALES.find((l) => l.code === lower);
  if (exact) return exact.code;
  const prefix = lower.split(/[-_]/)[0];
  const byPrefix = AVAILABLE_LOCALES.find((l) => l.code === prefix);
  return byPrefix ? byPrefix.code : 'es';
}

export function translate(
  locale: LocaleCode,
  key: MessageKey,
  vars?: Record<string, string | number>,
): string {
  const dict = LOCALE_MAP[locale] ?? es;
  let text = dict[key] ?? es[key] ?? key;
  if (vars) {
    for (const [varName, value] of Object.entries(vars)) {
      text = text.replaceAll(`{{${varName}}}`, String(value));
    }
  }
  return text;
}
