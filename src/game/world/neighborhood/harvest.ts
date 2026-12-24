import { addSheaves } from '../kit/fieldProps';
import { PLOT_HEIGHT } from '../paddy/paddyPlots';
import type { WorldBuilder } from '../WorldBuilder';
import { FIELD_LINES, sheavesAt, type WorkLine } from './fieldFolk';

/** Sheaves on the stubble behind everybody who reaps in some part of the fields. */
export function addHarvest(world: WorldBuilder, isHere: (line: WorkLine) => boolean): void {
  for (const line of FIELD_LINES.filter(isHere))
    for (const [x, z, yaw] of sheavesAt(line)) addSheaves(world, { x, y: PLOT_HEIGHT, z, yaw });
}
