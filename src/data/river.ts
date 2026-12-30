import type { VendorGoods } from '../game/world/kit/streetLife';

/** What goes about on the river besides the ferry. */
export type RiverCraft = 'market' | 'sail';

/** Where one can get into a boat, or call for one: the wharves, and the landings of the ferry. */
export const LANDINGS = ['village', 'north', 'south', 'ferry-village', 'ferry-islet'] as const;
export type Landing = (typeof LANDINGS)[number];

/** Lengths in meters, times in seconds, speeds in meters per second. */
export const RIVER_CONFIG = {
  /** How fast each kind goes, and how much one differs from the next. */
  speed: { market: 2.3, sail: 2.7, spread: 0.3 },
  /** The current carries whatever drifts at this pace, towards the south. */
  current: 0.32,
  /**
   * A boat lies at a landing for so long, and so much longer at most; no longer than `crowded`
   * once somebody else waits for its place.
   */
  stay: { least: 13, spread: 12, crowded: 3 },
  /** It loses way over this distance before it puts in, down to this share of its pace. */
  approach: 7,
  slowest: 0.16,
  /** How fast it gathers way and loses it, as shares of its pace in a second. */
  gather: 0.4,
  brake: 0.9,
  /**
   * Whoever looks ahead sees so many seconds of it, in steps of so much, and looks this often;
   * of those who ought to make way for them only what is right in front, `close`.
   * What gets closer than `gap` to a boat, hull to hull, is in its way, and the ferry is from
   * farther off: it gives way to nobody, and may be early or late by the `spare` seconds. As
   * close to its way as the `zone` nobody waits, for there it turns round.
   * Whoever has waited for `patience` seconds goes past others closer by the `squeeze`; and if
   * two still wait for each other, one backs off this fast, for so many seconds at a time. Every
   * so many seconds of `impatience` it looks whether there is another way, past those who lie
   * still `within` so many meters, at least so far `past` them or in the end as `tight` as that,
   * to a landing as `near` as that or back onto its round; one that `loops` only after so many.
   * Whoever is no farther than it `leaves` from where another one wants to put in goes first. Its wait is over once it has made this much `progress`. The ferry only
   * stops for what its hull would come closer to than the `bow` says within the next seconds: that
   * is `right` before it.
   */
  lookout: {
    ahead: 8,
    close: 3.2,
    step: 0.8,
    every: 0.2,
    gap: 2.5,
    ferry: 4,
    zone: 6.6,
    spare: 1.2,
    patience: 20,
    squeeze: 0.7,
    impatience: 5,
    loops: 24,
    leaves: 9,
    past: 2.7,
    tight: 1.95,
    touch: 1.65,
    within: 35,
    progress: 4,
    near: 60,
    right: { bow: 2.6, step: 0.6, ahead: 3 },
    back: { speed: 0.55, time: 11, every: 26, room: 8 },
  },
  /**
   * Half of the keel that a hull is measured from, so that whatever is as far from it as half the
   * beam is all of the boat: two of them touch at 1.56 m, one and the ferry at 1.73 m.
   */
  hull: { boat: 1.85, ferry: 2.35 },
  /** Strokes of the oars, in radians per second; the boat surges by this share with each. */
  stroke: { rate: 2.5, surge: 0.16 },
  /**
   * Whoever asks for a lift gets into a boat that lies at a landing, if it is within `reach` of
   * them and stays for at least `least` seconds more; then it leaves after `settle`. Whoever rows
   * it is `brisk` about it: by that share it goes faster than those who only trade, and so does
   * whoever is in its way. A stroke with their own paddle adds the share `push`, one every `rest`
   * seconds, up to `most`; by so much a second it `wears` off. With somebody aboard, `patience`
   * and `impatience` are shorter than they are on the `lookout` otherwise. This many meters before
   * a landing it is `near`.
   */
  lift: {
    reach: 2.9,
    least: 0.6,
    settle: 1.8,
    brisk: 0.55,
    push: 0.24,
    most: 1.25,
    wears: 0.14,
    rest: 0.5,
    patience: 6,
    impatience: 2,
    near: 14,
    /** Told that a boat is coming from this far off, by those who stand so close to a berth. */
    comes: 32,
    wharf: 4.6,
    /** On land, friends stand this far from one another. */
    ashore: 0.65,
    /** A bicycle this close to where they get in is taken along, under the roof. */
    bicycle: 9,
  },
  /**
   * Whoever calls from an empty landing is fetched by whichever boat gets there first; one that
   * is `due` there anyway, so few meters off, is as good as any. It leaves its round for them,
   * turning in arcs of one of these radii, and hurries by the share `haste`; it lies there for
   * `stay` seconds, and takes them over to the other side. To put in next to somebody else counts
   * as so many `spare` seconds more, and to have them `walk` to the other end of the wharf as so
   * many. The call is over once they are so `far` from the landing; a boat that nobody calls for
   * any longer, and that cannot get there for so many seconds, gives `up`, and so does one that is
   * not even `near`. On its way back it joins its round at one of the places this far apart, but
   * not closer than `clear` to a landing. No way of theirs keeps to that of the ferry for longer
   * than `beside` it: to get to the other side of it they go straight across, after one of these
   * shares of its way from the village.
   */
  call: {
    radii: [5, 4.2, 6.5, 3.4],
    haste: 0.6,
    stay: 18,
    spare: 14,
    walk: 20,
    far: 14,
    due: 8,
    up: 8,
    stuck: 30,
    near: 22,
    join: 6,
    clear: 12,
    beside: 25,
    /** No way comes round farther than that, in radians, as long as there is any other. */
    winds: 4.2,
    gates: [0.17, 0.28, 0.4, 0.52, 0.64, 0.76],
  },
  /**
   * Where passengers sit: to the right of the middle, over the waterline and behind the middle.
   * First on the board in front of the roof, next to whoever sits there; after that on the roof.
   */
  seats: {
    guest: { x: -0.27, y: 0.3, z: -0.5 },
    free: [
      { x: 0.27, y: 0.3, z: -0.5 },
      { x: -0.27, y: 0.3, z: -0.5 },
    ],
    roof: [
      { x: 0.02, y: 1.03, z: 0.05 },
      { x: -0.02, y: 1.03, z: 0.62 },
      { x: 0.02, y: 1.03, z: 1.15 },
    ],
  },
  /**
   * A bicycle stands on the boards under the roof, over the waterline and behind the middle: all
   * of it out of the way of whoever sits in front and whoever rows. Two share the room.
   */
  rack: { y: 0.105, z: 0.62, aside: 0.24 },
  /**
   * Under dark clouds they go faster by the share `haste`, to be ashore before it pours. Once it
   * does they wait where they are, but for those who are as `near` a landing as this.
   */
  storm: { haste: 0.8, near: 16 },
  /** Whoever is greeted from this close looks round and waves, for so long. */
  hail: { reach: 16, time: 2.4 },
} as const;

/** One of the boats: what it is, what it carries, and which way round the river it goes. */
export interface RiverBoat {
  readonly craft: RiverCraft;
  readonly route: string;
  /** Where on its way it is to begin with, as a share of the whole. */
  readonly from: number;
  readonly goods: VendorGoods;
  /** Fixes who is in it, and how it differs from the others. */
  readonly seed: number;
  /** Whether somebody sits in front of the roof as well. */
  readonly guest: boolean;
}
