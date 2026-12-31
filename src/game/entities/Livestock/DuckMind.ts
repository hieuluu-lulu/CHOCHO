import type { Spot } from '../../navigation/Spot';
import { yawTowards, type AnimalCall } from '../Fauna/AnimalBody';
import type { Critter, Doing } from './Critter';
import type { BarnScene } from './BarnScene';
import { FlockMind } from './FlockMind';
import type { Den } from './Den';

/** They go for a swim, and come out again, all of them together: for so long, in seconds. */
const TURNS = {
  land: { least: 16, spread: 20 },
  water: { least: 34, spread: 34 },
} as const;
/** One waddles so far behind the other. */
const LINE = { behind: 0.36, late: 1.15 } as const;
/** A swim: how fast, how much of the pond they use, and how long one drifts in between. */
const SWIM = { speed: 0.34, reach: 0.7, turn: 1.7, drift: 3 } as const;
/** So far from the edge of the water they are out on it, and on land; or this close to their lawn, the first and
 * the others. */
const WITHIN = { water: -0.34, land: 0.72, lawn: [0.5, 1] } as const;
/** Past the crest of the bank they shake themselves. */
const AT_BANK = 0.3;

/** Con vịt: waddles in a line to the pond, swims, stands on its head, and shakes its tail. */
export class DuckMind extends FlockMind {
  /** Where they are off to, or are already; and for how much longer. */
  #turn: keyof typeof TURNS = 'land';
  #left = 8;
  /** In what order they go. */
  readonly #ahead: Critter[] = [];
  /** Where they are at home on land: between their hut and the bank. */
  readonly #lawn: Spot;

