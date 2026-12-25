import { LANGUAGES, SETTINGS_KEY, type Language } from '../../data/settings';
import { en } from './en';
import { vi, type UiStrings } from './vi';

const LOCALES: Readonly<Record<Language, UiStrings>> = { vi, en };

/**
 * The language stored with the settings, read leniently: whatever is missing or makes no sense
 * is the language the game opens in.
 */
export function storedLanguage(text: string | null): Language {
  const [fallback] = LANGUAGES;
  if (text === null) return fallback;
  try {
    const stored = JSON.parse(text) as { settings?: { language?: unknown } } | null;
    const language = stored?.settings?.language;
    return LANGUAGES.find((known) => known === language) ?? fallback;
  } catch {
    return fallback;
  }
}

function readStorage(): string | null {
  try {
    return window.localStorage.getItem(SETTINGS_KEY);
  } catch {
    return null;
  }
}

/** The language of this visit. It is chosen when the page loads; changing it reloads the page. */
export const language: Language = storedLanguage(readStorage());

/** The UI's words, in the language of this visit. */
export const strings: UiStrings = LOCALES[language];

/** The words of a language, whichever the visit is in; for tests and tooling. */
export function stringsOf(which: Language): UiStrings {
  return LOCALES[which];
}

/** The text for an id that comes from the game; undefined if there is none. */
export function lookUp<T>(texts: Readonly<Record<string, T>>, id: string): T | undefined {
  return Object.hasOwn(texts, id) ? texts[id] : undefined;
}

const AMOUNTS = new Intl.NumberFormat(language === 'vi' ? 'vi-VN' : 'en-US');

/** An amount of money in đồng as one reads it: "45.000 đ". */
export function money(amount: number): string {
  return fill(strings.play.money, { amount: AMOUNTS.format(amount) });
}

/** Puts values into a template: `fill('Chọc {name}', { name: 'Vàng' })` gives "Chọc Vàng". */
export function fill(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    key in values ? String(values[key]) : placeholder,
  );
}
