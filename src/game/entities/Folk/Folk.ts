import { MathUtils } from 'three';
import { patienceOf } from '../../../data/evening';
import {
  FOLK_CONFIG as CONFIG,
  holdOf,
  type FolkHold,
  type FolkPlacement,
  type FolkTask,
} from '../../../data/folk';
import type { Footing } from '../../navigation/Footway';
import type { Spot } from '../../navigation/Spot';
import type { Trip } from '../../navigation/HomeRoads';
import type { CylinderSolid } from '../../physics/Solid';
import type { Ease, Passerby } from '../../systems/Passerby';
import { wrapAngle, yawTowards, type Visitor } from '../Fauna/AnimalBody';
import { restingArms, type Arms } from '../Figure/dealPoses';
import { Waking } from '../Villager/Waking';
import { AFLOAT } from './bathing';
import { SideStep } from './SideStep';

/** A solid that goes where its owner goes. */
type MovingCylinder = { -readonly [Key in keyof CylinderSolid]: CylinderSolid[Key] };

/** Farmers shuffle along their row while they work: so far to either side, and so slowly. */
const SHUFFLE = { reach: 0.55, rate: 0.16 } as const;
const SHUFFLING: readonly FolkTask[] = ['plant', 'reap', 'pick'];
/** On a stool, or at an oar: they turn from the hips, and greet from where they sit. */
const SEATED: readonly FolkTask[] = ['sit', 'row', 'lounge', 'weave'];
/** Behind a table or a mat. */
const SELLING: readonly FolkTask[] = ['sell', 'sit'];
/** Whoever stands behind a table comes up to it to trade: so far, and in about this time. */
const COUNTER = { step: 0.36, rate: 9 } as const;
/** Without a word from the exchange for so long they are back at work. */
const DEAL_TIME = 0.1;
/** Slowly home, under a pole. */
const LOADED: readonly FolkTask[] = ['carry'];
/** They are on their feet already, and go home as they are. */
const AFOOT: readonly FolkTask[] = ['stroll', 'carry'];
/** Nobody looks up from a prayer, or in their sleep. */
const DEVOUT: readonly FolkTask[] = ['pray', 'kneel', 'chant', 'sleep'];
/** Seconds that it takes to get over a clap of thunder. */
const FRIGHT = 1.5;
/** However fast they run, the legs swing no farther than this many times a stroll. */
const FASTEST = 1.7;
/** So far under the ground is the body of somebody who is not there. */
const NOWHERE = -500;
/** Whoever is in the middle of a game, of a song, or of the river, is not to be photographed. */
const CARRIED_AWAY: readonly FolkTask[] = [
  'volley',
  'swim',
  'float',
  'splash',
  'row',
  'sing',
  'dance',
];
/** Whoever stands about like this has their hands and feet free to get out of the way. */
const NIMBLE: readonly FolkTask[] = ['stroll', 'carry', 'play', 'chat', 'sweep', 'serve'];

/**
 * Somebody of the crowd: at work at a spot, or on the way along a route. They stop for the player
 * instead of walking into them, look up when somebody comes near, and wave now and then. Greeted,
 * they leave their work, turn round to whoever it was and wave back. When a bicycle rings they
 * step aside, watch it go by, and go back to what they were doing. Whoever has something to sell or
 * to pay for does it by hand. In the evening they leave all that and walk home.
 */
