import {
  EMPTY_YARD,
  STOCK_IDS,
  type AnimalLook,
  type FowlId,
  type StockId,
  type YardLook,
} from '../../../data/livestock';
import type { Spot } from '../../navigation/Spot';
import type { BackyardPlace } from '../../pastimes/HomePlaces';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import { yawTowards, type AnimalBody, type OnCall, type Visitor } from '../Fauna/AnimalBody';
import { BarnGround } from './BarnGround';
import { Critter } from './Critter';
import { Den } from './Den';
import { DuckMind } from './DuckMind';
import type { Nest } from './EggView';
import type { BarnScene } from './BarnScene';
import { HenMind } from './HenMind';
import { LoosePig } from './LoosePig';
import { Parting } from './Parting';
import { shapeOf, StockBody } from './StockBody';
import { COCK } from './stockParts';
import { StyMind } from './StyMind';

/** One animal that lives behind a house. */
export interface BarnAnimal {
  readonly id: StockId;
  /** Its place among its kind; it keeps it for as long as it lives here. */
  readonly slot: number;
  readonly look: AnimalLook;
  readonly body: AnimalBody;
}

/** What they know of the hour and the weather. */
export interface BarnHour {
  /** Whether it is time to be in the coop, the hut and the straw: in the evening, and in a storm. */
  readonly home: boolean;
  /** Whether they sleep. */
  readonly asleep: boolean;
}

export interface BarnyardSources {
  readonly place: BackyardPlace;
  readonly world: CollisionWorld;
  readonly random: () => number;
  readonly call: OnCall;
  /** Whether the player would see something at a spot; left out, whoever is near does. */
  readonly sees?: (x: number, z: number) => boolean;
}

/**
 * Nobody makes out a hen from farther away than `far`: such a yard stands still until somebody
 * comes. From `near` on it goes on in fewer and longer steps.
 */
const AWAKE = { near: 26, far: 66, every: 4 } as const;
/** Closer than this somebody would see one of them grow. */
const WATCHED = 13;
/** They come out of a cage one after the other, so many seconds apart. */
const COMES_OUT = { first: 0.25, each: 0.65 } as const;
/** So far from the rim they come down, on whichever side there is room. */
const HOP = 0.55;

/**
 * Everybody who lives behind one house, by how its owner says that it looks there: hens that scratch
 * about and go up into their coop, ducks on their pond, and pigs in their sty. Every window has them
 * go about by itself, that of the owner and those of friends alike; only a pig that is out of its
 * sty is where its owner says.
 */
export class Barnyard {
  readonly place: BackyardPlace;
  readonly pig: LoosePig;
  /** Eggs in the straw, for whoever draws them. */
  readonly nests: readonly Nest[];
  /** Whoever is just being put into a cage. */
  readonly partings: readonly Parting[] = [new Parting(), new Parting()];
  readonly #sources: BarnyardSources;
  readonly #scene: BarnScene & { visitors: readonly Visitor[] };
  readonly #hens: HenMind;
  readonly #ducks: DuckMind;
  readonly #sty: StyMind;
  readonly #eggs: Record<FowlId, { id: FowlId; eggs: number; x: number; y: number; z: number }>;
  #look: YardLook = EMPTY_YARD;
  #animals: readonly Critter[] = [];
  /** Whether nobody has been near enough to see any of it. */
  #sleeps = true;
  #beat = 0;
  #waited = 0;
  #wasAsleep = false;
  #known = false;

