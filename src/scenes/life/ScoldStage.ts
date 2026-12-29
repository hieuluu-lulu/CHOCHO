import { Group, MathUtils, Vector3, type Camera } from 'three';
import { createFolkLook } from '../../data/folk';
import {
  SCOLD_CONFIG as CONFIG,
  type FieldCrop,
  type Mischief,
  type Scolder,
  type ScoldView,
} from '../../data/scolding';
import type { Word } from '../../data/words';
import { DustPuffs } from '../../game/entities/Effects/DustPuffs';
import type { Folk } from '../../game/entities/Folk/Folk';
import { HeadSigns } from '../../game/entities/Markers/HeadSigns';
import type { Spot } from '../../game/navigation/Spot';
import { Apology } from '../../game/pastimes/Apology';
import type { OnPastime } from '../../game/pastimes/Pastime';
import type { CollisionWorld } from '../../game/physics/CollisionWorld';
import { Scolding, type Elder } from '../../game/systems/Scolding';
import type { Voices } from '../../game/systems/Voices';
import { createRandom } from '../../utils/createRandom';
import type { LifePart } from './LifePart';

/** Fixes how leaves fly. */
const SCOLD_SEED = 88;
/** What flies up out of each crop that is trodden on. */
const LEAVES: Readonly<Record<FieldCrop, string>> = {
  greens: '#7FBF4D',
  rice: '#C9C05A',
  tea: '#4F8F43',
};
const FLYING = { count: 5, size: 0.13, y: 0.35 } as const;
/** The sign over a head: so far up, and as large as it has to be to be seen from over there. */
const SIGN = { up: 2.05, from: 9, most: 5.5 } as const;
/** They are as wide as this when they come closer. */
const ROOM = 0.34;
const KERB = 0.4;
const LONG_HAIR = ['bun', 'long', 'bob', 'pigtails'];

export interface ScoldStageSources {
  /** Whoever is about in the village, and minds what goes on there. */
  readonly folk: readonly Folk[];
  readonly world: CollisionWorld;
  readonly cropAt: (x: number, z: number) => FieldCrop | null;
  readonly excused: (crop: FieldCrop) => boolean;
  readonly mother: () => Spot | null;
  /** Where the player is, how fast they go, and whether on wheels. */
  readonly player: Spot & { readonly speed: number; readonly riding: boolean };
  readonly carried: () => boolean;
  readonly voices: Voices;
  readonly emit: OnPastime;
  /** Somebody shouts, over there; and the player starts. */
  readonly onShout: (spot: Spot) => void;
  readonly onStartle: (seconds: number) => void;
  readonly onTrample: (spot: Spot) => void;
}

/**
 * Bị dân làng la, in a scene: whoever has had enough comes a few steps closer and shakes a fist,
 * leaves fly where fields are trodden on, and the player can say that they are sorry.
 */
export class ScoldStage implements LifePart {
  readonly object = new Group();
  readonly pastimes: readonly [Apology];
  readonly #sources: ScoldStageSources;
  readonly #scolding: Scolding;
  readonly #leaves: Readonly<Record<FieldCrop, DustPuffs>>;
  readonly #signs = new HeadSigns();
  readonly #at = new Vector3();
  readonly #names = new Map<Elder, Scolder>();
  #said: ScoldView | null = null;

