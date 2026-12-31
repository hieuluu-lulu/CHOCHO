import { Box3, PerspectiveCamera, Vector3 } from 'three';
import type { AnimalKind } from '../../data/animals';
import { DOG_LOOKS } from '../../data/dogLooks';
import { DOG_PROFILES, type DogId } from '../../data/dogs';
import type { ExpressionId } from '../../data/expressions';
import { FIGURE_LOOKS, type FigureLookId } from '../../data/figureLooks';
import { createFolkLook, type FolkPlacement } from '../../data/folk';
import { HOST_LOOKS } from '../../data/hostLooks';
import { DEFAULT_OUTFIT, type OutfitId } from '../../data/outfits';
import type { PuppyDoing, PuppyLook } from '../../data/puppy';
import { BicycleView } from '../../game/entities/Bicycle/BicycleView';
import { DogAnimator, type DogMotion } from '../../game/entities/Dog/DogAnimator';
import { DogCharacter } from '../../game/entities/Dog/DogCharacter';
import { AnimalBody } from '../../game/entities/Fauna/AnimalBody';
import { FaunaView } from '../../game/entities/Fauna/FaunaView';
import { Figure } from '../../game/entities/Figure/Figure';
import { swayOf } from '../../game/entities/Figure/saddlePoses';
import { liesOnBack } from '../../game/entities/Figure/sleepPoses';
import { FigureCrew } from '../../game/entities/Figure/FigureCrew';
import { Folk } from '../../game/entities/Folk/Folk';
import { folkMember } from '../../game/entities/Folk/folkFace';
import { feelingOf, recites } from '../../game/entities/Folk/folkFeelings';
import { poseFolk } from '../../game/entities/Folk/folkPoses';
import { HandTools, type Tool } from '../../game/entities/Player/HandTools';
import {
  createPose,
  PlayerAnimator,
  type PlayerMotion,
  type PlayerPose,
} from '../../game/entities/Player/PlayerAnimator';
import { PlayerCharacter } from '../../game/entities/Player/PlayerCharacter';
import { PuppyView } from '../../game/entities/Puppy/PuppyView';
import { createRandom } from '../../utils/createRandom';
import { disposeObject3D } from '../../utils/disposeObject3D';
import type { Kit } from './kit';
import type { StudioModel } from './model';
import type { SeatId } from './seats';

/** People, dogs and animals of the game, put through their paces on the stage. */

/** Who can stand in for the player: they are all built on the same bones. */
export type Performer = FigureLookId | `outfit:${OutfitId}` | HostActor;
/** One of the parents of a friend, by which of the houses these live in. */
export type HostActor = `host:${'mother' | 'father'}:${string}`;

export function createPerformer(kit: Kit, who: Performer): Figure {
  if (who.startsWith('host:')) {
    const looks = HOST_LOOKS[Number(who.split(':').at(-1))];
    const look = who.startsWith('host:mother') ? looks?.mother : looks?.father;
    return new Figure(who, look ?? FIGURE_LOOKS.mother, kit.tones);
  }
  if (who !== 'player' && !who.startsWith('outfit:'))
    return new Figure(who, FIGURE_LOOKS[who as FigureLookId], kit.tones);
  const player = new PlayerCharacter();
  player.wear(who === 'player' ? DEFAULT_OUTFIT : (who.slice('outfit:'.length) as OutfitId));
  return player;
}

export interface PlayerAct {
  /** What the body goes by, `time` seconds into it. Standing still if left out. */
  readonly motion?: (time: number) => Partial<PlayerMotion>;
  /** What sets it off; and again every so many seconds, or once. */
  readonly start?: (animator: PlayerAnimator) => void;
  readonly every?: number;
  /** What they have in their hands: all the time, or as it changes. */
  readonly tool?: Tool | ((time: number) => Tool | null);
  /** Set to work on the pose itself, for what only villagers do. */
  readonly pose?: (pose: PlayerPose, time: number) => void;
  readonly asleep?: boolean;
  /** The face that goes with a pose of villagers; without it, the one the game has for it. */
  readonly face?: ExpressionId;
  readonly seat?: SeatId;
  /** On the bicycle: how fast. */
  readonly rides?: number;
}

