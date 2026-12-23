import { vi, type UiStrings } from './vi';

/** Active UI strings. Vietnamese is the only shipped locale for now. */
export const strings: UiStrings = vi;

/** Puts values into a template: `fill('Chọc {name}', { name: 'Vàng' })` gives "Chọc Vàng". */
export function fill(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    key in values ? String(values[key]) : placeholder,
  );
}
