import { Group, Mesh, MeshLambertMaterial, type Camera } from 'three';
import type { ExpressionId } from '../data/expressions';
import { createFolkLook, FOLK_CONFIG, type FolkLook } from '../data/folk';
import { TET_FOLK } from '../data/tet';
import { createToneRamp } from '../game/entities/celShading';
import { DustPuffs } from '../game/entities/Effects/DustPuffs';
import { limb, type FigurePart } from '../game/entities/Figure/figureModel';
import { sellFlowers, stirPot, wrapCake } from '../game/entities/Figure/tetPoses';
import type { FolkPose } from '../game/entities/Folk/folkPoses';
import { WalkerCrew } from '../game/entities/Folk/WalkerCrew';
import { HAND_DROP } from '../game/entities/Player/playerRig';
import { cakeParts } from '../game/entities/Tet/cakeParts';
import { Kid } from '../game/pastimes/football/Kid';
import { PassingBody } from '../game/pastimes/group/PassingBody';
import type { Stand } from '../game/pastimes/group/Stand';
import type { TetPlaces } from '../game/pastimes/tet/TetPlaces';
import type { Bounds, CollisionWorld } from '../game/physics/CollisionWorld';
import type { Hush } from '../game/systems/Hush';
import type { Ease, Passerby } from '../game/systems/Passerby';
import { tube } from '../game/world/kit/shapes';
import { CAKE_POT } from '../game/world/kit/newYear';
import { createRandom } from '../utils/createRandom';
import { mergeColoredParts } from '../utils/mergeColoredParts';
import { MovingPosts } from './MovingPosts';

type Role = keyof typeof TET_FOLK;

const STEAM_SEED = 27;
/** A puff of steam after so many seconds, and how large it is. */
const STEAM = { every: 0.11, size: 0.42, over: 0.3 } as const;
/** It rises slowly, and is gone somewhere above the head of whoever stirs. */
const RISING = { life: 1.7, rise: 1.15 } as const;
/** Nobody is on the ground whoever stands on something; and nothing higher is a floor. */
const FLOOR = 0.6;
/** A cake that is being wrapped lies so far before whoever does. */
const AHEAD = 0.44;

/** What is in their hands: the long stick that goes round in the pot, held in the right one. */
const STICK: readonly FigurePart[] = limb('right-forearm', [
  {
    geometry: tube([0, 0.34 - HAND_DROP, -0.3], [0, -0.62 - HAND_DROP, 0.5], 0.017, 6),
    color: '#B98A4E',
  },
]);

/** Wherever they may step from where they are. */
function around({ minX, maxX, minZ, maxZ }: Bounds): Bounds {
  const { room } = FOLK_CONFIG.bell;
  return { minX: minX - room, maxX: maxX + room, minZ: minZ - room, maxZ: maxZ + room };
}

function lookOf(role: Role, seed: number): FolkLook {
  const look = createFolkLook({
    ...{ seed, task: 'chat', hold: 'none', old: role !== 'sellers' },
    hat: role === 'sellers' ? 'leaf' : role === 'stoker' ? 'scarf' : 'none',
  });
  return role === 'stoker' ? { ...look, rolled: true } : look;
}

/**
 * Those of the village who have something to do for Tết: one sees to the pot in which the cakes
 * boil, all night long, two wrap them on the mat, and two sell flowers before the market.
 */
export class TetFolk {
  readonly object = new Group();
  readonly #hush: Hush;
  readonly #tones = createToneRamp();
  readonly #people: readonly { readonly role: Role; readonly body: Kid; there: boolean }[];
  readonly #crew: WalkerCrew;
  readonly #posts: readonly MovingPosts[];
  /** For a bicycle that rings: they get up from pot, mat and flowers if it would hit them. */
  readonly passersby: readonly Passerby[];
  readonly #steam: DustPuffs;
  readonly #cakes: readonly Mesh[];
  readonly #pot: TetPlaces['pot'];
  readonly #random = createRandom(STEAM_SEED);
  #sinceSteam = 0;

