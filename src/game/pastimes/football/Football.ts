import { MathUtils } from 'three';
import { BALL, FOOTBALL_CONFIG as CONFIG, GOAL, type FootballLine } from '../../../data/football';
import type { PastimeAction } from '../../../data/pastimes';
import type { Spot } from '../../navigation/Spot';
import type { Bounds, Point3 } from '../../physics/CollisionWorld';
import type { CylinderSolid } from '../../physics/Solid';
import { Hush } from '../../systems/Hush';
import type { Ease, Passerby } from '../../systems/Passerby';
import type { WaysHome } from '../group/Homegoers';
import { PassingBody } from '../group/PassingBody';
import type { OnPastime, Pastime, Performer } from '../Pastime';
import { Ball, type Bystander } from './Ball';
import { FootballNight } from './FootballNight';
import { GoalFrame } from './GoalFrame';
import { Keeper } from './Keeper';
import { Kid } from './Kid';

/** The field: its middle line runs along Z from one goal line to the other. */
export interface FootballPlacement {
  readonly x: number;
  /** The goal lines. The northern goal is the one to shoot at. */
  readonly north: number;
  readonly south: number;
  readonly halfWidth: number;
}

/** What becomes of the children in the evening. */
export interface FootballEvening {
  readonly hush: Hush;
  /** How they get home; null where no way is laid out. */
  readonly ways: WaysHome | null;
  /** Whether it is light enough to play. */
  readonly open: () => boolean;
}

type Phase = 'alone' | 'ready' | 'play' | 'cheer' | 'over';
type Holder = 'player' | 'striker' | 'north' | 'south';
type MovingCylinder = { -readonly [Key in keyof CylinderSolid]: CylinderSolid[Key] };

/** With nobody this near the field nobody plays on it: it could not be seen. */
const WATCHED = 75;
/** How long something is told that has just happened. */
const NOTE = 1.7;
const KICK_TIME = 0.36;
const BODY = { radius: 0.27, height: 1.5 } as const;
/** So far under the ground is the body of somebody who is not there. */
const NOWHERE = -500;
/** Behind a goal line the ball may get this far: behind the goal, but not onto the path. */
const BEHIND = 2.2;
const HALF_GOAL = GOAL.width / 2;

/**
 * Đá banh: with nobody about, Tèo shoots at Bờm for practice. Whoever joins in plays with Nô in
 * goal against the two of them, until one side has scored three times. One runs with the ball by
 * running into it, and kicks it with "interact". Nobody can be hurt, and nothing is lost.
 */
export class Football implements Pastime {
  readonly id = 'football';
  readonly target = 'football';
  readonly carries = null;
  readonly gauge = null;
  readonly ball: Ball;
  readonly striker: Kid;
  readonly north: Keeper;
  readonly south: Keeper;
  /** Whoever plays is in the way like anybody else. They move; see `CollisionWorld.addMover`. */
  readonly solids: readonly CylinderSolid[];
  /** Nobody of them ever leaves this. */
  readonly range: Bounds;
  readonly #field: FootballPlacement;
  readonly #solids: readonly MovingCylinder[];
  readonly #random: () => number;
  readonly #emit: OnPastime;
  /** How they go home when it gets dark. */
  readonly night: FootballNight;
  readonly #open: () => boolean;
  readonly #hush: Hush;
  /** Whether it is too late for a match: they are off, or about to be. */
  #deserted = false;
  #phase: Phase = 'alone';
  #ours = 0;
  #theirs = 0;
  #holder: Holder | null = null;
  #left = 0;
  #note: FootballLine | null = null;
  #noted = 0;
  /** Seconds the ball has been off the field. */
  #gone = 0;
  /** Seconds until whoever has kicked or lost the ball may have it again. */
  #rest = { player: 0, striker: 0 };
  /** How long somebody has been pressing whoever has the ball. */
  #pressed = 0;
  /** "Kick" was pressed so long ago that it no longer counts. */
  #wish = 0;
  #clock = 0;
  /** How often the net has been hit, for whoever shows it; and where the last time. */
  readonly #hit = { count: 0, goal: 0 as 0 | 1, x: 0, y: 0, hard: 0 };

