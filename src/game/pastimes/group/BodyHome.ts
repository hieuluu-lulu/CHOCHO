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
  #way: readonly Spot[] = [];
  #at = 0;
  #pace = 0;

  constructor(
    body: Kid,
    {
      home,
      prepare,
      back,
    }: { home: () => Spot; prepare: (dt: number) => boolean; back: () => void },
  ) {
    this.body = body;
    this.#homeOf = home;
    this.#prepare = prepare;
    this.#back = back;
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

  setOut(way: readonly Spot[], pace: number): void {
    [this.#way, this.#at, this.#pace] = [way, 0, pace];
  }

  /** On along the way, if they are on it. */
  step(dt: number): void {
    const corner = this.#way[this.#at];
    if (!corner) {
      this.body.speed = 0;
      return;
    }
    const last = this.#at === this.#way.length - 1;
    const left = this.body.runTo(corner.x, corner.z, this.#pace, dt);
    if (left < (last ? THERE : CORNER)) this.#at += 1;
  }

  comeBack(): void {
    this.#way = [];
    this.#at = 0;
    this.#back();
  }
}
