import { Group } from 'three';
import { DITCH_CONFIG, ONLOOKERS, SOAK } from '../../data/ditch';
import type { Folk } from '../../game/entities/Folk/Folk';
import type { Helping } from '../../game/entities/Player/HelpingGesture';
import type { Spot } from '../../game/navigation/Spot';
import type { OnPastime } from '../../game/pastimes/Pastime';
import { Rescue, type Stuck } from '../../game/pastimes/Rescue';
import type { CollisionWorld } from '../../game/physics/CollisionWorld';
import type { Voices } from '../../game/systems/Voices';
import { Onlookers } from '../ditch/Onlookers';
import type { DitchStage, Fallen, Fellow } from '../DitchStage';
import type { LifePart } from './LifePart';

/** A friend, as far as one of them pulls another out of a ditch: a `Companion` is one. */
export interface Rescuer extends Fellow {
  readonly seat: number;
  readonly name: string;
  /** Whom they have by both hands: that place in the room; null for nobody. */
  readonly pulls: number | null;
}

export interface RescueStageSources {
  readonly ditch: DitchStage;
  readonly folk: readonly Folk[];
  readonly world: CollisionWorld;
  readonly player: Spot;
  /** Everybody else in the room, and the player's own place in it. */
  readonly fellows: () => readonly Rescuer[];
  readonly seat: () => number | null;
  /** The child that has slipped, if one has. */
  readonly child: Stuck;
  /** Where mother is while she has eyes for the player; null otherwise. */
  readonly mother: () => Spot | null;
  readonly amuse: (at: Spot, reach: number, seconds: number) => void;
  readonly voices: Voices;
  readonly random: () => number;
  readonly emit: OnPastime;
}

/** For so long after the splash of somebody else the player laughs as well. */
const AMUSED = 2.2;
/** So long somebody's own cry is to be read. */
const CRY = 1.3;

/**
 * What everybody does about somebody in a ditch: whoever sees it laughs, a grown-up or a friend
 * comes and pulls them out, and mother has something to say about the mud.
 */
export class RescueStage implements LifePart {
  readonly object = new Group();
  readonly pastimes: readonly [Rescue];
  readonly #sources: RescueStageSources;
  readonly #onlookers: Onlookers;
  readonly #friends = new Map<Rescuer, Stuck>();
  readonly #stuck: Stuck[] = [];
  readonly #helping = { reach: 0, pull: 0, laughs: false };
  /** For how much longer the player finds it funny. */
  #amused = 0;
  /** Mother has said it, for this time. */
  #told = false;

  constructor(sources: RescueStageSources) {
    this.#sources = sources;
    const { ditch, folk, world, voices, random, amuse, emit } = sources;
    this.#onlookers = new Onlookers({ folk, world, ditch, voices, random, amuse });
    this.pastimes = [
      new Rescue({
        ...{ ditches: ditch.ditches, random, emit },
        stuck: () => this.#stuck,
        onSlip: () => {
          ditch.slipIn();
        },
      }),
    ];
    ditch.watcher = {
      splashed: (spot, who) => {
        this.#splashed(spot, who);
      },
      tumbled: (event) => {
        if (event === 'slip') voices.say({ who: 'self', line: 'slip', tone: 'note' }, CRY);
      },
    };
    this.object.name = 'rescue';
  }

