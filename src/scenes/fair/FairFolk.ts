import { Color, Group, MathUtils, TorusGeometry, type Camera } from 'three';
import type { ExpressionId } from '../../data/expressions';
import { createFolkLook } from '../../data/folk';
import { createToneRamp } from '../../game/entities/celShading';
import { FairTreats } from '../../game/entities/Fair/FairTreats';
import { GoerLanterns } from '../../game/entities/Fair/GoerLanterns';
import { wrapAngle } from '../../game/entities/Fauna/AnimalBody';
import { feelingAtFair, poseAtFair, type FairGuise } from '../../game/entities/Figure/fairPoses';
import { limb, type FigurePart } from '../../game/entities/Figure/figureModel';
import type { FolkPose } from '../../game/entities/Folk/folkPoses';
import { WalkerCrew, type Gait } from '../../game/entities/Folk/WalkerCrew';
import { HAND_DROP } from '../../game/entities/Player/playerRig';
import type { Spot } from '../../game/navigation/Spot';
import type { FairCrowd, FairPerson } from '../../game/pastimes/fair/FairCrowd';
import { PassingBody } from '../../game/pastimes/group/PassingBody';
import type { Bounds, CollisionWorld } from '../../game/physics/CollisionWorld';
import type { Passerby } from '../../game/systems/Passerby';
import { tube } from '../../game/world/kit/shapes';
import { floorOf } from '../floorOf';
import { MovingPosts } from '../MovingPosts';
import type { FairLight } from './FairLight';

const NO_LIGHT = new Color(1, 1, 1);
const PASSER_SEED = 900;
/** Whoever stands no farther off than this is somebody to talk to. */
const EARSHOT = 2.4;
/** How far a lantern swings with a step, as a share of the angle between the legs. */
const SWING = 0.22;
/** The forearm of whoever leans on a stick is held like this: the stick stands upright then. */
const HELD = 0.86;
const LONG = 0.44;

/** Gậy: a stick of bamboo with a crook, from the fist down to the ground. */
const CANE: readonly FigurePart[] = limb('right-forearm', [
  {
    geometry: tube(
      [0, -HAND_DROP + 0.05 * Math.cos(HELD), -0.05 * Math.sin(HELD)],
      [0, -HAND_DROP - LONG * Math.cos(HELD), LONG * Math.sin(HELD)],
      0.0135,
      7,
    ),
    color: '#8C6236',
  },
  {
    geometry: new TorusGeometry(0.036, 0.0135, 6, 10, Math.PI)
      .rotateY(Math.PI / 2)
      .translate(0, 0.05, 0.036)
      .rotateX(-HELD)
      .translate(0, -HAND_DROP, 0),
    color: '#8C6236',
  },
]);

