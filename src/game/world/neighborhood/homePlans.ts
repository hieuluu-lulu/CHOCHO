import type { HomePlan } from '../Homestead';
import { parentsBeds } from './bedrooms';
import { HOME_COMPOUND } from './compoundPlan';
import type { CompoundOptions } from './compounds';
import { FRIEND_COMPOUNDS } from './friendsLane';
import { fatherIn, homePlacesOf, motherIn, NEIGHBORHOOD_HOME } from './home';
import { mealIn } from './villageLife';

function planOf(id: string, compound: CompoundOptions, places = homePlacesOf(compound)): HomePlan {
  const { way, seat } = fatherIn(compound);
  return {
    id,
    places,
    meal: mealIn(compound),
    family: {
      mother: { id: 'mother', ...motherIn(compound), solid: true },
      beds: parentsBeds(compound),
      homes: [{ id: 'father', door: id, within: { way, place: { id: 'father', ...seat } } }],
    },
  };
}

/**
 * Every house that a player can live in, by their place in the room: the first is the one by the
 * village gate, in which one lives alone, and the others stand along the lane of the friends.
 */
export const HOME_PLANS: readonly HomePlan[] = [
  planOf('home', HOME_COMPOUND, NEIGHBORHOOD_HOME),
  ...FRIEND_COMPOUNDS.map((compound, index) => planOf(`friend-${String(index + 1)}`, compound)),
];
