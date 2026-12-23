import type { UiStrings } from './vi';

/** English copy about missions, finds and the journal. Names of people, dogs and the hamlet stay. */
export const enProgress: UiStrings['progress'] = {
  keepsakes: {
    'honeycomb-sandal': {
      name: 'Honeycomb sandal',
      hint: 'Vàng seems to have carried it home to its yard.',
    },
    'spinning-top': {
      name: 'Wooden spinning top',
      hint: 'A hidden corner of the village yard, near the crossroads on the west.',
    },
    marbles: { name: 'Marbles', hint: "In the shop's yard." },
    'clay-pig': {
      name: 'Clay piggy bank',
      hint: 'The yard of the first house on the left behind the village gate.',
    },
    pinwheel: {
      name: 'Pinwheel',
      hint: 'The back garden with the haystack, in the south-west corner.',
    },
    'star-lantern': {
      name: 'Star lantern',
      hint: 'The yard of the big tiled house that looks out on the lotus pond.',
    },
    kite: { name: 'Paper kite', hint: 'The east end of the back lane, where the wind blows.' },
    'dough-rooster': { name: 'Dough rooster', hint: 'Along the lane on the west.' },
    'paper-drum': { name: 'Rattle drum', hint: 'The back garden in the south-east corner.' },
    'bamboo-dragonfly': {
      name: 'Bamboo dragonfly',
      hint: 'By the lotus pond, under the areca palms.',
    },
  },
  places: {
    'village-gate': 'Village gate',
    'tea-stall': 'Tea stall by the gate',
    shop: 'Village shop',
    banyan: 'Banyan tree and well',
    'lotus-pond': 'Lotus pond',
    'big-house': 'Big tiled house',
    'kitchen-garden': 'Kitchen garden',
    'areca-grove': 'Areca grove',
    market: 'Country market',
    'communal-house': 'Communal house yard',
    'football-field': 'Football field by the river',
    'river-landing': 'Ferry landing',
    'bike-repair': "Uncle Bảy's bicycle repairs",
  },
  missions: {
    'first-steps': { title: 'Getting to know the hamlet', hint: 'Try each of the controls.' },
    'story-meet-friends': {
      title: 'School is out!',
      hint: 'Go into the hamlet and meet Tí and Na by the shop.',
    },
    'story-find-page': {
      title: 'The page that flew away',
      hint: "Pick up the page in front of Vàng's gate. If Vàng barks, run for the village gate.",
    },
    'story-return-page': {
      title: 'All the pages again',
      hint: 'Bring the page back to Tí and Na.',
    },
    'story-meet-bac-tu': {
      title: "Uncle Tư's shop",
      hint: 'Say hello to Uncle Tư at the shop counter.',
    },
    'bike-and-sandals': {
      title: 'Bicycle and honeycomb sandals',
      hint: 'Try riding the bicycle and throwing a sandal.',
    },
    'look-around': { title: 'A walk around', hint: 'Visit places in the hamlet.' },
    keepsakes: {
      title: 'Childhood keepsakes',
      hint: 'Pick up the shiny things in yards and gardens.',
    },
    'escape-vang': { title: 'Nowhere to run', hint: 'Tease Vàng, then get away from it.' },
    'follow-muc': {
      title: 'On the trail of Mực',
      hint: 'Follow Mực past all the golden paw prints.',
    },
    'escape-u': {
      title: 'Uproar at the market',
      hint: 'Go to the market in the east, let Ú chase you and get away.',
    },
    'follow-bong': {
      title: 'Once round the football field',
      hint: 'Go to the river in the west and run a whole round after Bông.',
    },
    mischief: {
      title: 'Little rascal',
      hint: 'Ring the bicycle bell at a dog, then throw a sandal to lure Vàng while it chases you.',
    },
    'every-corner': { title: 'Every nook and cranny', hint: 'Discover every place there is.' },
    collector: { title: 'Young collector', hint: 'Find every keepsake.' },
  },
  lessons: {
    walk: {
      desktop: 'Walk a few steps with W A S D.',
      touch: 'Push the stick on the left to walk a few steps.',
    },
    look: {
      desktop: 'Click, then move the mouse to look around.',
      touch: 'Drag on the screen to look around.',
    },
    sprint: {
      desktop: 'Hold Shift and run fast.',
      touch: 'Press the Run button and push the stick.',
    },
    jump: { desktop: 'Press Space to jump.', touch: 'Press the Jump button.' },
    greet: { desktop: 'Press E to wave hello.', touch: 'Press the Wave button to wave hello.' },
    ride: {
      desktop: 'Go up to the bicycle at the village gate, press E to get on and ride a little way.',
      touch: 'Go up to the bicycle at the village gate, press Get on and ride a little way.',
    },
    throw: {
      desktop: 'Press F to throw a sandal.',
      touch: 'Press the Throw button to throw a sandal.',
    },
    ring: {
      desktop: 'Ride up to a dog and press E to ring the bell.',
      touch: 'Ride up to a dog and press the Bell button.',
    },
    lure: {
      desktop: 'While Vàng chases you, press F to throw it a sandal to sniff.',
      touch: 'While Vàng chases you, press Throw to give it a sandal to sniff.',
    },
  },
  outfits: {
    football: 'Number 10 shirt',
    festival: 'Red festival shirt',
    lotus: 'Lotus leaf hat',
    harvest: 'Ripe rice',
    moonlight: 'Moonlit night',
  },
  records: {
    vang: 'Getting away from Vàng',
    muc: 'Keeping up with Mực',
    u: 'Getting away from Ú',
    bong: 'Keeping up with Bông',
  },
  saving: {
    ok: 'Progress is saved in this browser and sent nowhere.',
    recovered: 'The save was partly damaged. The game kept what could still be read.',
    unavailable: 'The browser does not allow saving. Progress is lost when the page is closed.',
    newer: 'The save is from a newer version and is left as it is. This visit is not saved.',
  },
  keepsakeCount: 'Keepsakes: {found} of {total}',
  objectiveLabel: 'Mission',
  count: '{done}/{total}',
  points: '+{points} points',
  news: {
    keepsake: 'Picked up: {name}!',
    keepsakeDetail: 'Keepsake {found}/{total}',
    place: 'Discovered: {name}',
    mission: 'Mission done: {name}',
    outfit: 'New outfit: {name}',
    outfitDetail: 'Open the Journal while paused to change clothes.',
    save: 'About the save',
  },
  journal: {
    open: 'Journal',
    title: 'Xóm Quẹo journal',
    back: 'Back',
    score: 'Total score: {score}',
    missions: 'Missions',
    keepsakes: 'Keepsakes ({found}/{total})',
    places: 'Places ({found}/{total})',
    records: 'Records',
    outfits: 'Outfits',
    state: { locked: 'Locked', active: 'In progress', completed: 'Done' },
    lockedMission: 'Finish the mission before it to unlock this one.',
    notFound: 'Not found yet',
    noRecord: 'None yet',
    record: '{score} points',
    unlockBy: 'Finish “{name}” to unlock',
    erase: 'Erase progress',
  },
  erase: {
    title: 'Erase all progress?',
    body: 'Score, missions, keepsakes, records and outfits will be gone for good.',
    confirm: 'Erase and start over',
    cancel: 'Keep it',
  },
};