export class Folk implements Passerby {
  readonly placement: FolkPlacement;
  readonly hold: FolkHold;
  readonly solid: MovingCylinder;
  x: number;
  y: number;
  z: number;
  yaw: number;
  previousX: number;
  previousY: number;
  previousZ: number;
  previousYaw: number;
  /** How far through a stride the legs are, and how much they swing. */
  stride = 0;
  pace = 0;
  /** Runs on for as long as somebody can see them; the poses are made from it. */
  clock: number;
  /** Turn of the head against the shoulders and of those against the hips, to the left. */
  headYaw = 0;
  twist = 0;
  /** How much of a wave there is, and how far they have laid down their work for it, 0 to 1. */
  wave = 0;
  heed = 0;
  /** How much they shake their head at what somebody has done, 0 to 1. */
  dismay = 0;
  /** And how much they shake a fist at somebody for it. */
  anger = 0;
  /** How far they pose for a picture, and how much they laugh once it is taken, 0 to 1. */
  posing = 0;
  glee = 0;
  /** How much they laugh at somebody who has fallen into a ditch, 0 to 1. */
  mirth = 0;
  /** How far they bend down to them with both hands, and how hard they pull, 0 to 1. */
  lent = 0;
  pull = 0;
  /** For whoever is in bed: how awake they are. */
  readonly waking: Waking | null;
  /** They have gone home for the night, and are nowhere to be seen. */
  home = false;
  /** The way home while they are on it, and how much of it lies behind them. */
  #trip: Trip | null = null;
  #walked = 0;
  /** How fast they go along it. */
  #tempo: number;
  /**
   * It rains: they run for a roof, stand under it, or are on their way back; null while the sky
   * leaves them in peace.
   */
  shelter: 'runs' | 'under' | 'returns' | 'stays' | null = null;
  /** Which way they look once they are there. */
  #outlook: number | null = null;
  /** How much they run with a hand over their head, and wait under a roof, 0 to 1. */
  hurried = 0;
  waiting = 0;
  /** The rain has caught them in the open: they have an umbrella, which is so far up, 0 to 1. */
  caught = false;
  shielded = 0;
  /** How much a clap of thunder has made them jump, 0 to 1. */
  fright = 0;
  readonly #footing: Footing = { x: 0, z: 0, yaw: 0 };
  /** The monk has knocked on the wooden fish in this step. */
  knocked = false;
  /** What their arms do for somebody they trade with. */
  readonly arms = restingArms();
  #dealing = 0;
  #forward = 0;
  /** How far they have got out of somebody's way, and how much they walk instead of working. */
  readonly aside = new SideStep();
  astir = 0;
  readonly #speed: number;
  readonly #random: () => number;
  readonly #heightAt: (x: number, z: number, from?: number) => number;
  /** How fast they walk home. */
  readonly #homeward: number;
  readonly #route: readonly (readonly [number, number])[];
  #next = 0;
  #step = 1;
  #halt = 0;
  #blocked = 0;
  #waving = 0;
  #sinceWave: number;
  /** For how much longer they face whoever greeted them, and how long until they notice. */
  #attending = 0;
  #slow = 0;
  /** For how much longer they are put out about something, or tell somebody off. */
  #dismayed = 0;
  #scolding = 0;
  /** For how much longer they look into a lens, and laugh into it; and where that is. */
  #smiling = 0;
  #gleeful = 0;
  readonly #lens = { x: 0, z: 0, facing: 0, speed: 0, riding: false };
  /** For how much longer they laugh, and at whom. */
  #laughing = 0;
  #funny: Spot | null = null;
  /** Both hands go out to somebody, for this step. */
  #lending = 0;
  #pulling = 0;
  /** Whether they stay for whoever they help, and look at them, in this step. */
  #helps = false;
  /** The hand goes up as soon as they have turned round. */
  #owesWave = false;
  /** Runs while they work along their row. */
  #rowTime: number;
  /** Where whoever plays at being them has got to; null for everybody who is only themselves. */
  #lead: { x: number; z: number; yaw: number } | null = null;

  constructor(
    placement: FolkPlacement,
    random: () => number,
    /** Height of what there is to stand on; `from` where they stand, if they come from there. */
    heightAt: (x: number, z: number, from?: number) => number,
  ) {
    this.placement = placement;
    this.hold = holdOf(placement);
    this.waking = placement.task === 'sleep' ? new Waking() : null;
    this.#random = random;
    this.#heightAt = heightAt;
    this.#route = placement.route ?? [];
    this.x = placement.x;
    this.z = placement.z;
    this.y = heightAt(this.x, this.z);
    this.yaw = placement.yaw;
    [this.previousX, this.previousY, this.previousZ] = [this.x, this.y, this.z];
    this.previousYaw = this.yaw;
    this.clock = random() * 30;
    this.#rowTime = this.clock;
    this.#sinceWave = random() * CONFIG.greet.pause;
    const { least, spread, child, carry, sweep, water, swim } = CONFIG.walk;
    this.#speed =
      placement.task === 'play'
        ? child
        : placement.task === 'carry'
          ? carry
          : placement.task === 'sweep'
            ? sweep
            : placement.task === 'water'
              ? water
              : placement.task === 'swim'
                ? swim
                : least + random() * spread;
    const { homeward } = CONFIG;
    const slow = placement.old === true || LOADED.includes(placement.task);
    this.#homeward =
      placement.child === true
        ? homeward.child
        : homeward.least * (slow ? homeward.slow : 1) +
          patienceOf(placement.seed) * homeward.spread;
    this.#tempo = this.#homeward;
    const { radius, height } = CONFIG;
    this.solid = {
      kind: 'cylinder',
      x: this.x,
      z: this.z,
      radius,
      minY: this.y - 0.3,
      maxY: this.y + height,
      // In the way of feet, not of eyes: neither a dog nor the camera is stopped by a crowd.
      unseen: true,
    };
  }

