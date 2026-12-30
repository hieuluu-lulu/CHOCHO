import { CHOI_CONFIG } from '../../../data/choi';
import type { Spot } from '../../navigation/Spot';
import type { Stand } from '../group/Stand';
import { Walker } from '../group/Walker';
import { placeIn } from './ChoiHuts';
import type { ChoiHut } from './FairPlace';

const { runner: PACE } = CHOI_CONFIG;
/** Where one stands to put a flag onto the post of a hut, against the middle of it. */
const POST = { aside: 0.95, ahead: 1.62 } as const;
/** Between those who look on: so far beside the middle of the lane, and before the foot of a hut. */
const LANE = { beside: 0.6, foot: 0.35, wide: 1.4 } as const;
/** So far into the time that takes the flag is on the post. */
export const PLANTED = 0.45;

/**
 * Bé Cam, who runs with a little flag on the end of a long pole to whichever hut has struck
 * rightly, puts it onto its post, and runs back.
 */
export class ChoiRunner {
  readonly walker: Walker<'gives'>;
  readonly #huts: readonly ChoiHut[];
  readonly #lane: number;
  /** Where they are still to go, one after the other; the first one is where they are off to. */
  readonly #errands: number[] = [];
  /** How many flags are on their way to each hut. */
  readonly #due: number[];
  #given = false;
  #here = false;
  /** The hut to which they were off last. */
  #last: ChoiHut | null = null;

  /** `lane` is the middle of the lane between the rows. */
  constructor(who: number, home: Stand, huts: readonly ChoiHut[], lane: number) {
    this.walker = new Walker<'gives'>(who, home, ['gives']);
    this.#huts = huts;
    this.#lane = lane;
    this.#due = huts.map(() => 0);
  }

  /** Whether there is a flag on the pole. */
  get laden(): boolean {
    return this.goal !== null;
  }

  /** The hut that gets the flag on the pole; null while there is none. */
  get goal(): number | null {
    return this.#errands[this.#given ? 1 : 0] ?? null;
  }

  /** So many of the flags of a hut are still on their way. */
  dueAt(hut: number): number {
    return this.#due[hut] ?? 0;
  }

  /** One more flag for that hut; it is just there while nobody can run with it. */
  send(hut: number): void {
    if (!this.#here) return;
    this.#errands.push(hut);
    this.#due[hut] = this.dueAt(hut) + 1;
    if (this.#errands.length === 1) this.#set();
  }

  /** The cards are dealt anew: whatever has not got there by now is not wanted any more. */
  clear(): void {
    if (this.#errands.length === 0) return;
    this.#errands.length = 0;
    this.#given = false;
    this.#due.fill(0);
    this.#goHome();
  }

  /** `here` is whether they are at the fair at all; without them the flags get there by themselves. */
  step(dt: number, here: boolean): void {
    const { walker } = this;
    walker.step(dt);
    this.#here = here;
    if (!here) {
      this.#errands.length = 0;
      this.#given = false;
      this.#due.fill(0);
      if (walker.mood === 'gives') this.#goHome();
      return;
    }
    if (walker.mood !== 'gives') return;
    const hut = this.#errands[0] ?? 0;
    if (!this.#given && walker.since >= CHOI_CONFIG.plants * PLANTED) {
      this.#given = true;
      this.#due[hut] = Math.max(this.dueAt(hut) - 1, 0);
    }
    if (walker.since < CHOI_CONFIG.plants) return;
    this.#errands.shift();
    this.#given = false;
    if (this.#errands.length > 0) this.#set();
    else this.#goHome();
  }

  /** Down the lane, and between those who stand there to the post. */
  #set(): void {
    this.#given = false;
    const hut = this.#huts[this.#errands[0] ?? 0];
    if (!hut) return;
    const goal = { x: 0, z: 0, yaw: hut.yaw + Math.PI };
    placeIn(hut, POST.aside, POST.ahead, goal);
    const [foot, lane] = this.#before(hut);
    const out = this.#last === hut ? [] : this.#ontoLane();
    this.#last = hut;
    this.walker.go([...out, lane, foot, goal], goal, 'gives', PACE);
  }

  #goHome(): void {
    const { walker } = this;
    const { home } = walker;
    walker.go([...this.#ontoLane(), home], home, 'idle', PACE * 0.7);
    this.#last = null;
  }

  /** Before the ladder of a hut, and where one turns off the lane for it. */
  #before({ x, foot }: ChoiHut): readonly [foot: Spot, lane: Spot] {
    const side = Math.sign(x - this.#lane);
    return [
      { x: foot.x - side * LANE.foot, z: foot.z },
      { x: this.#lane + side * LANE.beside, z: foot.z },
    ];
  }

  /** Whoever is still beside the lane gets onto it first, the way they have come. */
  #ontoLane(): readonly Spot[] {
    const { x, z } = this.walker.body;
    const off = x - this.#lane;
    if (Math.abs(off) <= LANE.wide) return [];
    if (this.#last) return this.#before(this.#last);
    return [{ x: this.#lane + Math.sign(off) * LANE.beside * 1.5, z }];
  }
}
