import { Color, Group, MathUtils, Vector3, type Camera } from 'three';
import type { ExpressionId } from '../../data/expressions';
import { createFolkLook, type FolkLook } from '../../data/folk';
import { createToneRamp } from '../../game/entities/celShading';
import { CarriedLanterns } from '../../game/entities/Fair/CarriedLanterns';
import { wrapAngle } from '../../game/entities/Fauna/AnimalBody';
import { carryLantern, waveBeside } from '../../game/entities/Figure/lanternPoses';
import { beatDrum } from '../../game/entities/Figure/lionPoses';
import type { FolkPose } from '../../game/entities/Folk/folkPoses';
import { WalkerCrew, type Gait } from '../../game/entities/Folk/WalkerCrew';
import { HAND_DROP } from '../../game/entities/Player/playerRig';
import { PuppyView } from '../../game/entities/Puppy/PuppyView';
import { outfitOf } from '../../game/entities/Tet/troupeOutfits';
import type { Spot } from '../../game/navigation/Spot';
import type { FairPlace } from '../../game/pastimes/fair/FairPlace';
import { LanternParade } from '../../game/pastimes/fair/LanternParade';
import { MARCHERS, PUPPIES, type Marcher } from '../../game/pastimes/fair/lanternWalk';
import { Tagalong } from '../../game/pastimes/fair/Tagalong';
import { DRUM_HANDS } from '../../game/pastimes/fair/walkTune';
import type { WaysHome } from '../../game/pastimes/group/Homegoers';
import { passersOf } from '../../game/pastimes/group/PassingBody';
import { raisedAt, type Beat } from '../../game/pastimes/tet/drumTune';
import type { Bounds, CollisionWorld } from '../../game/physics/CollisionWorld';
import type { FairNight } from '../../game/systems/FairNight';
import type { Hush } from '../../game/systems/Hush';
import type { Passerby } from '../../game/systems/Passerby';
import { floorOf } from '../floorOf';
import { MovingPosts } from '../MovingPosts';
import type { GlowAt } from './LanternFair';

const SEED = 6100;
const DAYLIGHT = new Color(1, 1, 1);
const FIST = new Vector3(0, -HAND_DROP, 0);
/** Whoever walks with the drum wears what is worn for that. */
const DRUMMER = { top: '#E2582E', trim: '#FFD36B', legs: '#3A3F55' } as const;
/** They wave to whoever stands this close, one after the other. */
const WAVES = { near: 8, every: 6.5, long: 2.2 } as const;

export interface WalkSources {
  readonly place: FairPlace;
  readonly world: CollisionWorld;
  readonly hush: Hush;
  readonly ways: WaysHome | null;
  readonly night: FairNight;
  readonly player: Spot;
  /** Theirs, wherever it was left: it may stand right in the lane. */
  readonly bicycle: Spot | null;
  /** Whoever else plays here, wherever they are now. */
  readonly fellows: () => readonly { readonly feet: Spot }[];
  readonly onBeat: (what: Beat, spot: Spot, loud: number) => void;
}

/** In the right hand of whoever walks on the right, and in the left one of all others. */
const sideOf = ({ aside }: Marcher): -1 | 1 => (aside < 0 ? 1 : -1);

function lookOf({ role, seed }: Marcher): FolkLook {
  const look = createFolkLook({
    ...{ seed, hold: 'none', hat: 'none', child: role === 'child', old: role === 'elder' },
    task: role === 'child' ? 'play' : 'stroll',
  });
  if (role !== 'drum') return look;
  return { ...look, top: 'shirt', rolled: false, colors: { ...look.colors, ...DRUMMER } };
}

/** The land that they walk over, and a little more. */
function around(corners: readonly Spot[], stands: readonly Spot[]): Bounds {
  const [xs, zs] = [
    [...corners, ...stands].map(({ x }) => x),
    [...corners, ...stands].map(({ z }) => z),
  ];
  return {
    ...{ minX: Math.min(...xs) - 4, maxX: Math.max(...xs) + 4 },
    ...{ minZ: Math.min(...zs) - 4, maxZ: Math.max(...zs) + 4 },
  };
}