  /** Whether they keep their seat whatever happens. */
  get seated(): boolean {
    return !this.#trip && SEATED.includes(this.placement.task);
  }

  /** Where they live, and the way there, while they are on it. */
  get trip(): Trip | null {
    return this.#trip;
  }

  /** Whether they are at their work or play, and not at home or on the way there. */
  get atWork(): boolean {
    return !this.home && !this.#trip;
  }

  /** How fast they walk home, in meters per second. */
  get homeward(): number {
    return this.#homeward;
  }

  /** How far they still have to go home. */
  get left(): number {
    return this.#trip ? this.#trip.way.length - this.#walked : 0;
  }

  /** Off home, having come so far along the way already. */
  setOff(trip: Trip, walked = 0): void {
    this.#trip = trip;
    this.#tempo = this.#homeward;
    this.#outlook = null;
    this.aside.cancel();
    this.#walked = 0;
    this.#blocked = 0;
    if (walked > 0) this.hurry(walked / this.#homeward);
  }

  /** Off to a roof, or back from there, so fast; at the end they look that way. */
  runOff(how: 'runs' | 'returns', trip: Trip, tempo: number, outlook: number | null): void {
    this.setOff(trip);
    this.#tempo = tempo;
    this.#outlook = outlook;
    this.shelter = how;
    this.#attending = this.#waving = 0;
    this.#owesWave = false;
  }

  /** They have walked back to where they left off, and go on with it. */
  resume(): void {
    this.#trip = null;
    this.shelter = null;
    this.aside.cancel();
  }

  /** That was close! */
  flinch(): void {
    if (!this.waking && !this.home) this.fright = 1;
  }

  /** So many seconds of the way home, with nobody there to see it. */
  hurry(seconds: number): void {
    const trip = this.#trip;
    if (!trip) return;
    this.aside.cancel();
    this.#walked = Math.min(this.#walked + this.#tempo * seconds, trip.way.length);
    const footing = this.#footing;
    trip.way.at(this.#walked, footing);
    [this.x, this.z, this.yaw] = [footing.x, footing.z, footing.yaw];
    this.y = this.#heightAt(this.x, this.z);
    this.#settle();
  }

  /** They are not there: nobody bumps into them, until they come back or walk by. */
  sink(): void {
    const { solid } = this;
    if (solid.minY < NOWHERE / 2) return;
    solid.minY += NOWHERE;
    solid.maxY += NOWHERE;
  }

  /** And there they are again. */
  rise(): void {
    const { solid } = this;
    if (solid.minY > NOWHERE / 2) return;
    solid.minY -= NOWHERE;
    solid.maxY -= NOWHERE;
  }

  /** Somebody plays at being them, and is here in the step to come. */
  lead(x: number, z: number, yaw: number): void {
    this.#lead ??= { x, z, yaw };
    [this.#lead.x, this.#lead.z, this.#lead.yaw] = [x, z, yaw];
  }

  /** Nobody does any more: from here on they go by themselves. */
  release(): void {
    this.#lead = null;
  }

  /** The same, though they did not walk there: they are here all at once. */
  appear(x: number, z: number, yaw: number): void {
    this.lead(x, z, yaw);
    [this.x, this.z, this.yaw] = [x, z, yaw];
    this.y = this.#heightAt(x, z);
    [this.pace, this.astir] = [0, 0];
    this.aside.cancel();
    this.#settle();
  }

  /** Back at work in the morning, where they always are. */
  comeBack(): void {
    this.#trip = null;
    this.shelter = null;
    this.hurried = this.waiting = this.shielded = 0;
    this.caught = false;
    this.home = false;
    [this.x, this.z, this.yaw] = [this.placement.x, this.placement.z, this.placement.yaw];
    this.y = this.#heightAt(this.x, this.z);
    this.#next = 0;
    this.#step = 1;
    this.astir = 0;
    this.aside.cancel();
    this.#settle();
    this.rise();
  }

  #settle(): void {
    [this.previousX, this.previousY, this.previousZ] = [this.x, this.y, this.z];
    this.previousYaw = this.yaw;
  }

  /** Whether they have turned, or are turning, to somebody who greeted them. */
  get attending(): boolean {
    return this.#attending > 0 && this.#slow <= 0 && !this.aside.active;
  }

  get post(): FolkPlacement {
    return this.placement;
  }

  get sells(): boolean {
    return SELLING.includes(this.placement.task);
  }

  /** For this step: they turn to the player, and their arms do this. */
  deal(arms: Readonly<Arms>): void {
    this.#dealing = DEAL_TIME;
    Object.assign(this.arms, arms);
    this.#attending = Math.max(this.#attending, DEAL_TIME * 2);
    this.#slow = 0;
    this.#owesWave = false;
    this.#waving = 0;
    this.#sinceWave = 0;
  }

  /** Whether they are on their way somewhere. */
  get walking(): boolean {
    return this.#route.length > 0;
  }

  update(dt: number, player: Visitor): void {
    // Whoever is photographed has eyes for nothing but the lens.
    const visitor = this.#smiling > 0 ? this.#lens : player;
    this.previousX = this.x;
    this.previousY = this.y;
    this.previousZ = this.z;
    this.previousYaw = this.yaw;
    const beat = Math.floor(this.clock * CONFIG.knock);
    this.clock += dt;
    if (this.waking) {
      this.#sleep(dt, this.waking, visitor);
      return;
    }
    this.knocked =
      this.placement.task === 'chant' && Math.floor(this.clock * CONFIG.knock) !== beat;
    this.#slow = Math.max(this.#slow - dt, 0);
    if (this.aside.active) this.#makeRoom(dt, visitor);
    else if (this.#lead) this.#follow(dt, this.#lead);
    else if (this.attending)
      this.#attend(dt, this.#laughing > 0 ? (this.#funny ?? visitor) : visitor);
    else if (this.#trip) this.#walkHome(dt, visitor, this.#trip);
    else if (this.walking) this.#walk(dt, visitor);
    else this.#work(dt);
    this.#trade(dt);
    this.astir = MathUtils.damp(this.astir, this.#isAstir ? 1 : 0, 12, dt);
    this.y = this.#heightAt(this.x, this.z, this.#trip ? this.y : undefined);
    const { solid } = this;
    [solid.x, solid.z] = [this.x, this.z];
    [solid.minY, solid.maxY] = [this.y - 0.3, this.y + CONFIG.height];
    this.#notice(dt, this.#laughing > 0 ? (this.#funny ?? visitor) : visitor);
    this.#help(dt);
  }

  /** Up to the table for as long as somebody buys something, and back again. */
  #trade(dt: number): void {
    const deals = this.#dealing > 0;
    this.#dealing = Math.max(this.#dealing - dt, 0);
    if (!deals) {
      this.arms.hold = MathUtils.damp(this.arms.hold, 0, 14, dt);
      this.arms.reach = MathUtils.damp(this.arms.reach, 0, 14, dt);
      this.arms.busy = 0;
    }
    if (this.placement.task !== 'sell' || this.walking || this.aside.active || this.#trip) return;
    const before = this.#forward;
    this.#forward = MathUtils.damp(before, deals ? COUNTER.step : 0, COUNTER.rate, dt);
    const { x, z, yaw } = this.placement;
    this.x = x - Math.sin(yaw) * this.#forward;
    this.z = z - Math.cos(yaw) * this.#forward;
    this.stride += (this.#forward - before) * 5;
  }

  /** One step in bed: whoever is woken sits up and looks round for whoever it was. */
  #sleep(dt: number, waking: Waking, visitor: Visitor): void {
    waking.step(dt);
    const aside = wrapAngle(yawTowards(visitor.x - this.x, visitor.z - this.z) - this.yaw);
    const { head } = CONFIG.greet;
    const goal = waking.up > 0 ? MathUtils.clamp(aside, -head, head) : 0;
    this.headYaw = MathUtils.damp(this.headYaw, goal, 8, dt);
  }

  /** Somebody has greeted them: whoever is near enough turns round and waves back. */
  hail(x: number, z: number): void {
    if (this.#isDevout || this.shelter === 'runs') return;
    if (Math.hypot(x - this.x, z - this.z) >= CONFIG.greet.hail) return;
    // Some are quicker than others.
    if (this.#attending <= 0) this.#slow = (CONFIG.greet.delay * (this.placement.seed % 5)) / 4;
    this.#returnGreeting();
  }

  /** Somebody has undone their work: they turn round to them and shake their head. */
  deplore(): void {
    if (this.#dismayed > 0 || this.seated || this.#isDevout) return;
    this.#dismayed = CONFIG.greet.dismay;
    this.#attending = CONFIG.greet.dismay;
    this.#slow = CONFIG.greet.delay;
    this.#owesWave = false;
    this.#sinceWave = 0;
  }

  /** They have seen enough: they turn round to the player, shake a fist, and say what they think. */
  scold(seconds: number): void {
    if (this.#isDevout) return;
    this.#scolding = seconds;
    this.#attending = seconds;
    this.#slow = 0;
    this.#dismayed = 0;
    this.#owesWave = false;
    this.#waving = 0;
    this.#sinceWave = 0;
  }

  /** Somebody over there has fallen into a ditch: for so many seconds that is very funny. */
  laugh(seconds: number, at: Spot): void {
    if (this.#isDevout || this.waking || this.home || this.shelter === 'runs') return;
    if (this.#scolding > 0) return;
    this.#funny = at;
    this.#laughing = this.#attending = seconds;
    // Not everybody sees it at once.
    this.#slow = (CONFIG.greet.delay * (this.placement.seed % 5)) / 2;
    this.#owesWave = false;
    this.#waving = this.#sinceWave = 0;
  }

  /** Off to a spot on the edge of a ditch, to help somebody. Returns whether they go. */
  comeTo(x: number, z: number, far: number): boolean {
    this.#laughing = 0;
    return this.aside.leave(this, x, z, this.placement.seed, far);
  }

  /** For this step: they stay there, look at a spot, hold out both hands to it, and pull so hard. */
  lend(to: Spot, reach: number, pull: number): void {
    this.#helps = true;
    [this.#lending, this.#pulling] = [reach, pull];
    this.#funny = to;
    this.aside.keep();
  }

  #help(dt: number): void {
    this.#laughing = Math.max(this.#laughing - dt, 0);
    const laughs = this.#laughing > 0 && this.#slow <= 0 ? 1 : 0;
    this.mirth = MathUtils.damp(this.mirth, laughs, 9, dt);
    this.lent = MathUtils.damp(this.lent, this.#lending, 12, dt);
    this.pull = MathUtils.damp(this.pull, this.#pulling, 14, dt);
    this.#lending = this.#pulling = 0;
    this.#helps = false;
  }

  /** Somebody has something to say to them: they leave their work and look at them for so long. */
  listen(seconds: number): void {
    if (this.#isDevout) return;
    this.#scolding = 0;
    this.#attending = Math.max(this.#attending, seconds);
    this.#slow = 0;
    this.#sinceWave = 0;
  }

  /**
   * Somebody takes a picture of them, from there: they leave their work for so long, turn to the
   * lens, and pose. Returns whether they do.
   */
  smile({ x, z }: { readonly x: number; readonly z: number }, seconds: number): boolean {
    if (!this.canPose) return false;
    if (this.#smiling <= 0) this.#slow = (CONFIG.greet.delay * (this.placement.seed % 5)) / 4;
    [this.#lens.x, this.#lens.z] = [x, z];
    this.#smiling = seconds;
    this.#attending = Math.max(this.#attending, seconds);
    this.#owesWave = false;
    this.#waving = 0;
    this.#sinceWave = 0;
    return true;
  }

  /** It is taken: they laugh about it for so long, and go back to work. */
  rejoice(seconds: number): void {
    if (this.#smiling <= 0) return;
    this.#smiling = this.#gleeful = seconds;
    this.#attending = Math.max(this.#attending, seconds);
  }

  /** Whether they have a moment for a picture. */
  get canPose(): boolean {
    if (this.home || this.waking || this.#isDevout || this.aside.active || this.#lead) return false;
    if (this.#scolding > 0 || this.#dealing > 0 || this.shelter !== null) return false;
    return this.#trip !== null || !CARRIED_AWAY.includes(this.placement.task);
  }

  /** And it is all right again: they wave it away. */
  soothe(): void {
    this.#scolding = 0;
    this.#returnGreeting();
  }

  /** Whether they can get out of the way without leaving anything behind. */
  get nimble(): boolean {
    return this.ease === 'nimble';
  }

  /** Nobody runs from a prayer, or out of the water; and whoever sits or sells gets up last. */
  get ease(): Ease | null {
    const { task } = this.placement;
    if (this.home || this.waking) return null;
    if (this.#trip) return 'nimble';
    if (AFLOAT.includes(task) || task === 'row') return 'rooted';
    if (this.walking || NIMBLE.includes(task)) return 'nimble';
    return DEVOUT.includes(task) ? 'rooted' : 'settled';
  }

  get seed(): number {
    return this.placement.seed;
  }

  /** Whether they have just heard a bell. */
  get alarmed(): boolean {
    return this.aside.alarmed;
  }

  get #isDevout(): boolean {
    return !this.#trip && DEVOUT.includes(this.placement.task);
  }

  /** Whether they have let go of their work: whoever strolls or carries does that all the way home. */
  get #isAstir(): boolean {
    if (this.aside.active) return true;
    if (this.#lead) return this.pace > 0.12 && !AFOOT.includes(this.placement.task);
    return this.#trip !== null && !AFOOT.includes(this.placement.task);
  }

  groundAt(x: number, z: number): number {
    return this.#heightAt(x, z);
  }

  /** A bell rings nearby: they look up, unless they are asleep. */
  hear(): void {
    if (!this.waking) this.aside.hear();
  }

  /** Out of the way, to there. */
  stepAside(x: number, z: number): void {
    this.aside.leave(this, x, z, this.placement.seed);
  }

  /** A few quick steps to the side, a look at who is passing, and back. */
  #makeRoom(dt: number, visitor: Visitor): void {
    const { aside } = this;
    if (this.#scolding > 0) aside.keep();
    aside.step(dt, visitor);
    [this.x, this.z] = [aside.atX, aside.atZ];
    const most = CONFIG.turnRate * (aside.asked ? 2 : 1) * dt;
    // Whoever pulls goes backwards, and looks at whom they pull.
    const holds = this.#helps ? this.#funny : null;
    const heading = holds ? yawTowards(holds.x - this.x, holds.z - this.z) : aside.heading;
    this.yaw += MathUtils.clamp(wrapAngle(heading - this.yaw), -most, most);
    this.stride += aside.speed * dt * 4.6;
    this.pace = MathUtils.damp(this.pace, Math.min(aside.speed / 1.2, 1.4), 14, dt);
  }

  /** Wherever whoever plays at being them goes; from there they greet like everybody else. */
  #follow(dt: number, { x, z, yaw }: Readonly<Record<'x' | 'z' | 'yaw', number>>): void {
    const step = Math.hypot(x - this.x, z - this.z);
    [this.x, this.z, this.yaw] = [x, z, yaw];
    this.stride += step * 4.6;
    this.pace = MathUtils.damp(this.pace, Math.min(step / dt / 1.2, 1.5), 9, dt);
    if (this.#owesWave) {
      this.#owesWave = false;
      this.#greet();
    }
    this.#attending = Math.max(this.#attending - dt, 0);
  }

  #greet(): void {
    this.#waving = CONFIG.greet.time;
    this.#sinceWave = 0;
  }

  /** They will turn round, and wave when they have. */
  #returnGreeting(): void {
    this.#attending = CONFIG.greet.stay;
    this.#owesWave = true;
    this.#sinceWave = 0;
  }

  /** Stands still and turns round to whoever greeted them; on a stool, as far as it takes. */
  #attend(dt: number, visitor: Spot): void {
    const { turnRate, twist, head, facing } = CONFIG.greet;
    const towards = yawTowards(visitor.x - this.x, visitor.z - this.z);
    const reach = this.seated ? twist + head * 0.9 : 0;
    const home = this.seated ? wrapAngle(towards - this.placement.yaw) : 0;
    const goal = this.seated
      ? this.placement.yaw + home - MathUtils.clamp(home, -reach, reach)
      : towards;
    const off = wrapAngle(goal - this.yaw);
    const turn = MathUtils.clamp(off * 9, -turnRate, turnRate) * dt;
    this.yaw += Math.abs(turn) > Math.abs(off) ? off : turn;
    // They step round on the spot.
    this.stride += Math.abs(turn) * 2.4;
    this.pace = MathUtils.damp(this.pace, Math.min(Math.abs(off), 1) * 0.45, 12, dt);
    if (this.#owesWave && Math.abs(off) < facing) {
      this.#owesWave = false;
      this.#greet();
    }
    if (!this.#owesWave) this.#attending = Math.max(this.#attending - dt, 0);
  }

  /** Those who plant and reap move along their row; everybody else stays where they are. */
  #work(dt: number): void {
    const { task, x, z, yaw } = this.placement;
    this.pace = 0;
    // Whoever stepped aside turns back to what they were doing.
    const most = CONFIG.turnRate * dt;
    this.yaw += MathUtils.clamp(wrapAngle(yaw - this.yaw), -most, most);
    if (!SHUFFLING.includes(task)) return;
    this.#rowTime += dt;
    const along = Math.sin(this.#rowTime * SHUFFLE.rate) * SHUFFLE.reach;
    // To their side, seen from the way they face.
    const [toX, toZ] = [x + Math.cos(yaw) * along, z - Math.sin(yaw) * along];
    const moved = Math.hypot(toX - this.x, toZ - this.z);
    this.stride += moved * 5;
    this.pace = MathUtils.clamp(moved / dt, 0, 1);
    [this.x, this.z] = [toX, toZ];
  }

  #walk(dt: number, visitor: Visitor): void {
    const to = this.#route[this.#next];
    if (!to) return;
    const [dx, dz] = [to[0] - this.x, to[1] - this.z];
    const left = Math.hypot(dx, dz);
    if (left < CONFIG.corner) this.#turnCorner();
    const towards = yawTowards(dx, dz);
    const off = wrapAngle(towards - this.yaw);
    const most = CONFIG.turnRate * dt;
    this.yaw += MathUtils.clamp(off, -most, most);
    this.#halt = Math.max(this.#halt - dt, 0);

    const stopped = this.#halt > 0 || this.#isInTheWay(visitor, dx / left, dz / left, dt);
    // Nobody walks sideways: they turn first.
    const speed = stopped ? 0 : this.#speed * Math.max(Math.cos(off), 0);
    const step = Math.min(speed * dt, left);
    if (left > 1e-4) {
      this.x += (dx / left) * step;
      this.z += (dz / left) * step;
    }
    this.stride += step * 4.6;
    this.pace = MathUtils.damp(this.pace, speed / 1.2, 9, dt);
  }

  /** Along the way home. Whoever stands in front of them is waited for, and then walked round. */
  #walkHome(dt: number, visitor: Visitor, { way }: Trip): void {
    const footing = this.#footing;
    way.at(this.#walked, footing);
    const there = this.left <= 0 && this.#outlook !== null;
    const off = wrapAngle((there ? (this.#outlook ?? 0) : footing.yaw) - this.yaw);
    const most = CONFIG.turnRate * dt;
    this.yaw += MathUtils.clamp(off, -most, most);
    const [x, z] = [visitor.x - this.x, visitor.z - this.z];
    const ahead = -x * Math.sin(footing.yaw) - z * Math.cos(footing.yaw);
    const near = Math.hypot(x, z) < CONFIG.polite.distance && ahead > 0;
    this.#blocked = near ? this.#blocked + dt : 0;
    const waits = near && this.#blocked < (this.shelter === 'runs' ? 0.4 : CONFIG.polite.patience);
    const speed = waits || this.left <= 0 ? 0 : this.#tempo * Math.max(Math.cos(off), 0.1);
    this.#walked = Math.min(this.#walked + speed * dt, way.length);
    way.at(this.#walked, footing);
    const step = Math.hypot(footing.x - this.x, footing.z - this.z);
    [this.x, this.z] = [footing.x, footing.z];
    this.stride += step * 4.6;
    this.pace = MathUtils.damp(this.pace, Math.min(speed / 1.2, FASTEST), 9, dt);
  }

  #turnCorner(): void {
    const count = this.#route.length;
    if (this.placement.back === true) {
      if (this.#next + this.#step < 0 || this.#next + this.#step >= count) this.#step *= -1;
      this.#next = MathUtils.clamp(this.#next + this.#step, 0, count - 1);
    } else {
      this.#next = MathUtils.euclideanModulo(this.#next + this.#step, count);
    }
    const { chance, least, spread } = CONFIG.halt;
    if (this.placement.task !== 'play' && this.#random() < chance)
      this.#halt = least + this.#random() * spread;
  }

  /** The player stands in front of them: they wait, and after a while go back the other way. */
  #isInTheWay(visitor: Visitor, ahead: number, aside: number, dt: number): boolean {
    const [x, z] = [visitor.x - this.x, visitor.z - this.z];
    const near = Math.hypot(x, z) < CONFIG.polite.distance && x * ahead + z * aside > 0;
    if (!near) {
      this.#blocked = 0;
      return false;
    }
    this.#blocked += dt;
    if (this.#blocked > CONFIG.polite.patience) {
      this.#blocked = 0;
      this.#step *= -1;
      this.#next = MathUtils.euclideanModulo(this.#next + this.#step, this.#route.length);
    }
    return true;
  }

  #notice(dt: number, visitor: Spot): void {
    const { look, wave, pause, twist, head } = CONFIG.greet;
    const [dx, dz] = [visitor.x - this.x, visitor.z - this.z];
    const away = Math.hypot(dx, dz);
    const aside = wrapAngle(yawTowards(dx, dz) - this.yaw);
    // Nobody looks at what is behind their back, unless it has called out to them.
    this.aside.fade(dt);
    const { attending } = this;
    const seen = attending || ((away < look || this.alarmed) && Math.abs(aside) < 1.9);
    // Whoever greets does it with more than the eyes: the shoulders come round as well.
    const turned =
      attending || (seen && this.#waving > 0) ? MathUtils.clamp(aside, -twist, twist) : 0;
    this.twist = MathUtils.damp(this.twist, turned, 7, dt);
    this.headYaw = MathUtils.damp(
      this.headYaw,
      seen ? MathUtils.clamp(aside - this.twist, -head, head) : 0,
      attending ? 9 : 5,
      dt,
    );
    this.heed = MathUtils.damp(this.heed, attending ? 1 : 0, 8, dt);
    this.#smiling = Math.max(this.#smiling - dt, 0);
    this.#gleeful = Math.max(this.#gleeful - dt, 0);
    this.posing = MathUtils.damp(this.posing, attending && this.#smiling > 0 ? 1 : 0, 7, dt);
    this.glee = MathUtils.damp(this.glee, this.#gleeful > 0 ? 1 : 0, 9, dt);
    this.#dismayed = Math.max(this.#dismayed - dt, 0);
    this.#scolding = Math.max(this.#scolding - dt, 0);
    this.anger = MathUtils.damp(this.anger, this.#scolding > 0 ? 1 : 0, 9, dt);
    const put = this.#dismayed > 0 && attending && this.#waving <= 0 ? 1 : 0;
    this.dismay = MathUtils.damp(this.dismay, put, 7, dt);
    this.#sinceWave += dt;
    const { shelter } = this;
    const covers = shelter === 'stays' || (shelter === 'runs' && this.left > 0.6);
    const shielded = this.caught && shelter !== null && shelter !== 'under';
    this.shielded = MathUtils.damp(this.shielded, shielded ? 1 : 0, 6, dt);
    this.hurried = MathUtils.damp(this.hurried, covers && !shielded ? 1 : 0, 7, dt);
    this.waiting = MathUtils.damp(this.waiting, shelter === 'under' ? 1 : 0, 4, dt);
    this.fright = Math.max(this.fright - dt / FRIGHT, 0);
    if (shelter === 'runs') this.#sinceWave = 0;
    if (seen && away < wave && this.#sinceWave > pause && !this.#isDevout) {
      if (this.walking || this.#trip) this.#greet();
      else this.#returnGreeting();
    }
    this.#waving = Math.max(this.#waving - dt, 0);
    this.wave = MathUtils.damp(this.wave, this.#waving > 0 ? 1 : 0, 8, dt);
  }
}
