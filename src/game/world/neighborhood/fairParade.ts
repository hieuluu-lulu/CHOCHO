import type { Procession } from '../../pastimes/fair/lanternWalk';
import { FACING } from './layout';

/** The lane down the middle of the ground, where the procession lines up; see `fairGround.ts`. */
const LANE = -47.2;
/** The way across it, between the second and the third hut of either row. */
const ACROSS = 21;
/** The middle of the dike road, and of the main lane of the hamlet. */
const [ROAD, MAIN] = [6.9, 0] as const;
/** Between banyan and houses there is room for two abreast, and for nobody beside them. */
const TIGHT = 0.5;

/**
 * Rước đèn: from the lane of the fair over the ditch, along the dike road and in through the
 * village gate; up the main lane, round banyan and shrine in the village yard, and all the way back.
 */
export const FAIR_PARADE: Procession = {
  corners: [
    { x: LANE, z: 22.6 },
    { x: LANE, z: ROAD },
    { x: MAIN, z: ROAD },
    { x: MAIN, z: -23.75, room: TIGHT },
    { x: -11.5, z: -23.75, room: TIGHT },
    { x: -11.5, z: -29.65, room: TIGHT },
    { x: -4.5, z: -29.65, room: TIGHT },
    { x: -4.5, z: -23.75, room: TIGHT },
    { x: MAIN, z: -23.75 },
    { x: MAIN, z: ROAD },
    { x: LANE, z: ROAD },
    { x: LANE, z: ACROSS },
  ],
  // The children huddle at the west end of the way across, their elders look on from the east of
  // it, and the drum waits by the gate.
  stands: [
    { x: LANE + 1.8, z: 14.8, yaw: FACING.west },
    { x: -52.4, z: 20.55, yaw: FACING.south },
    { x: -52.85, z: 21.6, yaw: FACING.north },
    { x: -51.5, z: 20.55, yaw: FACING.south - 0.3 },
    { x: -52.05, z: 21.65, yaw: FACING.north + 0.2 },
    { x: -43.9, z: 20.55, yaw: FACING.south },
    { x: -50.6, z: 20.6, yaw: FACING.south + 0.4 },
    { x: -53.4, z: 20.6, yaw: FACING.south - 0.6 },
    { x: -51.25, z: 21.6, yaw: FACING.north - 0.2 },
    { x: -43, z: 20.6, yaw: FACING.south + 0.4 },
    { x: -42.1, z: 20.55, yaw: FACING.south + 0.2 },
    { x: -50.45, z: 21.6, yaw: FACING.north - 0.4 },
  ],
};
