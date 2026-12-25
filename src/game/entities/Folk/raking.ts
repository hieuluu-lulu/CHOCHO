import { BoxGeometry, Quaternion, Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { tube } from '../../world/kit/shapes';

/**
 * How far forwards the forearm points while somebody rakes, in radians from straight down; it
 * keeps that however far the arm reaches, so that the board stays on the ground. The pose `rake`
 * and the tool go together.
 */
export const RAKE_LEVEL = 0.95;

/** The handle lies a little flatter than the forearm, and leans in front of the body. */
const DOWN = new Vector3(-0.16, -Math.cos(0.17), -Math.sin(0.17)).normalize();
/** From the right hand down to the board, and up to the end of the handle. */
const [TO_GROUND, ABOVE] = [0.9, 0.5];
const BOARD = { width: 0.62, height: 0.17, thick: 0.03 } as const;

/** Where a stroke is: 0 with the arms stretched out, 1 with the board drawn up to the feet. */
export function pullOf(clock: number): number {
  const at = (clock * 0.42) % 1;
  // Drawn in slowly against the weight of the salt, and out again quickly.
  const share = at < 0.64 ? at / 0.64 : 1 - (at - 0.64) / 0.36;
  return share * share * (3 - 2 * share);
}

/** Bàn cào muối: a wide board on a long handle of bamboo. The right hand is at the origin. */
export function createSaltRake(): ColoredPart[] {
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), DOWN);
  return [
    { geometry: tube([0, ABOVE, 0], [0, -TO_GROUND, 0], 0.016, 6), color: PALETTE.bamboo },
    {
      geometry: new BoxGeometry(BOARD.width, BOARD.height, BOARD.thick)
        // Upright on the ground, though its handle comes down at a slant.
        .rotateX(0.55)
        .translate(0, -TO_GROUND, 0),
      color: PALETTE.woodDark,
    },
  ].map(({ geometry, color }) => ({ geometry: geometry.applyQuaternion(turn), color }));
}
