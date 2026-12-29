import { Vector3 } from 'three';
import type { MatchSide } from '../../../../shared/footballMatch';
import { FIELD_KIDS, FOOTBALL_CONFIG as CONFIG, type FootballLine } from '../../../data/football';
import type { PastimeAction } from '../../../data/pastimes';
import type { GameBoard } from '../../GameplayHud';
import type { Bounds, Point3 } from '../../physics/CollisionWorld';
import type { CylinderSolid } from '../../physics/Solid';
import { Hush } from '../../systems/Hush';
import type { Ease, Passerby } from '../../systems/Passerby';
import type { WaysHome } from '../group/Homegoers';
import { PassingBody } from '../group/PassingBody';
import type { OnPastime, Pastime, Performer } from '../Pastime';
import type { Ball, Bystander } from './Ball';
import { middleOf, outside, rangeOf, type FootballPlacement } from './FootballField';
import { FootballNight } from './FootballNight';
import type { Kid } from './Kid';
import type { Match } from './Match';
import { Pitch, type NetHit } from './Pitch';
import { RoomMatch, type MatchFellow, type MatchRoom } from './RoomMatch';
import { ShownBall } from './ShownBall';
import { SoloMatch } from './SoloMatch';

export type { FootballPlacement } from './FootballField';

/** What becomes of the children in the evening. */
export interface FootballEvening {
  readonly hush: Hush;
  /** How they get home; null where no way is laid out. */
  readonly ways: WaysHome | null;
  /** Whether it is light enough to play. */
  readonly open: () => boolean;
}

/** Whoever else may play, for a player who is in a room, or may be in one later. */
export interface FootballCompany {
  readonly room: MatchRoom;
  /** The player's place in the room; null outside of one. */
  readonly seat: () => number | null;
  readonly name: () => string;
  readonly fellows: () => readonly MatchFellow[];
  readonly floorAt: (x: number, z: number) => number;
}

type MovingCylinder = { -readonly [Key in keyof CylinderSolid]: CylinderSolid[Key] };

/** With nobody this near the field nobody plays on it: it could not be seen. */
const WATCHED = 75;
const BODY = { radius: 0.27, height: 1.5 } as const;
/** So far under the ground is the body of somebody who is not there. */
const NOWHERE = -500;

/**
 * Đá banh: with nobody about, Tèo shoots at Bờm for practice. Whoever is alone plays with Nô in
 * goal against the two of them, see `SoloMatch`; everybody in a room plays in two teams, see
 * `RoomMatch`. One runs with the ball by running into it, kicks it with "interact", and passes it
 * with "throw". Nobody can be hurt, and nothing is lost.
 */
export class Football implements Pastime {
  readonly id = 'football';
  readonly target = 'football';
  readonly gauge = null;
  readonly pitch: Pitch;
  /** Whoever plays is in the way like anybody else. They move; see `CollisionWorld.addMover`. */
  readonly solids: readonly CylinderSolid[];
  /** Nobody of them ever leaves this. */
  readonly range: Bounds;
  readonly #solids: readonly MovingCylinder[];
  /** How they go home when it gets dark. */
  readonly night: FootballNight;
  readonly #open: () => boolean;
  readonly #hush: Hush;
  readonly #seat: () => number | null;
  readonly #solo: SoloMatch;
  /** The match of the room; null where nobody else can ever come. */
  readonly room: RoomMatch | null;
  readonly #shown = new ShownBall();
  readonly #spot = new Vector3();
  #match: Match;
  /** Whether it is too late for a match: they are off, or about to be. */
  #deserted = false;

