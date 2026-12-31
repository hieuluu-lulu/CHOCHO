import { RingGeometry, TorusGeometry } from 'three';
import { Later } from '../../../utils/Works';
import type { PropBuilder } from '../WorldBuilder';
import { sculptBody } from './buddhaBody';
import { sculptHead } from './buddhaHead';
import { addLotusThrone, LOTUS_SEAT } from './petals';

interface At {
  readonly x?: number;
  readonly y: number;
  readonly z: number;
}

/** Radius of the throne, and how much larger than life the statue on it is. */
const THRONE = 0.96;
const SCALE = 1.1;
/** Rings of light round the head, from the middle outwards. */
const LIGHT = [
  [0, 0.27, '#FFFBEA'],
  [0.27, 0.33, '#FFE48A'],
  [0.33, 0.38, '#F7A8B8'],
  [0.38, 0.43, '#FFF4E4'],
  [0.43, 0.48, '#8FD0E6'],
  [0.48, 0.545, '#FFD257'],
] as const;

/**
 * Tượng Phật Thích Ca, as in the pagodas of the south: he sits on a lotus in a robe of gold that
 * leaves the right shoulder bare, the hands in his lap, looking towards -Z, with rings of light
 * behind his head. About 2.4 m with the throne; `y` is where that stands.
 */
export function addBuddha(prop: PropBuilder, { x = 0, y, z }: At): void {
  addLotusThrone(prop, THRONE, { x, y, z });
  const seat = y + THRONE * LOTUS_SEAT;
  for (const [carve, color] of [...sculptBody(), ...sculptHead()])
    prop.shape(new Later(() => carve().scale(SCALE, SCALE, SCALE)), color, { x, y: seat, z });

  const halo = { x, y: seat + 1.34 * SCALE, z: z + 0.36 };
  LIGHT.forEach(([from, to, color], ring) => {
    prop.shape(new RingGeometry(from, to, 40).rotateY(Math.PI), color, {
      ...halo,
      z: halo.z + ring * 0.004,
    });
  });
  prop.shape(new TorusGeometry(0.56, 0.022, 6, 40), '#E9B23A', halo);
}
