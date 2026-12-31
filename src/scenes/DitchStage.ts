import { Group, Vector3 } from 'three';
import {
  DITCH_CONFIG,
  FLINGS,
  ONLOOKERS,
  SOAK,
  TUMBLES,
  type SoakLevel,
  type TumbleStyle,
} from '../data/ditch';
import type { OutfitId } from '../data/outfits';
import { PLAYER_CONFIG } from '../data/playerConfig';
import type { Ditches, Haul } from '../game/ditch/Ditches';
import { Footing, type Slip } from '../game/ditch/Footing';
import { Soak } from '../game/ditch/Soak';
import { Tumble, type TumbleEvent, type Tumbling } from '../game/ditch/Tumble';
import { DitchWater } from '../game/entities/Ditch/DitchWater';
import { wrapAngle, yawTowards, type Visitor } from '../game/entities/Fauna/AnimalBody';
import type { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import type { PlayerActions } from '../game/input/PlayerActions';
import type { Spot } from '../game/navigation/Spot';
import type { CollisionWorld, Point3 } from '../game/physics/CollisionWorld';
import type { RideSystem } from '../game/systems/RideSystem';
import type { SoundCue } from '../game/audio/soundCues';
import { createRandom } from '../utils/createRandom';
import { Bather, type Bathing } from './ditch/Bather';

export interface DitchSources {
  readonly world: CollisionWorld;
  readonly ditches: Ditches;
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  readonly ride: RideSystem;
  /** Whether the player has a reason to look where they tread: a talk, a game, something to carry. */
  readonly minds: () => boolean;
  readonly outfit: () => OutfitId;
  readonly onHeard: (cue: SoundCue, spot: Spot, gain?: number) => void;
  /** Whoever else is about, and may have fallen in as well; nobody outside of a room. */
  readonly fellows: () => readonly Fellow[];
}

/** A friend, by what their window tells: a `Companion` is one. */
export interface Fellow {
  readonly feet: Readonly<Point3>;
  readonly yaw: number;
  /** Whether they sit in a ditch, and how wet and muddy they are. */
  readonly sunk: boolean;
  readonly soak: number;
  readonly afoot: boolean;
}

/** Who has fallen in: the player, a friend of theirs, or a child of the village. */
export type Fallen = 'self' | 'friend' | 'kid';

/** What others take notice of. */
export interface DitchWatcher {
  /** Ùm! Somebody has fallen in, here. */
  readonly splashed: (spot: Spot, who: Fallen) => void;
  /** The player is about to, is out again, and so on. */
  readonly tumbled: (event: TumbleEvent) => void;
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };
type Racket = Mutable<Visitor>;
interface Follower {
  readonly bather: Bather;
  readonly who: Mutable<Bathing>;
}

/** Two who sit in there have so much room between them. */
const BESIDE = 0.85;
/** A friend's window tells what became of the bicycle within so many seconds. */
const HEARS_OF_IT = 0.5;
/** Whoever has fallen in goes where the fall takes them, and not on from there. */
const STILL = new Vector3();
/** Fixes how somebody goes down, one time after the other. */
const SEED = 2212;
/** In the water one looks at whoever sits there from a little farther up. */
export const DITCH_VIEW = 0.42;

/**
 * Té xuống mương: whoever runs or rides over the edge of a ditch falls in, sits there with a
 * lotus leaf on their hat, and climbs out again, soaking wet. It takes the player over for as long
 * as that lasts, much as a boat does, and shows the water for everybody who falls in: the player,
 * their friends, and whoever else.
 */
export class DitchStage {
  readonly object = new Group();
  readonly water: DitchWater;
  readonly #sources: DitchSources;
  readonly #footing: Footing;
  readonly #random = createRandom(SEED);
  readonly #soak = new Soak();
  readonly #bather: Bather;
  readonly #others = new Map<Fellow, Follower>();
  readonly #self: Mutable<Bathing> = {
    ...{ x: 0, y: 0, z: 0, facing: 0, sunk: false, soak: 0, afoot: true },
  };
  #tumble: Tumble | null = null;
  #bank: Spot | null = null;
  /** Seconds until they may fall in again. */
  #rest = 0;
  #falls = 0;
  /** How fast they ran before their feet slipped, for a jump that comes a moment late. */
  #pace = 0;
  #outfit: OutfitId | null = null;
  /** Whether they have let go of the stick since they fell: only then moving on means anything. */
  #letGo = false;
  /** Told of whatever happens, by whoever looks after all those who see it. */
  watcher: DitchWatcher | null = null;
  /** A splash frightens whatever has wings: where, and for how much longer. */
  readonly #racket: Racket = { x: 0, z: 0, facing: 0, speed: ONLOOKERS.racket.speed, riding: true };
  #noise = 0;
  /** Whether the bicycle they have just sat on has tipped over, for as long as that matters. */
  #thrown: { readonly spilled: () => boolean; left: number } | null = null;
  #odd = 0;

  constructor(sources: DitchSources) {
    this.#sources = sources;
    const { world, ditches, player } = sources;
    this.#footing = new Footing(world, ditches, player);
    this.water = new DitchWater(createRandom(SEED + 1));
    this.#bather = this.follower('self');
    this.object.name = 'ditch';
    this.object.add(this.water.object);
  }

  /** Has the water take notice of somebody who may fall in: the player, or whoever else. */
  follower(who: Fallen): Bather {
    return new Bather(this.water, this.#sources.world, (x, z) => {
      this.#splashed(x, z, who);
    });
  }

  get ditches(): Ditches {
    return this.#sources.ditches;
  }

  /** Where somebody has just fallen in, for dogs that wonder what that was; null for nowhere. */
  get oddity(): Spot | null {
    return this.#odd > 0 ? this.#racket : null;
  }

  /** What animals make of a splash; null while there is none. */
  get racket(): Racket | null {
    return this.#noise > 0 ? this.#racket : null;
  }

  /** Where they sit in the water; null for whoever does not. */
  get seat(): Point3 | null {
    return this.#tumble?.sunk ? this.#tumble.seat : null;
  }

  /** Whether they could take a hand now; and they stay where they are for it, for so long. */
  get ready(): boolean {
    return this.#tumble?.ready ?? false;
  }

  await(seconds: number): void {
    this.#tumble?.wait(seconds);
  }

  /** Somebody has hold of both their hands. Returns whether they come along. */
  haul(haul: Haul): boolean {
    return this.#tumble?.haul(haul) ?? false;
  }

  /** Whoever wanted to help is pulled in, beside them. Returns whether there is room. */
  slipIn(): boolean {
    return this.#goIn('teeter', BESIDE);
  }

  /**
   * The friend they sat behind is off the bicycle. If that turns out to lie there in a moment, they
   * have ridden into a ditch: then whoever sat behind flies in as well.
   */
  letGo(spilled: () => boolean): void {
    this.#thrown = { spilled, left: HEARS_OF_IT };
  }

  /** Whether the player is on their way into a ditch, or out of it. */
  get falling(): boolean {
    return this.#tumble !== null;
  }

  /** How far that has got, for whoever poses them. */
  get tumbling(): Tumbling | null {
    return this.#tumble;
  }

  /** Whether they sit in the water, where they can be pulled out. */
  get sunk(): boolean {
    return this.#tumble?.sunk ?? false;
  }

  /** Whether they are in the water, or on their way out of it. */
  get wet(): boolean {
    return this.#tumble?.wet ?? false;
  }

  /** How wet and muddy they are. */
  get soak(): SoakLevel {
    return this.#soak.level;
  }

  /** The player gets wet, or muddy, without any ditch: from a pig, that is. */
  soil(level: SoakLevel): void {
    this.#soak.raise(level);
  }

  /** Where on the bank a dog comes to have a look at them; null once they are on their way. */
  get bank(): Spot | null {
    return this.#tumble ? this.#bank : null;
  }

  /** How often they have fallen in. */
  get falls(): number {
    return this.#falls;
  }

  /**
   * One step of whoever has fallen in, instead of one of their own. What they press only counts
   * once they are out again: then moving on ends it.
   */
  carry(dt: number, input: PlayerActions): void {
    const { player } = this.#sources;
    const tumble = this.#tumble;
    if (!tumble) return;
    const slipping = tumble.phase === 'teeter' && tumble.time < DITCH_CONFIG.hop;
    if (slipping && input.jumpPressed) {
      // Just in time: over it goes.
      this.#tumble = null;
      player.launch(this.#pace, PLAYER_CONFIG.jumpSpeed);
      return;
    }
    const wants = input.moveX !== 0 || input.moveY !== 0;
    this.#letGo ||= !wants;
    if (wants && tumble.time > DITCH_CONFIG.collect) {
      tumble.leave();
      if (this.#letGo) tumble.rise();
    }
    tumble.step(dt);
    player.carry(tumble.position, STILL, tumble.facing);
    if (tumble.over) this.#getOver();
  }

  /** After the player has moved on their own feet, or wheels: whether they still have them. */
  watch(): void {
    if (this.#tumble) return;
    const { player, ride, minds } = this.#sources;
    const busy = this.#rest > 0 || minds();
    const { ridden } = ride;
    const slip = ridden ? this.#footing.onWheels(ridden, busy) : this.#footing.onFoot(busy);
    if (!slip) return;
    if (slip.begins === 'fling') this.#spill();
    this.#fall(slip);
    player.cancelBufferedJump();
  }

  /** The player was taken along by something else in this step. */
  ignore(): void {
    this.#footing.reset();
  }

  /** One step of the water, and of the clothes that dry; call it after `watch`. */
  step(dt: number): void {
    const { player, outfit } = this.#sources;
    this.#rest = Math.max(this.#rest - dt, 0);
    this.#flyAlong(dt);
    this.#soak.step(dt);
    // Something else to put on, or a proper bath.
    const changed = this.#outfit !== null && this.#outfit !== outfit();
    if (changed || player.swimming) this.#soak.clear();
    this.#outfit = outfit();
    const self = this.#self;
    ({ x: self.x, y: self.y, z: self.z } = player.position);
    self.facing = player.facing;
    self.sunk = this.sunk;
    if (self.sunk && this.#soak.level !== SOAK.green) this.#soak.dunk();
    self.soak = this.#soak.level;
    self.afoot = player.grounded && !this.#sources.ride.riding;
    this.#bather.step(dt, self);
    this.#follow(dt);
    this.water.step(dt);
    this.#noise = Math.max(this.#noise - dt, 0);
    this.#odd = Math.max(this.#odd - dt, 0);
  }

  update(time: number): void {
    this.water.update(time);
  }

  /** The player was put somewhere else. */
  reset(): void {
    this.#tumble = this.#thrown = null;
    this.#rest = 0;
    this.#soak.clear();
    this.#footing.reset();
    this.water.clear();
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['ditch.phase'] = this.#tumble?.phase ?? '';
    info['ditch.style'] = this.#tumble?.style ?? '';
    info['ditch.soak'] = this.#soak.level;
    info['ditch.falls'] = this.#falls;
  }

  #fall({ fall, begins }: Slip): void {
    const { player } = this.#sources;
    const styles: readonly TumbleStyle[] = begins === 'fling' ? FLINGS : TUMBLES;
    const style = styles[Math.floor(this.#random() * styles.length)] ?? 'behind';
    const side = this.#random() < 0.5 ? -1 : 1;
    this.#pace = player.horizontalSpeed;
    this.#falls += 1;
    this.#rest = DITCH_CONFIG.rest;
    const { position, facing } = player;
    this.#tumble = new Tumble(fall, position, facing, { style, begins, side }, (event) => {
      this.watcher?.tumbled(event);
    });
    this.#bank = this.#sources.ditches.lookout(fall);
    this.#letGo = false;
    player.carry(player.position, STILL, facing);
  }

  /** The bicycle stays on the bank, and lies there. */
  #spill(): void {
    const { ride, ditches } = this.#sources;
    const { ridden: bicycle } = ride;
    if (!bicycle) return;
    const { x, y, z } = bicycle.position;
    const edge = ditches.near(x, z);
    // Along the ditch, whichever way that is less of a turn; on its side away from the water.
    const [alongX, alongZ] = edge ? [edge.inZ, edge.inX] : [1, 0];
    const one = yawTowards(alongX, alongZ);
    const turn = wrapAngle(one - bicycle.facing);
    const yaw = Math.abs(turn) < Math.PI / 2 ? one : one + Math.PI;
    const left = edge ? -Math.cos(yaw) * edge.inX + Math.sin(yaw) * edge.inZ : 0;
    const place = ditches.layDown(x, z, DITCH_CONFIG.bicycle.out) ?? { x, y, z };
    ride.spill(place, yaw, left > 0 ? -1 : 1);
  }

  #getOver(): void {
    this.#tumble = null;
    this.#rest = DITCH_CONFIG.rest;
    this.#footing.reset();
  }

  #flyAlong(dt: number): void {
    const thrown = this.#thrown;
    if (!thrown) return;
    thrown.left -= dt;
    const flies = thrown.spilled();
    if (flies) this.#goIn('fling', -BESIDE);
    if (flies || thrown.left <= 0) this.#thrown = null;
  }

  /** In from where they stand, so far along from whoever else is in there. */
  #goIn(begins: 'teeter' | 'fling', aside: number): boolean {
    if (this.#tumble) return false;
    const { player, ditches } = this.#sources;
    const { x, z } = player.position;
    const edge = ditches.near(x, z);
    if (!edge) return false;
    const [alongX, alongZ] = [Math.abs(edge.inZ) * aside, Math.abs(edge.inX) * aside];
    const fall = ditches.fallFrom(x, z, alongX, alongZ);
    if (fall) this.#fall({ fall, begins });
    return fall !== null;
  }

  /** The friends fall in as well, each in their own window: here it splashes, and they drip. */
  #follow(dt: number): void {
    const fellows = this.#sources.fellows();
    for (const fellow of fellows) {
      let follower = this.#others.get(fellow);
      if (!follower) {
        follower = { bather: this.follower('friend'), who: { ...this.#self } };
        this.#others.set(fellow, follower);
      }
      const { who, bather } = follower;
      ({ x: who.x, y: who.y, z: who.z } = fellow.feet);
      [who.facing, who.sunk, who.soak, who.afoot] = [
        ...([fellow.yaw, fellow.sunk, fellow.soak, fellow.afoot] as const),
      ];
      bather.step(dt, who);
    }
    if (this.#others.size === fellows.length) return;
    for (const fellow of this.#others.keys())
      if (!fellows.includes(fellow)) this.#others.delete(fellow);
  }

  /** Ùm! Somebody has fallen in, here. */
  #splashed(x: number, z: number, who: Fallen): void {
    const spot = { x, z };
    this.#sources.onHeard('splash', spot);
    [this.#racket.x, this.#racket.z] = [x, z];
    this.#noise = ONLOOKERS.racket.lasts;
    this.#odd = ONLOOKERS.odd;
    this.watcher?.splashed(spot, who);
  }
}
