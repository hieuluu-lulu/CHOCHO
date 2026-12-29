/**
 * Rows of numbers that windows tell each other, twenty times a second: each kind of row has a
 * table that says what its numbers are, how large they get, and what lies between two of them.
 * They are sent as flat lists, so that checking one is a matter of ranges.
 */

/**
 * How a value gets from one report to the next: in a straight line, the shorter way round a
 * circle, or at once.
 */
type Blend = 'line' | 'turn' | 'step';

export interface FieldRule {
  readonly min: number;
  readonly max: number;
  readonly blend: Blend;
}

export const line = (min: number, max: number): FieldRule => ({ min, max, blend: 'line' });
/** A whole number from 0 on. */
export const step = (max: number): FieldRule => ({ min: 0, max, blend: 'step' });
/** Angles are told between -π and π; a little more, for the rounding. */
export const turn: FieldRule = { min: -3.142, max: 3.142, blend: 'turn' };
/** Further than the country reaches, whichever way it grows, and higher than any roof. */
export const across = line(-1000, 1000);
export const upwards = line(-50, 200);

const TURN = Math.PI * 2;
/** Three digits after the point: a millimeter, a millisecond, a twentieth of a degree. */
const DIGITS = 1000;

/** An angle as one between -π and π. */
export function wrapAngle(angle: number): number {
  return angle - TURN * Math.round(angle / TURN);
}

export type Row<Field extends string> = Record<Field, number>;

export interface Table<Field extends string> {
  /** The order of the numbers. Changing it is another protocol. */
  readonly fields: readonly Field[];
  readonly create: () => Row<Field>;
  readonly copy: (from: Readonly<Row<Field>>, to: Row<Field>) => void;
  /** As the numbers that are sent: rounded, and angles within one turn. */
  readonly write: (row: Readonly<Row<Field>>) => number[];
  /** Reads what somebody sent. Null unless it is a whole row with every number in its range. */
  readonly read: (sent: unknown) => Row<Field> | null;
  /** Writes into `out` how things were at `share`, 0 to 1, of the way between two rows. */
  readonly mix: (
    from: Readonly<Row<Field>>,
    to: Readonly<Row<Field>>,
    share: number,
    out: Row<Field>,
  ) => void;
}

export function createTable<Field extends string>(
  rules: Readonly<Record<Field, FieldRule>>,
): Table<Field> {
  const fields = Object.keys(rules) as Field[];
  const create = (): Row<Field> =>
    Object.fromEntries(fields.map((field) => [field, 0])) as Row<Field>;
  return {
    fields,
    create,
    copy(from, to) {
      for (const field of fields) to[field] = from[field];
    },
    write: (row) =>
      fields.map((field) => {
        const value = row[field];
        const { blend } = rules[field];
        // Whole numbers go as they are: the largest of them would not survive being rounded.
        if (blend === 'step') return value;
        const told = blend === 'turn' ? wrapAngle(value) : value;
        return Math.round(told * DIGITS) / DIGITS;
      }),
    read(sent) {
      if (!Array.isArray(sent) || sent.length !== fields.length) return null;
      const row = create();
      for (const [index, field] of fields.entries()) {
        const value: unknown = sent[index];
        const { min, max, blend } = rules[field];
        if (typeof value !== 'number' || !(value >= min && value <= max)) return null;
        if (blend === 'step' && !Number.isInteger(value)) return null;
        row[field] = value;
      }
      return row;
    },
    mix(from, to, share, out) {
      for (const field of fields) {
        const [a, b] = [from[field], to[field]];
        const { blend } = rules[field];
        if (blend === 'line') out[field] = a + (b - a) * share;
        else if (blend === 'turn') out[field] = a + wrapAngle(b - a) * share;
        else out[field] = share < 1 ? a : b;
      }
    },
  };
}
