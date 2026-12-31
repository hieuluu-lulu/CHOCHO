import type { AnimalCall } from '../Fauna/AnimalBody';
import type { Critter, Doing } from './Critter';
import type { BarnScene } from './BarnScene';
import { FlockMind } from './FlockMind';
import type { Den } from './Den';

/** How far a cock throws his head back; and how long he does, how often, and before sunrise. */
const CROW = { back: -0.55, lasts: 1.9, day: 48, dawn: 11 } as const;
/** Chicks keep this close to whoever they run after. */
const BROOD = { near: 0.34, far: 1.1, hurry: 2.4 } as const;
/** How far they stroll, and that they go no farther from the middle of things. */
const STROLL = 2.6;

/** Con gà: scratches, pecks, bathes in the dust and struts about, with the chicks at her heels. */
export class HenMind extends FlockMind {
  /** Whether the first hen sits on eggs. */
  brooding = false;
  protected override readonly goesInWater = false;
  #mother: Critter | null = null;

  /** How she holds herself while she is about something; anything else is standing about. */
  readonly #acts: Partial<Record<Doing, (critter: Critter) => void>> = {
    pecks: ({ clock }) => {
      // Three times, and then a look whether anybody is about.
      const beat = (clock * 1.7) % 4;
      this.stance.quick = true;
      if (beat < 3) this.stance.bow = Math.abs(Math.sin(beat * Math.PI));
      else this.stance.look = Math.sin(clock * 2.3) * 0.7;
    },
    scratches: () => {
      this.stance.bow = 0.3;
    },
    goes: (critter) => {
      const { dt, ground } = this.scene;
      const { walk, run } = critter.gait;
      const hurries = critter.isYoung && critter.distanceTo(critter.goal) > 0.5;
      this.stance.wings = hurries ? 0.5 : 0;
      if (critter.walk(dt, ground, hurries ? run : walk)) critter.left = 0;
    },
    bathes: ({ clock, done }) => {
      // Down in the dust, feathers up, and now and then a wing throws some of it over the back.
      const throws = clock % 2.6 < 0.9 && done > 0.8;
      this.stance.lie = this.stance.fluff = 1;
      this.stance.shake = throws ? 0.75 : 0;
      this.stance.wings = throws ? 0.2 : 0;
      this.stance.look = Math.sin(clock * 0.9) * 0.5;
    },
    preens: ({ slot, clock }) => {
      this.stance.look = slot % 2 ? 2.1 : -2.1;
      this.stance.bow = 0.16 + Math.sin(clock * 13) * 0.07;
    },
    rests: ({ clock }) => {
      this.stance.lie = 1;
      this.stance.fluff = 0.5;
      this.stance.shut = clock % 9 < 5;
    },
    shakes: ({ done }) => {
      this.stance.fluff = 1;
      this.stance.shake = done < 0.7 ? 1 : 0;
    },
  };

  constructor(scene: BarnScene, den: Den) {
    super('chicken', scene, den);
  }

  /** Whoever has just come, gone or grown up: somebody else may lead the chicks now. */
  regroup(): void {
    this.#mother = this.flock.find(({ look }) => look.growth === 'grown' && !look.cock) ?? null;
  }

  isBrooder(critter: Critter): boolean {
    return this.brooding && critter === this.#mother;
  }

  /** The hen that sits on the eggs, as whoever laid them there has it: the first that is grown. */
  protected override broods(critter: Critter): boolean {
    return this.isBrooder(critter);
  }

  /** From his perch, while everybody else would rather sleep on. */
  protected override wakes(critter: Critter): boolean {
    if (!critter.isCock || !this.scene.dawn) return false;
    if (critter.doing !== 'crows' && critter.untilCrow > CROW.dawn) critter.untilCrow = CROW.dawn;
    return this.#crows(critter);
  }

  protected override voiceOf(critter: Critter): AnimalCall {
    return critter.body.shape === 'chick' ? 'peep' : 'cluck';
  }

  protected override cryOf(critter: Critter): AnimalCall {
    return critter.body.shape === 'chick' ? 'peep' : 'cackle';
  }

  protected override rake(critter: Critter): void {
    // Three rakes, left and right in turn, on the spot.
    critter.body.pace = 0.75;
    critter.body.stride += 0.32;
  }

  protected override idle(critter: Critter): void {
    if (critter.isCock && this.#crows(critter)) return;
    if (critter.body.shape === 'chick') this.#tagAlong(critter);
    this.#potter(critter);
  }

  /** Ò ó o! Before first light one after another, and now and then by day. */
  #crows(critter: Critter): boolean {
    const { scene, stance } = this;
    if (critter.doing === 'crows') {
      stance.bow = CROW.back;
      stance.wings = critter.done < 0.6 ? 1 : 0;
      if (critter.left <= 0) critter.begin(critter.along > 0 ? 'den' : 'stands', 1);
      return true;
    }
    critter.untilCrow -= scene.dt;
    if (critter.untilCrow > 0 || critter.doing === 'bathes') return false;
    critter.untilCrow = (scene.dawn ? CROW.dawn : CROW.day) * (0.6 + scene.random());
    critter.begin('crows', CROW.lasts);
    scene.call('crow', critter.body);
    return true;
  }

  /** After her, wherever she goes; and without a hen, after the first of them. */
  #tagAlong(critter: Critter): void {
    const { scene, flock } = this;
    const lead = this.#mother && this.#mother.along <= 0 ? this.#mother : flock[0];
    if (!lead || lead === critter || lead.along > 0 || lead.doing === 'arrives') return;
    const away = critter.distanceTo(lead.body);
    const { near, far, hurry } = BROOD;
    if (critter.doing === 'goes' && critter.left > 0) {
      // Whoever runs after somebody runs to where she is now.
      if (away > far) this.#beside(critter, lead);
      return;
    }
    if (away > far) {
      this.#beside(critter, lead);
      return;
    }
    // They creep together when she sits down.
    if (lead.body.lie > 0.6 && critter.doing !== 'rests' && critter.left <= 0) {
      if (away < near + lead.gait.radius) critter.begin('rests', 3 + scene.random() * 4);
      else this.#beside(critter, lead);
    }
    if (critter.doing === 'goes') critter.left = Math.min(critter.left, hurry);
  }

  #beside(critter: Critter, lead: Critter): void {
    const { ground } = this.scene;
    const angle = critter.slot * 1.9 + Math.floor(lead.clock / 7);
    const out = BROOD.near + (lead.isYoung ? 0 : lead.gait.radius * 0.6);
    const { spot } = this;
    [spot.x, spot.z] = [lead.body.x + Math.cos(angle) * out, lead.body.z + Math.sin(angle) * out];
    ground.nearest(critter.goer, spot, spot);
    if (critter.doing === 'goes') critter.track(spot.x, spot.z);
    else critter.head('goes', spot.x, spot.z, 6);
  }

  /** A while of whatever a hen does all day. */
  #potter(critter: Critter): void {
    const act = this.#acts[critter.doing];
    if (act) act(critter);
    else {
      this.stance.look = Math.sin(critter.clock * 2.3) * 0.7;
      this.stance.bow = this.hungry && critter.clock % 5 < 2 ? 0.5 : 0;
    }
    if (critter.left <= 0) this.#next(critter);
  }

  #next(critter: Critter): void {
    const { random } = this.scene;
    const { doing, isYoung, body } = critter;
    // A bath in the dust ends with a good shake, and everything else with a look around.
    if (doing === 'bathes') {
      critter.begin('shakes', 1);
      return;
    }
    if (doing === 'scratches') {
      critter.begin('pecks', 1.2 + random() * 2);
      return;
    }
    const chance = random();
    if (chance < 0.34 && this.wander(critter, body.x, body.z, STROLL)) return;
    if (chance < 0.62) critter.begin('pecks', 2 + random() * 4);
    else if (chance < 0.8 && !isYoung) critter.begin('scratches', 0.8 + random() * 0.5);
    else if (chance < 0.86 && !isYoung && !this.hungry) critter.begin('bathes', 6 + random() * 7);
    else if (chance < 0.93) critter.begin('preens', 1.5 + random() * 2);
    else critter.begin('stands', 0.8 + random() * 1.6);
  }
}
