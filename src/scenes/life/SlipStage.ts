import { Color, Group, MathUtils, Vector3, type Camera } from 'three';
import { SLIP_CONFIG as CONFIG, SOAK } from '../../data/ditch';
import type { ExpressionId } from '../../data/expressions';
import { createFolkLook, type FolkLook, type FolkPlacement } from '../../data/folk';
import { findBankWalk, type BankWalk } from '../../game/ditch/BankWalk';
import type { Haul } from '../../game/ditch/Ditches';
import { Soak } from '../../game/ditch/Soak';
import { Tumble, type TumbleEvent, type Tumbling } from '../../game/ditch/Tumble';
import { createToneRamp } from '../../game/entities/celShading';
import { createGreens, createSplats } from '../../game/entities/Cloth/soakShapes';
import { wrapAngle, yawTowards, type Visitor } from '../../game/entities/Fauna/AnimalBody';
import { balance, dabble } from '../../game/entities/Figure/ditchPoses';
import { FigureCrew } from '../../game/entities/Figure/FigureCrew';
import { HAT_LIFT, HAT_RADIUS } from '../../game/entities/Figure/figureSkull';
import type { FigurePart } from '../../game/entities/Figure/figureModel';
import { Folk } from '../../game/entities/Folk/Folk';
import { folkMember } from '../../game/entities/Folk/folkFace';
import { feelingOf } from '../../game/entities/Folk/folkFeelings';
import { createFolkPose, poseFolk } from '../../game/entities/Folk/folkPoses';
import { TumbleGesture } from '../../game/entities/Player/TumbleGesture';
import type { HomeRoads } from '../../game/navigation/HomeRoads';
import type { Stuck } from '../../game/pastimes/Rescue';
import type { CollisionWorld } from '../../game/physics/CollisionWorld';
import type { Chance } from '../../game/systems/Chances';
import type { Hush } from '../../game/systems/Hush';
import type { Passerby } from '../../game/systems/Passerby';
import type { Voices } from '../../game/systems/Voices';
import type { Bather, Bathing } from '../ditch/Bather';
import type { DitchStage } from '../DitchStage';
import type { LifePart } from './LifePart';

/** A child of the village with a leaf hat on, who is out and about by themselves. */
const CHILD: FolkPlacement = {
  ...{ x: 0, z: 0, yaw: 0, seed: 0, task: 'play', child: true, hat: 'leaf', hold: 'none' },
};
/** Wet cloth is darker, and what has been in the mud is browner. */
const [WATER, MUD] = [new Color('#1F2A2C'), new Color('#4C3A22')];
/** The hat of the crowd against that of the player, whom the green stuff was made for. */
const CROWN = { radius: 0.47, lift: 0.135 } as const;
/** Mud on a shirt that is as wide as this one: at a shoulder, the belly and the back. */
const SPLATS = [
  { at: 0.8, y: 0.25, size: 0.06, seed: 1.7 },
  { at: -1.3, y: 0.18, size: 0.085, seed: 3.1 },
  { at: 2.7, y: 0.16, size: 0.09, seed: 5.5 },
  { at: 3.8, y: 0.24, size: 0.055, seed: 0.8 },
] as const;
const SEEN = 70;
/** After so many seconds in the water it is very funny; and a little later they slap it. */
const [COMPOSED, BORED] = [1.05, 1.9];

type Phase = 'away' | 'walks' | 'falls' | 'leaves';
type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

export interface SlipStageSources {
  readonly ditch: DitchStage;
  readonly world: CollisionWorld;
  /** By which they run home afterwards. */
  readonly roads: HomeRoads | null;
  readonly player: Visitor;
  readonly hush: Hush;
  readonly floorAt: (x: number, z: number) => number;
  readonly random: () => number;
  readonly voices: Voices;
}

/**
 * Now and then it happens to somebody else: a child balances along the bank of a ditch, right where
 * the player can see it, and in they go. They sit there, laugh and slap the water, and are glad of a
 * hand; without one they climb out by themselves after a while, and run home to change.
 */
