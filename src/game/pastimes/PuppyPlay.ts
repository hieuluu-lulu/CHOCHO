import type { PastimeAction } from '../../data/pastimes';
import {
  PUPPY_CONFIG as CONFIG,
  TRICK_DOINGS,
  trickOf,
  type PuppyDoing,
  type PuppyTrickId,
} from '../../data/puppy';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { Puppy } from '../systems/Puppy';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

/** The puppy itself, wherever it runs about; a `PuppyWalker` is one. */
export interface Playmate {
  readonly body: { readonly position: Point3 };
  /** Whether it is in the middle of something, or sits where nobody plays with it. */
  readonly busy: boolean;
  readonly riding: boolean;
  attends: boolean;
  perform(doing: PuppyDoing, seconds: number): void;
  goAndDo(spot: Spot, doing: PuppyDoing, seconds: number, look: Spot): void;
}

/** The puppy of a friend, which can be petted as well. */
export interface FriendsPuppy extends Spot {
  readonly name: string;
}

/** What one does with a puppy, in the order in which it comes to mind. */
type Choice = 'pet' | PuppyTrickId | 'stay' | 'come' | 'rename';
type Note =
  'renamed' | 'petted' | 'puzzled' | 'learned' | 'good' | 'fed' | 'unfed' | 'stays' | 'comes';

/** Where the bowl is, and where the puppy sleeps. */
export interface PuppyPlaces {
  readonly nest: Spot;
  readonly bowl: Spot;
}

/** A puppy is always about: whatever else is in reach comes first. */
const LAST = 100;
/** To eat it stands so far from the middle of its bowl, on the side of its bed. */
const AT_BOWL = 0.3;

/**
 * Chơi với chó con: whoever stands still by their puppy can pet it, ask it for a trick, and teach
 * it one that it does not know yet; the bowl at home is filled once a day. With one key one
 * thinks of something else, with the other one does it. The puppy of a friend can be petted too.
 */
export class PuppyPlay implements Pastime {
  readonly id = 'puppy';
  readonly carries = null;
  readonly #places: PuppyPlaces;
  readonly #puppy: Puppy;
  readonly #mate: Playmate;
  readonly #emit: OnPastime;
  /** The puppies of friends that are about. */
  readonly #others: () => readonly FriendsPuppy[];
  #choice: Choice | null = null;
  readonly #from = { x: 0, z: 0 };
  /** Whether the bowl is in reach, and whether the puppy is, for somebody who stands still. */
  #bowl = false;
  #close = false;
  #riding = false;
  #guest: FriendsPuppy | null = null;
  /** What there is to say of what has just been done, about whom, and for how much longer. */
  #note: Note | null = null;
  #noted = '';
  #told = 0;
  /** What it was called when the player went to think of another name; null if they have not. */
  #former: string | null = null;

  constructor(
    places: PuppyPlaces,
    puppy: Puppy,
    mate: Playmate,
    others: () => readonly FriendsPuppy[],
    emit: OnPastime,
  ) {
    this.#places = places;
    this.#puppy = puppy;
    this.#mate = mate;
    this.#others = others;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#choice !== null;
  }

  /** By the bowl one is told whether there is something to be put into it. */
  get attended(): boolean {
    return this.#told > 0 || (this.#bowl && this.#puppy.exists && !this.#riding);
  }