  constructor(sources: ScoldStageSources) {
    this.#sources = sources;
    const { folk, mother, cropAt, excused, player, onTrample } = sources;
    const random = createRandom(SCOLD_SEED);
    this.#leaves = {
      greens: new DustPuffs(random, LEAVES.greens),
      rice: new DustPuffs(random, LEAVES.rice),
      tea: new DustPuffs(random, LEAVES.tea),
    };
    for (const person of folk) this.#names.set(person, nameOf(person));
    this.#scolding = new Scolding({
      ...{ elders: folk, mother, cropAt, excused },
      whoIs: (elder) => this.#names.get(elder) ?? 'co',
      onTrample: (crop) => {
        const y = sources.world.terrainHeight(player.x, player.z);
        this.#leaves[crop].burst(player.x, y + FLYING.y, player.z, FLYING.count, FLYING.size);
        onTrample(player);
      },
      onScold: (elder, level) => {
        sources.onShout(elder ?? player);
        if (!elder) return;
        sources.onStartle(CONFIG.startle);
        if (level > 1) this.#comeCloser(folk.find((person) => person === elder));
      },
    });
    this.pastimes = [new Apology(this.#scolding, sources.emit)];
    this.object.name = 'scolding';
    this.object.add(this.#signs.object);
    for (const { object } of Object.values(this.#leaves)) this.object.add(object);
  }

  /** Something was done that people may mind, at a spot. */
  report(what: Exclude<Mischief, FieldCrop>, spot: Spot): void {
    this.#scolding.report(what, spot);
  }

  step(dt: number): void {
    const { player, carried, voices } = this.#sources;
    this.#scolding.update(dt, player, carried());
    for (const puffs of Object.values(this.#leaves)) puffs.step(dt);
    const { view } = this.#scolding;
    if (view === this.#said) return;
    this.#said = view;
    if (view) voices.say(wordOf(view), CONFIG.lasts);
  }

  update(): void {
    for (const puffs of Object.values(this.#leaves)) puffs.update();
  }

  cull(camera: Camera): void {
    const { shouting, since } = this.#scolding;
    const person = shouting && this.#sources.folk.find((each) => each === shouting);
    if (!person) {
      this.#signs.update(null, this.#at, 0, camera);
      return;
    }
    this.#at.set(person.x, person.y + SIGN.up, person.z);
    const size = MathUtils.clamp(this.#at.distanceTo(camera.position) / SIGN.from, 1, SIGN.most);
    this.#signs.update('alarmed', this.#at, since, camera, size);
  }

  describe(info: Record<string, number | string | boolean>): void {
    this.#scolding.describe(info);
    info['scold.x'] = this.#scolding.shouting?.x ?? 0;
    info['scold.z'] = this.#scolding.shouting?.z ?? 0;
  }

  reset(): void {
    this.#scolding.reset();
    this.#said = null;
  }

  dispose(): void {
    // Everything here goes with the scene.
  }

  /** A few steps towards the player, over whatever is free, and never up to them. */
  #comeCloser(person: Folk | undefined): void {
    if (person?.nimble !== true) return;
    const { player, world } = this.#sources;
    const { step, apart, least } = CONFIG.comes;
    const [dx, dz] = [player.x - person.x, player.z - person.z];
    const away = Math.max(Math.hypot(dx, dz), 1e-3);
    const far = Math.min(step, away - apart);
    if (far < least) return;
    const [x, z] = [person.x + (dx / away) * far, person.z + (dz / away) * far];
    if (Math.abs(person.groundAt(x, z) - person.y) > KERB) return;
    // They are not in their own way.
    const { solid } = person;
    const top = solid.maxY;
    solid.maxY = -Infinity;
    const [low, high] = [person.y + KERB, person.y + 1.5];
    const free = world.isSegmentClear(person.x, person.z, x, z, ROOM, low, high);
    solid.maxY = top;
    if (free) person.stepAside(x, z);
  }
}

/** How somebody is spoken to, by what they look like. */
function nameOf({ placement }: Folk): Scolder {
  if (placement.robe === 'monk') return 'thay';
  const { hair, top } = createFolkLook(placement);
  const woman = LONG_HAIR.includes(hair) || top === 'blouse' || top === 'tunic';
  if (placement.old === true) return woman ? 'ba' : 'ong';
  return woman ? 'co' : 'chu';
}

/** What they say: what it is about at first, and then that they have said so before. */
function wordOf({ who, about, level }: ScoldView): Word {
  if (about === 'forgiven')
    return { who, line: who === 'me' ? 'pardoned' : 'forgiven', tone: 'kind' };
  if (about === 'told') return { who, line: 'told', tone: 'cross' };
  const line = level >= CONFIG.telling ? 'enough' : level > 1 ? 'again' : about;
  return { who, line, tone: 'cross' };
}