  /** How one holds itself while it is about something; anything else is standing about. */
  readonly #acts: Partial<Record<Doing, (critter: Critter, isOnWater: boolean) => void>> = {
    dips: ({ left }, isOnWater) => {
      this.stance.dip = isOnWater && left > 0.35 ? 1 : 0;
    },
    shakes: ({ done, isYoung }) => {
      this.stance.wag = 1;
      this.stance.shake = done < 0.6 ? 0.8 : 0;
      this.stance.wings = done > 0.55 && done < 0.95 && !isYoung ? 1 : 0;
    },
    goes: (critter) => {
      const { dt, ground } = this.scene;
      if (critter.walk(dt, ground, critter.gait.walk)) critter.left = 0;
    },
    pecks: ({ clock }) => {
      // It dabbles: quick small bites along the ground, bill flat.
      this.stance.quick = true;
      this.stance.bow = clock % 3 < 2.2 ? 0.86 + Math.sin(clock * 21) * 0.12 : 0;
    },
    preens: (critter) => {
      this.#preen(critter);
    },
    rests: ({ slot }) => {
      this.stance.lie = 1;
      this.stance.look = slot % 2 ? 2.5 : -2.5;
      this.stance.bow = 0.1;
      this.stance.shut = true;
    },
  };

  constructor(scene: BarnScene, den: Den) {
    super('duck', scene, den);
    const { bank } = scene.ground.place.pond;
    const { x, z } = den.hatch;
    this.#lawn = { x: x + (bank.x - x) * 0.35, z: z + (bank.z - z) * 0.35 };
  }

  /** Whether they are on the water, or on their way to it. */
  get swims(): boolean {
    return this.#turn === 'water';
  }

  /** The grown ones go first, and the ducklings after them. */
  regroup(): void {
    this.#ahead.length = 0;
    this.#ahead.push(...this.flock);
    this.#ahead.sort((one, other) => other.gait.radius - one.gait.radius || one.slot - other.slot);
  }

  override step(): void {
    const { dt, random, home } = this.scene;
    this.#left -= dt;
    if (this.#left <= 0 && !home) {
      this.#turn = this.#turn === 'land' ? 'water' : 'land';
      const { least, spread } = TURNS[this.#turn];
      this.#left = least + random() * spread;
      for (const critter of this.flock) if (critter.left > 1) critter.left = random();
    }
    if (home) [this.#turn, this.#left] = ['land', 9];
    super.step();
  }

  /** Straight onto the water: somebody has only just come close enough to see them. */
  launch(swims: boolean): void {
    this.#turn = swims ? 'water' : 'land';
    this.#left = 10 + this.scene.random() * 20;
  }

  protected override readonly goesInWater = true;

  /** The hut is for the night; whoever sits on eggs is a hen, and so is whoever crows or scratches. */
  protected override broods(): boolean {
    return false;
  }

  protected override wakes(): boolean {
    return false;
  }

  protected override rake(): void {
    // Its feet are made for something else.
  }

  protected override voiceOf(critter: Critter): AnimalCall {
    return critter.isYoung ? 'cheep' : 'quack';
  }

  protected override cryOf(critter: Critter): AnimalCall {
    return this.voiceOf(critter);
  }

  protected override idle(critter: Critter): void {
    const { body } = critter;
    const { ground } = this.scene;
    const isOnWater = ground.isAfloat(body.x, body.z);
    if (critter.doing === 'shakes' || critter.doing === 'dips') this.#potter(critter, isOnWater);
    else if (!this.#isThere(critter)) this.#waddle(critter);
    else if (isOnWater) this.#swim(critter);
    else this.#potter(critter, false);
  }

  /** One behind the other, to the bank and in; or out of the water again. */
  #waddle(critter: Critter): void {
    const { scene, stance } = this;
    const { dt, ground } = scene;
    const { pond } = ground.place;
    const { body, gait } = critter;
    const from = ground.outOfPond(body.x, body.z);
    const before = this.#before(critter);
    let speed = gait.walk * (critter.isYoung ? 1.35 : 1);
    if (critter.doing !== 'goes') critter.head('goes', body.x, body.z, 25);
    if (before && !this.#isThere(before)) {
      critter.track(before.body.x, before.body.z);
      const away = critter.distanceTo(before.body);
      if (away < LINE.behind + before.gait.radius * 0.5) {
        // It waits for its turn, and looks past the one before it.
        stance.look = Math.sin(critter.clock * 2.2) * 0.4;
        return;
      }
      if (away > LINE.late) speed *= 1.7;
    } else if (this.swims) critter.track(pond.x, pond.z);
    else critter.track(this.#lawn.x, this.#lawn.z);
    stance.wag = critter.clock % 3 < 0.6 ? 0.6 : 0;
    const arrived = critter.walk(dt, ground, speed, 0.12);
    if (!this.swims && from <= AT_BANK && ground.outOfPond(body.x, body.z) > AT_BANK) {
      // Out on dry land: the water goes off to all sides.
      critter.begin('shakes', 1.1);
      return;
    }
    if (arrived || critter.left <= 0) critter.begin('stands', 0.6);
  }

  /** The one that goes before this one; null for the first. */
  #before(critter: Critter): Critter | null {
    const at = this.#ahead.indexOf(critter);
    for (let index = at - 1; index >= 0; index -= 1) {
      const other = this.#ahead[index];
      if (other && other.along <= 0 && other.doing !== 'arrives' && other.doing !== 'dashes')
        return other;
    }
    return null;
  }

  /**
   * Whether one of them is where they are all going, and has made room at the bank for the next, who
   * knows the way from there.
   */
  #isThere(critter: Critter): boolean {
    const { body } = critter;
    const out = this.scene.ground.outOfPond(body.x, body.z);
    if (this.swims) return out < WITHIN.water;
    return (
      out > WITHIN.land ||
      critter.distanceTo(this.#lawn) < WITHIN.lawn[critter === this.#ahead[0] ? 0 : 1]
    );
  }

  /** To and fro on the water, and with the head under it. */
  #swim(critter: Critter): void {
    const { scene, stance } = this;
    const { ground, dt, random } = scene;
    const { pond } = ground.place;
    const { body, clock } = critter;
    if (critter.doing === 'goes') {
      const [dx, dz] = [critter.goal.x - body.x, critter.goal.z - body.z];
      // A duck on the water comes round in a bow.
      body.turn(yawTowards(dx, dz), SWIM.turn * dt);
      const isStopped = critter.paddle(dt, ground, SWIM.speed * (critter.isYoung ? 1.2 : 1));
      if (Math.hypot(dx, dz) > 0.16 && critter.left > 0 && !isStopped) return;
      critter.begin('stands', SWIM.drift * (0.4 + random()));
      return;
    }
    if (critter.doing === 'preens') this.#preen(critter);
    else {
      critter.paddle(dt, ground, SWIM.speed * 0.12);
      stance.look = Math.sin(clock * 1.3) * 0.5;
      stance.wag = clock % 4.3 < 0.5 ? 0.8 : 0;
    }
    if (critter.left > 0) return;
    const chance = random();
    if (chance < 0.24) critter.begin('dips', 1.7 + random() * 1.6);
    else if (chance < 0.36) critter.begin('preens', 2 + random() * 2);
    else {
      const angle = random() * Math.PI * 2;
      const out = Math.sqrt(random()) * SWIM.reach;
      critter.head(
        'goes',
        pond.x + Math.cos(angle) * pond.halfX * out,
        pond.z + Math.sin(angle) * pond.halfZ * out,
        7,
      );
    }
  }

  /** Bill along the feathers of its back. */
  #preen({ slot, clock }: Critter): void {
    this.stance.look = slot % 2 ? 2.2 : -2.2;
    this.stance.bow = 0.14 + Math.sin(clock * 12) * 0.06;
  }

  /** What a duck does on land; and what it finishes on the water. */
  #potter(critter: Critter, isOnWater: boolean): void {
    const { random } = this.scene;
    const { clock, body } = critter;
    const act = this.#acts[critter.doing];
    if (act) act(critter, isOnWater);
    else {
      this.stance.look = Math.sin(clock * 1.9) * 0.6;
      this.stance.wag = clock % 4 < 0.5 ? 0.8 : 0;
    }
    if (critter.left > 0) return;
    const chance = random();
    const lead = this.#before(critter);
    if (lead && critter.distanceTo(lead.body) > LINE.late)
      this.wander(critter, lead.body.x, lead.body.z, 0.6);
    else if (chance < 0.3 && this.wander(critter, body.x, body.z, 1.6)) return;
    else if (chance < 0.62) critter.begin('pecks', 2 + random() * 3);
    else if (chance < 0.8) critter.begin('preens', 2 + random() * 3);
    else if (chance < 0.87 && !this.hungry) critter.begin('rests', 6 + random() * 6);
    else critter.begin('stands', 1 + random() * 2);
  }
}