/** Rước đèn in a scene: who walks along, their lanterns, the drum in front, and two puppies. */
export class WalkStage {
  readonly object = new Group();
  readonly passersby: readonly Passerby[];
  readonly #sources: WalkSources;
  readonly #floorAt: (x: number, z: number) => number;
  readonly #parade: LanternParade;
  readonly #tones = createToneRamp();
  readonly #crew: WalkerCrew;
  readonly #looks = MARCHERS.map(lookOf);
  readonly #lanterns = new CarriedLanterns(MARCHERS.map(({ lantern }) => lantern));
  readonly #posts: MovingPosts;
  readonly #puppies = PUPPIES.map(({ owner, coat, behind, aside }) => ({
    ...{ owner, behind, aside, body: new Tagalong(), out: false },
    view: new PuppyView(this.#tones),
    look: { coat, stage: 0, name: 'khoai' } as const,
  }));
  /** The player, their bicycle and their friends, for whoever has to get past them. */
  readonly #others: Spot[] = [];
  readonly #fist = new Vector3();
  readonly #feet = new Vector3();
  readonly #goal = { x: 0, z: 0 };
  #time = 0;

  constructor(sources: WalkSources) {
    this.#sources = sources;
    this.#floorAt = floorOf(sources.world);
    const { place, world, hush, ways, night, onBeat } = sources;
    const { parade } = place;
    this.#parade = new LanternParade({
      ...{ parade, night, hush, ways, onBeat },
      others: () => this.#others,
    });
    const { walkers } = this.#parade;
    this.#crew = new WalkerCrew(
      'lantern-walk',
      walkers.map(({ body }) => body),
      this.#looks,
      this.#tones,
      this.#floorAt,
      MARCHERS.map(({ role }) => (role === 'drum' ? outfitOf('drum') : [])),
    );
    const land = around(parade.corners, parade.stands);
    this.#posts = new MovingPosts(world, land, walkers.length);
    this.passersby = passersOf<string>(walkers, {
      ...{ seed: SEED, floorAt: this.#floorAt, ease: {} },
      gone: (index) => this.#parade.isGone(index),
    });
    for (const { view, look } of this.#puppies) {
      view.show(look);
      view.object.visible = false;
      this.object.add(view.object);
    }
    this.object.name = 'lantern-walk';
    this.object.add(this.#crew.object, this.#lanterns.object);
  }

  setOutlineDistance(distance: number): void {
    this.#crew.setOutlineDistance(distance);
  }

  step(dt: number): void {
    this.#time += dt;
    const { player, bicycle } = this.#sources;
    this.#others.length = 0;
    this.#others.push(player);
    if (bicycle) this.#others.push(bicycle);
    for (const { feet } of this.#sources.fellows()) this.#others.push(feet);
    this.#parade.step(dt);
    this.#parade.walkers.forEach(({ body }, index) => {
      this.#posts.put(index, body, !this.#parade.isGone(index));
    });
    if (!this.#parade.anybody) return;
    this.#crew.step(dt);
    for (const puppy of this.#puppies) {
      const owner = this.#parade.walkers[puppy.owner]?.body;
      const out = owner !== undefined && !this.#parade.isGone(puppy.owner);
      if (owner && out) {
        const [sin, cos] = [Math.sin(owner.facing), Math.cos(owner.facing)];
        this.#goal.x = owner.x + sin * puppy.behind - cos * puppy.aside;
        this.#goal.z = owner.z + cos * puppy.behind + sin * puppy.aside;
        const far = Math.hypot(owner.x - puppy.body.x, owner.z - puppy.body.z) > 9;
        if (!puppy.out || far) puppy.body.put(owner, owner.facing);
        puppy.body.step(dt, this.#goal, owner);
        const { speed, turnSpeed, sits } = puppy.body;
        puppy.view.update(sits ? 'sits' : 'follows', { speed, turnSpeed }, null, dt);
      }
      puppy.out = out;
    }
  }

  cull(alpha: number, camera: Camera, glow: GlowAt | null): void {
    const deserted = !this.#parade.anybody;
    this.object.visible = !deserted;
    if (deserted) return;
    this.#crew.update(alpha, camera, false, this.#pose, this.#feeling, this.#unseen);
    this.#crew.setLight(glow?.(this.#nearestTo(camera), true) ?? DAYLIGHT);
    MARCHERS.forEach((marcher, index) => {
      this.#light(marcher, index, alpha);
    });
    this.#lanterns.finish();
    for (const { view, body, out } of this.#puppies) {
      view.object.visible = out;
      if (!out) continue;
      const { x, z, facing, previousX, previousZ, previousFacing } = body;
      const [px, pz] = [MathUtils.lerp(previousX, x, alpha), MathUtils.lerp(previousZ, z, alpha)];
      const turn = wrapAngle(facing - previousFacing) * alpha;
      view.place(this.#feet.set(px, this.#floorAt(px, pz), pz), previousFacing + turn);
      view.cull(camera);
    }
  }

  describe(info: Record<string, number | string | boolean>): void {
    this.#parade.describe(info);
  }

  dispose(): void {
    this.#crew.dispose();
    this.#lanterns.dispose();
    for (const { view } of this.#puppies) view.dispose();
    this.#tones.dispose();
  }

  /** They are lit all alike: as whoever is closest is. */
  #nearestTo({ position: { x, z } }: Camera): Spot {
    let [found, nearest]: [Spot, number] = [this.#goal, Infinity];
    this.#parade.walkers.forEach(({ body }, index) => {
      const away = this.#parade.isGone(index) ? Infinity : body.awayFrom(x, z);
      if (away < nearest) [found, nearest] = [body, away];
    });
    return found;
  }

  readonly #unseen = (index: number): boolean => this.#parade.isGone(index);

  /** The lantern of one of them goes where their hand is. */
  #light(marcher: Marcher, index: number, alpha: number): void {
    const side = sideOf(marcher);
    const bone = side < 0 ? 'left-forearm' : 'right-forearm';
    const size = this.#crew.boneOf(index, bone)?.elements[5] ?? 0;
    const walker = this.#parade.walkers[index];
    const seen = !this.#parade.isGone(index) && size !== 0 && marcher.lantern !== null;
    if (!walker || !seen) {
      this.#lanterns.hide(index);
      return;
    }
    const { body } = walker;
    const { x, z, facing, previousX, previousZ, previousFacing } = body;
    const [px, pz] = [MathUtils.lerp(previousX, x, alpha), MathUtils.lerp(previousZ, z, alpha)];
    this.#feet.set(px, this.#floorAt(px, pz), pz);
    this.#lanterns.put(index, {
      ...{ fist: this.#crew.spotOn(index, bone, FIST, this.#fist), feet: this.#feet, side },
      facing: previousFacing + wrapAngle(facing - previousFacing) * alpha,
      ...{ stride: this.#time * 7 + index, pace: Math.min(body.speed, 1) },
      clock: this.#crew.clockOf(index),
    });
  }

  readonly #pose = (index: number, pose: FolkPose, { pace, stride }: Readonly<Gait>): void => {
    const marcher = MARCHERS[index];
    if (!marcher) return;
    const clock = this.#crew.clockOf(index);
    if (marcher.role === 'drum') {
      const { tune } = this.#parade;
      const [left, right] =
        tune === null ? [0.55, 0.45] : [raised(tune, 'left'), raised(tune, 'right')];
      beatDrum(pose, left, right);
      return;
    }
    const side = sideOf(marcher);
    carryLantern(pose, side, Math.sin(stride) * Math.min(pace, 1));
    // Children skip along, and everybody waves to whoever looks on.
    if (marcher.role === 'child')
      pose.bob += Math.abs(Math.sin(stride)) * 0.045 * Math.min(pace, 1);
    waveBeside(pose, side < 0 ? 1 : -1, this.#waves(index), clock);
  };

  /** How far somebody has their hand up to wave, 0 to 1. */
  #waves(index: number): number {
    const body = this.#parade.walkers[index]?.body;
    const { player } = this.#sources;
    if (!body || !this.#parade.isMarching(index)) return 0;
    if (body.awayFrom(player.x, player.z) > WAVES.near) return 0;
    const at = (this.#time + index * 2.7) % WAVES.every;
    const { smoothstep } = MathUtils;
    return smoothstep(at, 0, 0.35) * (1 - smoothstep(at, WAVES.long - 0.35, WAVES.long));
  }

  readonly #feeling = (index: number): ExpressionId => {
    const marcher = MARCHERS[index];
    if (!this.#parade.isMarching(index)) return 'happy';
    if (marcher?.role === 'drum') return 'determined';
    return this.#waves(index) > 0.5 ? 'laughing' : 'singing';
  };
}

const raised = (tune: number, hand: keyof typeof DRUM_HANDS): number =>
  raisedAt(tune, DRUM_HANDS[hand]);
