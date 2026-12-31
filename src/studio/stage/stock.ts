import { Box3, Group, MathUtils, Vector3 } from 'three';
import { FIGURE_LOOKS, type FigureLookId } from '../../data/figureLooks';
import type { Cage } from '../../data/livestock';
import { Hands } from '../../game/entities/Figure/Hands';
import { createPose } from '../../game/entities/Player/PlayerAnimator';
import type { StockActing, YardDeed } from '../../game/entities/Player/StockGestures';
import { CarriedCage, type CageBearer } from '../../game/entities/Stock/CarriedCage';
import { DeedEffects, type DeedSeen } from '../../game/entities/Stock/DeedEffects';
import { toolOfDeed } from '../../game/entities/Stock/deedTools';
import { PigRope, tautAt } from '../../game/entities/Stock/PigRope';
import { Scatter } from '../../game/entities/Stock/Scatter';
import { YardProps, type PropId } from '../../game/entities/Stock/YardProps';
import { WorldBuilder } from '../../game/world/WorldBuilder';
import { createRandom } from '../../utils/createRandom';
import { playerModel, type Performer } from './actors';
import { Herd, type Beast, type Moment } from './herd';
import type { Kit } from './kit';
import { disposeShapes, type StudioModel } from './model';

/** Whoever looks after animals on the stage: what they do, what they hold, and what it is done to. */

/** One thing after another, each for so many seconds; null for a breath in between. */
type Course = readonly (readonly [deed: YardDeed | null, seconds: number])[];

/** Something of the yard that stands on the ground for as long as it is in nobody's hands. */
interface Thing {
  readonly id: PropId;
  readonly at: { readonly x: number; readonly z: number };
  readonly up?: number;
  readonly yaw?: number;
}

type Carried = StockActing['carries'];

export interface StockAct {
  readonly course: Course;
  readonly carries?: Carried | ((now: Moment) => Carried);
  /** On which side whoever looks on stands: 1 for the left, -1 for the right. */
  readonly aside?: number;
  /** How high the straw lies into which they reach. */
  readonly high?: number;
  /** How fast they go, on the spot. */
  readonly speed?: (time: number) => number;
  /** How far they are from where they began: to the front, and up. */
  readonly leaps?: (now: Moment) => readonly [ahead: number, up: number];
  readonly raise?: (world: WorldBuilder) => void;
  /** Whom it is done to; the first of them is on the rope if they have one. */
  readonly beasts?: () => readonly Beast[];
  readonly cage?: (now: Moment) => Cage | null;
  /** What those in it look like, if not as they come. */
  readonly coats?: readonly number[];
  readonly things?: readonly Thing[];
  /** Whether a jar stands before them whose lid they push aside. */
  readonly jar?: boolean;
  /** What of it is to be seen from close by, if not whatever is right before them. */
  readonly box?: Box3;
  /** From where, if not from beside them. */
  readonly from?: Vector3;
}

/** All of it, looked at a little from above and from the side on which the hands are seen. */
const VIEW = {
  box: new Box3(new Vector3(-0.95, 0, -1.35), new Vector3(0.95, 1.45, 0.55)),
  from: { x: -1, y: 0.5, z: -0.42 },
} as const;
const SEED = 7;
const HERE = { x: 0, z: 0, yaw: 0 } as const;
/** How fast a lid is pushed aside. */
const SLIDES = 11;

export const lengthOf = (course: Course): number =>
  course.reduce((sum, [, seconds]) => sum + seconds, 0);

