import { HUT_COUNT } from '../../../../shared/baiChoi';
import { CHOI_BAND, CHOI_CONFIG } from '../../../data/choi';
import type { Stand } from '../group/Stand';
import { Walker } from '../group/Walker';
import { Climb, placeIn, type ChoiHuts, type Place } from './ChoiHuts';
import type { ChoiShow } from './ChoiShow';
import { ChoiRunner } from './ChoiRunner';
import type { ChoiHut, FairPlace } from './FairPlace';

/** `climbs`: on the ladder, up or down. `sits`: in a hut. `calls`: anh Hiệu at his work. */
export type ChoiMood = 'climbs' | 'sits' | 'calls';

/** Grown-ups sit farther back than the player: their arms are longer. */
const SITS = -0.08;
/** From beside a ladder to the foot of it, and back. */
const STROLL = 1.5;
/** Those of the band sit on the floor of chòi cái, and wait for each other on the ground. */
const BAND_HOMES = [-1.55, 0.95, 1.7] as const;

/** Who is at the fair by now; a `FairGoers` knows. */
export interface Attendance {
  isHere(index: number): boolean;
  isGone(index: number): boolean;
}

/** Somebody who sits up there: they get up into their hut by themselves, and down from it. */
export class Percher {
  readonly walker: Walker<ChoiMood>;
  readonly climb = new Climb();
  readonly #hut: ChoiHut;
  readonly #seat: { readonly aside: number; readonly ahead: number };
  readonly #steps: boolean;
  /** Where they stand before the ladder, with the face to it. */
  readonly foot: Stand;
  readonly #place: Place = { x: 0, z: 0, yaw: 0 };
  #gone = true;
  /** On their feet between the ladder and where they stand beside it: to it, or away from it. */
  #walks: 'to' | 'from' | null = null;

  constructor(
    who: number,
    home: Stand,
    hut: ChoiHut,
    seat: { readonly aside: number; readonly ahead: number },
    steps = false,
  ) {
    this.walker = new Walker<ChoiMood>(who, home);
    this.#hut = hut;
    this.#seat = seat;
    this.#steps = steps;
    this.foot = { x: hut.foot.x, z: hut.foot.z, yaw: hut.yaw + Math.PI };
  }

  /** Whether somebody else can get up there: they are neither on the ladder nor before it. */
  get clear(): boolean {
    return this.climb.share === 0 && this.#walks === null;
  }

