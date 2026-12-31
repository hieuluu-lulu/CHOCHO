/** A long piece of work, step by step. In between it says which share is done, from 0 to 1. */
export type Steps<T> = Generator<number, T, void>;

/** Does it all in one go. */
export function atOnce<T>(steps: Steps<T>): T {
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/** Something that is made when it is first asked for, or before that, when there is time. */
export class Later<T> {
  #make: (() => T) | null;
  #made: T | undefined;

  constructor(make: () => T) {
    this.#make = make;
  }

  get ready(): boolean {
    return this.#make === null;
  }

  get(): T {
    if (this.#make) {
      this.#made = this.#make();
      this.#make = null;
    }
    return this.#made as T;
  }
}

/**
 * What does not have to be made in the same breath as all the rest. Some of it has to be there when
 * the game opens (`soon`). What nobody sees by then can wait until it has (`later`); whoever does
 * come to need that before its turn asks for it, and has it at once: nothing is ever missing.
 */
export class Works {
  readonly #waits: boolean;
  readonly #soon: (() => void)[] = [];
  readonly #open: Later<unknown>[] = [];

  /** Without `waits` nothing is put off: everything is made as soon as it is planned. */
  constructor(waits = true) {
    this.#waits = waits;
  }

  /** Whoever plans this may not look at what comes out of it before `opening` is over. */
  soon(make: () => void): void {
    if (this.#waits) this.#soon.push(make);
    else make();
  }

  /** Makes everything that has to be there when the game opens, in the order it was planned in. */
  *opening(): Steps<void> {
    let done = 0;
    for (let make = this.#soon.shift(); make; make = this.#soon.shift()) {
      make();
      done += 1;
      yield done / (done + this.#soon.length);
    }
  }

  /** Plans something to be made. */
  later<T>(make: () => T): Later<T> {
    return this.plan(new Later(make));
  }

  plan<T>(later: Later<T>): Later<T> {
    if (this.#waits) this.#open.push(later);
    else later.get();
    return later;
  }

  /** Makes what could wait, unless somebody has asked for it by now. */
  *leftovers(): Steps<void> {
    let done = 0;
    for (let next = this.#open.shift(); next; next = this.#open.shift()) {
      done += 1;
      if (next.ready) continue;
      next.get();
      yield done / (done + this.#open.length);
    }
  }
}

/** For whoever has nobody to share the work with. */
export const AT_ONCE = new Works(false);

/** Steps that are a part of longer work: from one share of that to another. */
export function* between<T>(from: number, to: number, steps: Steps<T>): Steps<T> {
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
    yield from + (to - from) * step.value;
  }
}
