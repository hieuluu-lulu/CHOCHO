import type { viVisit } from './viVisit';

/** At a friend's: their parents are kind to the player, and nobody's parents but the friend's. */
export const enVisit: typeof viVisit = {
  who: {
    'host-mother': { name: '{child}’s mum', me: 'I', you: 'you' },
    'host-father': { name: '{child}’s dad', me: 'I', you: 'you' },
  },
  lines: {
    'visit-morning': 'Up and about already? Come on in, I have just made a pot of tea!',
    'visit-noon': 'Out in this heat at noon? Come in where it is cool, before you get sunstroke.',
    'visit-afternoon': 'Ah, you are a friend of {child}’s! Come in and make yourself at home.',
    'visit-evening': 'Still out this late? Stay a little, then off you go: your mum is waiting.',
    'visit-tea': 'Have a cup of tea. It is hot, so blow on it first!',
    'visit-sandals': 'You did leave your sandals on the step, did you? I have just mopped in here!',
    'visit-child': 'I have to call {child} three times before dinner. Are you like that too?',
    'visit-dogs':
      'They say you are the fastest in the village, and no dog can catch you. Is it true?',
    'visit-fish': 'I once caught a fish as big as a boat. I did! A pity that it got away.',
    'visit-chess': 'Come and play chess with me some day. I will even give you a rook!',
    'visit-fields': 'A day in the paddies, and oh, my back! You play, I will stretch my legs.',
    'visit-dinner':
      'We are just having dinner. Your mum has yours ready at home, go while it is hot!',
    'visit-asleep': '{child} is asleep, so speak softly. I will send them over later.',
    'visit-table': 'Your mum has dinner waiting for you at home! Eat up, and come back to play.',
    'visit-night': 'They are all asleep here. On tiptoe now, or somebody will wake up…',
    moved:
      'I have a house of my own in the New Lane now! The little house on the compass leads there.',
    'moved-back': 'I live in the house by the village gate again.',
    vacant: 'This house is kept for a friend. Invite one to your room, and somebody will move in!',
  },
  pastime: {
    title: 'Visiting a friend',
    lines: { visit: 'These are {name}’s parents. Fold your arms and say hello nicely!' },
  },
};
