import {
  PUPPY_COATS,
  PUPPY_NAMES,
  PUPPY_STAGES,
  PUPPY_TRICKS,
  puppyCode,
  puppyName,
  trickOf,
  type PuppyCoat,
  type PuppyLook,
  type PuppyNameId,
  type PuppyTrickId,
} from '../../data/puppy';
import { cleanName } from '../../../shared/roomCode';
import type { SavedPuppy } from '../save/saveSchema';

/** What comes of asking for a trick: it is done, has just been got right, or not yet. */
export type Attempt = 'does' | 'learned' | 'puzzled' | 'hungry';

/** What there is to know of a puppy that has been taken in. */
interface Known {
  readonly coat: PuppyCoat;
  readonly name: PuppyNameId;
  /** What the player calls it in words of their own; empty for the name on the list. */
  readonly ownName: string;
  /** On how many days it was fed, and on which one last; 0 for never. */
  readonly meals: number;
  readonly fedOn: number;
  /** Whether it comes along, or waits at home. */
  readonly along: boolean;
}

/**
 * The player's own puppy, for as long as there is one: how far it has grown, whether it has been
 * fed today, and what it has been taught. It learns nothing on an empty stomach, and forgets
 * nothing. A meal has made it grow once the night is over.
 */
export class Puppy {
  readonly #today: () => number;
  readonly #onChange: () => void;
  #known: Known | null = null;
  /** How often each trick has been practised. */
  readonly #practice = new Map<PuppyTrickId, number>();
  #onNaming: () => void = () => undefined;

  /** `today` is the day of the village, counted from 1. */
  constructor(today: () => number, onChange: () => void = () => undefined) {
    this.#today = today;
    this.#onChange = onChange;
  }

  /** What is to be seen of it; null while there is none. */
  get look(): PuppyLook | null {
    if (!this.#known) return null;
    const { coat, name } = this.#known;
    return { coat, name, stage: this.stage };
  }

  get exists(): boolean {
    return this.#known !== null;
  }

  /** The same as one number, for friends. */
  get code(): number {
    return puppyCode(this.look);
  }

  get name(): string {
    return this.#known ? this.#known.ownName || puppyName(this.#known.name) : '';
  }

  /** The name that friends have to be told in words; empty for one on the list. */
  get ownName(): string {
    return this.#known?.ownName ?? '';
  }

  /** How far it has grown: its place in `PUPPY_STAGES`. */
  get stage(): number {
    return stageAfter(this.#days);
  }

  /** Whether it has had nothing yet today. */
  get hungry(): boolean {
    return this.#known !== null && this.#known.fedOn !== this.#today();
  }

  /** Whether it has shot up since it was fed last. */
  get grew(): boolean {
    return this.hungry && this.#days > 0 && this.stage > stageAfter(this.#days - 1);
  }

  /** Whether it comes along, or waits at home. */
  get along(): boolean {
    return this.#known?.along ?? false;
  }

  /** The tricks that it is old enough for. */
  get tricks(): readonly PuppyTrickId[] {
    const { stage } = this;
    return this.exists
      ? PUPPY_TRICKS.filter((trick) => trick.stage <= stage).map(({ id }) => id)
      : [];
  }

  /** How often a trick has been practised, and whether it can be done by now. */
  practised(trick: PuppyTrickId): number {
    return this.#practice.get(trick) ?? 0;
  }

  knows(trick: PuppyTrickId): boolean {
    return this.practised(trick) >= trickOf(trick).tries;
  }

  /** One of the litter is taken in, and has a name from now on. */
  adopt(coat: PuppyCoat, name: PuppyNameId): boolean {
    if (this.#known) return false;
    this.#known = { coat, name, ownName: '', meals: 0, fedOn: 0, along: true };
    this.#onChange();
    return true;
  }

  /** It has another name from now on. False if that is none, or the one that it has already. */
  rename(typed: string): boolean {
    const wanted = cleanName(typed);
    if (!this.#known || wanted === '' || wanted === this.name) return false;
    const listed = PUPPY_NAMES.find(({ name }) => name === wanted);
    this.#known = listed
      ? { ...this.#known, name: listed.id, ownName: '' }
      : { ...this.#known, ownName: wanted };
    this.#onChange();
    return true;
  }

  /** The player wants to think of another name for it, which takes somewhere to write it. */
  askName(): void {
    if (this.#known) this.#onNaming();
  }

  /** Who sees to that. */
  onNaming(ask: () => void): void {
    this.#onNaming = ask;
  }

  /** It is fed, once a day. */
  feed(): boolean {
    if (!this.#known || !this.hungry) return false;
    const { meals } = this.#known;
    this.#known = { ...this.#known, meals: meals + 1, fedOn: this.#today() };
    this.#onChange();
    return true;
  }

  /** Asks for a trick: what it knows it does, and what it does not it learns by and by. */
  ask(trick: PuppyTrickId): Attempt {
    if (this.knows(trick)) return 'does';
    if (this.hungry || !this.tricks.includes(trick)) return 'hungry';
    this.#practice.set(trick, this.practised(trick) + 1);
    this.#onChange();
    return this.knows(trick) ? 'learned' : 'puzzled';
  }

  /** It is told to come along, or to wait at home. */
  send(along: boolean): void {
    if (!this.#known || this.#known.along === along) return;
    this.#known = { ...this.#known, along };
    this.#onChange();
  }

  /** Takes over what a save says, as far as it makes sense. Nobody is told. */
  restore(saved: SavedPuppy | null): void {
    this.#known = null;
    this.#practice.clear();
    const coat = PUPPY_COATS.find((id) => id === saved?.coatId);
    const name = PUPPY_NAMES.find(({ id }) => id === saved?.nameId);
    if (!saved || !coat || !name) return;
    const { meals, fedOn, along } = saved;
    const ownName = cleanName(saved.ownName);
    this.#known = { coat, name: name.id, ownName, meals, fedOn, along };
    for (const { id, tries } of PUPPY_TRICKS) {
      const times = Math.min(saved.practice[id] ?? 0, tries);
      if (times > 0) this.#practice.set(id, times);
    }
  }

  save(): SavedPuppy | null {
    if (!this.#known) return null;
    const { coat, name, ownName, meals, fedOn, along } = this.#known;
    const practice = Object.fromEntries(this.#practice);
    return { coatId: coat, nameId: name, ownName, meals, fedOn, along, practice };
  }

  /** The days that it has grown: today's meal counts tomorrow. */
  get #days(): number {
    if (!this.#known) return 0;
    const { meals, fedOn } = this.#known;
    return Math.max(meals - (fedOn === this.#today() ? 1 : 0), 0);
  }
}

function stageAfter(days: number): number {
  let stage = 0;
  for (const [index, each] of PUPPY_STAGES.entries()) if (days >= each.days) stage = index;
  return stage;
}
