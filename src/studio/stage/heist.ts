import { Group } from 'three';
import type { ExpressionId } from '../../data/expressions';
import { FIGURE_LOOKS, type FigureLookId } from '../../data/figureLooks';
import type { FolkLook } from '../../data/folk';
import { HEIST_VICTIM_LOOKS } from '../../data/heistFolk';
import { FigureCrew } from '../../game/entities/Figure/FigureCrew';
import { Hands } from '../../game/entities/Figure/Hands';
import { folkMember } from '../../game/entities/Folk/folkFace';
import type { BoneOf } from '../../game/entities/Heist/BoneOf';
import { HandProps } from '../../game/entities/Heist/HandProps';
import { LEANS } from '../../game/entities/Heist/HeistCrewView';
import { LooseThings } from '../../game/entities/Heist/LooseThings';
import { LureView } from '../../game/entities/Heist/LureView';
import { hug, inHand, onFoot } from '../../game/entities/Heist/sandalGrips';
import { createSandal, VICTIM_PAIRS, wornSandal } from '../../game/entities/Heist/sandalPairs';
import { createPose, type PlayerPose } from '../../game/entities/Player/PlayerAnimator';
import { playerModel, type Performer, type PlayerAct } from './actors';
import type { Kit } from './kit';
import type { StudioModel } from './model';

/** Lấy lại dép on the stage: whoever plays, with what they hold, and those with one bare foot. */

const LINE = 0.011;
/** The fish that the dogs get in the end is not wanted here. */
const NOWHERE = { x: 0, z: 0 } as const;
const SELF = 0;
/** For so long they have been at it when one first sees them, in seconds. */
const SETTLED = 0.5;

/** What somebody has in their hands: the fish on its string, two fingers in the mouth, sandals. */
export type HeistHold = 'fish' | 'fingers' | readonly number[] | null;

interface Held {
  readonly object: Group;
  update(dt: number, bones: BoneOf): void;
  dispose(): void;
}

/** A pair or two in the arms. */
function sandalsInArms(kit: Kit, pairs: readonly number[]): Held {
  const all = pairs.flatMap((pair, slot) =>
    ([-1, 1] as const).map((side) => ({ pair, slot, side })),
  );
  const things = new LooseThings(
    'sandals',
    all.map(({ pair, side }) => ({ geometry: createSandal(pair, side), line: LINE })),
    kit.tones,
  );
  return {
    object: things.object,
    update(_dt, bones) {
      all.forEach(({ slot, side }, index) => {
        const { position, quaternion } = things.at(index);
        hug(bones, side, slot, pairs.length, position, quaternion);
      });
    },
    dispose() {
      things.dispose();
    },
  };
}

function held(kit: Kit, hold: NonNullable<HeistHold>): Held {
  const object = new Group();
  if (hold === 'fish') {
    const lure = new LureView(NOWHERE, 0, kit.tones);
    object.add(lure.object);
    return {
      object,
      update(dt, bones) {
        lure.update(dt, [SELF], () => bones);
      },
      dispose() {
        lure.dispose();
      },
    };
  }
  if (hold !== 'fingers') return sandalsInArms(kit, hold);
  const props = new HandProps(1, kit.tones);
  object.add(props.object);
  return {
    object,
    update(_dt, bones) {
      props.update(null, [SELF], () => bones);
    },
    dispose() {
      props.dispose();
    },
  };
}

/** Somebody who plays along, and what is in their hands. */
export function heistModel(
  kit: Kit,
  who: string,
  act: PlayerAct & Required<Pick<PlayerAct, 'pose'>>,
  hold: HeistHold,
): StudioModel {
  // The outfits are all on the player, who is as large as everything here is made for.
  const look = Object.hasOwn(FIGURE_LOOKS, who) ? FIGURE_LOOKS[who as FigureLookId] : null;
  const hands = new Hands(look?.scale ?? 1);
  const bones: BoneOf = (bone) => hands.bone(bone);
  const person = playerModel(kit, who as Performer, {
    ...act,
    pose(pose, time) {
      act.pose(pose, time);
      hands.take(pose);
    },
  });
  if (hold === null) return person;
  const props = held(kit, hold);
  const object = new Group();
  object.add(person.object, props.object);
  const step = (dt: number): void => {
    person.step?.(dt);
    props.update(dt, bones);
  };
  // It has been brought out by the time that somebody looks, and is in the picture.
  for (let time = 0; time < SETTLED; time += 1 / 30) step(1 / 30);
  return {
    object,
    step,
    dispose() {
      person.dispose();
      props.dispose();
    },
  };
}

/** What somebody does who has one foot bare, `time` seconds into it. */
export interface BarefootAct {
  readonly pose: (pose: PlayerPose, time: number, leans: boolean) => void;
  readonly face: (time: number) => ExpressionId;
  /** Where the sandal is that was missing; nowhere yet for null. */
  readonly sandal: (time: number) => 'hand' | 'foot' | null;
}

/** One of those who wait for their sandals, by their order. */
export function barefootModel(kit: Kit, index: number, act: BarefootAct): StudioModel {
  const look = HEIST_VICTIM_LOOKS[index] ?? HEIST_VICTIM_LOOKS[0];
  const pair = VICTIM_PAIRS[index] ?? VICTIM_PAIRS[0];
  if (!look) throw new Error('Nobody waits for their sandals');
  const crew = new FigureCrew(
    'barefoot',
    [folkMember(look, wornSandal(pair, look.scale))],
    kit.tones,
  );
  crew.place(0, 0, 0, 0, 0);
  const right = new LooseThings(
    'sandal',
    [{ geometry: createSandal(pair, 1), line: LINE }],
    kit.tones,
  );
  const props = new HandProps(look.scale, kit.tones);
  const object = new Group();
  object.add(crew.object, right.object, props.object);
  const pose = createPose();
  const rest = createPose();
  const bones: BoneOf = (bone) => crew.boneOf(0, bone);
  const leans = index === LEANS;
  let time = 0;
  return {
    object,
    step(dt) {
      time += dt;
      Object.assign(pose, rest);
      act.pose(pose, time, leans);
      crew.pose(0, pose);
      crew.feel(0, act.face(time), time, 0, false);
      crew.object.updateMatrixWorld(true);
      const where = act.sandal(time);
      const { position, quaternion } = right.at(0);
      if (where === null) right.hide(0);
      else {
        right.at(0).scale.setScalar(1);
        (where === 'foot' ? onFoot : inHand)(bones, position, quaternion);
      }
      props.update(leans ? bones : null, [], () => null);
    },
    dispose() {
      crew.dispose();
      right.dispose();
      props.dispose();
    },
  };
}

/** Somebody of the game as they stand about. */
export function heistPerson(kit: Kit, look: FolkLook): StudioModel {
  const crew = new FigureCrew('heist-person', [folkMember(look)], kit.tones);
  crew.place(0, 0, 0, 0, 0);
  const pose = createPose();
  let time = 0;
  return {
    object: crew.object,
    step(dt) {
      time += dt;
      crew.pose(0, pose);
      crew.feel(0, 'happy', time, 0, false);
    },
    dispose() {
      crew.dispose();
    },
  };
}
