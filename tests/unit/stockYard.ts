import type {
  AnimalLook,
  FowlId,
  Growth,
  PigDoing,
  StockId,
  YardLook,
} from '../../src/data/livestock';
import { EMPTY_YARD, PIG_DOINGS, STOCK_IDS } from '../../src/data/livestock';
import { AnimalBody } from '../../src/game/entities/Fauna/AnimalBody';
import {
  Barnyard,
  type BarnAnimal,
  type BarnHour,
} from '../../src/game/entities/Livestock/Barnyard';
import { LoosePig, type Leader, type ToldPig } from '../../src/game/entities/Livestock/LoosePig';
import type { Spot } from '../../src/game/navigation/Spot';
import type { BackyardPlace } from '../../src/game/pastimes/HomePlaces';
import type { Yard } from '../../src/game/pastimes/stock/yardDeeds';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { Livestock } from '../../src/game/systems/Livestock';

/** A yard of ten by ten meters, with everything in it that there is behind a house. */
export const BACKYARD: BackyardPlace = {
  bounds: { minX: -5, maxX: 5, minZ: -5, maxZ: 5 },
  door: { x: 0, z: 4.5, yaw: 0 },
  gate: { x: 0, z: -4.5, yaw: Math.PI },
  sty: {
    floor: { minX: 3, maxX: 5, minZ: 0, maxZ: 3 },
    gap: { x: 2.8, z: 2.5 },
    trough: { x: 3.3, z: 0.6, yaw: 0 },
    stand: { x: 2.5, z: 0.6, yaw: -Math.PI / 2 },
    beds: [
      { x: 4, z: 1 },
      { x: 4, z: 2 },
    ],
  },
  mud: { x: 0, z: -2, radius: 0.8 },
  coop: {
    hatch: { x: -3.5, z: -2.5 },
    nest: { x: -4, z: -3, y: 0.9 },
    stand: { x: -3, z: -3, yaw: Math.PI / 2 },
  },
  pan: { x: -1.5, z: 0.5 },
  strew: { x: -1.5, z: 1.5, yaw: 0 },
  pond: {
    ...{ x: 3.5, z: -3, halfX: 1.2, halfZ: 1, level: -0.1 },
    bank: { x: 2.2, z: -3 },
    stand: { x: 1.4, z: -3, yaw: -Math.PI / 2 },
  },
  hut: {
    hatch: { x: 1.6, z: -4.3 },
    nest: { x: 2, z: -4.6, y: 0.2 },
    stand: { x: 1, z: -4.6, yaw: -Math.PI / 2 },
  },
  bran: { x: -4.5, z: 3, yaw: Math.PI / 2 },
  pole: { x: -4.5, z: 1, yaw: Math.PI / 2 },
  solid: [
    { minX: 3, maxX: 5, minZ: 0, maxZ: 3 },
    { minX: -5, maxX: -3.6, minZ: -3.6, maxZ: -2.4 },
    { minX: 2.3, maxX: 4.7, minZ: -4, maxZ: -2 },
  ],
};

/** A pig that does as the test says: it catches up with whoever leads it, and else it stands there. */
export class TestPig extends LoosePig {
  /** What comes of it if somebody throws themselves at it. */
  luck: 'held' | 'slips' | 'missed' = 'held';
  weariness = 0;
  leader: Leader | Spot | null = null;
  #at: number | null = null;
  #grown: Growth = 'half';
  does: PigDoing = 'stands';

