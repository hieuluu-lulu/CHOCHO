import { MathUtils } from 'three';
import { pointOn } from '../../../../shared/bikeCourses';
import { BICYCLE_CONFIG } from '../../../data/bicycle';
import { BIKE_CONFIG as CONFIG } from '../../../data/bikeRace';
import type { Bicycle } from '../../entities/Bicycle/Bicycle';
import type { PlayerActions } from '../../input/PlayerActions';
import type { Spot } from '../../navigation/Spot';
import { Breath } from './Breath';
import { laneAt } from './RiderField';
import { RaceTrack } from './RaceTrack';

/**
 * Who steers: the player by themselves, as ever; nobody but the road, up to the line; nobody at
 * all, with a foot on the ground; the player, in the race; or the bicycle, which rolls out.
 */
export type Steers = 'free' | 'rolls' | 'held' | 'races' | 'rollsOut';

/** What the player sits on, as far as a race goes. */
export type Mount = Pick<Bicycle, 'position' | 'facing' | 'speed'>;

/** A road is wet from so much rain on, and from less than that much force the brakes do nothing. */
const WET = 0.35;
const EASE = 2.9;
/** So much of the last moments behind somebody is felt, and so little of them no longer. */
const LEE = { felt: 0.62, gone: 0.2 } as const;
/** So far ahead one looks who only rolls along the road. */
const AHEAD = 3.2;

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/**
 * Between what the player presses and what the bicycle does, for as long as they race: up to the
 * line by itself, not off before the flag falls, only as fast as their breath allows, slow off the
 * road, late to stop in the rain, and never quite handlebar to handlebar with anybody.
 */