const STILL: PlayerMotion = { horizontalSpeed: 0, grounded: true };
const WHEEL_RADIUS = 0.33;
const PEDAL_RATIO = 1.7;

/** A bicycle that stays where it is, with its wheels going round. */
class ParkedRide {
  readonly previousPosition = new Vector3();
  readonly position = new Vector3();
  readonly ridden = true;
  readonly loaded = false;
  readonly fallen = 0;
  readonly pitch = 0;
  lean = 0;
  steering = 0;
  crank = 0;
  #rolled = 0;

  step(dt: number, speed: number, time: number): void {
    this.steering = Math.sin(time * 0.9) * 0.3;
    this.lean = this.steering * 0.2;
    this.crank = (this.crank + speed * PEDAL_RATIO * dt) % (Math.PI * 2);
    this.#rolled += (speed / WHEEL_RADIUS) * dt;
  }

  facingAt(): number {
    return 0;
  }

  rolledAt(): number {
    return this.#rolled;
  }
}

/** Somebody who does something the player does. */
export function playerModel(kit: Kit, who: Performer, act: PlayerAct): StudioModel {
  const figure = createPerformer(kit, who);
  const animator = new PlayerAnimator();
  const tools = act.tool ? new HandTools() : null;
  const inHand = (at: number): Tool | null =>
    typeof act.tool === 'function' ? act.tool(at) : (act.tool ?? null);
  if (tools) {
    figure.attach('right-forearm', tools.right);
    figure.attach('left-forearm', tools.left);
    tools.show(inHand(0), 0);
  }
  const ride = act.rides === undefined ? null : new ParkedRide();
  const bicycle = ride ? new BicycleView(ride) : null;
  if (bicycle) figure.object.add(bicycle.object);
  const scratch = createPose();
  let [time, next] = [0, 0];
  return {
    object: figure.object,
    step(dt) {
      if (act.start && time >= next) {
        act.start(animator);
        next = act.every === undefined ? Infinity : next + act.every;
      }
      time += dt;
      ride?.step(dt, act.rides ?? 0, time);
      const motion = act.motion?.(time);
      // Whoever waits at a line has a pedal where they want it.
      if (ride && act.rides === 0) [ride.crank, ride.steering] = [motion?.crank ?? 0, 0];
      const riding = ride && { riding: true, crank: ride.crank, steering: ride.steering };
      animator.step(dt, {
        ...STILL,
        ...(ride && { horizontalSpeed: act.rides ?? 0 }),
        ...riding,
        ...motion,
      });
      // Up on the pedals it swings from side to side, bicycle and all.
      if (ride) figure.object.rotation.z = swayOf(ride.crank, motion?.cycling?.risen ?? 0);
      if (act.pose) {
        Object.assign(scratch, animator.pose);
        act.pose(scratch, time);
      }
      const pose = act.pose ? scratch : animator.pose;
      figure.setAsleep(act.asleep === true, liesOnBack(pose));
      figure.applyPose(pose);
      figure.feel(act.face ?? animator.expression, dt);
      tools?.show(inHand(time), time);
      bicycle?.update(1, time, Infinity);
    },
    dispose() {
      if (bicycle) {
        disposeObject3D(bicycle.object);
        bicycle.dispose();
      }
      tools?.dispose();
      figure.object.removeFromParent();
      disposeObject3D(figure.object);
      figure.dispose();
    },
  };
}

/** The head and the shoulders of the child, seen a little from the side. */
const BUST = {
  box: new Box3(new Vector3(-0.38, 0.72, -0.3), new Vector3(0.38, 1.42, 0.3)),
  from: new Vector3(-0.28, 0.06, -1).normalize(),
} as const;
/** For so long a face has been what it is when one first sees it. */
const SETTLED = 0.6;

/** The player from close by, with one expression. */
export function faceModel(kit: Kit, face: ExpressionId): StudioModel {
  const model = playerModel(kit, 'player', { face });
  for (let time = 0; time < SETTLED; time += 1 / 30) model.step?.(1 / 30);
  return { ...model, focus: BUST };
}

