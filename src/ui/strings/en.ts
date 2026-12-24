import { enMenu } from './enMenu';
import { enProgress } from './enProgress';
import { enStory } from './enStory';
import type { UiStrings } from './vi';

/**
 * English UI copy, in the shape of the Vietnamese one. The game is set in a Vietnamese village:
 * the names of people, dogs and the hamlet stay as they are, and so does the title.
 */
export const en: UiStrings = {
  gameTitle: 'CHỌC CHÓ',
  gameSubtitle: 'THE GREAT CHASE',
  canvasLabel: 'The 3D view of the game',
  loading: {
    booting: 'Starting up…',
    assets: 'Clearing the way into the hamlet…',
  },
  paused: {
    title: 'Paused',
    resume: 'Continue',
    respawn: 'Back to the safe spot',
    controls: 'Controls',
  },
  hud: {
    pause: 'Pause',
    joystick: 'Movement stick',
    jump: 'Jump',
    sprint: 'Run',
    interact: 'Wave',
    bell: 'Bell',
    dismount: 'Get off',
    throw: 'Throw',
    throwCount: 'Throw a sandal, {count} left',
    interactKey: 'E',
    throwKey: 'F',
    dismountKey: 'Space',
    interactShort: {
      tease: 'Tease',
      read: 'Read',
      close: 'Close',
      mount: 'Get on',
      ring: 'Bell',
      talk: 'Talk',
      run: 'Start',
      bell: 'Bell',
    },
    kit: { throw: 'Throw sandal', sandals: '×{count}', dismount: 'Get off', bell: 'Bell' },
    compass: {
      north: 'N',
      meters: '{distance} m',
      target: 'Compass: the goal is {way}, {distance} meters away',
      none: 'Compass',
      ways: {
        ahead: 'ahead',
        aheadLeft: 'ahead on the left',
        left: 'to the left',
        behindLeft: 'behind on the left',
        behind: 'behind',
        behindRight: 'behind on the right',
        right: 'to the right',
        aheadRight: 'ahead on the right',
      },
    },
    desktopHint: [
      [['Click'], 'turn the camera'],
      [['W', 'A', 'S', 'D'], 'move'],
      [['Esc'], 'pause'],
    ],
  },
  controls: {
    desktop: [
      [['W', 'A', 'S', 'D'], 'Move'],
      [['Mouse'], 'Turn the camera'],
      [['Shift'], 'Run'],
      [['Space'], 'Jump; on the bicycle, get off'],
      [
        ['E'],
        'Talk, tease a dog, read the board, start a run, get on the bicycle, ring its bell, wave',
      ],
      [['F'], 'Throw a sandal'],
      [['Q'], 'Skip a talk'],
      [['R'], 'Back to the safe spot'],
      [['Esc'], 'Pause'],
    ],
    touch: [
      [['Left stick'], 'Move'],
      [['Drag the screen'], 'Turn the camera'],
      [['Run'], 'Running on or off'],
      [['Jump'], 'Jump; on the bicycle, get off'],
      [
        ['Wave'],
        'Talk, tease a dog, read the board, start a run, get on the bicycle, ring its bell, wave',
      ],
      [['Throw'], 'Throw a sandal'],
    ],
  },
  play: {
    scoreLabel: 'Score: {score}',
    prompt: {
      tease: 'Tease {name}',
      read: 'Read the notice board',
      close: 'Close the notice board',
      mount: 'Get on the bicycle',
      ring: 'Ring the bell at {name}',
      talk: 'Talk to {name}',
      run: 'Set off: {name}',
      bell: 'Ring the bell!',
    },
    keep: 'Keep it in the journal',
    warning: {
      title: '{name} is growling…',
      hint: 'Back away, or it will chase you!',
      teasedHint: 'It is about to chase you. Run!',
    },
    escape: {
      title: '{name} is after you! Run!',
      hint: 'Out through the village gate, up onto something high, or out of its sight.',
    },
    pursuit: {
      title: 'After {name}!',
      hint: 'Run through the golden paw prints in order.',
      markers: 'Paw print {collected}/{total}',
    },
    runs: {
      'shortcut-run': {
        title: 'Run the shortcuts!',
        hint: 'Run through the golden flags in order.',
        markers: 'Flag {collected}/{total}',
      },
      'bell-ride': {
        title: 'Try out the bell!',
        hint: 'Ride up to each golden bell and ring yours.',
        markers: 'Bell {collected}/{total}',
      },
    },
    secondsLeft: '{seconds} seconds left',
    results: {
      'escaped-tired': { title: 'Got away!', detail: '{name} is out of breath and goes home.' },
      'escaped-lost': { title: 'Shaken off!', detail: '{name} cannot find you anywhere.' },
      'escaped-outran': {
        title: 'Too fast!',
        detail: '{name} will not chase any further from home.',
      },
      'escaped-safe': { title: 'Safe!', detail: '{name} does not chase past the village gate.' },
      'escaped-distracted': {
        title: 'Saved by a flying sandal!',
        detail: '{name} is so busy sniffing the sandal that it forgot the chase.',
      },
      caught: { title: '{name} got you!', detail: 'It only meant to scare. Run faster next time!' },
      'pursuit-complete': {
        title: 'Kept up with {name}!',
        detail: 'You ran the whole trail of paw prints.',
      },
      'pursuit-timeout': {
        title: 'Out of time!',
        detail: '{name} is too quick. Try again in a while!',
      },
      'pursuit-left': {
        title: 'Gave up half way',
        detail: 'You left the village, so {name} stopped playing.',
      },
      'run-complete': {
        title: 'Made it!',
        detail: '{name}: past every mark, with time to spare.',
      },
      'run-timeout': {
        title: 'Out of time!',
        detail: 'Go back to the pennants for another try.',
      },
      forfeit: { title: 'Back to the safe spot', detail: 'No points this time.' },
    },
    points: '+{points} points',
    newRecord: 'New record: {score} points!',
    noRecord: '{score} points. Your record is still {best}.',
    notices: {
      'village-board': {
        title: 'Xóm Quẹo notice board',
        lines: [
          'The dogs of the hamlet only scare. They never bite anybody.',
          'Go up to a dog and press interact to tease it.',
          'When one chases you, run out of the village gate, climb up high or get out of its sight.',
          'When Mực runs away, follow the golden paw prints before the time is up.',
          'Throw a sandal on the ground near a dog to tease it. It lands beside the dog, never on it.',
          'A sandal thrown while Vàng chases you makes it stop and sniff. Mực just runs off with it!',
          'A bicycle stands at the gate: get on and ring the bell at a dog. Dogs love chasing bicycles!',
          'Where you see pennants on a post, stand by it and press interact to run against the clock.',
          'Playing the same game again earns points only when you beat your record.',
        ],
      },
      postcard: {
        title: 'Xóm Quẹo, a summer evening',
        lines: [
          'To the young friend of the hamlet,',
          'The list has all its pages, everybody laughed, and the dogs are fast asleep.',
          'What is fun in our hamlet? That you came to play. Come over again tomorrow!',
        ],
        signed: 'Uncle Tư, Tí and Na',
      },
    },
  },
  progress: enProgress,
  story: enStory,
  menu: enMenu,
  recovering: {
    title: 'Restoring the graphics…',
    body: 'The browser lost its connection to the graphics card. If this takes too long, reload the page.',
  },
  error: {
    title: 'Oh, something went wrong!',
    webgl:
      'This browser has no WebGL 2. Update the browser or switch on hardware acceleration, then try again.',
    asset: 'The game data could not be loaded. Check your connection and try again.',
    unexpected: 'Something unexpected went wrong.',
    detail: 'Details',
  },
  retry: 'Try again',
  reload: 'Reload the page',
};
