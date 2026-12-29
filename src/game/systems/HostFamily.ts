import type { VillageHour } from '../../data/evening';
import { isFatherHome, VISIT_CONFIG } from '../../data/visit';
import { Villager, type VillagerPlacement } from '../entities/Villager/Villager';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { Homestead } from '../world/Homestead';
import type { Hush } from './Hush';

/** Where one of them is: at their place in the house, at work in the fields, or in bed. */
type Place = 'post' | 'out' | 'bed';

interface Parent {
  readonly villager: Villager;
  readonly post: VillagerPlacement;
  readonly bed: VillagerPlacement;
  at: Place;
}

/** Whoever stands so far away is nobody to them. */
const NOBODY: Point3 = { x: 1e4, y: 0, z: 1e4 };

/**
 * The parents of a friend, in the friend's house: she is at her tea table by day, he comes home for
 * lunch and in the evening and sits on the settee, and at night both are in bed. They change places
 * only while nobody looks. Simulation only.
 */
export class HostFamily {
  readonly mother: Villager;
  readonly father: Villager;
  /** The two of them. */
  readonly villagers: readonly Villager[];
  readonly #homestead: Homestead;
  readonly #hush: Hush;
  readonly #parents: readonly [Parent, Parent];
  /** Nobody has seen them yet: they are where the hour has them. */
  #fresh = true;

  constructor(homestead: Homestead, hush: Hush) {
    this.#homestead = homestead;
    this.#hush = hush;
    const { mother, beds, homes } = homestead.family;
    const seat = homes[0]?.within?.place ?? mother;
    const [hers = mother, his = seat] = beds;
    this.mother = new Villager(mother);
    this.father = new Villager(seat);
    this.villagers = [this.mother, this.father];
    this.#parents = [
      { villager: this.mother, post: mother, bed: hers, at: 'post' },
      { villager: this.father, post: seat, bed: his, at: 'post' },
    ];
  }

  /** Whether one of them is there, and awake. */
  isUp(villager: Villager): boolean {
    return this.#parents.some((parent) => parent.villager === villager && parent.at === 'post');
  }

  /**
   * One step. `guest` is the player, `inside` whether they are in the house, and `eats` whether
   * she is at the table with her child, from where nobody takes her away.
   */
  step(
    dt: number,
    { guest, inside, eats, hour }: HostStep,
    onWave: (villager: Villager) => void,
  ): void {
    const { asleep, blind } = this.#hush;
    const { minX, maxX, minZ, maxZ } = this.#homestead.places.room;
    const [toX, toZ] = [guest.x - (minX + maxX) / 2, guest.z - (minZ + maxZ) / 2];
    const at = this.#fresh || blind || Math.hypot(toX, toZ) > VISIT_CONFIG.unseen;
    const home = isFatherHome(hour?.time ?? 0);
    for (const parent of this.#parents) {
      const { villager, post } = parent;
      const isMother = villager === this.mother;
      const goal: Place = asleep ? 'bed' : isMother || home ? 'post' : 'out';
      if (goal !== parent.at && !(isMother && eats) && (at || this.#isUnseen(parent, goal)))
        this.#put(parent, goal);
      if (parent.at === 'bed') villager.slumber(dt, NOBODY, false);
      else if (parent.at === 'post' && !(isMother && eats))
        if (villager.update(dt, inside ? guest : NOBODY)) onWave(villager);
      if (isMother) this.#homestead.body.stands = parent.at === 'post' && !eats && post.solid;
    }
    this.#fresh = false;
  }

  /** The house is somebody else's from now on: nobody stands there any more. */
  leave(): void {
    this.#homestead.body.stands = false;
  }

  #isUnseen({ villager, at, post, bed }: Parent, goal: Place): boolean {
    const seen = ({ x, z }: Spot): boolean => this.#hush.sees(x, z);
    if (at !== 'out' && seen(villager.placement)) return false;
    return goal === 'out' || !seen(goal === 'bed' ? bed : post);
  }

  #put(parent: Parent, goal: Place): void {
    const { villager, post, bed } = parent;
    parent.at = goal;
    if (goal === 'bed') villager.goToBed(bed);
    else if (goal === 'post') villager.moveTo(post);
    // He is somewhere in the fields, and behind a door as far as anybody here can tell.
    else villager.goInside(bed);
  }
}

export interface HostStep {
  readonly guest: Point3;
  readonly inside: boolean;
  readonly eats: boolean;
  readonly hour: VillageHour | null;
}
