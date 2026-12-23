import type { UiStrings } from './vi';

/** English copy about what there is to do in the village besides teasing dogs. */
export const enPastimes: UiStrings['play']['pastimes'] = {
  ways: { islet: 'over to the islet', village: 'back to the village' },
  about: {
    ferry: {
      title: "Grandpa Lái's ferry",
      lines: {
        leave: 'Off we go. Sit back and look at the river!',
        leak: 'The boat leaks! Take the coconut ladle and bail.',
        flood: 'So much water! Bail faster!',
        help: 'Grandpa Lái lends a hand with the bailing. No harm done!',
        sail: 'The boat glides along in the middle of the river.',
        arrive: 'Almost at the landing.',
      },
      gauge: 'Water in the boat',
    },
    fishing: {
      title: 'Fishing',
      lines: {
        flying: 'Out goes the float…',
        waiting: 'Quiet now. Keep an eye on the float.',
        nibble: 'The float twitches… do not pull yet!',
        bite: 'A bite! Pull now!',
        early: 'Too early, it got a fright and is gone.',
        late: 'A moment too late, and the bait is gone.',
        'caught-ro': 'A climbing perch! Back into the water with it.',
        'caught-chep': 'A golden carp! Back into the water with it.',
        'caught-loc': 'A snakehead as big as your arm! Back into the water with it.',
        'caught-tre': 'A catfish with long whiskers! Back into the water with it.',
        'caught-tom': 'A river prawn! Back into the water with it.',
        'caught-sandal': 'Oh… whose sandal is this?',
      },
      count: 'Caught: {count}',
    },
    kite: {
      title: 'Kite flying',
      lines: {
        run: 'Run, so that the kite takes off!',
        tug: 'The wind drops and so does the kite. Tug the line!',
        climb: 'Here comes the wind. Let out more line.',
        high: 'Look at it up there! Keep it high.',
        done: 'The kite stands still in the sky. Well done!',
      },
      count: '{count} m up',
      gauge: 'Kept up high',
    },
    drum: {
      title: 'School drum',
      lines: {
        steady: 'Boom… boom… Keep a steady beat.',
        hasty: 'Too fast! Slow and steady.',
        done: 'Boom boom boom! Off to class, everybody!',
      },
      count: '{count}/{total} beats',
    },
    planting: {
      title: 'Planting rice',
      lines: {
        start: 'Wade in and plant the seedlings, a handful at a time.',
        row: 'Work your way backwards to keep the rows straight.',
        done: 'The whole plot! Now it only has to ripen.',
      },
      count: '{count}/{total} hills',
      gauge: 'Part of the plot that is planted',
    },
    buffalo: {
      title: 'Buffalo ride',
      lines: {
        sit: 'Hold on. The buffalo goes the way you steer.',
        walk: 'No hurry, up here on its back.',
        tune: 'A breeze, a flute, and nowhere to be.',
      },
    },
  },
};
