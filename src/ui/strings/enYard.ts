import type { YardStrings } from './viYard';

/** What the panel of a back yard says, and what is in the cage that somebody carries. */
export const enYard: YardStrings = {
  title: 'Your back yard',
  hosted: '{name}’s back yard',
  kinds: { chicken: 'Chickens', duck: 'Ducks', pig: 'Pigs' },
  count: '{count}/{room}',
  hungry: 'Hungry',
  fed: 'Fed',
  none: 'None yet',
  nights: 'Grown in {nights}',
  grown: 'All grown',
  clean: 'Pigs all clean',
  brood: '{eggs} under the hen, {nights} to go',
  tired: 'How tired the pig is',
  spoken: {
    some: '{kind}: {count}, with room for {room}.',
    none: '{kind}: none yet, with room for {room}.',
    hungry: 'They are hungry.',
    fed: 'They have been fed.',
    eggs: 'Eggs in the nest: {eggs}.',
    nights: 'Nights until the next one is grown: {nights}.',
    grown: 'All of them are grown.',
  },
  cage: {
    young: 'In the cage: {count} young {name}',
    grown: 'In the cage: {count} grown {name}',
    names: { chicken: 'chickens', duck: 'ducks', pig: 'pigs' },
  },
};
