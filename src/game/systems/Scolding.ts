import type { FolkPlacement } from '../../data/folk';
import {
  FIELD_CROPS,
  MISCHIEF,
  MISCHIEF_MEMORY,
  SCOLD_CONFIG as CONFIG,
  TRAMPLE_CONFIG as TRAMPLE,
  type FieldCrop,
  type Mischief,
  type Scolder,
  type ScoldView,
} from '../../data/scolding';
import type { Spot } from '../navigation/Spot';

/** Whoever can tell somebody off: a `Folk` is one. */
export interface Elder {
  readonly x: number;
  readonly z: number;
  readonly placement: Pick<FolkPlacement, 'child' | 'old' | 'task' | 'robe'>;
  /** Whether they are at their work, and not at home or on the way there. */
  readonly atWork: boolean;
  scold(seconds: number): void;
  /** They leave their work for so long, and look at whoever has something to say. */
  listen(seconds: number): void;
  /** It is all right again. */
  soothe(): void;
}

/** The player as they go through somebody's field. */
export interface Trespasser extends Spot {
  readonly speed: number;
  readonly riding: boolean;
}

export interface ScoldSources {
  readonly elders: readonly Elder[];
  /** What grows at a spot that is not to be walked on; null where nothing does. */
  readonly cropAt: (x: number, z: number) => FieldCrop | null;
  /** Whether the player has business there: works for wages, or plays at stealing vegetables. */
  readonly excused: (crop: FieldCrop) => boolean;
  readonly whoIs: (elder: Elder) => Scolder;
  /** Where mother is, when she can be spoken to; null otherwise. */
  readonly mother: () => Spot | null;
  /** Plants are trodden on, right where the player is. */
  readonly onTrample: (crop: FieldCrop) => void;
  /** Somebody has had enough. `elder` is null for mother. */
  readonly onScold: (elder: Elder | null, level: number) => void;
}

/** They have their eyes on something else, or shut. */
const ELSEWHERE: readonly FolkPlacement['task'][] = [
  ...(['pray', 'kneel', 'chant', 'sleep', 'swim', 'float'] as const),
  ...(['splash', 'lounge', 'sing', 'dance', 'row'] as const),
];

const isCrop = (what: Mischief): what is FieldCrop =>
  (FIELD_CROPS as readonly Mischief[]).includes(what);

/**
 * What the village makes of mischief. Whoever tramples crops, or carries on among people, is told
 * off by the grown-up who is nearest and sees it; again, and they come closer; the third time
 * mother hears of it, and has something to say at home. Behaving helps, and so does saying sorry.
 * Where nobody is about, nobody minds. Simulation only.
 */
export class Scolding {
  readonly #sources: ScoldSources;
  readonly #elders: readonly Elder[];
  /** How much of a crop has been trodden down, and how far since leaves last flew. */
  #harm = 0;
  #trodden = 0;
  #x = Number.NaN;
  #z = Number.NaN;
  /** What was done lately, and for how much longer each of it is remembered. */
  readonly #done: { what: Mischief; left: number }[] = [];
  #level = 0;
  /** Who told the player off last, and what for. */
  #elder: Elder | null = null;
  #view: ScoldView | null = null;
  /** For how much longer that is said, until somebody says something again, and until it is forgotten. */
  #saying = 0;
  #rest = 0;
  #remembers = 0;
  /** Mother has been told, and has not said anything about it yet; or she has. */
  #mother: 'told' | 'cross' | null = null;