  constructor(
    field: FootballPlacement,
    animals: readonly Bystander[],
    random: () => number,
    emit: OnPastime,
    { hush, ways, open }: FootballEvening = { hush: new Hush(), ways: null, open: () => true },
  ) {
    const { x, north, south, halfWidth } = field;
    this.#open = open;
    this.#hush = hush;
    this.#field = field;
    this.#random = random;
    this.#emit = emit;
    const goals = [new GoalFrame(x, north, -1), new GoalFrame(x, south, 1)] as const;
    this.ball = new Ball(goals, animals);
    this.north = new Keeper(goals[0], random);
    this.south = new Keeper(goals[1], random);
    this.striker = new Kid(x, this.#middle - 3, Math.PI);
    this.range = {
      minX: x - halfWidth - 1,
      maxX: x + halfWidth + 1,
      minZ: north - 1,
      maxZ: south + 1,
    };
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
      placeOf: (index) => this.#placeOf(index),
      onBack: (index) => {
        this.#comeBack(index);
      },
    });
    this.reset();
  }

  /** Tèo, Bờm in the northern goal and Nô in the southern. */
  get kids(): readonly [Kid, Kid, Kid] {
    return [this.striker, this.north.kid, this.south.kid];
  }

  /** The same three for a bicycle that rings; in a match nobody rides, and nobody leaves it. */
  passersby(floorAt: (x: number, z: number) => number): readonly Passerby[] {
    return this.kids.map((kid, index) => {
      const ease = (): Ease | null => {
        if (this.night.isGone(index)) return null;
        return this.active ? 'rooted' : 'nimble';
      };
      return new PassingBody(kid, { seed: index + 1, floorAt, ease });
    });
  }

  get active(): boolean {
    return this.#phase !== 'alone';
  }

  /** Whether there is nobody on the field to play with. */
  get deserted(): boolean {
    return this.#deserted;
  }

  get action(): PastimeAction | null {
    if (!this.active) return 'join';
    return this.#phase === 'play' ? 'kick' : null;
  }

  get line(): FootballLine {
    if (this.#phase === 'over') return this.#ours > this.#theirs ? 'won' : 'lost';
    if (this.#note) return this.#note;
    return this.#phase === 'ready' ? 'ready' : 'play';
  }

  get count(): number {
    return this.#ours;
  }

  get total(): number {
    return this.#theirs;
  }

  /** The last ball in a net: how many there have been, which goal, where and how hard. */
  get hit(): {
    readonly count: number;
    readonly goal: 0 | 1;
    readonly x: number;
    readonly y: number;
    readonly hard: number;
  } {
    return this.#hit;
  }

  get #middle(): number {
    return (this.#field.north + this.#field.south) / 2;
  }

  /** How far outside the lines somebody is; negative on the field. */
  #outside({ x, z }: { readonly x: number; readonly z: number }): number {
    const { x: middle, north, south, halfWidth } = this.#field;
    return Math.max(Math.abs(x - middle) - halfWidth, north - z, z - south);
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || this.active || this.#deserted) return Infinity;
    return this.#outside(player) <= CONFIG.join ? 1.5 : Infinity;
  }

  interact(player: Performer): void {
    if (!this.active) {
      [this.#ours, this.#theirs] = [0, 0];
      this.#kickOff();
      return;
    }
    if (this.#phase !== 'play') return;
    this.#wish = CONFIG.buffer;
    this.#emit('swing', this.id);
    this.#shootIfPossible(player);
  }

  leave(): void {
    if (!this.active) return;
    this.#phase = 'alone';
    this.#note = null;
    if (this.#holder === 'player') this.#holder = null;
  }

  reset(): void {
    this.#phase = 'alone';
    this.#note = null;
    this.#wish = 0;
    this.#gone = 0;
    this.#pressed = 0;
    this.#rest = { player: 0, striker: 0 };
    this.#holder = null;
    // Whoever is on their way to bed is not called back.
    if (!this.night.left) for (const index of this.kids.keys()) this.#comeBack(index);
    this.#follow();
  }

  update(dt: number, player: Performer): void {
    for (const kid of this.kids) kid.remember();
    this.ball.remember();
    if (this.#goToBed(dt)) return;
    if (
      !this.active &&
      Math.hypot(player.position.x - this.#field.x, player.position.z - this.#middle) > WATCHED
    )
      return;
    this.#clock += dt;
    this.#left = Math.max(this.#left - dt, 0);
    this.#wish = Math.max(this.#wish - dt, 0);
    this.#rest.player = Math.max(this.#rest.player - dt, 0);
    this.#rest.striker = Math.max(this.#rest.striker - dt, 0);
    this.#noted = Math.max(this.#noted - dt, 0);
    if (this.#noted <= 0) this.#note = null;
    for (const kid of this.kids) kid.settle(dt);
    if (this.active && this.#outside(player.position) > CONFIG.leave) this.leave();

    switch (this.#phase) {
      case 'alone':
      case 'play':
        this.#play(dt, player);
        break;
      case 'ready':
        this.#lineUp(dt);
        if (this.#left <= 0) {
          this.#phase = 'play';
          this.#rest.striker = 0.4;
          this.#emit('whistle', this.id);
        }
        break;
      case 'cheer':
      case 'over':
        this.ball.update(dt);
        for (const kid of this.kids) kid.speed = 0;
        if (this.#left > 0) break;
        if (this.#phase === 'cheer') this.#kickOff();
        else this.leave();
    }
    for (const kid of this.kids) {
      kid.giveRoom(player.position.x, player.position.z, CONFIG.striker.room);
    }
    this.#follow();
  }

  /** Off the field when it gets dark, and back in the morning. Returns whether that is so. */
  #goToBed(dt: number): boolean {
    // At dusk a match is still played to its end, but not in the rain.
    if (this.#hush.storm) this.leave();
    const late = !this.#open() && !this.active;
    if (!late && !this.night.left) {
      this.#deserted = false;
      return false;
    }
    this.#deserted = true;
    this.#holder = null;
    for (const kid of this.kids) {
      kid.leaning = 0;
      kid.settle(dt);
    }
    this.night.step(dt, late);
    this.#deserted = late || this.night.left;
    this.#follow();
    return true;
  }

  // --- How a game goes ---

  /** The ball goes to the middle, and everybody to their places. */
  #kickOff(): void {
    this.#phase = 'ready';
    this.#left = CONFIG.ready;
    this.#holder = null;
    this.#note = null;
    this.#gone = 0;
    this.ball.put(this.#field.x, this.#middle);
  }

  #lineUp(dt: number): void {
    const { x } = this.#field;
    this.ball.put(x, this.#middle);
    if (this.striker.runTo(x + 0.6, this.#middle - 3.4, CONFIG.striker.speed, dt) < 0.3)
      this.striker.turnTo(x, this.#middle, dt);
    for (const keeper of [this.north, this.south]) keeper.update(dt, this.ball, false);
  }

  #placeOf(index: number): Spot {
    if (index > 0) return (index === 1 ? this.north : this.south).place;
    return { x: this.#field.x, z: this.#middle - 3.4 };
  }

  /** One of them is where they begin, and Tèo has brought the ball. */
  #comeBack(index: number): void {
    if (index > 0) {
      (index === 1 ? this.north : this.south).home();
      return;
    }
    const { striker } = this;
    const { x, z } = this.#placeOf(0);
    [striker.x, striker.z, striker.facing, striker.speed] = [x, z, Math.PI, 0];
    striker.remember();
    this.ball.put(this.#field.x + 1.2, this.#middle - 1);
    this.ball.remember();
  }

  #tell(note: FootballLine): void {
    this.#note = note;
    this.#noted = NOTE;
  }

  /** The ball is in one of the goals. */
  #scored(north: boolean): void {
    this.#holder = null;
    const winners = north && this.active ? [this.south.kid] : [this.striker, this.north.kid];
    for (const kid of winners) kid.cheering = CONFIG.cheer;
    if (!this.active) {
      // Only practice: Bờm fetches it out of the net.
      this.#holder = 'north';
      this.#left = CONFIG.keeper.keep;
      return;
    }
    if (north) this.#ours += 1;
    else this.#theirs += 1;
    const over = Math.max(this.#ours, this.#theirs) >= CONFIG.goals;
    this.#phase = over ? 'over' : 'cheer';
    this.#left = over ? CONFIG.result : CONFIG.cheer;
    this.#note = north ? 'ours' : 'theirs';
    this.#noted = CONFIG.cheer;
    this.#emit(north ? 'goal' : 'conceded', this.id);
    if (north) this.#emit('done', this.id);
    if (over) this.#emit(north ? 'won' : 'lost', this.id);
  }

  // --- The ball in play ---

  #play(dt: number, player: Performer): void {
    const playing = this.active;
    const { ball } = this;
    if (playing) this.#contest(dt, player);
    if (this.#wish > 0 && playing) this.#shootIfPossible(player);
    this.#runStriker(dt, playing ? player : null);
    this.#runKeepers(dt, playing ? player : null);

    if (this.#holder === 'player')
      this.#lead(dt, player.position, player.facing, player.horizontalSpeed);
    else if (this.#holder === 'striker') {
      const { striker } = this;
      this.#lead(dt, striker, striker.facing, striker.speed);
    }
    if (this.#holder === 'north' || this.#holder === 'south') {
      this[this.#holder].carry(ball);
      return;
    }
    const fast = ball.speed;
    const met = ball.update(dt);
    if (met === 'post') {
      this.#tell('post');
      this.#emit('post', this.id);
    }
    const goal = this.north.goal.holds(ball.position)
      ? this.north.goal
      : this.south.goal.holds(ball.position)
        ? this.south.goal
        : null;
    if (met === 'net' || goal) this.#shakeNet(fast);
    if (goal) this.#scored(goal === this.north.goal);
    else this.#watchLines(dt);
  }

  #shakeNet(hard: number): void {
    const { position } = this.ball;
    const hit = this.#hit;
    hit.count += 1;
    hit.goal = position.z < this.#middle ? 0 : 1;
    [hit.x, hit.y, hit.hard] = [position.x - this.#field.x, position.y, hard];
  }

  /** Who has the ball: whoever gets to it, or presses long enough whoever has it. */
  #contest(dt: number, player: Performer): void {
    const { ball, striker } = this;
    const { x, z } = ball.position;
    const low = ball.position.y < 1;
    const fromPlayer = Math.hypot(player.position.x - x, player.position.z - z);
    if (this.#holder === 'player') {
      if (fromPlayer > CONFIG.lose) this.#holder = null;
      return;
    }
    if (!low || this.#rest.player > 0 || player.position.y > 0.7 || fromPlayer > CONFIG.touch)
      return;
    if (this.#holder === null) {
      if (ball.speed > 7.5) {
        // Too hard to be brought under control: it bounces off.
        this.#block(player.position);
        return;
      }
      this.#holder = 'player';
      this.#pressed = 0;
      this.#emit('touch', this.id);
    } else if (this.#holder === 'striker') {
      this.#pressed += dt;
      if (this.#pressed < CONFIG.steal.player) return;
      this.#holder = 'player';
      this.#pressed = 0;
      this.#rest.striker = CONFIG.rest * 1.6;
      striker.speed *= 0.3;
      this.#emit('touch', this.id);
    }
  }

  /** The ball comes off somebody's body. */
  #block({ x, z }: { readonly x: number; readonly z: number }): void {
    const { position, velocity } = this.ball;
    const [dx, dz] = [position.x - x, position.z - z];
    const away = Math.max(Math.hypot(dx, dz), 1e-6);
    const into = (velocity.x * dx + velocity.z * dz) / away;
    if (into >= 0) return;
    velocity.x = (velocity.x - (dx / away) * into * 2) * BALL.block;
    velocity.z = (velocity.z - (dz / away) * into * 2) * BALL.block;
    this.#emit('touch', this.id);
  }

  /** The ball stays just ahead of whoever runs with it. */
  #lead(
    dt: number,
    { x, z }: { readonly x: number; readonly z: number },
    facing: number,
    speed: number,
  ): void {
    const { position, velocity } = this.ball;
    const [dx, dz] = [-Math.sin(facing), -Math.cos(facing)];
    const ahead = MathUtils.lerp(CONFIG.ahead[0], CONFIG.ahead[1], Math.min(speed / 6, 1));
    // Tapped forward with every step, it runs a little away and is caught up with again.
    const tap = 1 + Math.sin(this.#clock * 9) * 0.12 * Math.min(speed, 1);
    const [toX, toZ] = [x + dx * ahead * tap - position.x, z + dz * ahead * tap - position.z];
    velocity.x = MathUtils.damp(velocity.x, dx * speed + toX * 9, 16, dt);
    velocity.z = MathUtils.damp(velocity.z, dz * speed + toZ * 9, 16, dt);
  }

  /** Kicks, if the player has the ball or can reach it. */
  #shootIfPossible(player: Performer): boolean {
    const { position } = this.ball;
    const away = Math.hypot(player.position.x - position.x, player.position.z - position.z);
    const near = this.#holder === null && away < CONFIG.touch * 1.5 && position.y < 1.1;
    if (this.#holder !== 'player' && !near) return false;
    if (this.#holder === null && this.#rest.player > CONFIG.rest * 0.6) return false;
    const { kick } = CONFIG;
    const goal = this.north.goal;
    const [toGoalX, toGoalZ] = [goal.x - position.x, goal.z - position.z];
    const distance = Math.hypot(toGoalX, toGoalZ);
    const straight = Math.atan2(-toGoalX, -toGoalZ);
    const off =
      MathUtils.euclideanModulo(player.facing - straight + Math.PI, Math.PI * 2) - Math.PI;
    let [dx, dz] = [-Math.sin(player.facing), -Math.cos(player.facing)];
    if (distance < kick.aim.distance && Math.abs(off) < kick.aim.angle) {
      // Turned to one side one shoots for that corner; facing the goal is north, so west is left.
      const corner = MathUtils.clamp(off / kick.corner, -1, 1) * (HALF_GOAL - kick.inside);
      const aim = goal.x - corner - position.x;
      const length = Math.hypot(aim, toGoalZ);
      [dx, dz] = [aim / length, toGoalZ / length];
    }
    const speed = kick.speed + player.horizontalSpeed * kick.run;
    const lift = MathUtils.lerp(kick.lift[0], kick.lift[1], this.#random());
    this.#send(dx * speed, lift, dz * speed);
    this.#rest.player = CONFIG.rest;
    this.#wish = 0;
    this.#emit('kick', this.id);
    return true;
  }

  #send(x: number, y: number, z: number): void {
    this.#holder = null;
    this.#pressed = 0;
    this.ball.kick(x, y, z);
  }

  /** Tèo: after the ball, off with it to the other goal, and a shot. */
  #runStriker(dt: number, player: Performer | null): void {
    const { striker, ball } = this;
    const { speed, dribble, shoots, power, alone } = CONFIG.striker;
    const { x, z } = ball.position;
    const goal = (player ? this.south : this.north).goal;
    const fast = player ? speed : alone;
    if (this.#holder === 'striker') {
      const [dx, dz] = [goal.x - striker.x, goal.z - striker.z];
      const distance = Math.hypot(dx, dz);
      if (distance < shoots && this.#rest.striker <= 0) {
        const corner = (this.#random() < 0.5 ? -1 : 1) * (0.7 + this.#random() * 1.15);
        const aim = goal.x + corner - x;
        const length = Math.hypot(aim, goal.z - z);
        const hard = power * (player ? 1 : 0.86);
        this.#send(
          (aim / length) * hard,
          1.8 + this.#random() * 2.6,
          ((goal.z - z) / length) * hard,
        );
        striker.turnTo(goal.x + corner, goal.z, 1);
        striker.kicking = KICK_TIME;
        this.#rest.striker = CONFIG.rest * 1.8;
        this.#emit('kick', this.id);
        return;
      }
      // He goes round whoever comes at him.
      let aside = Math.sin(this.#clock * 1.1) * 1.4;
      if (player) {
        const near = striker.awayFrom(player.position.x, player.position.z);
        const ahead = (player.position.z - striker.z) * Math.sign(dz) > 0;
        if (near < 3 && ahead) aside = (striker.x < player.position.x ? -1 : 1) * 2.6;
      }
      const { halfWidth, x: middle } = this.#field;
      const toX = MathUtils.clamp(
        goal.x + aside,
        middle - halfWidth + 0.8,
        middle + halfWidth - 0.8,
      );
      striker.runTo(toX, striker.z + Math.sign(dz) * 3, player ? dribble : alone * 0.9, dt);
      return;
    }
    if (this.#holder === 'north' || this.#holder === 'south') {
      // Out for the throw, or back to where it will come down.
      const back = this.#holder === 'north' ? this.north.goal.z + 8 : this.#middle - 1;
      striker.runTo(this.#field.x + 1.6, back, fast * 0.8, dt);
      if (striker.speed < 0.3) striker.turnTo(x, z, dt);
      return;
    }
    if (this.#rest.striker > 0) {
      striker.speed = MathUtils.damp(striker.speed, 0, 8, dt);
      striker.turnTo(x, z, dt);
      return;
    }
    const { velocity } = ball;
    const lead = 0.22;
    const away = striker.runTo(x + velocity.x * lead, z + velocity.z * lead, fast, dt);
    if (striker.awayFrom(x, z) > CONFIG.touch || ball.position.y > 1) {
      if (away > 0.1) this.#pressed = this.#holder === 'player' ? 0 : this.#pressed;
      return;
    }
    if (this.#holder === null) {
      if (ball.speed > 7.5) this.#block(striker);
      else this.#holder = 'striker';
      return;
    }
    // The player has it: he has to press for a while.
    this.#pressed += dt;
    if (this.#pressed < CONFIG.steal.striker) return;
    this.#pressed = 0;
    this.#holder = 'striker';
    this.#rest.player = CONFIG.rest;
    this.#emit('touch', this.id);
  }

  #runKeepers(dt: number, player: Performer | null): void {
    for (const side of ['north', 'south'] as const) {
      const keeper = this[side];
      const holds = this.#holder === side;
      keeper.update(dt, this.ball, this.#holder === null);
      if (holds) {
        if (this.#left > 0) continue;
        const near = side === 'north' ? this.striker : player?.position;
        const middle = { x: this.#field.x + 1.6, z: this.#middle - (side === 'north' ? 3 : 0) };
        // Not to somebody at the other end, nor to somebody who stands right in front.
        const { x, z } = near && keeper.kid.awayFrom(near.x, near.z) > 2.5 ? near : middle;
        keeper.kid.turnTo(x, z, 1);
        this.#holder = null;
        keeper.throwTo(this.ball, x, z);
        continue;
      }
      if (this.#holder === 'north' || this.#holder === 'south' || !keeper.reaches(this.ball))
        continue;
      // Whoever plays on this keeper's side is not robbed of the ball.
      if (this.#holder === (side === 'north' ? 'striker' : 'player')) continue;
      if (this.ball.speed > CONFIG.keeper.hold) {
        this.#holder = null;
        keeper.punch(this.ball);
      } else {
        this.#holder = side;
        this.#left = CONFIG.keeper.keep;
        this.#rest.player = CONFIG.rest;
      }
      if (this.active) this.#tell('saved');
      this.#emit('save', this.id);
    }
  }

  /** A ball that left the field comes back in from where it went out. */
  #watchLines(dt: number): void {
    const { position, velocity } = this.ball;
    const { x, north, south, halfWidth } = this.#field;
    const wide = Math.abs(position.x - x) - halfWidth - BALL.radius;
    const behindNorth = north - position.z - BALL.radius;
    const behindSouth = position.z - south - BALL.radius;
    if (Math.max(wide, behindNorth, behindSouth) <= 0) {
      this.#gone = 0;
      return;
    }
    if (this.#holder !== null) this.#holder = null;
    // The long grass holds it before it gets to the path.
    const side = halfWidth + CONFIG.beyond;
    const clamped = MathUtils.clamp(position.x, x - side, x + side);
    if (clamped !== position.x) velocity.x = 0;
    position.x = clamped;
    const along = MathUtils.clamp(position.z, north - BEHIND, south + BEHIND);
    if (along !== position.z) velocity.z = 0;
    position.z = along;
    if (this.#gone === 0 && this.active) {
      this.#tell('out');
      this.#emit('whistle', this.id);
    }
    this.#gone += dt;
    if (this.#gone < CONFIG.out) return;
    this.#gone = 0;
    if (behindNorth > 0 || behindSouth > 0) {
      this.#holder = behindNorth > 0 ? 'north' : 'south';
      this.#left = CONFIG.keeper.keep;
      return;
    }
    this.ball.put(
      x + Math.sign(position.x - x) * (halfWidth - 0.3),
      MathUtils.clamp(position.z, north + 1.5, south - 1.5),
    );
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
