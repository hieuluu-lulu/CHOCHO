import type { Motion } from '../../../shared/motion';
import {
  STOCK_CONFIG as CONFIG,
  yardFrom,
  type CareDeed,
  type FowlId,
  type YardLook,
} from '../../data/livestock';
import type { Barnyard, BarnHour } from '../../game/entities/Livestock/Barnyard';
import type { ToldPig } from '../../game/entities/Livestock/LoosePig';
import type { Visitor } from '../../game/entities/Fauna/AnimalBody';
import type { Spot } from '../../game/navigation/Spot';
import { lies, type Yard } from '../../game/pastimes/stock/yardDeeds';
import type { Point3 } from '../../game/physics/CollisionWorld';
import { livesApart } from '../../game/systems/tenancy';

/** A friend in the room, as far as their yard is concerned; see `shared/motion`. */
export interface StockFriend {
  readonly seat: number;
  readonly name: string;
  /** Where they stand, which way they look, and how fast they go. */
  readonly feet: Point3;
  readonly yaw: number;
  readonly pace: number;
  readonly asleep: boolean;
  /** How it looks behind their house, as one number; see `yardCode`. */
  readonly yard: number;
  /** Their pig that is out of its sty. */
  readonly pig: Readonly<ToldPig>;
  /** All that their window tells, for whoever draws what they have in their hands. */
  readonly friend?: { readonly track: { readonly motion: Motion } };
}

/** The yard behind the house of a friend. */
interface FriendsYard extends Yard {
  host: StockFriend;
  /** The number from which its look was read; -1 before anything is known of it. */
  code: number;
  look: YardLook;
}

export interface FriendYardsSources {
  /** The animals behind one of the houses, by its place among them. */
  readonly raise: (house: number) => Barnyard;
  /** Whether the player has just done that for them: then it is to be seen already. */
  readonly isMine: (seat: number, deed: CareDeed) => boolean;
}

const FOWLS = [
  ['chicken', 'feed-chicken'],
  ['duck', 'feed-duck'],
] as const satisfies readonly (readonly [FowlId, CareDeed])[];

/** The yards of friends in the same village, as their windows tell of them. */
export class FriendYards {
  readonly #sources: FriendYardsSources;
  readonly #yards = new Map<number, FriendsYard>();

  constructor(sources: FriendYardsSources) {
    this.#sources = sources;
  }

  get all(): Iterable<Yard & { readonly code: number }> {
    return this.#yards.values();
  }

  /** The one in which somebody at a spot stands; null in none. */
  at(spot: Spot): Yard | null {
    for (const yard of this.#yards.values()) if (lies(spot, yard.barn.place.bounds)) return yard;
    return null;
  }

  /** One step. `home` is the house of the player, which is nobody else's to them. */
  step(
    dt: number,
    friends: readonly StockFriend[],
    visitors: readonly Visitor[],
    hour: BarnHour,
    { home, houses }: { readonly home: number; readonly houses: number },
  ): void {
    for (const seat of this.#yards.keys())
      if (seat === home || !friends.some((friend) => friend.seat === seat))
        this.#yards.delete(seat);
    for (const friend of friends) {
      if (friend.seat === home || livesApart(friend.seat, houses)) continue;
      const { barn, look } = this.#yardOf(friend);
      const { pig } = friend;
      barn.show(look);
      barn.step(dt, visitors, hour);
      barn.pig.mirror(dt, pig, look.pens.pig.animals[pig.pig - 1]?.growth ?? 'half');
    }
  }

  #yardOf(friend: StockFriend): FriendsYard {
    const { seat, yard: code } = friend;
    let yard = this.#yards.get(seat);
    if (!yard) {
      yard = { host: friend, barn: this.#sources.raise(seat), code: -1, look: yardFrom(0) };
      this.#yards.set(seat, yard);
    }
    yard.host = friend;
    if (code === yard.code) return yard;
    const [before, look, known] = [yard.look, yardFrom(code), yard.code >= 0];
    [yard.code, yard.look] = [code, look];
    if (known) this.#act(yard, before, look);
    return yard;
  }

  /** What has just been done there is seen being done: grain flies, and the trough is full. */
  #act({ host, barn }: FriendsYard, before: YardLook, look: YardLook): void {
    const { isMine } = this.#sources;
    const { pan, pond } = barn.place;
    for (const [id, deed] of FOWLS)
      if (look.pens[id].fed && !before.pens[id].fed && !isMine(host.seat, deed))
        barn.strew(id, id === 'chicken' ? pan : pond.bank, CONFIG.meal);
    if (look.pens.pig.fed && !before.pens.pig.fed && !isMine(host.seat, 'feed-pig'))
      barn.fill(CONFIG.meal);
    if (!look.clean || before.clean || isMine(host.seat, 'wash-pig')) return;
    const washed = barn.nearest('pig', barn.place.sty.trough, Infinity);
    if (washed) barn.tend(washed.slot, 'wash', CONFIG.wash);
  }
}
