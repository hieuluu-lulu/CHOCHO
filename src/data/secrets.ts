/**
 * The hidden missions: old games of the village, found out by doing them. The journal has a riddle
 * for each, and nothing else tells of them. The ids are written into saves: never rename one, and
 * only ever add to the end. Where each is done is area data, what it is called is in the UI strings.
 */

/** What the player is seen doing. All but the first three last for as long as they do it. */
export type SecretDeed =
  /** They wave, ring the bell of their bicycle, or jump off the ground. */
  | 'wave'
  | 'bell'
  | 'hop'
  /** They stand still on their own feet. */
  | 'still'
  /** They ride, and get along; or they come down faster than anybody pedals. */
  | 'ride'
  | 'rush'
  /** They walk about without a sandal on. */
  | 'barefoot'
  | 'swim'
  /** They hang in a swim ring, out in the water. */
  | 'float'
  /** They have a basket of tea on their back, or flowers in their hand. */
  | 'basket'
  | 'flowers'
  /** Two sit on one bicycle, and they are one of them. */
  | 'double'
  /** They sit in one of the boats of the river, or on the ferry. */
  | 'boat';

/** Where hidden missions are done, for those that are not done anywhere. */
export const SECRET_SPOTS = [
  'bird-hut',
  'lighthouse',
  'tea-hill',
  'beach',
  'bamboo-bridge',
  'communal-yard',
  'open-sea',
  'plank-bridge',
  'field-shrine',
  'salt-pans',
  'islet-landing',
] as const;
export type SecretSpot = (typeof SECRET_SPOTS)[number];

export interface SecretDefinition {
  readonly id: string;
  readonly deed: SecretDeed;
  readonly at?: SecretSpot;
  /** For what lasts: so many seconds on end. */
  readonly hold?: number;
  /** For what is over at once: so often, each soon after the one before. */
  readonly times?: number;
  /** A friend has to do the same, this close by, in meters. */
  readonly together?: number;
  /** It is done to everybody in the village whom one can talk to, and not just anywhere. */
  readonly everybody?: true;
}

export const SECRETS = [
  { id: 'egret-hush', deed: 'still', at: 'bird-hut', hold: 8 },
  { id: 'lighthouse-wave', deed: 'wave', at: 'lighthouse' },
  { id: 'tea-rush', deed: 'rush', at: 'tea-hill', hold: 0.4 },
  { id: 'bare-sand', deed: 'barefoot', at: 'beach', hold: 4 },
  { id: 'greet-all', deed: 'wave', everybody: true },
  { id: 'bridge-bell', deed: 'bell', at: 'bamboo-bridge' },
  { id: 'five-hops', deed: 'hop', at: 'communal-yard', times: 5 },
  { id: 'far-swim', deed: 'swim', at: 'open-sea', hold: 1 },
  { id: 'tea-basket', deed: 'basket', at: 'plank-bridge', hold: 0.5 },
  { id: 'shrine-flowers', deed: 'flowers', at: 'field-shrine', hold: 3 },
  { id: 'salt-mirror', deed: 'still', at: 'salt-pans', hold: 6 },
  { id: 'long-ride', deed: 'ride', hold: 90 },
  { id: 'home-wave', deed: 'wave', at: 'islet-landing' },
  // With a friend.
  { id: 'wave-back', deed: 'wave', together: 8 },
  { id: 'two-on-bridge', deed: 'double', at: 'bamboo-bridge', hold: 0.3 },
  { id: 'float-together', deed: 'float', hold: 4, together: 7 },
  { id: 'same-boat', deed: 'boat', hold: 5, together: 5 },
  { id: 'photo-again', deed: 'still', at: 'field-shrine', hold: 4, together: 5 },
  { id: 'bell-choir', deed: 'bell', together: 14 },
  { id: 'side-by-side', deed: 'ride', hold: 6, together: 6 },
] as const satisfies readonly SecretDefinition[];

export type SecretId = (typeof SECRETS)[number]['id'];
export const SECRET_IDS: readonly SecretId[] = SECRETS.map(({ id }) => id);

/** Whether it takes a friend: `double` says so by itself. */
export const takesTwo = ({ together, deed }: SecretDefinition): boolean =>
  together !== undefined || deed === 'double';

export const SECRET_CONFIG = {
  /** Points for each, once per save. */
  score: 30,
  /** Whoever gets no farther than this stands still. */
  stillness: 0.25,
  /** Speeds of a bicycle, in meters per second: one that rides, and one that only a hill gives. */
  riding: 3,
  rushing: 10.5,
  /** Two who do the same do it at once if no more than these seconds lie between. */
  atOnce: 3,
  /** And something done several times is done in one go if no more than these do. */
  inOneGo: 2.5,
  /** A wave greets whoever is this close. */
  greeting: 6,
} as const;
