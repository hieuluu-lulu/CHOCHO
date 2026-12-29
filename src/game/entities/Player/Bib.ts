import {
  BackSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  TorusGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import type { MatchSide } from '../../../../shared/footballMatch';
import { TEAM_COLORS } from '../../../data/football';
import { PLAYER_COLORS } from '../../../data/playerColors';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { BODY_ORDER, CONTOUR_ORDER, createContour } from '../celShading';
import { TORSO_DEPTH } from '../Figure/figureModel';
import { turned } from '../Figure/figureShapes';
import { SHOULDER_HEIGHT, SHOULDER_X } from './playerRig';
import { createShirtNumber } from './shirtNumber';

const EDGE = '#FFF4DE';
/** The number lies this much farther out than on the shirt. */
const OVER = 0.018;
const CONTOUR = 0.011;

/** A vest without sleeves, loose over the shirt, with a pale hem and pale edges at the arms. */
export function vestParts(side: MatchSide): ColoredPart[] {
  const color = TEAM_COLORS[side];
  const flat = (geometry: BufferGeometry): BufferGeometry => geometry.scale(1, 1, TORSO_DEPTH);
  return [
    {
      geometry: flat(
        turned(
          [
            [0.247, 0.066],
            [0.249, 0.12],
            [0.234, 0.24],
            [0.205, 0.33],
            [0.152, 0.394],
            [0.108, 0.412],
          ],
          24,
        ),
      ),
      color,
    },
    {
      geometry: flat(
        turned(
          [
            [0.246, 0.058],
            [0.256, 0.068],
            [0.255, 0.09],
            [0.247, 0.098],
          ],
          24,
        ),
      ),
      color: EDGE,
    },
    ...[-1, 1].map((way) => ({
      geometry: new TorusGeometry(0.093, 0.0115, 6, 18).rotateY(Math.PI / 2).rotateZ(way * 0.34),
      color: EDGE,
      x: way * (SHOULDER_X - 0.022),
      y: SHOULDER_HEIGHT - 0.018,
    })),
  ];
}

/**
 * What tells the two teams of a match apart: a vest in red or blue over whatever somebody wears,
 * with their number on it if they have one. Hang it on the upper body of a figure. `cloth` is the
 * shaded material of whoever wears it; it stays theirs.
 */
export class Bib {
  readonly object = new Group();
  readonly #vest: Mesh;
  readonly #contour: Mesh<BufferGeometry, MeshBasicMaterial>;
  #side: MatchSide | null = null;
  #number: number | null = null;

  constructor(cloth: Material) {
    this.#vest = new Mesh(undefined, cloth);
    this.#vest.name = 'bib-vest';
    this.#vest.castShadow = true;
    this.#vest.renderOrder = BODY_ORDER;
    this.#contour = new Mesh(
      undefined,
      new MeshBasicMaterial({ color: PLAYER_COLORS.contour, side: BackSide, depthWrite: false }),
    );
    this.#contour.name = 'bib-contour';
    this.#contour.renderOrder = CONTOUR_ORDER;
    this.object.name = 'bib';
    this.object.visible = false;
    this.object.add(this.#contour, this.#vest);
  }

  get side(): MatchSide | null {
    return this.#side;
  }

  /** Puts on the vest of one side, or takes it off for null. */
  wear(side: MatchSide | null, number: number | null = null): void {
    if (side === this.#side && (side === null || number === this.#number)) return;
    this.#side = side;
    this.#number = number;
    this.object.visible = side !== null;
    if (side === null) return;
    this.#shed();
    const vest = mergeColoredParts(vestParts(side));
    this.#contour.geometry = createContour(vest, CONTOUR);
    this.#vest.geometry = vest;
    if (number === null) return;
    const digits = new Mesh(createShirtNumber(number, EDGE), this.#vest.material);
    digits.name = 'bib-number';
    digits.position.z = OVER;
    digits.renderOrder = BODY_ORDER;
    this.#vest.add(digits);
  }

  /** From afar the outline is thinner than a pixel, and a shadow falls where none are drawn. */
  setDetail(outline: boolean, shadow: boolean): void {
    this.#contour.visible = outline;
    this.#vest.castShadow = shadow;
  }

  dispose(): void {
    this.#shed();
    this.#contour.material.dispose();
  }

  #shed(): void {
    for (const digits of [...this.#vest.children]) {
      if (digits instanceof Mesh) (digits.geometry as BufferGeometry).dispose();
      digits.removeFromParent();
    }
    this.#vest.geometry.dispose();
    this.#contour.geometry.dispose();
  }
}
