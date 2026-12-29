import type { ExpressionId } from '../../../data/expressions';
import type { SideStep } from './SideStep';

/**
 * The face of whoever makes way for a bell behind them: a start, for as long as they run, and then
 * a look at who that was. Null while they are not out of their way. `startles` is for those who
 * jump even if they are not the one that is in the way.
 */
export function bellFace(aside: SideStep, startles = false): ExpressionId | null {
  const { asked, alarmed, out, x, z, toX, toZ } = aside;
  if (asked && x === toX && z === toZ) return 'curious';
  return asked || (startles && alarmed && !out) ? 'surprised' : null;
}