/** Everybody of `FairCrowd` in a scene, with their lanterns and what they have bought. */
export class FairFolk {
  readonly object = new Group();
  /** For a bicycle that rings: they step aside as anybody does. */
  readonly passersby: readonly Passerby[];
  readonly #crowd: FairCrowd;
  readonly #floorAt: (x: number, z: number) => number;
  readonly #tones = createToneRamp();
  readonly #crew: WalkerCrew;
  readonly #posts: MovingPosts;
  readonly #lanterns: GoerLanterns;
  readonly #treats: FairTreats;
  /** Where whoever stands beside them is, for each of them. */
  readonly #neighbours: readonly number[];
  readonly #guise: FairGuise = {
    ...{ act: 'watches', since: 0, clock: 0, seed: 0, child: false, cane: false },
    ...{ lantern: false, stoops: 0, leads: false, led: false, guards: false },
    ...{ treat: null, neighbour: 0 },
  };
  /** Where the closest of them was last. */
  readonly #lit = { x: 0, z: 0 };
  /** How far everybody's lantern swings, as posed last. */
  readonly #sways: number[];

  constructor(crowd: FairCrowd, world: CollisionWorld, ground: Bounds) {
    this.#crowd = crowd;
    this.#floorAt = floorOf(world);
    const { people } = crowd;
    this.#crew = new WalkerCrew(
      'fair-folk',
      people.map(({ body }) => body),
      people.map(({ seed, old, kind }) =>
        createFolkLook({
          ...{ seed, old, task: 'chat', hold: 'none', child: kind === 'child' },
          hat: kind === 'seller' ? 'scarf' : 'none',
        }),
      ),
      this.#tones,
      this.#floorAt,
      people.map(({ old }) => (old ? CANE : [])),
    );
    this.passersby = people.map(
      ({ body, kind }, index) =>
        new PassingBody(body, {
          ...{ seed: PASSER_SEED + index, floorAt: this.#floorAt },
          ease: () => (crowd.isGone(index) ? null : kind === 'seller' ? 'settled' : 'nimble'),
        }),
    );
    this.#posts = new MovingPosts(world, ground, people.length);
    this.#lanterns = new GoerLanterns(people.length);
    // One more than there are people: for the moment in which it goes from hand to hand.
    this.#treats = new FairTreats(people.length + 1);
    this.#neighbours = people.map((person) => neighbourOf(person, people));
    this.#sways = people.map(() => 0);
    this.object.name = 'fair-folk';
    this.object.add(this.#crew.object, this.#lanterns.object, this.#treats.object);
  }

  setOutlineDistance(distance: number): void {
    this.#crew.setOutlineDistance(distance);
  }

  /** One step, after that of the crowd. */
  step(dt: number): void {
    this.#crew.step(dt);
    this.#crowd.people.forEach(({ body }, index) => {
      this.#posts.put(index, body, this.#crowd.stands(index));
    });
  }

  /** Everybody is indoors: nobody is in anybody's way, nor to be seen. */
  leave(): void {
    this.#posts.clear();
    this.object.visible = false;
  }

  cull(alpha: number, camera: Camera, light: FairLight): void {
    this.object.visible = true;
    const crowd = this.#crowd;
    this.#crew.update(
      ...([alpha, camera, false, this.#pose, this.#feeling] as const),
      this.#isGone,
    );
    this.#crew.setLight(light.at(this.#nearestTo(camera), true) ?? NO_LIGHT);
    this.#hangLanterns(alpha);
    this.#handOut(crowd);
  }

  dispose(): void {
    this.#crew.dispose();
    this.#lanterns.dispose();
    this.#treats.dispose();
    this.#tones.dispose();
  }

  readonly #isGone = (index: number): boolean => this.#crowd.isGone(index);

  #guiseOf(index: number): FairGuise {
    const [crowd, guise] = [this.#crowd, this.#guise];
    const person = crowd.people[index];
    const lantern = crowd.lanternOf(index);
    guise.act = crowd.actOf(index);
    guise.since = crowd.sinceOf(index);
    guise.clock = this.#crew.clockOf(index);
    guise.seed = person?.seed ?? 0;
    guise.child = person?.kind === 'child';
    guise.cane = person?.old === true;
    guise.lantern = lantern?.held === true;
    guise.stoops = lantern?.stoops ?? 0;
    guise.leads = crowd.leads(index);
    guise.led = guise.child && crowd.leads(person?.parent ?? -1);
    guise.guards = (person?.child ?? -1) >= 0 && crowd.stands(index);
    guise.treat = crowd.treatOf(index)?.kind ?? null;
    guise.neighbour = this.#neighbours[index] ?? 0;
    return guise;
  }

  readonly #pose = (index: number, pose: FolkPose, gait: Readonly<Gait>): void => {
    this.#sways[index] = (pose.leftLeg - pose.rightLeg) * SWING * Math.min(gait.pace, 1);
    poseAtFair(pose, this.#guiseOf(index));
  };

  readonly #feeling = (index: number): ExpressionId => feelingAtFair(this.#guiseOf(index));

  /** They are lit all alike: as whoever is closest is. */
  #nearestTo({ position: { x, z } }: Camera): Spot {
    let nearest = Infinity;
    this.#crowd.people.forEach(({ body }, index) => {
      const away = this.#crowd.isGone(index) ? Infinity : body.awayFrom(x, z);
      if (away >= nearest) return;
      nearest = away;
      [this.#lit.x, this.#lit.z] = [body.x, body.z];
    });
    return this.#lit;
  }

  #hangLanterns(alpha: number): void {
    const lanterns = this.#lanterns;
    lanterns.begin();
    this.#crowd.people.forEach(({ body }, index) => {
      const load = this.#crowd.lanternOf(index);
      if (!load || this.#crowd.isGone(index)) return;
      if (!load.held) {
        lanterns.stand(index, load.x, this.#floorAt(load.x, load.z), load.z, index);
        return;
      }
      const forearm = this.#crew.boneOf(index, 'left-forearm');
      const yaw = body.previousFacing + wrapAngle(body.facing - body.previousFacing) * alpha;
      const floor = this.#floorAt(body.x, body.z);
      if (forearm && forearm.determinant() > 0)
        lanterns.hang(index, forearm, yaw, floor, this.#sways[index] ?? 0);
      else lanterns.hangAt(index, body.x, floor, body.z, yaw);
    });
    lanterns.end();
  }

  /** What has been bought is in the right hand of whoever has it, or on its way there. */
  #handOut({ people, errand }: FairCrowd): void {
    const treats = this.#treats;
    treats.begin();
    people.forEach((_, index) => {
      const treat = this.#crowd.treatOf(index);
      const hand = treat && this.#crew.boneOf(index, 'right-forearm');
      if (hand) treats.hold(treat.kind, hand, treat.since);
    });
    const { buyer, seller, note } = errand;
    if (buyer && seller) {
      const { offered } = errand;
      const hand = offered && this.#crew.boneOf(seller.who, 'right-forearm');
      if (hand) treats.hold(offered, hand, 0);
      const [from, to] = [buyer, seller].map(({ who }) => this.#crew.boneOf(who, 'left-forearm'));
      if (note !== null && from && to)
        treats.pass(from, to, MathUtils.smoothstep(note, 0, 1), buyer.body.facing);
    }
    treats.end();
  }
}

/** Which way the nearest of the others is, seen from where they face; a child looks up at its own. */
function neighbourOf(person: FairPerson, people: readonly FairPerson[]): number {
  if (person.parent >= 0) return 1;
  const { x, z, facing } = person.body;
  let [nearest, turn] = [EARSHOT, 0];
  for (const { body, kind } of people) {
    const away = body.awayFrom(x, z);
    if (body === person.body || kind === 'child' || away >= nearest) continue;
    nearest = away;
    turn = wrapAngle(Math.atan2(x - body.x, z - body.z) - facing);
  }
  return MathUtils.clamp(turn, -1.05, 1.05);
}
