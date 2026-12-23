import { vi, type UiStrings } from './vi';

/** Active UI strings. Vietnamese is the only shipped locale for now. */
export const strings: UiStrings = vi;

/** The text for an id that comes from the game; undefined if there is none. */
export function lookUp<T>(texts: Readonly<Record<string, T>>, id: string): T | undefined {
  return Object.hasOwn(texts, id) ? texts[id] : undefined;
}

/** Puts values into a template: `fill('Chọc {name}', { name: 'Vàng' })` gives "Chọc Vàng". */
export function fill(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    key in values ? String(values[key]) : placeholder,
  );
}