export class SlipStage implements LifePart, Chance {
  readonly id = 'ditch';
  readonly object = new Group();
  readonly pastimes = [] as const;
  readonly passersby: readonly Passerby[];
  /** The child, for whoever pulls people out of ditches. */
  readonly stuck: Stuck;
  readonly #sources: SlipStageSources;
  readonly #child: Folk;
  readonly #tones = createToneRamp();
  readonly #crew: FigureCrew;
  readonly #bather: Bather;
  readonly #soak = new Soak();
  readonly #gesture = new TumbleGesture(createFolkPose);
  readonly #stance = createFolkPose();
  readonly #pose = createFolkPose();
  readonly #where = new Vector3();
  /** Where they were a step ago, and are now; the same whoever moves them. */
  readonly #before = { x: 0, y: 0, z: 0, yaw: 0 };
  readonly #now = { x: 0, y: 0, z: 0, yaw: 0 };
  readonly #bathing: Mutable<Bathing> = {
    ...{ x: 0, y: 0, z: 0, facing: 0, sunk: false, soak: 0, afoot: true },
  };
  readonly #shown: Mutable<Tumbling> = {
    ...{ phase: 'teeter', style: 'behind', share: 0, time: 0, awaits: false, side: 1 },
  };
  #phase: Phase = 'away';
  #walk: BankWalk | null = null;
  #walked = 0;
  #tumble: Tumble | null = null;
  /** Whether somebody has pulled them out. */
  #helped = false;
  #clock = 0;

  constructor(sources: SlipStageSources) {
    this.#sources = sources;
    const { random, floorAt, ditch } = sources;
    this.#child = new Folk(CHILD, random, floorAt);
    this.#child.home = true;
    this.passersby = [this.#child];
    this.#bather = ditch.follower('kid');
    const look = createFolkLook(CHILD);
    const wet = { ...look, colors: wetColors(look) };
    this.#crew = new FigureCrew(
      'slipping-child',
      [folkMember(look), folkMember(wet, mess(wet))],
      this.#tones,
    );
    this.object.name = 'slipping-child';
    this.object.add(this.#crew.object);
    this.object.visible = false;
    const tumble = (): Tumble | null => this.#tumble;
    this.stuck = {
      name: null,
      seat: null,
      get x() {
        return tumble()?.seat.x ?? 0;
      },
      get z() {
        return tumble()?.seat.z ?? 0;
      },
      get sunk() {
        return tumble()?.ready ?? false;
      },
      haul: (haul: Haul) => {
        this.#helped = tumble()?.haul(haul) ?? false;
      },
    };
  }

  get on(): boolean {
    return this.#phase !== 'away';
  }

  begin(): boolean {
    const { ditch, world, player, hush, random } = this.#sources;
    if (this.on || hush.storm || ditch.falling) return false;
    const sees = (x: number, z: number): boolean => hush.sees(x, z);
    const walk = findBankWalk(ditch.ditches, world, player, sees, random);
    if (!walk) return false;
    this.#walk = walk;
    [this.#walked, this.#helped] = [0, false];
    this.#soak.clear();
    this.#child.home = false;
    this.#child.appear(walk.from.x, walk.from.z, yawTowards(walk.dirX, walk.dirZ));
    this.#follow();
    Object.assign(this.#before, this.#now);
    this.#phase = 'walks';
    return true;
  }

  step(dt: number): void {
    if (!this.on) return;
    this.#clock += dt;
    Object.assign(this.#before, this.#now);
    switch (this.#phase) {
      case 'away':
        return;
      case 'walks':
        this.#balance(dt);
        break;
      case 'falls':
        this.#sit(dt);
        break;
      case 'leaves':
        this.#child.update(dt, this.#sources.player);
        this.#follow();
        if (this.#isGone()) this.#vanish();
        break;
    }
    this.#soak.step(dt);
    const tumble = this.#tumble;
    poseFolk(this.#child, this.#stance, this.#clock);
    if (this.#phase === 'walks') balance(this.#stance, this.#clock);
    this.#gesture.step(dt, tumble ? this.#tell(tumble) : null, this.#stance);
    const { x, y, z, yaw } = this.#now;
    const bathing = this.#bathing;
    [bathing.x, bathing.y, bathing.z, bathing.facing] = [x, y, z, yaw];
    bathing.sunk = tumble?.sunk ?? false;
    if (bathing.sunk && this.#soak.level !== SOAK.green) this.#soak.dunk();
    bathing.soak = this.#soak.level;
    bathing.afoot = !tumble || tumble.dripping;
    this.#bather.step(dt, bathing);
  }

  update(alpha: number, time: number): void {
    this.object.visible = this.on;
    if (!this.on) return;
    const wet = this.#soak.level >= SOAK.wet;
    const { lerp } = MathUtils;
    const [from, to] = [this.#before, this.#now];
    const yaw = from.yaw + wrapAngle(to.yaw - from.yaw) * alpha;
    const [x, y, z] = [
      lerp(from.x, to.x, alpha),
      lerp(from.y, to.y, alpha),
      lerp(from.z, to.z, alpha),
    ];
    this.#where.set(x, y, z);
    const [shown, hidden] = wet ? [1, 0] : [0, 1];
    Object.assign(this.#pose, this.#stance);
    this.#gesture.pose(this.#pose);
    if (this.#dabbles) dabble(this.#pose, this.#clock);
    this.#crew.hide(hidden);
    this.#crew.place(shown, x, y, z, yaw);
    this.#crew.pose(shown, this.#pose);
    this.#crew.feel(shown, this.#feeling, time);
  }

  cull(camera: Camera): void {
    this.object.visible &&= camera.position.distanceTo(this.#where) < SEEN;
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['slip.phase'] = this.#phase === 'falls' ? (this.#tumble?.phase ?? '') : this.#phase;
    info['slip.x'] = this.#now.x;
    info['slip.z'] = this.#now.z;
  }

  reset(): void {
    this.#vanish();
  }

  dispose(): void {
    this.#crew.dispose();
    this.#tones.dispose();
  }

  /** Along the crest, one foot before the other, and off it at the end. */
  #balance(dt: number): void {
    const walk = this.#walk;
    if (!walk) return;
    const { from, dirX, dirZ, length, fall } = walk;
    this.#walked = Math.min(this.#walked + CONFIG.walk * dt, length);
    const yaw = yawTowards(dirX, dirZ);
    this.#child.lead(from.x + dirX * this.#walked, from.z + dirZ * this.#walked, yaw);
    this.#child.update(dt, this.#sources.player);
    this.#follow();
    if (this.#sources.hush.storm) this.#runHome();
    else if (this.#walked >= length) {
      const { random } = this.#sources;
      const how = { style: 'behind', begins: 'teeter', side: random() < 0.5 ? -1 : 1 } as const;
      this.#tumble = new Tumble(fall, this.#now, yaw, how, this.#onTumble);
      this.#phase = 'falls';
    }
  }

  #sit(dt: number): void {
    const tumble = this.#tumble;
    if (!tumble) return;
    // It has begun to pour: out of there, and home.
    if (this.#sources.hush.storm) tumble.wait(0);
    tumble.step(dt);
    const { position, facing } = tumble;
    const now = this.#now;
    [now.x, now.y, now.z, now.yaw] = [position.x, position.y, position.z, facing];
    if (tumble.over) this.#runHome();
  }

  readonly #onTumble = (event: TumbleEvent): void => {
    const { voices } = this.#sources;
    if (event === 'slip') voices.say({ who: 'kid', line: 'slip', tone: 'kind' }, 1.4);
    else if (event === 'splash') this.#tumble?.wait(CONFIG.patience);
    else if (event === 'spit')
      voices.say({ who: 'kid', line: 'stuck', tone: 'kind' }, CONFIG.calls);
    else if (event === 'out' && this.#helped)
      voices.say({ who: 'kid', line: 'pulled', tone: 'kind' }, CONFIG.calls);
  };

  #runHome(): void {
    const { roads, random } = this.#sources;
    const { x, z, yaw } = this.#now;
    this.#tumble = null;
    this.#phase = 'leaves';
    this.#child.appear(x, z, yaw);
    this.#child.release();
    const trip = roads?.leadHome(this.#now, random, () => 0);
    if (trip) this.#child.setOff(trip);
    this.#follow();
  }

  #isGone(): boolean {
    const { player, hush } = this.#sources;
    const { x, z, trip, left } = this.#child;
    if (trip && left <= 0) return true;
    return Math.hypot(player.x - x, player.z - z) > CONFIG.gone && !hush.sees(x, z);
  }

  #vanish(): void {
    this.#child.home = true;
    this.#child.resume();
    this.#tumble = this.#walk = null;
    this.#soak.clear();
    this.#phase = 'away';
  }

  /** They are wherever their own feet have taken them. */
  #follow(): void {
    const { x, y, z, yaw } = this.#child;
    Object.assign(this.#now, { x, y, z, yaw });
  }

  /** For whoever poses them: they only hold out a hand to somebody who is near. */
  #tell(tumble: Tumble): Tumbling {
    const { player } = this.#sources;
    const { phase, style, share, time, side, awaits } = tumble;
    const near = Math.hypot(player.x - this.#now.x, player.z - this.#now.z) < CONFIG.begs;
    return Object.assign(this.#shown, { phase, style, share, time, side, awaits: awaits && near });
  }

  /** Nobody has come yet, and they have wiped the water out of their eyes. */
  get #dabbles(): boolean {
    const { phase, time, awaits } = this.#shown;
    return this.#tumble !== null && phase === 'sit' && time > BORED && !awaits;
  }

  get #feeling(): ExpressionId {
    if (this.#phase === 'walks') return 'focused';
    if (!this.#tumble) return feelingOf(this.#child);
    const { phase, time } = this.#shown;
    if (phase === 'sit' && time > COMPOSED) return 'laughing';
    return this.#gesture.face ?? 'happy';
  }
}

function wetColors({ colors }: FolkLook): FolkLook['colors'] {
  const wet = (color: string): string =>
    `#${new Color(color).lerp(WATER, 0.3).lerp(MUD, 0.2).getHexString()}`;
  return { ...colors, top: wet(colors.top), legs: wet(colors.legs), trim: wet(colors.trim) };
}

/** What they bring along out of the ditch. */
function mess({ build }: FolkLook): FigurePart[] {
  const greens = createGreens()
    .translate(0, -HAT_LIFT, 0)
    .scale(CROWN.radius / HAT_RADIUS, 1, CROWN.radius / HAT_RADIUS)
    .translate(0, CROWN.lift, 0.01);
  const mud = createSplats(SPLATS, (y) => build * (0.222 - Math.max(y - 0.12, 0) * 0.14), 0.84);
  return [
    { bone: 'head', geometry: greens, color: '#FFFFFF' },
    { bone: 'torso', geometry: mud, color: '#FFFFFF' },
  ];
}
