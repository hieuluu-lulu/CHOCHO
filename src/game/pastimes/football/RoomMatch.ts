import { Vector3 } from 'three';
import {
  isFieldKid,
  MATCH_RULES,
  NO,
  BOM,
  TEO,
  type MatchPlayer,
  type MatchRequest,
  type MatchSide,
  type MatchState,
} from '../../../../shared/footballMatch';
import {
  fieldKidName,
  FOOTBALL_CONFIG as CONFIG,
  MATCH_CONFIG,
  type FootballLine,
} from '../../../data/football';
import type { PastimeAction } from '../../../data/pastimes';
import type { GameBoard } from '../../GameplayHud';
import type { Spot } from '../../navigation/Spot';
import type { Point3 } from '../../physics/CollisionWorld';
import { BoardKeeper } from '../group/BoardKeeper';
import type { Fellow } from '../group/Fellow';
import { RoomTable } from '../group/GameTable';
import type { Performer } from '../Pastime';
import { Fielder } from './Fielder';
import { homeward, kickOffPlace, middleOf, outside, wayOnto } from './FootballField';
import type { Match, OnMatch } from './Match';
import type { Pitch, PitchEvent } from './Pitch';
import { PitchMirror } from './PitchMirror';
import { PitchTeller, type PitchWire } from './PitchTeller';

/** Somebody else on the field: where they are drawn, and where they said last that they are. */
export interface MatchFellow extends Fellow {
  readonly latest: (Point3 & { readonly facing: number }) | null;
  readonly pace: number;
}

/** What the room knows of the match, and passes on. */
export interface MatchRoom extends PitchWire {
  readonly match: MatchState | null;
  askMatch(request: MatchRequest): void;
}

export interface RoomMatchSources {
  readonly pitch: Pitch;
  readonly room: MatchRoom;
  readonly seat: () => number | null;
  readonly name: () => string;
  readonly fellows: () => readonly MatchFellow[];
  /** Whether it is light enough to begin another one. */
  readonly open: () => boolean;
  readonly floorAt: (x: number, z: number) => number;
  readonly emit: OnMatch;
}

/** How long something is told that has just happened. */
const NOTE = 1.7;

/**
 * Đá banh with everybody in the room. The rules and the score are the room's, see
 * `shared/footballMatch`. One window works out what the ball does, by the same rules as for
 * somebody who is alone, and all the others show it.
 */
export class RoomMatch implements Match {
  readonly count = null;
  readonly total = null;
  readonly #sources: RoomMatchSources;
  readonly #table: RoomTable<MatchState, MatchRequest>;
  readonly #teller: PitchTeller;
  readonly #mirror: PitchMirror;
  readonly #boards = new BoardKeeper();
  readonly #fielders = new Map<number, Fielder>();
  #state: MatchState | null = null;
  #me: MatchPlayer | null = null;
  /** Whether the ball was this window's in the last step; and it has already said that it is in. */
  #ran = false;
  #claimed = false;
  /** Seconds for which the player stays where they are, beside themselves. */
  #held = 0;
  #note: FootballLine | null = null;
  #noted = 0;
  /** From where the ball is worked out to where it is seen, at the feet of a friend. */
  readonly #shift = new Vector3();
  readonly #spot = new Vector3();
  readonly #velocity = new Vector3();

