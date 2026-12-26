import { CylinderGeometry, ExtrudeGeometry, Shape, TorusGeometry } from 'three';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { faceted, tube, turned } from '../../world/kit/shapes';
import { TINT, box, part } from './decorParts';

/**
 * What hangs from the ridge on a string, down from y = 0, well over everybody's head. Whatever of
 * it is flat looks along X: that is across the room, to whoever comes in from the yard.
 */
const STRING = '#6B4A2E';

/** Chuông gió: tubes of different lengths around a clapper, under a wooden disc. */
export function windChimeParts(): ColoredPart[] {
  const disc = -0.62;
  const tubes = [0, 1, 2, 3, 4].flatMap((each) => {
    const angle = (each / 5) * Math.PI * 2;
    const [x, z, long] = [Math.cos(angle) * 0.08, Math.sin(angle) * 0.08, 0.2 + each * 0.035];
    return [
      part(tube([x, disc, z], [x, disc - 0.06, z], 0.003, 3), STRING),
      part(new CylinderGeometry(0.014, 0.014, long, 6), TINT.steel, x, disc - 0.06 - long / 2, z),
    ];
  });
  return [
    part(tube([0, 0, 0], [0, disc, 0], 0.006, 4), STRING),
    part(new CylinderGeometry(0.11, 0.11, 0.02, 10), TINT.wood, 0, disc, 0),
    ...tubes,
    part(tube([0, disc, 0], [0, disc - 0.4, 0], 0.003, 3), STRING),
    part(new CylinderGeometry(0.03, 0.03, 0.012, 8), TINT.dark, 0, disc - 0.2, 0),
    box(TINT.bright, [0.004, 0.12, 0.07], 0, disc - 0.46, 0),
  ];
}

/** A five-pointed star, so far out to its points and in between them, and so thick. */
function star(outer: number, inner: number, thick: number): ExtrudeGeometry {
  const shape = new Shape();
  for (let corner = 0; corner < 10; corner += 1) {
    const angle = (corner / 10) * Math.PI * 2 + Math.PI / 2;
    const radius = corner % 2 === 0 ? outer : inner;
    const [x, y] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    if (corner === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const solid = new ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
  return solid.translate(0, 0, -thick / 2).rotateY(Math.PI / 2);
}

/** Đèn ông sao: the star lantern of the mid-autumn night, red and yellow in a gilt hoop. */
export function starLanternParts(): ColoredPart[] {
  const middle = -0.72;
  return [
    part(tube([0, 0, 0], [0, middle + 0.3, 0], 0.006, 4), STRING),
    part(new TorusGeometry(0.3, 0.012, 5, 24).rotateY(Math.PI / 2), TINT.gold, 0, middle, 0),
    part(star(0.28, 0.115, 0.07), TINT.bright, 0, middle, 0),
    part(star(0.16, 0.065, 0.09), TINT.yellow, 0, middle, 0),
    part(tube([0, middle - 0.3, 0], [0, middle - 0.4, 0], 0.004, 3), TINT.gold),
    part(new CylinderGeometry(0.006, 0.035, 0.13, 6), TINT.bright, 0, middle - 0.46, 0),
  ];
}

/** Đèn lồng: a round lantern of red silk over ribs, with caps of dark wood and a tassel. */
export function silkLanternParts(): ColoredPart[] {
  const [top, tall] = [-0.47, 0.4];
  const silk = turned(
    [
      [0.06, 0],
      [0.15, 0.06],
      [0.2, 0.17],
      [0.2, 0.23],
      [0.15, 0.34],
      [0.06, tall],
    ],
    10,
  );
  const foot = top - tall;
  return [
    part(tube([0, 0, 0], [0, top, 0], 0.006, 4), STRING),
    part(new CylinderGeometry(0.065, 0.065, 0.04, 10), TINT.dark, 0, top, 0),
    part(faceted(silk), '#D2362E', 0, foot, 0),
    part(new CylinderGeometry(0.203, 0.203, 0.014, 10), TINT.gold, 0, foot + tall / 2, 0),
    part(new CylinderGeometry(0.065, 0.065, 0.04, 10), TINT.dark, 0, foot, 0),
    part(tube([0, foot, 0], [0, foot - 0.09, 0], 0.004, 3), TINT.gold),
    part(new CylinderGeometry(0.008, 0.04, 0.16, 7), TINT.bright, 0, foot - 0.17, 0),
  ];
}
