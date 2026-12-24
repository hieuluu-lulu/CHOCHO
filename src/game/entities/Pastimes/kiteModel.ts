import { BufferGeometry, DoubleSide, Float32BufferAttribute, MeshBasicMaterial } from 'three';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { shaded } from '../../world/kit/loft';
import { tube, type Point } from '../../world/kit/shapes';

/** The wind blows the paper out so far behind its frame. */
const BOWED = 0.09;

/**
 * Paper that the sun shines through is bright from either side, and a kite has to be seen against
 * the sky from far away: neither the light nor the haze changes it.
 */
export function createKiteMaterial(): MeshBasicMaterial {
  return new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: false });
}

function paper(triangles: readonly (readonly [Point, Point, Point])[]): BufferGeometry {
  const positions = triangles.flat(2);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  // Never used, but whatever it is merged with has it.
  geometry.setAttribute(
    'uv',
    new Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2),
  );
  geometry.computeVertexNormals();
  return geometry;
}

/** The two halves of a diamond around its spine, `size` of the whole sail and `z` in front of it. */
function halves(size: number, z: number): readonly [BufferGeometry, BufferGeometry] {
  const [top, bottom, middle]: readonly [Point, Point, Point] = [
    [0, 0.16 + 0.46 * size, z],
    [0, 0.16 - 0.76 * size, z],
    [0, 0.16, z + BOWED * size * 0.3],
  ];
  const half = (side: number): BufferGeometry => {
    const tip: Point = [side * 0.52 * size, 0.16, z - BOWED * size];
    return paper([
      [top, tip, middle],
      [middle, tip, bottom],
    ]);
  };
  return [half(-1), half(1)];
}

/** One bow of the tail. */
export function createRibbonGeometry(color: string): BufferGeometry {
  const [left, right]: readonly [Point, Point] = [
    [-0.1, 0.05, 0],
    [0.1, 0.05, 0],
  ];
  const ribbon = paper([
    [left, right, [0, -0.02, 0.02]],
    [
      [-0.07, -0.12, 0],
      [0, -0.02, 0.02],
      [0.07, -0.12, 0],
    ],
  ]);
  return mergeColoredParts([{ geometry: ribbon, color }]);
}

/** The kite lies in its own XY plane, nose up, and is flown with its face, +Z, down the line. */
export function createKiteGeometry(cloth: string, trim: string, tail = 0): BufferGeometry {
  const [left, right] = halves(1, 0);
  const [innerLeft, innerRight] = halves(0.5, 0.035);
  // One half is turned away from the sun.
  const turnedAway = (geometry: BufferGeometry): BufferGeometry => shaded(geometry, () => 0.72);
  const bows = Array.from({ length: tail }, (_, index) => {
    const along = 0.75 + index * 0.27;
    return mergeColoredParts([
      {
        geometry: createRibbonGeometry(index % 2 === 0 ? trim : cloth),
        color: '#FFFFFF',
        x: Math.sin(index * 0.8) * 0.05 * index,
        y: -along,
        z: -along * 0.35,
      },
    ]);
  });
  return mergeColoredParts([
    { geometry: left, color: cloth },
    { geometry: turnedAway(right), color: cloth },
    { geometry: innerLeft, color: trim },
    { geometry: turnedAway(innerRight), color: trim },
    { geometry: tube([0, 0.62, -0.01], [0, -0.6, -0.01], 0.014, 4), color: PALETTE.bambooOld },
    ...bows.map((geometry) => ({ geometry, color: '#FFFFFF' })),
  ]);
}
