import { BoxGeometry, ConeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { UvRect } from '../../assets/signAtlas';
import type { Offset, Placer, PropBuilder } from '../WorldBuilder';
import { BARRIER_HEIGHT } from './walls';

/** Side of the square gate pillars. */
export const GATE_PILLAR = 0.44;
const LEAF_HEIGHT = 2.15;
const MID_RAIL = 0.95;
/** How far an open leaf swings into the yard, in radians. */
const OPEN_ANGLE = 1.75;

export interface GateOptions extends Offset {
  /** Clear width between the pillars. */
  readonly width: number;
  readonly state: 'open' | 'closed';
  /** Paint of the ironwork. */
  readonly paint: string;
  /** Plaster of the pillars. */
  readonly wall: string;
  readonly style: 'spears' | 'sunburst';
  /** House number, shown on the right-hand pillar. */
  readonly plate?: UvRect | undefined;
  /** Warning sign, shown on the left-hand pillar. */
  readonly warning?: UvRect | undefined;
}

/**
 * Double iron gate between two plastered pillars. The gate line runs along X through the origin;
 * the yard is towards +Z, the street towards -Z, and open leaves swing into the yard.
 */
export function addGate(
  scope: Placer,
  { width, state, paint, wall, style, plate, warning, ...origin }: GateOptions,
): void {
  scope.place(origin, (prop) => {
    for (const side of [-1, 1]) {
      const x = side * (width / 2 + GATE_PILLAR / 2);
      prop.solidBox(GATE_PILLAR, 2.5, GATE_PILLAR, { x });
      prop.box(PALETTE.white, GATE_PILLAR, 0.3, GATE_PILLAR, { x }, 'brick');
      prop.box(wall, GATE_PILLAR - 0.04, 2.1, GATE_PILLAR - 0.04, { x, y: 0.3 }, 'plaster');
      prop.box(
        PALETTE.stone,
        GATE_PILLAR + 0.08,
        0.09,
        GATE_PILLAR + 0.08,
        { x, y: 2.4 },
        'plaster',
      );
      prop.shape(new ConeGeometry(0.2, 0.16, 4).rotateY(Math.PI / 4), PALETTE.stone, {
        x,
        y: 2.57,
      });
      prop.shape(new SphereGeometry(0.1, 10, 8), PALETTE.wallWhite, { x, y: 2.72 });
    }
    const pillarX = width / 2 + GATE_PILLAR / 2;
    const face = -GATE_PILLAR / 2 - 0.012;
    if (plate) prop.sign(plate, 0.3, 0.22, { x: pillarX, y: 1.62, z: face });
    if (warning) prop.sign(warning, 0.36, 0.26, { x: -pillarX, y: 1.5, z: face });

    const closed = state === 'closed';
    const leaf = (hinged: PropBuilder): void => {
      hinged.solidBox(width / 2, BARRIER_HEIGHT, 0.08, { x: width / 4 });
      hinged.asTrim((iron) => {
        addLeaf(iron, width / 2, paint, style);
      });
    };
    prop.place({ x: -width / 2, yaw: closed ? 0 : -OPEN_ANGLE }, leaf);
    prop.place({ x: width / 2, yaw: closed ? Math.PI : Math.PI + OPEN_ANGLE }, leaf);
  });
}

/** One leaf, hinged at the origin and reaching towards +X. */
function addLeaf(
  prop: PropBuilder,
  width: number,
  paint: string,
  style: GateOptions['style'],
): void {
  for (const x of [0.025, width - 0.025]) prop.box(paint, 0.05, LEAF_HEIGHT, 0.05, { x });
  for (const y of [0.06, MID_RAIL, LEAF_HEIGHT - 0.05]) {
    prop.box(paint, width, 0.05, 0.05, { x: width / 2, y });
  }
  // Sheet-metal lower panel with a raised lozenge.
  prop.box(PALETTE.gateCharcoal, width - 0.1, MID_RAIL - 0.12, 0.018, { x: width / 2, y: 0.11 });
  const lozenge = new BoxGeometry(0.3, 0.3, 0.03).rotateZ(Math.PI / 4);
  prop.shape(lozenge, paint, { x: width / 2, y: 0.52 });

  if (style === 'spears') {
    const bars = Math.max(Math.round(width / 0.14), 2);
    for (let i = 1; i < bars; i += 1) {
      const x = (i / bars) * width;
      const length = LEAF_HEIGHT - MID_RAIL + 0.1;
      const bar = new CylinderGeometry(0.018, 0.018, length, 4, 1, true);
      prop.shape(bar, paint, { x, y: MID_RAIL + length / 2 });
      prop.shape(new ConeGeometry(0.036, 0.11, 4, 1, true), paint, { x, y: LEAF_HEIGHT + 0.155 });
    }
    return;
  }
  // Rays fanning out from where the two leaves meet; together they make a rising sun.
  const hubY = MID_RAIL + 0.03;
  const top = LEAF_HEIGHT - 0.05 - hubY;
  for (let ray = 0; ray < 7; ray += 1) {
    const angle = Math.PI * (0.53 + ray * 0.072);
    const length = Math.min((width - 0.05) / -Math.cos(angle), top / Math.sin(angle));
    const bar = new BoxGeometry(length, 0.026, 0.026).rotateZ(angle);
    prop.shape(bar, paint, {
      x: width + (Math.cos(angle) * length) / 2,
      y: hubY + (Math.sin(angle) * length) / 2,
    });
  }
  const arc = new TorusGeometry(0.3, 0.015, 4, 8, Math.PI / 2).rotateZ(Math.PI / 2);
  prop.shape(arc, paint, { x: width, y: hubY });
}