export class RacePedals {
  readonly breath = new Breath();
  readonly track = new RaceTrack();
  steers: Steers = 'free';
  /** Whether somebody ahead keeps the wind off. */
  sheltered = false;
  /** The same for whoever is told of it: two who ride close come and go by a hand's breadth. */
  tucked = false;
  #lee = 0;
  /** How wet the road is, from 0 to 1. */
  wet = 0;
  #lane = 0;
  #clock = 0;
  /** The way they pedal, over the ground: as long as they want to go fast, at most 1. */
  #driveX = 0;
  #driveZ = 0;
  readonly #point = { x: 0, z: 0, yaw: 0 };
  readonly #out: Mutable<PlayerActions> = {
    ...{ moveX: 0, moveY: 0, lookX: 0, lookY: 0, sprint: false, jumpPressed: false },
    ...{ interactPressed: false, throwPressed: false, skipPressed: false },
    ...{ resetPressed: false, pausePressed: false, photoPressed: false, emote: null },
  };

  /** Up to a lane at the line. */
  begin(lane: number): void {
    this.#lane = lane;
    this.steers = 'rolls';
    this.breath.reset();
    [this.#driveX, this.#driveZ, this.sheltered] = [0, 0, false];
    [this.#lee, this.tucked] = [0, false];
  }

  /** How far the player still is from their place at the line. */
  awayFromLane({ position }: Mount): number {
    const lane = laneAt(this.#lane);
    return Math.hypot(position.x - lane.x, position.z - lane.z);
  }

  /** What the bicycle is told in this step; the same object every time. */
  steer(dt: number, actions: PlayerActions, yaw: number, mount: Mount): PlayerActions {
    if (this.steers === 'free') return actions;
    this.#clock += dt;
    this.#lee = MathUtils.damp(this.#lee, this.sheltered ? 1 : 0, 3, dt);
    this.tucked = this.#lee > (this.tucked ? LEE.gone : LEE.felt);
    const out = this.#out;
    [out.sprint, out.moveX, out.moveY] = [false, 0, 0];
    switch (this.steers) {
      case 'rolls':
        this.#rollUp(mount);
        break;
      case 'held':
        [this.#driveX, this.#driveZ] = [0, 0];
        break;
      case 'races':
        this.#race(dt, actions, yaw, mount);
        out.sprint = this.breath.sprints;
        break;
      case 'rollsOut':
        this.#rollOut();
        break;
    }
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    out.moveX = this.#driveX * cos - this.#driveZ * sin;
    out.moveY = -this.#driveX * sin - this.#driveZ * cos;
    return out;
  }

  /** Two who get too close are pushed apart a little, before the bicycle rolls on. */
  keepClear(dt: number, { position, facing }: Mount, others: readonly Spot[]): void {
    const { distance, push } = CONFIG.apart;
    const [rightX, rightZ] = [Math.cos(facing), -Math.sin(facing)];
    for (const { x, z } of others) {
      const [dx, dz] = [position.x - x, position.z - z];
      const away = Math.hypot(dx, dz);
      if (away >= distance) continue;
      // To the side only: nobody is stopped by it, or sent ahead.
      const side = dx * rightX + dz * rightZ >= 0 ? 1 : -1;
      const by = side * push * (1 - away / distance) * dt;
      position.x += rightX * by;
      position.z += rightZ * by;
    }
  }

  /** Whether somebody rides right ahead, so that there is no wind behind them. */
  findShelter({ position, facing, speed }: Mount, others: readonly Spot[]): void {
    const { from, to, aside } = CONFIG.draft;
    const [aheadX, aheadZ] = [-Math.sin(facing), -Math.cos(facing)];
    this.sheltered =
      speed > 3.5 &&
      others.some(({ x, z }) => {
        const [dx, dz] = [x - position.x, z - position.z];
        const ahead = dx * aheadX + dz * aheadZ;
        return ahead > from && ahead < to && Math.abs(dx * aheadZ - dz * aheadX) < aside;
      });
  }

  #rollUp(mount: Mount): void {
    const lane = laneAt(this.#lane);
    const [dx, dz] = [lane.x - mount.position.x, lane.z - mount.position.z];
    const left = Math.hypot(dx, dz);
    if (left < 0.1 || dx > 0.05) {
      this.steers = 'held';
      [this.#driveX, this.#driveZ] = [0, 0];
      return;
    }
    const pace = Math.min(CONFIG.approach, 0.5 + left * 1.5) / BICYCLE_CONFIG.cruiseSpeed;
    // The last bit goes straight on, along the road.
    const straight = left < 1.4 ? 0.25 : 1;
    const length = Math.hypot(dx, dz * straight);
    [this.#driveX, this.#driveZ] = [(dx / length) * pace, ((dz * straight) / length) * pace];
  }

  #race(dt: number, actions: PlayerActions, yaw: number, mount: Mount): void {
    const { breath } = this;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    let x = actions.moveX * cos - actions.moveY * sin;
    let z = -actions.moveX * sin - actions.moveY * cos;
    let amount = Math.hypot(x, z);
    breath.step(dt, actions.sprint && amount > 0.3, this.sheltered);
    if (amount < 0.1 && breath.boosts) {
      // A good push off rolls by itself.
      [x, z, amount] = [-Math.sin(mount.facing), -Math.cos(mount.facing), 1];
    }
    const { wobble } = breath;
    if (wobble > 0 && amount > 0.1) {
      // Off too soon: the wheel goes this way and that, and nowhere much.
      const swing = Math.sin(this.#clock * 11) * 0.9 * wobble;
      const slow = 1 - wobble * 0.78;
      const [turnedX, turnedZ] = [x - z * swing, z + x * swing];
      [x, z] = [turnedX * slow, turnedZ * slow];
    }
    if (this.track.off > 0) [x, z] = [x * CONFIG.course.slow, z * CONFIG.course.slow];
    this.#press(dt, x, z);
  }

  /** On a wet road the bicycle goes on for a while after one has stopped wanting it to. */
  #press(dt: number, x: number, z: number): void {
    const wanted = Math.hypot(x, z);
    const had = Math.hypot(this.#driveX, this.#driveZ);
    if (this.wet < WET || wanted >= had) {
      [this.#driveX, this.#driveZ] = [x, z];
      return;
    }
    const grip = MathUtils.lerp(1, 1 / CONFIG.wet, Math.min(this.wet, 1));
    const kept = Math.max(had - EASE * grip * dt, wanted);
    const length = wanted > 0.05 ? wanted : had;
    const [dirX, dirZ] = wanted > 0.05 ? [x, z] : [this.#driveX, this.#driveZ];
    [this.#driveX, this.#driveZ] = [(dirX / length) * kept, (dirZ / length) * kept];
  }

  #rollOut(): void {
    const { course, gone } = this.track;
    if (!course) return;
    const { yaw } = pointOn(course, gone + AHEAD, 0, this.#point);
    [this.#driveX, this.#driveZ] = [-Math.sin(yaw) * 0.6, -Math.cos(yaw) * 0.6];
  }
}
