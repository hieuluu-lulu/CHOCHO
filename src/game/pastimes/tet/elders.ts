import { FOLK_CONFIG, type FolkTask } from '../../../data/folk';
import { EXCHANGE_CONFIG } from '../../../data/work';
import { wrapAngle } from '../../entities/Fauna/AnimalBody';
import type { Folk } from '../../entities/Folk/Folk';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import type { SeatPlace } from '../Seat';
import type { Elder } from './NewYearWish';

/** Whoever does this has a hand and a moment to spare for somebody who wishes them well. */
const AT_EASE: readonly FolkTask[] = [
  ...(['stroll', 'chat', 'sweep', 'sit', 'weave', 'lounge'] as const),
  ...(['reap', 'pick', 'cook', 'serve'] as const),
];
/** Round about somebody: first where one stands already, then farther and farther from there. */
const TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.5, -1.5] as const;
/** Somebody on a stool does not turn round: one comes from the front, or from the side. */
const BESIDE = 1.7;

/** The old people among the crowd; nobody disturbs a monk, or anybody who prays. */
export const eldersAmong = (folk: readonly Folk[]): readonly Folk[] =>
  folk.filter(
    ({ placement: { old, task, robe } }) =>
      old === true && robe === undefined && AT_EASE.includes(task),
  );

/** Where one stands to bow to somebody: at arm's length, in nobody's way and on no table. */
export function placeBefore(
  world: CollisionWorld,
  { x, z, yaw, seated }: Elder,
  from: { readonly x: number; readonly z: number },
  floorAt: (x: number, z: number) => number,
): SeatPlace {
  const { apart } = EXCHANGE_CONFIG;
  const { radius, height } = FOLK_CONFIG;
  const towards = Math.atan2(from.x - x, from.z - z);
  for (const turn of TURNS) {
    const angle = towards + turn;
    if (seated && Math.abs(wrapAngle(angle - yaw - Math.PI)) > BESIDE) continue;
    const spot = { x: x + Math.sin(angle) * apart, z: z + Math.cos(angle) * apart };
    const floor = floorAt(spot.x, spot.z);
    if (world.isCircleFree(spot.x, spot.z, radius, floor + 0.2, floor + height))
      return { ...spot, yaw: angle, floor, height: 0, standing: true };
  }
  // Wherever they are now there is room for them.
  const floor = floorAt(from.x, from.z);
  return { x: from.x, z: from.z, yaw: towards, floor, height: 0, standing: true };
}