  /**
   * One step: `wanted` is whether they are to sit up there, `here` whether they are at the fair, and
   * `free` whether nobody stands before the ladder.
   */
  step(dt: number, wanted: boolean, here: boolean, gone: boolean, free = true): void {
    const { walker, climb } = this;
    walker.step(dt);
    const { mood } = walker;
    const aloft = mood === 'climbs' || mood === 'sits';
    // Whoever has been put elsewhere, or home, has not climbed down for it.
    if (!aloft) climb.share = 0;
    if (!here) {
      [this.#gone, this.#walks] = [gone, null];
      return;
    }
    // They were not on their way a moment ago: nobody has seen them come, so they sit there already.
    if (this.#gone && wanted) {
      climb.share = 1;
      walker.stay('sits');
    }
    this.#gone = false;
    climb.up = wanted;
    if (walker.mood === 'idle') {
      this.#walks = null;
      if (wanted && free) this.#stroll('to');
    } else if (walker.mood !== 'running') this.#getAbout(dt);
    // Somebody else has taken their place before they were there.
    else if (this.#walks === 'to' && !wanted) this.#stroll('from');
  }

  #stroll(where: 'to' | 'from'): void {
    const { walker, foot } = this;
    this.#walks = where;
    if (where === 'to') walker.go([foot], foot, 'climbs', STROLL);
    else walker.go([walker.home], walker.home, 'idle', STROLL);
  }

  #getAbout(dt: number): void {
    const { walker, climb } = this;
    const { body } = walker;
    this.#walks = null;
    climb.step(dt, CHOI_CONFIG.climb);
    const { aside, ahead } = this.#seat;
    climb.at(this.#hut, this.#place, aside, ahead, this.#steps);
    [body.x, body.z, body.facing] = [this.#place.x, this.#place.z, this.#place.yaw];
    if (climb.seated !== (walker.mood === 'sits')) walker.stay(climb.seated ? 'sits' : 'climbs');
    if (climb.share === 0 && !climb.up) this.#stroll('from');
  }
}

/**
 * Those of the village who make bài chòi what it is: eight in the huts, unless one of the players
 * sits there, anh Hiệu who sings, the child who runs with the flags, and the band in chòi cái. What
 * they do follows from how the game stands, so that it is the same in every window.
 */
export class ChoiTeam {
  readonly sitters: readonly Percher[];
  readonly hieu: Walker<ChoiMood>;
  readonly runner: ChoiRunner;
  readonly band: readonly Percher[];
  /** All of them, in the order in which they come and go: huts, anh Hiệu, the child, the band. */
  readonly people: readonly Walker<string>[];

  constructor(place: FairPlace, huts: ChoiHuts) {
    const { bandHut } = place;
    this.sitters = place.huts.map(
      (hut, index) => new Percher(index, huts.besideOf(index), hut, { aside: 0, ahead: SITS }),
    );
    this.hieu = new Walker<ChoiMood>(HUT_COUNT, place.hieu);
    this.runner = new ChoiRunner(HUT_COUNT + 1, place.runner, place.huts, place.hieu.x);
    this.band = CHOI_BAND.map((_, index) => {
      const stand = place.band[index] ?? { ...bandHut };
      const home = { x: 0, z: 0, yaw: bandHut.yaw };
      const foot = Math.hypot(bandHut.foot.x - bandHut.x, bandHut.foot.z - bandHut.z);
      placeIn(bandHut, BAND_HOMES[index] ?? 0, foot + 0.05, home);
      const [dx, dz] = [stand.x - bandHut.x, stand.z - bandHut.z];
      const [sin, cos] = [Math.sin(bandHut.yaw), Math.cos(bandHut.yaw)];
      const seat = { aside: cos * dx - sin * dz, ahead: -sin * dx - cos * dz };
      return new Percher(HUT_COUNT + 2 + index, home, bandHut, seat, true);
    });
    this.people = [
      ...this.sitters.map(({ walker }) => walker),
      this.hieu,
      this.runner.walker,
      ...this.band.map(({ walker }) => walker),
    ];
  }

  /** Whether nobody of the village is in that hut, or on its ladder. */
  isClear(hut: number): boolean {
    return this.sitters[hut]?.clear ?? true;
  }

  /** Whether somebody of the village sits in that hut, and can strike. */
  isManned(hut: number): boolean {
    return this.sitters[hut]?.walker.mood === 'sits';
  }

  /** Whether that one of the band sits in chòi cái by now. */
  isPlaying(part: number): boolean {
    return this.band[part]?.walker.mood === 'sits';
  }

  /**
   * One step; `open` is whether bài chòi goes on, with players or without, and `isFree` whether
   * none of the players is in the way of whoever wants up into a hut.
   */
  step(
    dt: number,
    show: ChoiShow,
    open: boolean,
    who: Attendance,
    isFree: (hut: number) => boolean = () => true,
  ): void {
    this.sitters.forEach((sitter, index) => {
      const wanted = open && show.huts[index]?.who === null;
      const free = sitter.walker.mood !== 'idle' || isFree(index);
      sitter.step(dt, wanted, who.isHere(index), who.isGone(index), free);
    });
    this.band.forEach((player, index) => {
      const at = HUT_COUNT + 2 + index;
      player.step(dt, open, who.isHere(at), who.isGone(at));
    });
    this.runner.step(dt, who.isHere(HUT_COUNT + 1));
    this.#sing(dt, show, open && who.isHere(HUT_COUNT));
  }

  /** Anh Hiệu turns to whomever it is about: from one row to the other, and to whoever has struck. */
  #sing(dt: number, show: ChoiShow, works: boolean): void {
    const { hieu } = this;
    hieu.step(dt);
    if (!works) {
      if (hieu.mood === 'calls') hieu.go([hieu.home], hieu.home, 'idle', STROLL);
      return;
    }
    if (hieu.mood === 'running') return;
    if (hieu.mood === 'idle') hieu.stay('calls');
    const { home } = hieu;
    const about = show.struck ?? (show.laughing < 2 ? show.laughedAt : null);
    const hut = about === null ? null : (this.sitters[about]?.walker ?? null);
    if (hut) {
      hieu.turnTo(hut.body.x, hut.body.z, dt * 0.6);
      return;
    }
    // Slowly to one side and the other while he sings, and wide to both rows with the name.
    const swing = show.named
      ? Math.sin((show.since - 4.7) * 2.6) * 1.05
      : Math.sin(show.since) * 0.4;
    const yaw = home.yaw + (show.scene === 'call' ? swing : 0);
    hieu.turnTo(hieu.body.x - Math.sin(yaw), hieu.body.z - Math.cos(yaw), dt * 0.35);
  }
}
