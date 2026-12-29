import type { Spot } from '../../navigation/Spot';
import type { Homegoer } from './Homegoers';
import type { Kid } from '../football/Kid';

/** This close to a corner they turn towards the next one. */
const CORNER = 0.45;
const THERE = 0.06;

/** The way home of somebody who is nothing but a body to whoever plays with them. */
export class BodyHome implements Homegoer {
  readonly body: Kid;
  readonly #homeOf: () => Spot;
  readonly #prepare: (dt: number) => boolean;
  readonly #back: () => void;
  readonly #settle: () => void;
  #way: readonly Spot[] = [];
  #at = 0;
  #pace = 0;
  /** Which way they look once they are there. */
  #yaw: number | null = null;

  constructor(
    body: Kid,
    {
      home,
      prepare,
      back,
      settle = back,
    }: {
      home: () => Spot;
      prepare: (dt: number) => boolean;
      /** They are back all at once, and on their own feet. */
      back: () => void;
      settle?: () => void;
    },
  ) {
    this.body = body;
    this.#homeOf = home;
    this.#prepare = prepare;
    this.#back = back;
    this.#settle = settle;
  }

  get home(): Spot {
    return this.#homeOf();
  }

  get arrived(): boolean {
    return this.#at >= this.#way.length;
  }

  getReady(dt: number): boolean {
    return this.#prepare(dt);
  }

  setOut(way: readonly Spot[], pace: number, yaw: number | null = null): void {
    [this.#way, this.#at, this.#pace, this.#yaw] = [way, 0, pace, yaw];
  }

  /** On along the way, if they are on it. */
  step(dt: number): void {
    const corner = this.#way[this.#at];
    if (!corner) {
      const { body } = this;
      body.speed = 0;
      const yaw = this.#yaw;
      if (yaw !== null) body.turnTo(body.x - Math.sin(yaw), body.z - Math.cos(yaw), dt);
      return;
    }
    const last = this.#at === this.#way.length - 1;
    const left = this.body.runTo(corner.x, corner.z, this.#pace, dt);
    if (left < (last ? THERE : CORNER)) this.#at += 1;
  }

  comeBack(): void {
    this.#stop();
    this.#back();
  }

  settle(): void {
    this.#stop();
    this.#settle();
  }

  #stop(): void {
    this.#way = [];
    this.#at = 0;
  }
}