  constructor(
    field: FootballPlacement,
    animals: readonly Bystander[],
    random: () => number,
    emit: OnPastime,
    { hush, ways, open }: FootballEvening = { hush: new Hush(), ways: null, open: () => true },
    company: FootballCompany | null = null,
  ) {
    const { x, north, south, halfWidth } = field;
    this.#open = open;
    this.#hush = hush;
    this.pitch = new Pitch(field, animals, random, (event, who) => {
      this.#match.heard(event, who);
    });
    const { pitch } = this;
    this.#solo = new SoloMatch(pitch, (event) => {
      emit(event, this.id);
    });
    this.#seat = company?.seat ?? (() => null);
    this.room = company
      ? new RoomMatch({
          ...company,
          pitch,
          open,
          emit: (event) => {
            emit(event, this.id);
          },
        })
      : null;
    this.#match = this.#solo;
    this.range = rangeOf(field);
    this.#solids = this.kids.map((kid) => ({
      kind: 'cylinder',
      x: kid.x,
      z: kid.z,
      radius: BODY.radius,
      minY: 0,
      maxY: BODY.height,
      unseen: true,
    }));
    this.solids = this.#solids;
    this.night = new FootballNight({
      ...{ ball: this.ball, kids: this.kids, hush, ways },
      field: { minX: x - halfWidth, maxX: x + halfWidth, minZ: north + 0.3, maxZ: south - 0.3 },
      placeOf: (index) => pitch.placeOf(index),
      onBack: (index) => {
        this.#comeBack(index);
      },
    });
    this.reset();
  }

  get ball(): Ball {
    return this.pitch.ball;
  }

  /** The ball as it is to be drawn: in a room it is a little behind, or ahead. */
  get shownBall(): Pick<ShownBall, 'position' | 'previousPosition'> {
    return this.#match === this.room ? this.#shown : this.ball;
  }

  get striker(): Kid {
    return this.pitch.striker.kid;
  }

  /** Tèo, Bờm in the northern goal and Nô in the southern. */
  get kids(): readonly [Kid, Kid, Kid] {
    return this.pitch.kids;
  }

  /** Which vest one of them wears in the match of a room, by their place in `kids`; null for none. */
  bibOf(index: number): MatchSide | null {
    if (this.#match !== this.room || this.night.left) return null;
    const who = FIELD_KIDS[index]?.who;
    return this.room.state?.players.find((one) => one.who === who)?.side ?? null;
  }

  /** The same three for a bicycle that rings; in a match nobody rides, and nobody leaves it. */
  passersby(floorAt: (x: number, z: number) => number): readonly Passerby[] {
    return this.kids.map((kid, index) => {
      const ease = (): Ease | null => {
        if (this.night.isGone(index)) return null;
        return this.#match.busy ? 'rooted' : 'nimble';
      };
      return new PassingBody(kid, { seed: index + 1, floorAt, ease });
    });
  }

  get active(): boolean {
    return this.#match.active;
  }

  get attended(): boolean {
    return this.#match.attended && !this.#deserted;
  }

  /** Whether there is a match to be seen, whoever plays in it. */
  get engaged(): boolean {
    return !this.#deserted && !this.pitch.practice;
  }

  get carries(): Pastime['carries'] {
    return this.#match.carries;
  }

  /** Whether there is nobody on the field to play with. */
  get deserted(): boolean {
    return this.#deserted;
  }

  get action(): PastimeAction | null {
    return this.#match.action;
  }

  get other(): PastimeAction | null {
    return this.#match.other;
  }

  get line(): FootballLine {
    return this.#match.line;
  }

  get subject(): string | null {
    return this.#match.subject;
  }

  get count(): number | null {
    return this.#match.count;
  }

  get total(): number | null {
    return this.#match.total;
  }

  get board(): GameBoard | null {
    return this.#match.board;
  }

  get outlook(): number | null {
    return this.#match.outlook;
  }

  get hit(): NetHit {
    return this.pitch.hit;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || this.active || this.#deserted) return Infinity;
    return outside(this.pitch.field, player) <= CONFIG.join ? 1.5 : Infinity;
  }

  interact(player: Performer): void {
    this.#match.interact(player);
  }

  interactOther(player: Performer): void {
    this.#match.interactOther(player);
  }

  leave(): void {
    this.#match.leave();
  }

  reset(): void {
    this.#match.reset();
    // Whoever is on their way to bed is not called back; nor whoever plays with others in a room.
    if (!this.night.left && !this.#match.busy)
      for (const index of this.kids.keys()) this.#comeBack(index);
    this.#follow();
  }

  update(dt: number, player: Performer): void {
    for (const kid of this.kids) kid.remember();
    this.ball.remember();
    this.#shown.remember();
    this.#chooseMatch();
    const { pitch } = this;
    const { field } = pitch;
    const { x, z } = player.position;
    const away = Math.hypot(x - field.x, z - middleOf(field));
    const left = this.#goToBed(dt);
    if (left || (!this.active && away > WATCHED)) {
      if (this.#match === this.room) this.room.rest(dt);
      const { position } = this.ball;
      this.#shown.put(position.x, position.y, position.z);
      return;
    }
    pitch.settle(dt);
    this.#match.step(dt, player);
    for (const kid of this.kids) kid.giveRoom(x, z, CONFIG.striker.room);
    this.#follow();
    this.#show(dt);
  }

  /** In a room there is one match for everybody; outside of it everybody has their own. */
  #chooseMatch(): void {
    const match = this.room && this.#seat() !== null ? this.room : this.#solo;
    if (match === this.#match) return;
    this.#match.leave();
    this.#match = match;
    this.#solo.reset();
    const { position } = this.ball;
    this.#shown.put(position.x, position.y, position.z);
  }

  #show(dt: number): void {
    if (this.#match !== this.room) return;
    const { position, velocity } = this.ball;
    const target = this.#spot.copy(position).add(this.room.shift);
    this.#shown.follow(dt, target, velocity);
  }

  /** Off the field when it gets dark, and back in the morning. Returns whether that is so. */
  #goToBed(dt: number): boolean {
    // At dusk a match is still played to its end, but not in the rain.
    if (this.#hush.storm) this.leave();
    const late = !this.#open() && (this.#hush.storm || !this.#match.busy);
    if (!late && !this.night.left) {
      this.#deserted = false;
      return false;
    }
    this.#deserted = true;
    this.pitch.give(null);
    for (const kid of this.kids) {
      [kid.leaning, kid.calls] = [0, false];
      kid.settle(dt);
    }
    this.night.step(dt, late);
    this.#deserted = late || this.night.left;
    this.#follow();
    return true;
  }

  /** One of them is where they begin, and Tèo has brought the ball. */
  #comeBack(index: number): void {
    const { pitch, striker } = this;
    if (index > 0) {
      pitch.keepers[index === 1 ? 0 : 1].home();
      return;
    }
    const { x, z } = pitch.placeOf(0);
    [striker.x, striker.z, striker.facing, striker.speed] = [x, z, Math.PI, 0];
    striker.remember();
    this.ball.put(pitch.field.x + 1.2, middleOf(pitch.field) - 1);
    this.ball.remember();
  }

  /** What stops the player goes along with whoever it belongs to. */
  #follow(): void {
    this.kids.forEach((kid, index) => {
      const solid = this.#solids[index];
      if (!solid) return;
      [solid.x, solid.z] = [kid.x, kid.z];
      const away = this.night.isGone(index) || this.night.isLeaving(index);
      solid.minY = away ? NOWHERE : 0;
      solid.maxY = solid.minY + BODY.height;
    });
  }
}
