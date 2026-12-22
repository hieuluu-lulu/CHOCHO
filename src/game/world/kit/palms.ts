import { OctahedronGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { centroid, Facets } from './facets';
import { faceted, tube, turned, type Point } from './shapes';

const TRUNK_RADIUS = 0.1;
const TRUNK_TOP_RADIUS = 0.075;
const SOLID_RADIUS = 0.14;
/** The crown shaft and the spear of the newest frond, above the trunk. */
const CROWN = 1.5;
const SHAFT = 0.8;
/** Shorter palms would hang their fronds within reach. */
const MIN_HEIGHT = 4.5;
const FRONDS = 8;
/** Ring scars, as fractions of the trunk's height. */
const RINGS = [0.24, 0.5, 0.76];
/** Stations along a frond: how far out, half its width, and how far its leaflets hang. */
const FROND_SHAPE: readonly (readonly [along: number, halfWidth: number, sag: number])[] = [
  [0, 0.1, 0.03],
  [0.3, 0.4, 0.2],
  [0.65, 0.34, 0.24],
];

/**
 * Cây cau: an areca palm, a slim ringed trunk under a tuft of arching fronds with a bunch of nuts
 * below the crown. `height` is that of the whole palm, at least 4.5 m. The trunk blocks the way;
 * the fronds stay far overhead.
 */
export function addArecaPalm(
  world: WorldBuilder,
  { height = 6.5, ...origin }: Offset & { readonly height?: number },
): void {
  const trunk = Math.max(height, MIN_HEIGHT) - CROWN;
  world.place(origin, (prop) => {
    prop.solidCylinder(SOLID_RADIUS, trunk);
    prop.shape(
      tube([0, 0, 0], [0, trunk, 0], TRUNK_RADIUS, 6, TRUNK_TOP_RADIUS),
      PALETTE.arecaTrunk,
    );
    for (const part of RINGS) {
      const y = trunk * part;
      const radius = TRUNK_RADIUS + (TRUNK_TOP_RADIUS - TRUNK_RADIUS) * part + 0.012;
      prop.shape(tube([0, y, 0], [0, y + 0.07, 0], radius, 5), PALETTE.bark);
    }

    const shaft = turned(
      [
        [0.08, 0],
        [0.125, 0.12],
        [0.1, 0.5],
        [0.045, SHAFT],
      ],
      6,
    );
    prop.shape(faceted(shaft), PALETTE.banana, { y: trunk });
    // The newest frond still stands as a closed spear.
    const spear = tube([0, trunk + SHAFT - 0.05, 0], [0.05, trunk + CROWN, 0.03], 0.035, 3, 0.006);
    prop.shape(spear, PALETTE.leafLight);

    for (let index = 0; index < FRONDS; index += 1) addFrond(prop, index, trunk + SHAFT);
    for (const side of [-1, 1]) {
      const nuts = new OctahedronGeometry(0.13, 0).scale(1, 1.25, 1);
      prop.shape(nuts, PALETTE.arecaNut, { x: 0.13 * side, y: trunk - 0.16, z: 0.1 });
    }
  });
}

/**
 * One frond, springing from the top of the crown shaft: a ridge that rises and then droops, with
 * the leaflets hanging from it as two planes. Closed underneath, so it shows from below as well.
 */
function addFrond(prop: PropBuilder, index: number, base: number): void {
  const low = index % 2;
  const angle = (index / FRONDS) * Math.PI * 2 + low * 0.18;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const length = 2 + (index % 3) * 0.18;
  const rise = 1.25 - low * 0.55;
  const droop = rise + 0.75 + low * 0.15;
  /** A point `along` the frond (0 to 1), `side` meters to its left or right, `below` its ridge. */
  const at = (along: number, side = 0, below = 0): Point => {
    const out = 0.04 + length * along * (1 - 0.12 * along);
    const y = base + rise * along - droop * along * along - below;
    return [cos * out - sin * side, y, sin * out + cos * side];
  };

  const sections = FROND_SHAPE.map(([along, halfWidth, sag]): [Point, Point, Point] => [
    at(along, -halfWidth, sag),
    at(along),
    at(along, halfWidth, sag),
  ]);
  const tip = at(1);
  const frond = new Facets();
  sections.forEach((section, step) => {
    const next = sections[step + 1];
    // Both leaflet planes and the underside that closes the wedge; the last stretch runs to a point.
    if (next) frond.band(section, next, centroid([...section, ...next]));
    else frond.fan(tip, section, centroid([...section, tip]));
    if (step === 0) frond.triangle(...section, centroid(next ?? [tip]));
  });
  prop.shape(frond.build(), low === 1 ? PALETTE.leafGreen : PALETTE.palmLeaf);
}