  constructor(sources: RoomMatchSources) {
    this.#sources = sources;
    const { pitch, room } = sources;
    this.#table = new RoomTable(
      () => room.match,
      (request: MatchRequest) => {
        room.askMatch(request);
      },
    );
    this.#teller = new PitchTeller(pitch, room);
    this.#mirror = new PitchMirror(pitch, room, (event, who) => {
      this.heard(event, who);
    });
  }

  get state(): MatchState | null {
    return this.#state;
  }

  get shift(): Vector3 {
    return this.#shift;
  }

  /** Whether this window works out what the ball does. */
  get runs(): boolean {
    return this.#state?.phase === 'play' && this.#state.runs === this.#self;
  }

  get lag(): number {
    return this.runs ? 0 : this.#mirror.lag;
  }

  get active(): boolean {
    return this.#me !== null;
  }

  get busy(): boolean {
    return this.#state !== null && this.#state.phase !== 'gather';
  }

  get attended(): boolean {
    return this.#me === null && this.#state?.phase === 'gather' && this.#state.round === 0;
  }

  get carries(): Match['carries'] {
    if (this.#me?.role !== 'plays') return null;
    const phase = this.#state?.phase;
    return phase === 'ready' || this.#held > 0 ? 'standing' : null;
  }

  get action(): PastimeAction | null {
    const role = this.#me?.role;
    if (!role) return this.#state ? 'joinMatch' : 'callMatch';
    if (role === 'ready') return 'startMatch';
    if (role === 'rests') return 'againMatch';
    return role === 'plays' && this.#state?.phase === 'play' ? 'kick' : null;
  }

  get other(): PastimeAction | null {
    const role = this.#me?.role;
    if (!role) return null;
    if (role === 'ready') return 'changeSide';
    if (role !== 'plays') return 'leaveMatch';
    if (this.#state?.phase !== 'play') return null;
    // One cannot pass what a mate has at their feet, but one can have them do it.
    return this.#mate === null ? 'passBall' : 'callBall';
  }

  get line(): FootballLine {
    const [state, me] = [this.#state, this.#me];
    if (!state || !me) return 'called';
    if (me.role === 'waits') return 'queued';
    if (me.role === 'ready') return 'waiting';
    const { phase, won, scored, scorer } = state;
    if (phase === 'gather' || phase === 'over') {
      if (won === null) return 'draw';
      return won === me.side ? 'matchWon' : 'matchLost';
    }
    if (phase === 'ready') return 'ready';
    if (phase === 'cheer') {
      if (scorer === null) return 'ownGoal';
      return scored === me.side ? 'scoredFor' : 'scoredAgainst';
    }
    if (this.#note) return this.#note;
    if (this.#mate !== null) return 'support';
    return me.side === 0 ? 'attackNorth' : 'attackSouth';
  }

  get subject(): string | null {
    const state = this.#state;
    if (!state) return null;
    if (!this.#me) {
      const caller = state.players.find(({ role }) => role === 'ready');
      return caller ? this.#nameOf(caller.who) : null;
    }
    if (state.phase === 'cheer') return state.scorer === null ? null : this.#nameOf(state.scorer);
    return this.line === 'support' && this.#mate !== null ? this.#nameOf(this.#mate) : null;
  }

  get board(): GameBoard | null {
    const [state, me] = [this.#state, this.#me];
    if (!state || !me) return this.#boards.show(null);
    const { phase, players, score } = state;
    const waits = phase === 'gather' || phase === 'over';
    return this.#boards.show({
      ...{ game: 'football', phase, players, self: this.#self, blind: null },
      left: waits ? this.#table.left : phase === 'play' ? this.#table.left : state.clock,
      score: { goals: score, mine: me.side },
      nameOf: (who) => this.#nameOf(who),
    });
  }

  /** At the kick-off the player looks at the goal that is theirs to shoot at. */
  get outlook(): number | null {
    if (this.#me?.role !== 'plays' || this.#state?.phase !== 'ready') return null;
    return this.#me.side === 0 ? 0 : Math.PI;
  }

  interact(player: Performer): void {
    const { action } = this;
    if (action === 'kick') this.#swing(player, 'kick');
    else if (action !== null) {
      // To call the others, to join them, or to begin before the time is up.
      this.#ask('call');
      this.#sources.emit('ask');
      this.#look();
    }
  }

  interactOther(player: Performer): void {
    const { other } = this;
    if (other === 'passBall') this.#swing(player, 'pass');
    else if (other === 'callBall') this.#callBall();
    else if (other === 'leaveMatch') this.leave();
    else if (other === 'changeSide') {
      this.#ask('change');
      this.#sources.emit('ask');
    }
  }

  heard(event: PitchEvent, who: number | null): void {
    const { emit, pitch } = this.#sources;
    emit(event === 'out' ? 'whistle' : event);
    if (event === 'out' || event === 'post') this.#tell(event);
    // Whoever plays the ball back to their own keeper has not been stopped by them.
    else if (event === 'save' && pitch.sideOf(pitch.last) !== pitch.sideOf(who))
      this.#tell('saved');
  }

  /** Time passes also for whoever is far away. */
  rest(dt: number): void {
    this.#table.step(dt);
    this.#look();
    this.#hush();
  }

  step(dt: number, player: Performer): void {
    this.#held = Math.max(this.#held - dt, 0);
    this.#noted = Math.max(this.#noted - dt, 0);
    if (this.#noted <= 0) this.#note = null;
    this.#table.step(dt);
    this.#look();
    this.#stay(player);
    this.#muster(player);
    const { pitch } = this.#sources;
    const phase = this.#state?.phase ?? 'gather';
    pitch.practice = phase === 'gather';
    if (phase === 'play') this.#play(dt);
    else {
      this.#hush();
      this.#ran = false;
      if (phase === 'gather') this.#practise(dt);
      else if (phase === 'ready') pitch.lineUp(dt);
      else pitch.roll(dt);
    }
    this.#shiftBall();
    if (this.carries !== null) this.#carry(dt, player);
  }

  leave(): void {
    if (!this.#me) return;
    this.#ask('quit');
    this.#stop();
  }

  reset(): void {
    this.leave();
  }

  get #self(): number {
    return this.#sources.seat() ?? 0;
  }

  /** Somebody of the player's side who has the ball just now. */
  get #mate(): number | null {
    const { pitch } = this.#sources;
    const { holder } = pitch;
    if (holder === null || holder === this.#self || holder === BOM || holder === NO) return null;
    return pitch.sideOf(holder) === this.#me?.side ? holder : null;
  }

  #nameOf(who: number): string {
    if (isFieldKid(who)) return fieldKidName(who);
    if (who === this.#self) return this.#sources.name();
    return this.#sources.fellows().find(({ seat }) => seat === who)?.name ?? '';
  }

  #ask(act: MatchRequest['act'], side: MatchSide = 0, scorer: number | null = null): void {
    this.#table.ask({ act, side, scorer });
  }

  #tell(note: FootballLine): void {
    this.#note = note;
    this.#noted = NOTE;
  }

  #stop(): void {
    this.#me = null;
    this.#held = 0;
    this.#note = null;
  }

  /** What was said of the ball before it lies still is of no use to anybody. */
  #hush(): void {
    const { room } = this.#sources;
    room.nextFrame();
    while (room.nextBoot());
  }

  /** Looks how the match stands, and what has happened in it since. */
  #look(): void {
    const { state } = this.#table;
    const before = this.#state;
    if (state === before) return;
    this.#state = state;
    this.#claimed = false;
    this.#me = state?.players.find(({ who }) => who === this.#self) ?? null;
    if (!this.#me) this.#stop();
    const phase = state?.phase ?? 'gather';
    if (phase === (before?.phase ?? 'gather')) return;
    const { pitch, emit } = this.#sources;
    if (phase === 'ready') {
      this.#held = 0;
      this.#muster(null);
      pitch.kickOff();
    } else if (phase === 'play') {
      pitch.start();
      this.#mirror.clear();
      emit('whistle');
    } else if (phase === 'gather') this.#backToPractice();
    if (state && before?.phase === 'play') this.#goal(state, before);
    if (state && phase === 'over') this.#finish(state);
  }

  #backToPractice(): void {
    const { pitch } = this.#sources;
    pitch.practice = true;
    pitch.teo = 1;
    pitch.people = [];
    pitch.clear();
  }

  /** One side jumps for joy, and the other one has its hands on its head. */
  #goal(state: MatchState, before: MatchState): void {
    const { scored, score } = state;
    if (scored === null || score[scored] === before.score[scored]) return;
    this.#rejoice(scored, MATCH_RULES.cheer);
    const { emit } = this.#sources;
    if (this.#me?.role !== 'plays') return;
    this.#held = MATCH_CONFIG.held;
    emit(scored === this.#me.side ? 'goal' : 'conceded');
    if (scored === this.#me.side) emit('done');
  }

  #finish({ won }: MatchState): void {
    if (won !== null) this.#rejoice(won, MATCH_RULES.over);
    if (this.#me?.role !== 'plays') return;
    this.#held = MATCH_CONFIG.held;
    this.#sources.emit(won === this.#me.side ? 'won' : 'lost');
  }

  #rejoice(side: MatchSide, seconds: number): void {
    const { pitch } = this.#sources;
    [TEO, BOM, NO].forEach((who, index) => {
      const kid = pitch.kids[index];
      if (!kid) return;
      // Tèo, who only looks on, is glad of every goal.
      const theirs = pitch.sideOf(who);
      const glad = theirs === null || theirs === side;
      [kid.cheering, kid.slumping] = glad ? [seconds, 0] : [0, seconds];
      kid.leaning = 0;
    });
  }

  /** Whoever goes away does not play on; nor does anybody begin again in the dark. */
  #stay({ position }: Performer): void {
    if (!this.#me) return;
    const phase = this.#state?.phase;
    const gone = outside(this.#sources.pitch.field, position) > CONFIG.leave;
    if ((gone && phase !== 'ready') || (phase === 'gather' && !this.#sources.open())) this.leave();
  }

  /** Who is on the field, for whom, and where. */
  #muster(player: Performer | null): void {
    const { pitch, fellows } = this.#sources;
    const { players = [], phase = 'gather' } = this.#state ?? {};
    if (phase === 'gather') {
      if (pitch.people.length > 0) this.#backToPractice();
      return;
    }
    const people: Fielder[] = [];
    let teo: MatchSide | null = null;
    for (const { who, role, side } of players) {
      if (who === TEO) teo = side;
      if (role !== 'plays' || isFieldKid(who)) continue;
      const own = who === this.#self;
      const fellow = own ? null : fellows().find(({ seat }) => seat === who);
      if (!own && !fellow?.latest) continue;
      let fielder = this.#fielders.get(who);
      if (fielder?.distant !== !own) fielder = new Fielder(who, side, !own);
      this.#fielders.set(who, fielder);
      fielder.side = side;
      if (own && player) fielder.see(player.position, player.facing, player.horizontalSpeed);
      // Whoever works it out goes by what was said last; the others by what they see.
      else if (fellow?.latest && this.runs)
        fielder.see(fellow.latest, fellow.latest.facing, fellow.pace);
      else if (fellow) fielder.see(this.#drawn(fellow), fellow.yaw, fellow.pace);
      people.push(fielder);
    }
    pitch.teo = teo;
    pitch.people = people;
  }

  #drawn({ feet, latest }: MatchFellow): Point3 {
    return this.#spot.set(feet.x, latest?.y ?? 0, feet.z);
  }

  #play(dt: number): void {
    const { pitch } = this.#sources;
    if (!this.runs) {
      if (this.#ran) this.#mirror.clear();
      this.#ran = false;
      while (this.#sources.room.nextBoot());
      this.#mirror.step(dt, this.#fielders.get(this.#self) ?? null);
      return;
    }
    // From here on it is up to this window: on from wherever the ball has got to.
    if (!this.#ran) this.#teller.clear();
    this.#ran = true;
    this.#sources.room.nextFrame();
    if (this.#claimed) {
      pitch.roll(dt);
      this.#hush();
      return;
    }
    this.#teller.listen();
    pitch.play(dt);
    const side = pitch.takeGoal();
    this.#teller.tell(dt, side !== null);
    if (side === null) return;
    const { last } = pitch;
    this.#claimed = true;
    this.#ask('goal', side, pitch.sideOf(last) === side ? last : null);
  }

  /** Nobody plays: Tèo shoots at Bờm, in each window by itself. */
  #practise(dt: number): void {
    const { pitch } = this.#sources;
    pitch.play(dt);
    const side = pitch.takeGoal();
    if (side === null) return;
    const [teo, bom] = pitch.kids;
    for (const kid of [teo, bom]) kid.cheering = CONFIG.cheer;
    pitch.giveKeeper(side === 0 ? BOM : NO);
  }

  /** A friend is drawn a moment late: so is the ball at their feet. */
  #shiftBall(): void {
    this.#shift.set(0, 0, 0);
    if (!this.runs) return;
    const { pitch, fellows } = this.#sources;
    const fellow = fellows().find(({ seat }) => seat === pitch.holder);
    if (!fellow?.latest) return;
    const { feet, latest } = fellow;
    this.#shift.set(feet.x - latest.x, 0, feet.z - latest.z);
  }

  #swing(player: Performer, wish: 'kick' | 'pass'): void {
    const me = this.#fielders.get(this.#self);
    if (!me) return;
    this.#sources.emit('swing');
    me.see(player.position, player.facing, player.horizontalSpeed);
    // It flies in this very step, whoever works out where to.
    if (this.runs) this.#sources.pitch.want(me, wish);
    else this.#mirror.want(me, wish);
  }

  /** Here! Up goes an arm, which a friend sees; and Tèo, if it is he who has it, plays it over. */
  #callBall(): void {
    this.#sources.emit('callBall');
    if (!this.runs) {
      this.#mirror.call();
      return;
    }
    const me = this.#fielders.get(this.#self);
    if (me) this.#sources.pitch.striker.hear(me);
  }

  /** To their place for the kick-off; or they stay where the goal has found them. */
  #carry(dt: number, player: Performer): void {
    const { position, facing } = player;
    const { pitch } = this.#sources;
    if (this.#state?.phase !== 'ready' || !this.#me) {
      this.#stand(position.x, position.z);
      player.carry(this.#spot, this.#velocity.set(0, 0, 0), facing);
      return;
    }
    const { side } = this.#me;
    const mates = pitch.people.filter((one) => one.side === side);
    const rank = mates.findIndex(({ who }) => who === this.#self);
    const generous = this.#state.scored === side;
    const place = kickOffPlace(pitch.field, side, Math.max(rank, 0), generous);
    const next: Spot = wayOnto(pitch.field, position, place);
    const [dx, dz] = [next.x - position.x, next.z - position.z];
    const away = Math.hypot(dx, dz);
    const all = Math.hypot(place.x - position.x, place.z - position.z);
    const time = Math.max(this.#table.left - MATCH_CONFIG.early, 0.2);
    const pace = Math.min(Math.max(all / time, MATCH_CONFIG.pace), MATCH_CONFIG.fastest);
    const share = away > 1e-4 ? Math.min((pace * dt) / away, 1) : 0;
    this.#stand(position.x + dx * share, position.z + dz * share);
    this.#velocity.set((dx * share) / dt, 0, (dz * share) / dt);
    const towards = Math.atan2(
      -(pitch.field.x - place.x),
      -(middleOf(pitch.field) - place.z) || homeward(side) * 1e-6,
    );
    player.carry(this.#spot, this.#velocity, away > 0.3 ? Math.atan2(-dx, -dz) : towards);
  }

  #stand(x: number, z: number): void {
    this.#spot.set(x, this.#sources.floorAt(x, z), z);
  }
}