export interface VillagerAct {
  readonly at: Partial<FolkPlacement> & Pick<FolkPlacement, 'task'>;
  readonly seat?: SeatId;
  /** Walking on the spot, in meters per second. */
  readonly speed?: number;
  /** Sets how they feel, before they are posed. */
  readonly mood?: (folk: Folk, time: number) => void;
}

/** So many radians the legs swing for every meter. */
const VILLAGER_STRIDE = 3.6;

/** One of the crowd at their work. */
export function villagerModel(
  kit: Kit,
  seed: number,
  { at, speed = 0, mood }: VillagerAct,
): StudioModel {
  const placement: FolkPlacement = { x: 0, z: 0, yaw: 0, seed, ...at };
  const crew = new FigureCrew('villager', [folkMember(createFolkLook(placement))], kit.tones);
  crew.place(0, 0, 0, 0, 0);
  const folk = new Folk(placement, createRandom(seed), () => 0);
  const pose = createPose();
  let time = 0;
  return {
    object: crew.object,
    step(dt) {
      time += dt;
      folk.clock += dt;
      folk.pace = speed > 0 ? 1 : 0;
      folk.stride += speed * VILLAGER_STRIDE * dt;
      mood?.(folk, time);
      poseFolk(folk, pose, time, 0);
      crew.pose(0, pose);
      crew.feel(0, feelingOf(folk), time, 0, recites(folk));
    },
    dispose() {
      disposeObject3D(crew.object);
      crew.dispose();
    },
  };
}

export type DogAct = (time: number) => Partial<DogMotion> & Pick<DogMotion, 'state'>;

const DOG_STILL = { speed: 0, turnSpeed: 0, attention: null } as const;

export function dogModel(kit: Kit, who: DogId, act: DogAct): StudioModel {
  const { look: looks, ...rest } = DOG_PROFILES[who];
  const look = DOG_LOOKS[looks];
  const dog = new DogCharacter(who, look, kit.tones);
  const animator = new DogAnimator({ ...rest, look });
  let time = 0;
  return {
    object: dog.object,
    step(dt) {
      time += dt;
      animator.step(dt, { ...DOG_STILL, ...act(time) });
      dog.applyPose(animator.pose);
      dog.shutEyes(animator.asleep);
    },
    dispose() {
      disposeObject3D(dog.object);
      dog.dispose();
    },
  };
}

/** How fast a puppy that has been told to turns round, in radians per second. */
const SPIN = 5;

export function puppyModel(kit: Kit, look: PuppyLook, doing: PuppyDoing, speed = 0): StudioModel {
  const view = new PuppyView(kit.tones);
  view.show(look);
  view.place(new Vector3(), 0);
  const camera = watcher(2);
  let facing = 0;
  return {
    object: view.object,
    step(dt) {
      if (doing === 'spins') view.place(new Vector3(), (facing += dt * SPIN));
      view.update(doing, { speed, turnSpeed: 0 }, 0, dt);
      view.cull(camera);
      view.object.visible = true;
    },
    dispose() {
      view.dispose();
    },
  };
}

/** Whoever draws animals leaves out what a camera does not see: this one sees all of them. */
export function watcher(away: number): PerspectiveCamera {
  const camera = new PerspectiveCamera(60, 1, 0.1, 100);
  camera.position.set(-away, away * 0.8, -away);
  camera.lookAt(0, 0.3, 0);
  camera.updateMatrixWorld(true);
  return camera;
}

export type AnimalAct = (body: AnimalBody, time: number, dt: number) => void;

export function animalModel(kind: AnimalKind, coat: number, act: AnimalAct): StudioModel {
  const body = new AnimalBody(0, 0, 0, 0, 1, coat);
  const none: readonly AnimalBody[] = [];
  const view = new FaunaView({ of: (each) => (each === kind ? [body] : none) });
  const camera = watcher(5);
  let time = 0;
  return {
    object: view.object,
    step(dt) {
      time += dt;
      body.remember();
      act(body, time, dt);
      view.update(1, time, camera);
    },
    dispose() {
      disposeObject3D(view.object);
      view.dispose();
    },
  };
}
