import { BOM, NO, type MatchSide } from '../../../../shared/footballMatch';
import { FOOTBALL_CONFIG as CONFIG, type FootballLine } from '../../../data/football';
import type { PastimeAction } from '../../../data/pastimes';
import type { Performer } from '../Pastime';
import { Fielder } from './Fielder';
import { outside } from './FootballField';
import type { Match, OnMatch } from './Match';
import type { Pitch, PitchEvent } from './Pitch';

type Phase = 'alone' | 'ready' | 'play' | 'cheer' | 'over';

/** How long something is told that has just happened. */
const NOTE = 1.7;
/** The number of a player who is not in a room; they shoot at the northern goal. */
const ALONE = 0;
const OURS: MatchSide = 0;

/**
 * With nobody about, Tèo shoots at Bờm for practice. Whoever joins in plays with Nô in goal against
 * the two of them, until one side has scored three times.
 */
export class SoloMatch implements Match {
  readonly attended = false;
  readonly carries = null;
  readonly subject = null;
  readonly board = null;
  readonly outlook = null;
  readonly #pitch: Pitch;
  readonly #emit: OnMatch;
  readonly #me = new Fielder(ALONE, OURS);
  readonly #people = [this.#me] as const;
  #phase: Phase = 'alone';
  #ours = 0;
  #theirs = 0;
  #left = 0;
  #note: FootballLine | null = null;
  #noted = 0;

  constructor(pitch: Pitch, emit: OnMatch) {
    this.#pitch = pitch;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#phase !== 'alone';
  }

  get busy(): boolean {
    return this.active;
  }

  get action(): PastimeAction | null {
    if (!this.active) return 'join';
    return this.#phase === 'play' ? 'kick' : null;
  }

  get other(): PastimeAction | null {
    return this.#phase === 'play' ? 'passBall' : null;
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

  interact(player: Performer): void {
    if (!this.active) {
      [this.#ours, this.#theirs] = [0, 0];
      this.#kickOff();
    } else this.#swing(player, 'kick');
  }

  interactOther(player: Performer): void {
    this.#swing(player, 'pass');
  }

  heard(event: PitchEvent, who: number | null): void {
    if (event === 'out') {
      if (!this.active) return;
      this.#tell('out');
      this.#emit('whistle');
      return;
    }
    this.#emit(event);
    if (!this.active) return;
    if (event === 'post') this.#tell('post');
    // Whoever plays the ball back to their own keeper has not been stopped by them.
    const { last } = this.#pitch;
    if (event === 'save' && this.#pitch.sideOf(last) !== this.#pitch.sideOf(who))
      this.#tell('saved');
  }

  step(dt: number, player: Performer): void {
    const pitch = this.#pitch;
    this.#left = Math.max(this.#left - dt, 0);
    this.#noted = Math.max(this.#noted - dt, 0);
    if (this.#noted <= 0) this.#note = null;
    if (this.active && outside(pitch.field, player.position) > CONFIG.leave) this.leave();
    this.#look(player);
    switch (this.#phase) {
      case 'alone':
      case 'play':
        pitch.play(dt);
        this.#count();
        return;
      case 'ready':
        pitch.lineUp(dt);
        if (this.#left > 0) return;
        this.#phase = 'play';
        pitch.start();
        this.#emit('whistle');
        return;
      case 'cheer':
      case 'over':
        pitch.roll(dt);
        if (this.#left > 0) return;
        if (this.#phase === 'cheer') this.#kickOff();
        else this.leave();
    }
  }

  leave(): void {
    if (!this.active) return;
    this.#phase = 'alone';
    this.#note = null;
    if (this.#pitch.holder === ALONE) this.#pitch.give(null);
    this.#takeUp();
  }

  reset(): void {
    this.#phase = 'alone';
    this.#note = null;
    this.#takeUp();
    this.#pitch.clear();
  }

  /** Who is on the field, now that somebody has come, or gone. */
  #takeUp(): void {
    const pitch = this.#pitch;
    pitch.practice = !this.active;
    pitch.teo = 1;
    pitch.people = this.active ? this.#people : [];
  }

  #look({ position, facing, horizontalSpeed }: Performer): void {
    this.#me.see(position, facing, horizontalSpeed);
  }

  /** The ball goes to the middle, and everybody to their places. */
  #kickOff(): void {
    this.#phase = 'ready';
    this.#left = CONFIG.ready;
    this.#note = null;
    this.#takeUp();
    this.#pitch.kickOff();
  }

  #swing(player: Performer, wish: 'kick' | 'pass'): void {
    if (this.#phase !== 'play') return;
    this.#emit('swing');
    this.#look(player);
    this.#pitch.want(this.#me, wish);
  }

  #tell(note: FootballLine): void {
    this.#note = note;
    this.#noted = NOTE;
  }

  /** The ball may be in one of the goals. */
  #count(): void {
    const pitch = this.#pitch;
    const side = pitch.takeGoal();
    if (side === null) return;
    const north = side === OURS;
    const [teo, bom, no] = pitch.kids;
    if (!this.active) {
      for (const kid of [teo, bom]) kid.cheering = CONFIG.cheer;
      // Only practice: Bờm fetches it out of the net.
      pitch.giveKeeper(north ? BOM : NO);
      return;
    }
    for (const kid of north ? [no] : [teo, bom]) kid.cheering = CONFIG.cheer;
    for (const kid of north ? [teo, bom] : [no]) kid.slumping = CONFIG.cheer;
    if (north) this.#ours += 1;
    else this.#theirs += 1;
    const over = Math.max(this.#ours, this.#theirs) >= CONFIG.goals;
    this.#phase = over ? 'over' : 'cheer';
    this.#left = over ? CONFIG.result : CONFIG.cheer;
    this.#note = north ? 'ours' : 'theirs';
    this.#noted = CONFIG.cheer;
    this.#emit(north ? 'goal' : 'conceded');
    if (north) this.#emit('done');
    if (over) this.#emit(north ? 'won' : 'lost');
  }
}
