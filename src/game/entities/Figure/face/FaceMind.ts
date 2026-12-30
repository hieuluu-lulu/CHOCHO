import { MathUtils } from 'three';
import {
  EXPRESSIONS,
  FACE_PARTS,
  type ExpressionId,
  type FaceBeat,
  type FaceShape,
} from '../../../../data/expressions';
import { createRandom } from '../../../../utils/createRandom';

const { damp, clamp, lerp } = MathUtils;

/** How quickly a face changes, per second: a fright is there at once, and a smile soon after. */
const CHANGE = 15;
/** A blink lasts so long, and comes after a while between these, in seconds. */
const BLINK = { lasts: 0.15, soonest: 1.6, latest: 4.8, twice: 0.18 } as const;
/** So do glances aside, of eyes that have nothing else to look at. */
const GLANCE = { soonest: 1.4, latest: 4.2, across: 0.75, up: 0.3 } as const;
/** Whoever has not been looked at for so long has the face they have by now. */
const FORGOTTEN = 0.5;
/** Less than this nobody sees change. */
const ENOUGH = 5e-4;
/** Words, on top of whatever else a mouth does. */
const TALK: FaceBeat = { rate: 3.3, open: 0.5 };

type Shape = { -readonly [part in keyof FaceShape]: number };

/**
 * What goes on in a face: it goes from one expression to the next without a jump, blinks, and
 * looks about. It knows nothing of how that is painted; `shown`, `blink` and `time` are what a
 * `FeaturePainter` needs.
 */
export class FaceMind {
  readonly #random: () => number;
  readonly #shape: Shape = { ...EXPRESSIONS.calm.shape };
  /** The shape with a glance and what the mouth does on its own. */
  readonly #shown: Shape = { ...EXPRESSIONS.calm.shape };
  #expression: ExpressionId = 'calm';
  #time = 0;
  #beat = 0;
  #untilBlink: number;
  #sinceBlink = Infinity;
  #untilGlance: number;
  #glanceX = 0;
  #glanceY = 0;

  constructor(seed: number) {
    this.#random = createRandom(seed);
    // No two people begin with a blink at the same time.
    this.#untilBlink = this.#random() * BLINK.latest;
    this.#untilGlance = this.#random() * GLANCE.latest;
  }

  get expression(): ExpressionId {
    return this.#expression;
  }

  /** How the face is to be drawn at the moment. */
  get shown(): Readonly<FaceShape> {
    return this.#shown;
  }

  /** How much of the open eye a blink leaves, from 0 to 1. */
  get blink(): number {
    const at = clamp(this.#sinceBlink / BLINK.lasts, 0, 1);
    return at >= 1 ? 1 : 1 - Math.sin(at * Math.PI) ** 0.7;
  }

  get time(): number {
    return this.#time;
  }

  /**
   * `seconds` on, with this on their mind; `talks` is whether they are speaking, whatever they
   * feel. Returns whether anything in the face has moved.
   */
  update(expression: ExpressionId, seconds: number, talks = false): boolean {
    this.#expression = expression;
    if (seconds <= 0) return false;
    this.#time += seconds;
    const { shape, beat: own } = EXPRESSIONS[expression];
    const beat = talks && (own?.open ?? 0) < TALK.open ? TALK : own;
    let changed = 0;
    for (const part of FACE_PARTS) {
      const [from, to] = [this.#shape[part], shape[part]];
      const next = seconds > FORGOTTEN ? to : damp(from, to, CHANGE, seconds);
      this.#shape[part] = Math.abs(next - to) < ENOUGH ? to : next;
      changed += Math.abs(this.#shape[part] - from);
    }
    const blinks = this.#winkAt(seconds);
    const glances = this.#glance(seconds);
    // The step in which the words end shuts the mouth.
    const spoke = this.#beat > 0;
    this.#beat = beat ? this.#beat + seconds * beat.rate : 0;
    const runs = this.#shape.tears > 0 || this.#shape.sweat > 0;
    if (changed === 0 && !blinks && !glances && !beat && !spoke && !runs) return false;
    this.#show(beat?.open ?? 0);
    return true;
  }

  /** The next blink, or the one that is on. Returns whether there is one. */
  #winkAt(seconds: number): boolean {
    const was = this.#sinceBlink;
    this.#sinceBlink += seconds;
    if (!EXPRESSIONS[this.#expression].steady) this.#untilBlink -= seconds;
    if (this.#untilBlink <= 0) {
      this.#sinceBlink = 0;
      const { soonest, latest, twice, lasts } = BLINK;
      const again = this.#random() < twice;
      this.#untilBlink = again ? lasts * 1.6 : lerp(soonest, latest, this.#random());
    }
    // The step in which it ends opens the eyes again.
    return this.#sinceBlink < BLINK.lasts || was < BLINK.lasts;
  }

  /** Eyes that are fixed on nothing wander. Returns whether they are on their way. */
  #glance(seconds: number): boolean {
    const { shape, steady } = EXPRESSIONS[this.#expression];
    const free = !steady && shape.lookX === 0 && shape.lookY === 0 && shape.lid > 0.6;
    this.#untilGlance -= seconds;
    if (this.#untilGlance <= 0) {
      const ahead = this.#glanceX !== 0 || this.#random() < 0.35;
      this.#glanceX = ahead ? 0 : (this.#random() * 2 - 1) * GLANCE.across;
      this.#glanceY = ahead ? 0 : (this.#random() * 2 - 1) * GLANCE.up;
      this.#untilGlance = lerp(GLANCE.soonest, GLANCE.latest, this.#random());
    }
    const [toX, toY] = free ? [this.#glanceX, this.#glanceY] : [shape.lookX, shape.lookY];
    const [x, y] = [this.#shown.lookX, this.#shown.lookY];
    if (Math.abs(x - toX) + Math.abs(y - toY) < 0.01) return false;
    this.#shown.lookX = damp(x, toX, CHANGE * 1.4, seconds);
    this.#shown.lookY = damp(y, toY, CHANGE * 1.4, seconds);
    return true;
  }

  #show(open: number): void {
    const shown = this.#shown;
    const { lookX, lookY } = shown;
    Object.assign(shown, this.#shape);
    shown.lookX = lookX;
    shown.lookY = lookY;
    shown.mouthOpen += open * (0.5 - 0.5 * Math.cos(this.#beat * Math.PI * 2));
  }
}