  /** `on` is whether it is Tết at all. */
  constructor(places: TetPlaces, world: CollisionWorld, hush: Hush, on: () => boolean) {
    this.#hush = hush;
    this.#pot = places.pot;
    const stands: Record<Role, readonly Stand[]> = {
      stoker: [places.stoker],
      wrappers: places.wrappers,
      sellers: places.sellers,
    };
    const roles: readonly Role[] = ['stoker', 'wrappers', 'sellers'];
    this.#people = roles.flatMap((role) =>
      stands[role].map(({ x, z, yaw }) => ({ role, body: new Kid(x, z, yaw), there: true })),
    );
    const floorAt = (x: number, z: number): number => world.groundHeight(x, z, 0.1, FLOOR);
    this.#crew = new WalkerCrew(
      'tet-folk',
      this.#people.map(({ body }) => body),
      roles.flatMap((role) => TET_FOLK[role].map((seed) => lookOf(role, seed))),
      this.#tones,
      floorAt,
      this.#people.map(({ role }) => (role === 'stoker' ? STICK : [])),
    );
    this.passersby = this.#people.map((person, seed) => {
      const ease = (): Ease | null => (on() && person.there ? 'settled' : null);
      return new PassingBody(person.body, { seed, floorAt, ease });
    });
    this.#posts = this.#people.map(({ body: { x, z } }) => {
      const spot = { minX: x, maxX: x, minZ: z, maxZ: z };
      return new MovingPosts(world, around(spot), 1);
    });
    this.#steam = new DustPuffs(this.#random, '#F3F3EC', RISING);
    // What the two on the mat are busy with: one is at the rice, the other has tied hers already.
    const material = new MeshLambertMaterial({ vertexColors: true });
    this.#cakes = places.wrappers.map(({ x, z, yaw }, index) => {
      const steps =
        index === 0 ? (['leaves', 'rice', 'beans'] as const) : (['fold', 'tie'] as const);
      const cake = new Mesh(mergeColoredParts(steps.flatMap(cakeParts)), material);
      cake.position.set(
        x - Math.sin(yaw) * AHEAD,
        floorAt(x, z) + places.mat,
        z - Math.cos(yaw) * AHEAD,
      );
      cake.rotation.y = yaw + 0.12;
      cake.castShadow = true;
      return cake;
    });
    this.object.name = 'tet-folk';
    this.object.add(this.#crew.object, this.#steam.object, ...this.#cakes);
  }

  /** Whether anybody sits on the mat, for whoever would like to join in. */
  get wrapping(): boolean {
    return this.#people.some(({ role, there }) => role === 'wrappers' && there);
  }

  setOutlineDistance(distance: number): void {
    this.#crew.setOutlineDistance(distance);
  }

  /** The days of Tết are over: from now on nobody is in anybody's way here. */
  leave(): void {
    for (const post of this.#posts) post.clear();
  }

  step(dt: number): void {
    const { asleep } = this.#hush;
    this.#people.forEach((person, index) => {
      const { role, body } = person;
      // Whoever sees to the fire is up all night. The others come and go when nobody looks.
      const wanted = role === 'stoker' || !asleep;
      if (person.there !== wanted && !this.#hush.sees(body.x, body.z)) person.there = wanted;
      this.#posts[index]?.put(0, body, person.there);
    });
    this.#crew.step(dt);
    this.#steam.step(dt);
    this.#sinceSteam += dt;
    if (this.#sinceSteam < STEAM.every) return;
    this.#sinceSteam = 0;
    const { x, z } = this.#pot;
    const { foot, height } = CAKE_POT;
    const { over, size } = STEAM;
    const [dx, dz] = [(this.#random() - 0.5) * 2 * over, (this.#random() - 0.5) * 2 * over];
    this.#steam.burst(x + dx, foot + height - 0.2, z + dz, 1, size * (0.7 + this.#random() * 0.5));
  }

  cull(alpha: number, camera: Camera): void {
    this.#crew.update(
      ...([alpha, camera, false, this.#pose, this.#feeling] as const),
      (index) => !this.#people[index]?.there,
    );
    this.#steam.update();
    for (const cake of this.#cakes) cake.visible = this.wrapping;
  }

  dispose(): void {
    this.#crew.dispose();
    this.#tones.dispose();
  }

  /** The sellers call out, and those at the pot and on the mat look up from it now and then. */
  readonly #feeling = (index: number): ExpressionId => {
    const looksUp = Math.sin(this.#crew.clockOf(index) * 0.7) > 0.5;
    if (this.#people[index]?.role === 'sellers') return looksUp ? 'chatting' : 'happy';
    return looksUp ? 'happy' : 'busy';
  };

  readonly #pose = (index: number, pose: FolkPose): void => {
    const clock = this.#crew.clockOf(index);
    switch (this.#people[index]?.role) {
      case 'stoker':
        stirPot(pose, clock);
        break;
      case 'wrappers':
        // Over to a bowl now and then, and back to press and fold.
        wrapCake(pose, Math.max(Math.sin(clock * 1.1), 0) ** 2);
        break;
      case 'sellers':
        sellFlowers(pose, clock);
        break;
      case undefined:
    }
  };
}