  constructor(sources: BarnyardSources) {
    this.#sources = sources;
    const { place, world, random, call } = sources;
    this.place = place;
    const ground = new BarnGround(place, world);
    this.#scene = {
      ...{ ground, random, call, dt: 0, visitors: [], driver: null },
      ...{ home: false, asleep: false, dawn: false },
    };
    this.#hens = new HenMind(this.#scene, new Den('chicken', place, world));
    this.#ducks = new DuckMind(this.#scene, new Den('duck', place, world));
    this.#sty = new StyMind(this.#scene);
    this.pig = new LoosePig({
      ...{ place, world, random, call, ground },
      bodyOf: (slot) =>
        this.#animals.find((each) => each.id === 'pig' && each.slot === slot)?.body ?? null,
      soil: (slot) => {
        this.#sty.soil(slot);
      },
    });
    const { coop, hut } = place;
    // Where one reaches into the coop, before the hen that sits there.
    const [outX, outZ] = [coop.stand.x - coop.nest.x, coop.stand.z - coop.nest.z];
    const out = 0.11 / Math.max(Math.hypot(outX, outZ), 0.1);
    const { x, y, z } = coop.nest;
    this.#eggs = {
      chicken: { id: 'chicken', eggs: 0, x: x + outX * out, y, z: z + outZ * out },
      duck: { id: 'duck', eggs: 0, ...hut.nest },
    };
    this.nests = [this.#eggs.chicken, this.#eggs.duck];
  }

  /** Everybody, in no order. A new list whenever somebody comes, goes or grows. */
  get animals(): readonly BarnAnimal[] {
    return this.#animals;
  }

  /** The same, for whoever draws them. */
  get critters(): readonly Critter[] {
    return this.#animals;
  }

  get look(): YardLook {
    return this.#look;
  }

  /** How many of the fowls are not in for the night yet: in the pole's way, so to speak. */
  get strays(): number {
    return this.#hens.strays + this.#ducks.strays;
  }

  /** The same for one kind of them. */
  straysOf(id: FowlId): number {
    return (id === 'chicken' ? this.#hens : this.#ducks).strays;
  }

  /**
   * This is how it looks from now on. Whoever is new comes out of a cage that is put down at `from`;
   * left out, they have been here all along, somewhere in the yard.
   */
  show(look: YardLook, from?: Spot): void {
    if (look === this.#look) return;
    const before = this.#look;
    this.#look = look;
    const { pens, brood, clean } = look;
    const [hens, ducks, sty] = [this.#hens, this.#ducks, this.#sty];
    hens.hungry = !pens.chicken.fed;
    ducks.hungry = !pens.duck.fed;
    sty.hungry = !pens.pig.fed;
    sty.clean = clean;
    hens.brooding = brood > 0;
    this.#eggs.chicken.eggs = pens.chicken.eggs;
    this.#eggs.duck.eggs = pens.duck.eggs;
    if (!this.#gather(look, before, from)) return;
    hens.flock.length = ducks.flock.length = sty.flock.length = 0;
    for (const critter of this.#animals) this.#mindOf(critter.id).flock.push(critter);
    hens.regroup();
    ducks.regroup();
    this.#known = true;
  }

  /** Grain lies there for them, for so long: they come running, and are not afraid of anybody. */
  strew(id: FowlId, at: Spot, seconds: number): void {
    (id === 'chicken' ? this.#hens : this.#ducks).strew(at, seconds);
  }

  /** The trough is full, for so long. */
  fill(seconds: number): void {
    this.#sty.fill(seconds);
  }

  /** A pig is washed, or scratched, for so long: it holds still, flops onto its side, shakes itself. */
  tend(slot: number, how: 'wash' | 'scratch', seconds: number): void {
    this.#sty.tend(slot, how, seconds);
  }

  /** Somebody with a pole in their hand: fowls walk away from them. Null for nobody. */
  drive(by: Spot | null): void {
    this.#scene.driver = by;
  }

  /** Whoever of a kind is nearest to a spot, no farther from it than this; null for nobody. */
  nearest(id: StockId, at: Spot, reach: number): BarnAnimal | null {
    let best: BarnAnimal | null = null;
    let least = reach;
    for (const animal of this.#animals) {
      if (animal.id !== id || (id === 'pig' && animal.slot === this.pig.slot)) continue;
      const away = animal.body.distanceTo(at.x, at.z);
      if (away <= least) [best, least] = [animal, away];
    }
    return best;
  }

  /** One step of all but the pig that is out. `visitors`: the player, and friends who are close. */
  step(dt: number, visitors: readonly Visitor[], hour: BarnHour): void {
    const scene = this.#scene;
    const away = this.#distanceTo(visitors);
    scene.visitors = visitors;
    scene.home = hour.home;
    scene.asleep = hour.asleep;
    // Between the end of the night and the time to come out the cocks have their hour.
    scene.dawn = hour.home && !hour.asleep && (scene.dawn || this.#wasAsleep);
    this.#wasAsleep = hour.asleep;
    this.#followPig();
    for (const { body, slot, id } of this.#animals)
      if (id !== 'pig' || slot !== this.pig.slot) body.remember();
    for (const parting of this.partings) parting.step(dt, visitors);
    if (away > AWAKE.far) {
      this.#sleeps = true;
      return;
    }
    if (this.#sleeps) this.#wake();
    this.#grow(visitors, hour.asleep);
    // Far off nobody sees how smoothly they go.
    this.#beat = (this.#beat + 1) % AWAKE.every;
    this.#waited += dt;
    if (away > AWAKE.near && this.#beat !== 0) return;
    scene.dt = this.#waited;
    this.#waited = 0;
    this.#hens.step();
    this.#ducks.step();
    this.#sty.step();
  }

  #mindOf(id: StockId): HenMind | DuckMind | StyMind {
    if (id === 'pig') return this.#sty;
    return id === 'chicken' ? this.#hens : this.#ducks;
  }

  #distanceTo(visitors: readonly Visitor[]): number {
    const { minX, maxX, minZ, maxZ } = this.place.bounds;
    const [x, z] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
    let least = Infinity;
    for (const visitor of visitors)
      least = Math.min(least, Math.hypot(visitor.x - x, visitor.z - z));
    return least;
  }

  /** Whoever is there now. Returns whether anybody has come, gone or been told apart. */
  #gather({ pens }: YardLook, before: YardLook, from: Spot | undefined): boolean {
    const animals: Critter[] = [];
    let changed = false;
    let coming = 0;
    for (const id of STOCK_IDS)
      for (const [slot, look] of pens[id].animals.entries()) {
        const old = this.#animals.find((each) => each.id === id && each.slot === slot);
        if (!look) {
          if (old) this.#part(old);
          changed ||= old !== undefined;
          continue;
        }
        if (old) {
          changed ||= old.look !== look;
          old.look = look;
          animals.push(old);
          continue;
        }
        changed = true;
        const critter = this.#create(id, slot, look);
        animals.push(critter);
        if (from && id !== 'pig') this.#uncage(critter, from, coming);
        else if (from) this.#uncagePig(critter, from);
        // Those that have hatched since yesterday are where the eggs were.
        else if (this.#known && id === 'chicken' && before.brood > 0) this.#hens.tuck(critter);
        else if (!this.#sleeps) this.#scatter(critter);
        coming += 1;
      }
    if (changed) this.#animals = animals;
    return changed;
  }

  #create(id: StockId, slot: number, look: AnimalLook): Critter {
    const { random } = this.#sources;
    const { x, z } = this.place.pan;
    const body = new StockBody(shapeOf(id, look.growth), x, 0, z, random() * 6);
    const critter = new Critter(id, slot, look, body, random() * 10);
    this.#dress(critter);
    return critter;
  }

  /** Its size and its colours: no two of them are quite alike, and the same in every window. */
  #dress({ id, slot, look, body }: Critter): void {
    body.become(shapeOf(id, look.growth));
    const isCock = look.cock && look.growth === 'grown';
    const own = Math.abs(Math.sin(slot * 7.3 + STOCK_IDS.indexOf(id) * 3.1));
    body.scale = isCock ? 1.1 + own * 0.08 : id === 'pig' ? 1 : 0.96 + own * 0.1;
    body.coat = isCock ? COCK : id === 'chicken' ? slot % COCK : slot;
  }

  #uncage(critter: Critter, { x, z }: Spot, turn: number): void {
    const { ground } = this.#scene;
    const { body, goal } = critter;
    const angle = turn * 2.1;
    const [atX, atZ] = [x + Math.cos(angle) * 0.09, z + Math.sin(angle) * 0.09];
    body.put(atX, ground.heightAt(x, z) + 0.03, atZ, angle);
    critter.begin('arrives', 1);
    critter.delay = COMES_OUT.first + turn * COMES_OUT.each;
    for (let side = 0; side < 8; side += 1) {
      const way = angle + side * 0.8;
      [goal.x, goal.z] = [x + Math.cos(way) * HOP, z + Math.sin(way) * HOP];
      if (ground.fits(critter.goer, goal.x, goal.z)) return;
    }
    ground.nearest(critter.goer, { x, z }, goal);
  }

  /** A piglet trots out of the cage, across the yard and in by the gap. */
  #uncagePig(critter: Critter, { x, z }: Spot): void {
    const { gap } = this.place.sty;
    const yaw = yawTowards(gap.x - x, gap.z - z);
    critter.body.put(x, this.#scene.ground.heightAt(x, z), z, yaw);
    this.#sty.letIn(critter);
  }

  /** Somewhere in the yard, about whatever one is about at this hour. */
  #scatter(critter: Critter): void {
    const { ground, random, home } = this.#scene;
    const { id, body, goer } = critter;
    if (id === 'pig') {
      this.#sty.settle(critter);
      this.#sty.weather(critter);
      return;
    }
    const mind = id === 'chicken' ? this.#hens : this.#ducks;
    if (home || (id === 'chicken' && this.#hens.isBrooder(critter))) {
      mind.tuck(critter);
      body.remember();
      return;
    }
    const { pan, pond } = this.place;
    const swims = id === 'duck' && this.#ducks.swims;
    const middle = id === 'chicken' ? pan : swims ? pond : pond.bank;
    const spot = { x: middle.x, z: middle.z };
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const [angle, out] = [random() * Math.PI * 2, 0.3 + random() * (swims ? 0.6 : 1.9)];
      [spot.x, spot.z] = [middle.x + Math.cos(angle) * out, middle.z + Math.sin(angle) * out];
      if (ground.fits(goer, spot.x, spot.z) && (!swims || ground.isAfloat(spot.x, spot.z))) break;
    }
    ground.nearest(goer, spot, spot);
    critter.along = 0;
    body.lie = body.wings = 0;
    body.put(spot.x, ground.heightAt(spot.x, spot.z), spot.z, random() * Math.PI * 2);
    critter.begin('stands', random() * 3);
  }

  /** Somebody comes into view after a while: everybody is where they would be by now. */
  #wake(): void {
    this.#sleeps = false;
    this.#ducks.launch(this.#scene.random() < 0.6);
    for (const critter of this.#animals) {
      this.#dress(critter);
      if (critter.doing === 'arrives' && critter.delay > 0) continue;
      if (critter.id !== 'pig' || critter.slot !== this.pig.slot) this.#scatter(critter);
    }
    this.#hens.regroup();
    this.#ducks.regroup();
  }

  /** They grow overnight, or behind one's back; not while somebody stands before them. */
  #grow(visitors: readonly Visitor[], asleep: boolean): void {
    let grown = false;
    for (const critter of this.#animals) {
      if (!critter.hasGrown || critter.slot === (critter.id === 'pig' ? this.pig.slot : null))
        continue;
      const { x, z } = critter.body;
      const isWatched =
        this.#sources.sees?.(x, z) ??
        visitors.some((visitor) => critter.distanceTo(visitor) < WATCHED);
      if (isWatched && !asleep) continue;
      this.#dress(critter);
      grown = true;
    }
    if (!grown) return;
    this.#animals = [...this.#animals];
    this.#hens.regroup();
    this.#ducks.regroup();
  }

  /** It is taken away in a cage: up into it from where it was, before whoever takes it. */
  #part({ id, slot, body }: Critter): void {
    if (this.#sleeps || (id === 'pig' && slot === this.pig.slot)) return;
    this.partings.find((each) => !each.busy)?.begin(body);
  }

  /** The one that is out goes about by itself; let in again, it goes on from where it stands. */
  #followPig(): void {
    const { slot } = this.pig;
    const sty = this.#sty;
    if (slot === sty.out) return;
    const was = sty.out;
    sty.out = slot;
    const critter = sty.flock.find((each) => each.slot === was);
    if (critter) sty.letIn(critter);
  }
}