export function stockModel(kit: Kit, who: string, act: StockAct): StudioModel {
  const { course, carries = null, aside = 1, high = 0.5, speed, leaps, raise, things } = act;
  const carriedNow = (): Carried => (typeof carries === 'function' ? carries(now) : carries);
  const whole = lengthOf(course);
  const now = { time: 0, deed: null as YardDeed | null, at: 0, lean: 0 };
  const acting = {
    ...{ deed: now.deed, at: 0, high, aside, carries: carriedNow(), taut: 0 },
    caged: false,
  };
  // The outfits are all on the player, who is as large as everything here is made for.
  const look = Object.hasOwn(FIGURE_LOOKS, who) ? FIGURE_LOOKS[who as FigureLookId] : null;
  const hands = new Hands(look?.scale ?? 1);
  const seenPose = createPose();
  const person = playerModel(kit, who as Performer, {
    motion: (time) => ({ stock: acting, horizontalSpeed: speed?.(time) ?? 0 }),
    tool: () => toolOfDeed(acting),
    pose(pose) {
      Object.assign(seenPose, pose);
      hands.take(pose);
    },
  });
  const scatter = new Scatter(createRandom(SEED));
  const effects = new DeedEffects(scatter);
  const beasts = act.beasts?.() ?? [];
  const herd = new Herd(kit.tones, beasts);
  const object = new Group();
  object.add(person.object, scatter.object, herd.object);
  if (raise) {
    const world = new WorldBuilder();
    raise(world);
    object.add(world.build('around', kit.materials));
  }
  const cage = act.cage ? new CarriedCage() : null;
  if (cage) object.add(cage.object);
  const props = things ? new YardProps() : null;
  if (props) object.add(props.object);
  const rope = carries === 'rope' ? new PigRope() : null;
  if (rope) object.add(rope.object);
  const tethered = beasts[0]?.body;
  const fist = new Vector3();
  let lid = 0;
  const seen: { -readonly [Key in keyof DeedSeen]: DeedSeen[Key] } = {
    ...{ deed: 'strew', at: 0, before: 0, hands, yaw: 0, floor: 0 },
  };
  const bearer: { -readonly [Key in keyof CageBearer]: CageBearer[Key] } = {
    ...{ feet: person.object.position, yaw: 0, pose: seenPose, cage: null, purpose: null },
    ...(act.coats && { coats: act.coats }),
    ...{ basket: null, away: false, floorAt: () => 0, eye: person.object.position },
  };

  const turnTo = (time: number): void => {
    let left = time % whole;
    for (const [deed, seconds] of course) {
      [now.deed, now.at] = [deed, Math.min(left / seconds, 1)];
      if (left < seconds) break;
      left -= seconds;
    }
    [now.time, now.lean] = [time, seenPose.lean];
    [acting.deed, acting.at, acting.carries] = [now.deed, now.at, carriedNow()];
  };

  const step = (dt: number): void => {
    turnTo(now.time + dt);
    const [ahead, up] = leaps?.(now) ?? [0, 0];
    person.object.position.set(0, up, -ahead);
    hands.object.position.copy(person.object.position);
    if (tethered && rope) {
      const { position } = person.object;
      acting.taut = tautAt(Math.hypot(tethered.x - position.x, tethered.z - position.z));
    }
    person.step?.(dt);
    if (now.deed !== null) {
      seen.before = seen.deed === now.deed && seen.at <= now.at ? seen.at : 0;
      [seen.deed, seen.at] = [now.deed, now.at];
      effects.step(dt, seen);
    } else seen.at = 0;
    scatter.step(dt);
    scatter.update();
    herd.step(now, dt);
    if (cage) {
      bearer.cage = act.cage?.(now) ?? null;
      bearer.purpose =
        now.deed === 'uncage' ? 'opens' : toolOfDeed(acting) === 'bait' ? 'catches' : null;
      cage.update(bearer, now.time);
      acting.caged = cage.inHand;
    }
    if (props && things) {
      props.begin();
      for (const { id, at, up = 0, yaw = 0 } of things)
        if (toolOfDeed(acting) !== id) props.put(id, at.x, up, at.z, yaw);
      lid = MathUtils.damp(lid, toolOfDeed(acting) === 'scoop' ? 1 : 0, SLIDES, dt);
      if (act.jar) props.cover(HERE, lid, () => 0);
      props.end();
    }
    if (rope && tethered)
      rope.span(hands.at(1, fist), { ...pick(tethered), growth: growthOf(tethered.shape) }, 0);
  };
  return {
    object,
    focus: {
      box: act.box ?? VIEW.box,
      from: act.from ?? new Vector3(VIEW.from.x * aside, VIEW.from.y, VIEW.from.z).normalize(),
    },
    step,
    dispose() {
      person.dispose();
      scatter.dispose();
      herd.dispose();
      cage?.dispose();
      rope?.dispose();
      props?.dispose();
      disposeShapes(object);
    },
  };
}

const pick = ({ x, y, z, yaw }: Beast['body']) => ({ x, y, z, yaw });
const growthOf = (shape: Beast['body']['shape']) =>
  shape === 'piglet' ? 'young' : shape === 'shoat' ? 'half' : 'grown';
