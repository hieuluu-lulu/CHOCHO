import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { tube, turned } from './shapes';

/** The table that the family eats at: low, and just big enough for the tray. */
export const MEAL_TABLE = { width: 0.86, height: 0.44, stool: 0.62, seat: 0.27 } as const;
const TRAY = 0.37;

/**
 * Mâm cơm: a round tray with dinner on a low table, for three. Bowls and chopsticks, a dish of
 * braised fish, one of greens and a bowl of soup, with a plastic stool on each of three sides.
 */
export function addMealTable(world: WorldBuilder, origin: Offset): void {
  const { width, height, stool } = MEAL_TABLE;
  world.place(origin, (prop) => {
    prop.solidBox(width, height + 0.1, width);
    prop.box(PALETTE.wood, width, 0.04, width, { y: height - 0.04 }, 'wood');
    for (const side of [-1, 1])
      for (const end of [-1, 1])
        prop.box(PALETTE.woodDark, 0.05, height - 0.04, 0.05, {
          x: side * (width / 2 - 0.05),
          z: end * (width / 2 - 0.05),
        });
    const top = height + 0.012;
    prop.shape(new CylinderGeometry(TRAY, TRAY - 0.03, 0.024, 22), '#C6CBCB', { y: top });
    const rim = new TorusGeometry(TRAY, 0.012, 5, 24).rotateX(Math.PI / 2);
    prop.shape(rim, '#E2E6E6', { y: top + 0.016 });
    const y = top + 0.012;
    const dish = (x: number, z: number, radius: number, color: string): void => {
      const plate = turned(
        [
          [0, 0.006],
          [radius * 0.6, 0.006],
          [radius, 0.035],
          [radius * 0.96, 0.04],
          [0, 0.022],
        ],
        14,
      );
      prop.shape(plate, PALETTE.wallWhite, { x, y, z });
      prop.shape(new CylinderGeometry(radius * 0.72, radius * 0.72, 0.012, 12), color, {
        x,
        y: y + 0.028,
        z,
      });
    };
    dish(0.02, -0.17, 0.115, '#7A4A2A');
    for (const side of [-1, 1]) {
      const fish = new SphereGeometry(1, 8, 6).scale(0.075, 0.022, 0.026).rotateY(side * 0.5);
      prop.shape(fish, '#B06A33', { x: 0.02, y: y + 0.044, z: -0.17 + side * 0.035 });
    }
    dish(-0.16, 0.06, 0.105, PALETTE.leafGreen);
    prop.shape(new SphereGeometry(0.07, 7, 5).scale(1, 0.42, 1), '#5C9A44', {
      x: -0.16,
      y: y + 0.035,
      z: 0.06,
    });
    dish(0.14, 0.05, 0.12, '#C9A85A');
    // Whoever sits at a side has a bowl of rice there, with chopsticks across it.
    for (const turn of [0.35, 2.45, 4.5]) {
      const [x, z] = [Math.cos(turn) * 0.27, Math.sin(turn) * 0.27];
      prop.cylinder('#8FB6C9', 0.032, 0.052, { x, y, z, topRadius: 0.062, sides: 11 });
      const rice = new SphereGeometry(0.054, 9, 5).scale(1, 0.5, 1);
      prop.shape(rice, PALETTE.white, { x, y: y + 0.05, z });
      for (const aside of [-0.012, 0.012])
        prop.shape(
          tube([-0.09, 0, aside], [0.1, 0.006, aside * 0.6], 0.004, 4).rotateY(-turn + 0.7),
          PALETTE.woodDark,
          { x, y: y + 0.075, z },
        );
    }
    for (const [x, z, color] of [
      [-stool, 0, PALETTE.plasticRed],
      [stool, 0.04, PALETTE.plasticBlue],
      [0.02, stool, PALETTE.accentTurquoise],
    ] as const) {
      // Too high to be stepped onto, and from there onto the table.
      prop.solidBox(0.28, 0.36, 0.28, { x, z });
      prop.box(color, 0.28, 0.04, 0.28, { x, y: 0.23, z });
      for (const side of [-1, 1])
        for (const end of [-1, 1])
          prop.box(color, 0.04, 0.23, 0.04, { x: x + side * 0.105, z: z + end * 0.105 });
    }
  });
}