  constructor(sources: ScoldSources) {
    this.#sources = sources;
    this.#elders = sources.elders.filter(
      ({ placement: { child, task } }) => child !== true && !ELSEWHERE.includes(task),
    );
  }

  /** What is being said to the player; the same object for as long as it is. */
  get view(): ScoldView | null {
    return this.#saying > 0 ? this.#view : null;
  }

  /** Whether somebody is telling the player off right now, mother included; and whether she is. */
  get scolded(): boolean {
    return this.view !== null && this.#view?.about !== 'forgiven';
  }

  get motherIsCross(): boolean {
    return this.view?.about === 'told';
  }

  /** How often they have been told off, as long as anybody remembers. */
  get level(): number {
    return this.#level;
  }

  /** Whoever shakes a fist right now, for the sign over their head. */
  get shouting(): Elder | null {
    return this.scolded ? this.#elder : null;
  }

  /** For how long they have. */
  get since(): number {
    return CONFIG.lasts - this.#saying;
  }

  /** Whom the player could say sorry to: whoever told them off, or mother; null for nobody. */
  get cross(): Spot | null {
    if (this.#mother === 'cross') {
      const mother = this.#sources.mother();
      if (mother) return mother;
    }
    return this.#level > 0 && this.#elder?.atWork === true ? this.#elder : null;
  }

  update(dt: number, player: Trespasser, carried: boolean): void {
    this.#saying = Math.max(this.#saying - dt, 0);
    this.#rest = Math.max(this.#rest - dt, 0);
    if (this.#level > 0) {
      this.#remembers -= dt;
      if (this.#remembers <= 0) this.#forget();
    }
    for (const each of this.#done) each.left -= dt;
    while ((this.#done[0]?.left ?? 1) <= 0) this.#done.shift();
    this.#tread(dt, player, carried);
    this.#comeHome(player);
  }

  /** Something was done at a spot that people may mind. */
  report(what: Exclude<Mischief, FieldCrop>, spot: Spot): void {
    this.#done.push({ what, left: MISCHIEF_MEMORY });
    const { times, seen } = MISCHIEF[what];
    const often = this.#done.filter((each) => each.what === what).length;
    if (often < times || !this.#tellOff(what, spot, seen)) return;
    for (const each of this.#done) if (each.what === what) each.left = 0;
    this.#done.sort((one, other) => one.left - other.left);
  }

  /** The player begins to say that they are sorry: whoever it is stops to hear it. */
  hearOut(seconds: number): void {
    if (this.#mother !== 'cross') this.#elder?.listen(seconds);
  }

  /** The player has said sorry, and it is all right again. */
  forgive(): void {
    if (this.#level === 0 && this.#mother === null) return;
    const mother = this.#mother === 'cross' && this.#sources.mother() !== null;
    if (!mother) this.#elder?.soothe();
    const who = mother ? 'me' : this.#elder ? this.#sources.whoIs(this.#elder) : 'co';
    this.#forget();
    this.#harm = 0;
    this.#view = { who, about: 'forgiven', level: 0 };
    this.#saying = CONFIG.sorry.thanks;
  }

  reset(): void {
    this.#forget();
    this.#harm = 0;
    this.#done.length = 0;
    [this.#x, this.#z] = [Number.NaN, Number.NaN];
    [this.#saying, this.#rest] = [0, 0];
  }

  #forget(): void {
    this.#level = 0;
    this.#mother = null;
    this.#remembers = 0;
  }

  /** Through a crop, or not: it takes a few steps in it before anybody shouts. */
  #tread(dt: number, { x, z, speed, riding }: Trespasser, carried: boolean): void {
    const moved = Math.hypot(x - this.#x, z - this.#z);
    [this.#x, this.#z] = [x, z];
    const walked = moved > 0 && moved < TRAMPLE.leap && !carried;
    const crop = walked ? this.#sources.cropAt(x, z) : null;
    if (!crop || this.#sources.excused(crop)) {
      if (!walked && this.#harm > 0 && this.#sources.cropAt(x, z)) return;
      this.#harm = Math.max(this.#harm - TRAMPLE.heals * dt, 0);
      return;
    }
    const { walk, run, ride, running, enough, scatter, seen } = TRAMPLE;
    this.#harm = Math.min(
      this.#harm + moved * (riding ? ride : speed > running ? run : walk),
      enough,
    );
    this.#trodden += moved;
    if (this.#trodden >= scatter) {
      this.#trodden = 0;
      this.#sources.onTrample(crop);
    }
    if (this.#harm >= enough && this.#tellOff(crop, this, seen)) this.#harm = 0;
  }

  get x(): number {
    return this.#x;
  }

  get z(): number {
    return this.#z;
  }

  /** Whoever is nearest and sees it has something to say. False if nobody does, or not yet. */
  #tellOff(what: Mischief, spot: Spot, seen: number): boolean {
    if (this.#rest > 0) return false;
    const elder = this.#nearest(spot, seen);
    if (!elder) return false;
    this.#level = Math.min(this.#level + 1, CONFIG.telling);
    this.#remembers = CONFIG.forgets;
    this.#rest = CONFIG.lasts + CONFIG.rest;
    this.#saying = CONFIG.lasts;
    this.#elder = elder;
    this.#view = { who: this.#sources.whoIs(elder), about: what, level: this.#level };
    if (this.#level >= CONFIG.telling) this.#mother = 'told';
    elder.scold(CONFIG.lasts);
    this.#sources.onScold(elder, this.#level);
    return true;
  }

  /** For a field it is whoever was cross already, as long as they still see it. */
  #nearest(spot: Spot, seen: number): Elder | null {
    const before = this.#elder;
    if (this.#level > 0 && before?.atWork === true && away(before, spot) < seen / 2) return before;
    let [nearest, least]: [Elder | null, number] = [null, seen];
    for (const elder of this.#elders) {
      const far = away(elder, spot);
      if (far >= least || !elder.atWork) continue;
      [nearest, least] = [elder, far];
    }
    return nearest;
  }

  /** Mother has heard, and here comes the child. */
  #comeHome(player: Spot): void {
    if (this.#mother !== 'told' || this.#saying > 0) return;
    const mother = this.#sources.mother();
    if (!mother || away(mother, player) > CONFIG.mother.reach) return;
    this.#mother = 'cross';
    this.#remembers = CONFIG.forgets;
    this.#elder = null;
    this.#view = { who: 'me', about: 'told', level: CONFIG.telling };
    this.#saying = CONFIG.mother.lasts;
    this.#sources.onScold(null, CONFIG.telling);
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['scold.level'] = this.#level;
    info['scold.about'] = this.view?.about ?? '';
    info['scold.who'] = this.view?.who ?? '';
    info['scold.harm'] = this.#harm;
  }
}

/** Whether something is said about a crop, for whoever shows it. */
export const isAboutCrop = (view: ScoldView): boolean =>
  view.about !== 'told' && view.about !== 'forgiven' && isCrop(view.about);

function away(one: Spot, other: Spot): number {
  return Math.hypot(one.x - other.x, one.z - other.z);
}
