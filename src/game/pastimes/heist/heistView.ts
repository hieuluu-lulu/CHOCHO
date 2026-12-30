import type { HeistPost, HeistState } from '../../../../shared/sandalHeist';
import { DOG_PROFILES, YARD_DOGS } from '../../../data/dogs';
import type { HeistView } from '../../GameplayHud';
import type { PackWatch } from '../../systems/PackWatch';

/** Of a full appetite: the HUD need not be drawn anew for less than that. */
const STEPS = 20;
const NO_MINDS: HeistView['minds'] = [];

/** What the HUD shows of a round: of the dogs only what somebody at that post can see. */
export function heistView(
  { basket, goal }: HeistState,
  post: HeistPost | null,
  appetite: number,
  breath: number,
  pack: Pick<PackWatch, 'mindOf'> | null,
): HeistView {
  const watches = post === 'watches';
  const minds = YARD_DOGS.map((dog) => ({
    name: DOG_PROFILES[dog].displayName,
    mind: pack?.mindOf(dog) ?? 'calm',
  }));
  return {
    ...{ post, basket: basket.length, goal },
    appetite: post === 'lures' ? Math.round(appetite * STEPS) / STEPS : null,
    breath: watches ? Math.ceil(breath) : null,
    minds: watches ? minds : NO_MINDS,
  };
}