  /** What the player does with their hands, and with their face, for whoever sits in there. */
  get helping(): Helping | null {
    const [{ hands, laughs }] = this.pastimes;
    if (!hands) return null;
    return Object.assign(this.#helping, { reach: hands.reach, pull: hands.pull, laughs });
  }

  /** Whom of the friends the player pulls out; null for nobody. */
  get pulls(): number | null {
    return this.pastimes[0].pulls;
  }

  /** Whether the player has just seen something very funny. */
  get amused(): boolean {
    return this.#amused > 0;
  }

  step(dt: number): void {
    this.#amused = Math.max(this.#amused - dt, 0);
    this.#look();
    this.#takeHand();
    this.#onlookers.step(dt);
    this.#scold();
  }

  update(): void {
    // Everybody here is shown by whoever they belong to.
  }

  cull(): void {
    // Nothing of its own is to be seen.
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['rescue.stuck'] = this.#stuck.length;
    info['rescue.helper'] = this.#onlookers.helper !== null;
    info['rescue.pulls'] = this.pulls ?? -1;
  }

  reset(): void {
    this.#onlookers.reset();
    this.#amused = 0;
    this.#told = false;
  }

  dispose(): void {
    // Everything here goes with the scene.
  }

  /** Who sits in a ditch at the moment. */
  #look(): void {
    const { fellows, child } = this.#sources;
    const stuck = this.#stuck;
    stuck.length = 0;
    if (child.sunk) stuck.push(child);
    const all = fellows();
    for (const fellow of all) {
      if (!fellow.sunk) continue;
      let one = this.#friends.get(fellow);
      if (!one) {
        one = stuckFriend(fellow);
        this.#friends.set(fellow, one);
      }
      stuck.push(one);
    }
    if (this.#friends.size > 0)
      for (const fellow of this.#friends.keys())
        if (!all.includes(fellow)) this.#friends.delete(fellow);
  }

  /** A friend has hold of the player's hands: then up they go, in this window too. */
  #takeHand(): void {
    const { ditch, fellows, seat } = this.#sources;
    const at = ditch.seat;
    const mine = at && seat();
    if (at === null || mine === null) return;
    const friend = fellows().find(({ pulls }) => pulls === mine);
    const haul = friend && ditch.ditches.haul(at, friend.feet);
    if (haul) ditch.haul(haul);
  }

  #splashed(spot: Spot, who: Fallen): void {
    const { ditch, player } = this.#sources;
    if (who !== 'self') {
      if (away(player, spot) < ONLOOKERS.reach) this.#amused = AMUSED;
      const friend = who === 'friend' ? this.#fallenAt(spot) : null;
      this.#onlookers.splashed(
        spot,
        who,
        friend && this.#alone(spot, friend, player)
          ? // They are pulled out in their own window; here it only has to look the same.
            { seat: spot, sunk: () => friend.sunk, take: () => !friend.sunk }
          : null,
      );
      return;
    }
    const alone = this.#alone(spot, null, null);
    if (!alone) ditch.await(DITCH_CONFIG.wait);
    const take = (haul: Parameters<DitchStage['haul']>[0]): boolean =>
      ditch.ready && ditch.haul(haul);
    const sitter = { seat: spot, sunk: () => ditch.sunk, take };
    this.#onlookers.splashed(spot, who, alone ? sitter : null);
  }

  /** Whether no friend is near who could help: then somebody of the village does. */
  #alone(spot: Spot, except: Rescuer | null, player: Spot | null): boolean {
    if (player && away(player, spot) < ONLOOKERS.friend) return false;
    return !this.#sources
      .fellows()
      .some((one) => one !== except && away(one.feet, spot) < ONLOOKERS.friend);
  }

  #fallenAt(spot: Spot): Rescuer | null {
    const near = ({ sunk, feet }: Rescuer): boolean => sunk && away(feet, spot) < 0.5;
    return this.#sources.fellows().find(near) ?? null;
  }

  /** Home, and dripping with mud: she does not let that pass, once. */
  #scold(): void {
    const { ditch, mother, player, voices } = this.#sources;
    if (ditch.soak < SOAK.muddy) {
      this.#told = false;
      return;
    }
    const her = this.#told || ditch.falling ? null : mother();
    if (!her || away(her, player) > ONLOOKERS.mother) return;
    this.#told = true;
    voices.say({ who: 'me', line: 'muddy', tone: 'kind' }, ONLOOKERS.calls.lasts);
  }
}

/** Their own window has them get out; this one tells it whom the player pulls. */
function stuckFriend(fellow: Rescuer): Stuck {
  return {
    get x() {
      return fellow.feet.x;
    },
    get z() {
      return fellow.feet.z;
    },
    name: fellow.name,
    seat: fellow.seat,
    get sunk() {
      return fellow.sunk;
    },
    haul: () => {
      // `Rescue.pulls` says so in the next report.
    },
  };
}

const away = (one: Spot, other: Spot): number => Math.hypot(one.x - other.x, one.z - other.z);