  get action(): PastimeAction | null {
    if (this.active) return 'nextTrick';
    if (this.#bowl && this.#puppy.hungry) return 'feed';
    if (this.#close) return 'playPuppy';
    return this.#guest ? 'petPuppy' : null;
  }

  /** Whom it is about: a puppy has a name. */
  get target(): string {
    return this.action === 'petPuppy' && this.#guest ? this.#guest.name : this.#puppy.name;
  }

  get subject(): string | null {
    return this.#told > 0 ? this.#noted : this.#puppy.name;
  }

  /** The other key does what one has thought of. */
  get other(): PastimeAction | null {
    if (this.#choice === 'rename') return 'renamePuppy';
    return this.active ? 'doTrick' : null;
  }

  get line(): string {
    if (this.#told > 0 && this.#note) return this.#note;
    if (this.#choice !== null) return this.#choice;
    if (this.#puppy.grew) return 'grew';
    return this.#puppy.hungry ? 'hungry' : 'full';
  }

  /** How often a trick has been practised that it does not know yet, and how often it takes. */
  get count(): number | null {
    const trick = this.#lesson;
    return trick === null ? null : this.#puppy.practised(trick);
  }

  get total(): number | null {
    const trick = this.#lesson;
    return trick === null ? null : trickOf(trick).tries;
  }

  get gauge(): number | null {
    const { count, total } = this;
    return count === null || total === null ? null : count / total;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    this.#riding = riding;
    if (riding) return Infinity;
    if (this.active) return 0;
    if (this.#bowl && this.#puppy.hungry) return away(player, this.#places.bowl);
    if (this.#close) return LAST + away(player, this.#mate.body.position);
    return this.#guest ? LAST + away(player, this.#guest) : Infinity;
  }

  /** Fills the bowl, begins to play, or thinks of the next thing to do. */
  interact(player: Performer): void {
    if (this.#choice !== null) {
      const choices = this.#choices(player.position);
      this.#choice = choices[(choices.indexOf(this.#choice) + 1) % choices.length] ?? 'pet';
      this.#told = 0;
      this.#former = null;
      this.#emit('ask', this.id);
      return;
    }
    if (this.#bowl && this.#puppy.hungry) {
      this.#feed(player);
      return;
    }
    if (this.#close) {
      this.#choice = 'pet';
      this.#told = 0;
      [this.#from.x, this.#from.z] = [player.position.x, player.position.z];
      this.#mate.attends = true;
      this.#turnTo(player, this.#mate.body.position);
      this.#callOver(player);
      this.#emit('yip', this.id);
      return;
    }
    const guest = this.#guest;
    if (!guest) return;
    this.#turnTo(player, guest);
    this.#tell('petted', guest.name);
    this.#emit('pet', this.id);
  }

  /** Does what one has thought of. */
  interactOther(player: Performer): void {
    const choice = this.#choice;
    if (choice === null || this.#mate.busy) return;
    const { position } = this.#mate.body;
    this.#turnTo(player, position);
    switch (choice) {
      case 'pet':
        this.#mate.perform('happy', CONFIG.happy);
        this.#tell('petted');
        this.#emit('pet', this.id);
        return;
      case 'stay':
      case 'come':
        this.#puppy.send(choice === 'come');
        this.#tell(choice === 'come' ? 'comes' : 'stays');
        this.#emit('yip', this.id);
        this.leave();
        return;
      case 'rename':
        this.#former = this.#puppy.name;
        this.#puppy.askName();
        return;
      case 'sit':
      case 'paw':
      case 'lie':
      case 'speak':
      case 'spin':
      case 'bow':
        this.#practise(choice);
    }
  }

  update(dt: number, player: Performer): void {
    this.#told = Math.max(this.#told - dt, 0);
    const { position } = player;
    const { exists } = this.#puppy;
    const still = player.horizontalSpeed < CONFIG.still;
    const about = exists && !this.#mate.riding;
    this.#bowl = about && away(position, this.#places.bowl) <= CONFIG.reach;
    this.#guest = still ? this.#nearest(position) : null;
    const mate = about && still ? away(position, this.#mate.body.position) : Infinity;
    // Of two that sit there the nearer one is meant.
    this.#close = mate <= CONFIG.near && !(this.#guest && away(position, this.#guest) < mate);
    if (this.active && (!about || away(position, this.#from) > CONFIG.stray)) this.leave();
    if (this.#former !== null && this.#former !== this.#puppy.name) this.#answer();
  }

  leave(): void {
    this.#choice = null;
    this.#former = null;
    this.#mate.attends = false;
  }

  reset(): void {
    this.leave();
    this.#bowl = false;
    this.#close = false;
    this.#guest = null;
    this.#told = 0;
    this.#note = null;
  }

  /** The trick that is being taught; null for whatever it knows, and for whatever is none. */
  get #lesson(): PuppyTrickId | null {
    const choice = this.#choice;
    if (choice === null || choice === 'pet' || choice === 'rename') return null;
    if (choice === 'stay' || choice === 'come') return null;
    return this.#puppy.knows(choice) ? null : choice;
  }

  /** What there is to do with it here: only at home can it be told to stay there. */
  #choices(player: Point3): readonly Choice[] {
    const home = away(player, this.#places.nest) <= CONFIG.home;
    const send: readonly Choice[] = home ? [this.#puppy.along ? 'stay' : 'come'] : [];
    return ['pet', ...this.#puppy.tricks, ...send, 'rename'];
  }

  /** It hears its new name for the first time, and likes it. */
  #answer(): void {
    this.#former = null;
    this.#mate.perform('happy', CONFIG.happy);
    this.#tell('renamed');
    this.#emit('yip', this.id);
  }

  #feed(player: Performer): void {
    if (!this.#puppy.feed()) return;
    const { nest, bowl } = this.#places;
    this.#turnTo(player, bowl);
    const heading = Math.atan2(nest.x - bowl.x, nest.z - bowl.z);
    const spot = {
      x: bowl.x + Math.sin(heading) * AT_BOWL,
      z: bowl.z + Math.cos(heading) * AT_BOWL,
    };
    this.#mate.goAndDo(spot, 'eats', CONFIG.meal, bowl);
    this.#tell('fed');
    this.#emit('feed', this.id);
  }

  #practise(trick: PuppyTrickId): void {
    const attempt = this.#puppy.ask(trick);
    switch (attempt) {
      case 'does':
      case 'learned':
        this.#mate.perform(TRICK_DOINGS[trick], CONFIG.trick);
        this.#tell(attempt === 'learned' ? 'learned' : 'good');
        this.#emit(trick === 'speak' ? 'yip' : 'command', this.id);
        if (attempt === 'learned') this.#emit('done', this.id);
        break;
      case 'puzzled':
        this.#mate.perform('puzzled', CONFIG.puzzled);
        this.#tell('puzzled');
        this.#emit('command', this.id);
        break;
      case 'hungry':
        this.#mate.perform('puzzled', CONFIG.puzzled);
        this.#tell('unfed');
        this.#emit('ask', this.id);
        break;
    }
  }

  /** It comes and sits down before whoever plays with it. */
  #callOver({ position }: Performer): void {
    const { body } = this.#mate;
    const distance = away(position, body.position);
    if (distance <= CONFIG.front) return;
    const share = CONFIG.front / distance;
    const spot = {
      x: position.x + (body.position.x - position.x) * share,
      z: position.z + (body.position.z - position.z) * share,
    };
    this.#mate.goAndDo(spot, 'sits', 0, position);
  }

  #nearest(player: Point3): FriendsPuppy | null {
    let nearest: number = CONFIG.near;
    let found: FriendsPuppy | null = null;
    for (const each of this.#others()) {
      const distance = away(player, each);
      if (distance > nearest) continue;
      nearest = distance;
      found = each;
    }
    return found;
  }

  #turnTo(player: Performer, { x, z }: Spot): void {
    const { position } = player;
    if (away(position, { x, z }) > 0.1) player.face(Math.atan2(position.x - x, position.z - z));
  }

  #tell(note: Note, about = this.#puppy.name): void {
    this.#note = note;
    this.#noted = about;
    this.#told = CONFIG.told;
  }
}