  override get slot(): number | null {
    return this.#at;
  }
  override get growth(): Growth {
    return this.#grown;
  }
  override get doing(): PigDoing {
    return this.does;
  }
  override get tired(): number {
    return this.weariness;
  }
  override breakOut(slot: number, growth: Growth): void {
    [this.#at, this.#grown, this.does] = [slot, growth, 'bolts'];
    [this.body.x, this.body.z] = [BACKYARD.sty.gap.x, BACKYARD.sty.gap.z];
  }
  override takeOut(slot: number, growth: Growth): void {
    this.breakOut(slot, growth);
    this.does = 'led';
  }
  override grab(by: Spot): 'held' | 'slips' | 'missed' {
    const reaches = this.body.distanceTo(by.x, by.z) <= 1.25;
    const got = reaches ? this.luck : 'missed';
    if (got === 'held') [this.does, this.leader] = ['held', by];
    if (got === 'slips') this.does = 'slips';
    return got;
  }
  override follow(leader: Leader | null): void {
    this.does = leader ? 'led' : this.does === 'held' ? 'slips' : 'roots';
    this.leader = leader;
  }
  override home(): void {
    [this.#at, this.leader, this.does] = [null, null, 'stands'];
  }
  /** At three meters a second to a step behind whoever it follows; or in their arms. */
  override step(dt: number): void {
    if (!this.leader) return;
    const { x, z } = this.leader;
    const away = this.body.distanceTo(x, z);
    const near = this.does === 'held' ? 0 : 0.8;
    if (away <= near) return;
    const share = this.does === 'held' ? 1 : Math.min((3 * dt) / away, 1);
    this.body.x += (x - this.body.x) * share;
    this.body.z += (z - this.body.z) * share;
  }
  override mirror(_dt: number, told: Readonly<ToldPig>, growth: Growth): void {
    this.#at = told.pig === 0 ? null : told.pig - 1;
    this.#grown = growth;
    this.does = PIG_DOINGS[told.doing] ?? 'stands';
    [this.body.x, this.body.z] = [told.x, told.z];
  }
}

/** A yard whose animals stand where the test puts them, and that remembers what was done to it. */
export class TestBarn extends Barnyard {
  override readonly pig: TestPig;
  readonly done: string[] = [];
  driver: Spot | null = null;
  out = 0;
  #seen: YardLook = EMPTY_YARD;
  #lot: readonly BarnAnimal[] = [];

  constructor(place: BackyardPlace = BACKYARD) {
    const world = new CollisionWorld([], place.bounds);
    const sources = { place, world, random: () => 0.5, call: () => undefined };
    super(sources);
    this.pig = new TestPig(sources);
  }

  override get look(): YardLook {
    return this.#seen;
  }
  override get animals(): readonly BarnAnimal[] {
    return this.#lot;
  }
  override get strays(): number {
    return this.out;
  }
  override show(look: YardLook, from?: Spot): void {
    if (look === this.#seen) return;
    if (from) this.done.push('show');
    this.#seen = look;
    this.#lot = STOCK_IDS.flatMap((id) =>
      look.pens[id].animals.flatMap((animal, slot) => {
        if (!animal) return [];
        const before = this.#lot.find((each) => each.id === id && each.slot === slot);
        const at = id === 'pig' ? this.place.sty.beds[slot] : this.place.pan;
        const body = before?.body ?? new AnimalBody(at?.x ?? 0, 0, at?.z ?? 0, 0);
        return [{ id, slot, look: animal, body }];
      }),
    );
  }
  override strew(id: FowlId): void {
    this.done.push(`strew:${id}`);
  }
  override fill(): void {
    this.done.push('fill');
  }
  override tend(slot: number, how: 'wash' | 'scratch'): void {
    this.done.push(`${how}:${String(slot)}`);
  }
  override drive(by: Spot | null): void {
    this.driver = by;
  }
  override nearest(id: StockId, at: Spot, reach: number): BarnAnimal | null {
    const near = this.#lot.filter((each) => each.id === id && each.slot !== this.pig.slot);
    return near.find(({ body }) => body.distanceTo(at.x, at.z) <= reach) ?? null;
  }
  override step(): void {
    // They stay where they are.
  }
  /** Puts one of them somewhere. */
  put(id: StockId, slot: number, { x, z }: Spot): void {
    const body = this.#lot.find((each) => each.id === id && each.slot === slot)?.body;
    if (body) [body.x, body.z] = [x, z];
  }
}

export const DAYTIME: BarnHour = { home: false, asleep: false };
export const GROWN: AnimalLook = { growth: 'grown', cock: false };

/** Somebody's animals, with the days going by as the test says. */
export function farmyard() {
  const calendar = { day: 1 };
  let changes = 0;
  const livestock = new Livestock(
    () => calendar.day,
    () => {
      changes += 1;
    },
  );
  const barn = new TestBarn();
  const own: Yard = { barn, host: null };
  /** Buys so many of a kind, and lets them out. */
  const keep = (id: StockId, count = 1): void => {
    for (let index = 0; index < count; index += 1) livestock.buy(id);
    livestock.open();
    barn.show(livestock.look);
  };
  /** So many days on which everybody is fed; the morning after the last of them. */
  const raise = (days: number): void => {
    for (let index = 0; index < days; index += 1) {
      for (const id of STOCK_IDS) livestock.feed(id);
      calendar.day += 1;
    }
    barn.show(livestock.look);
  };
  return { calendar, livestock, barn, own, keep, raise, changes: () => changes };
}
