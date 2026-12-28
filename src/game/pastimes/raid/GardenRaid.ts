import { Vector3 } from 'three';
import {
  isVillager,
  RAID_RULES,
  type RaidAct,
  type RaidPlayer,
  type RaidState,
} from '../../../../shared/gardenRaid';
import type { PastimeAction } from '../../../data/pastimes';
import { RAID_CONFIG as CONFIG, villagerName, type RaidLine } from '../../../data/raid';
import type { GameBoard } from '../../GameplayHud';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld, Point3 } from '../../physics/CollisionWorld';
import type { Hush } from '../../systems/Hush';
import { BoardKeeper } from '../group/BoardKeeper';
import type { Fellow } from '../group/Fellow';
import { Homegoers, walkerGoesHome, type WaysHome } from '../group/Homegoers';
import { away, type OnPastime, type Pastime, type Performer } from '../Pastime';
import type { Picker } from './Granny';
import { grannyGoesHome } from './grannyGoesHome';
import { isInside, RaidCrew } from './RaidCrew';
import { lineOf, outcomeOf } from './raidLines';
import type { RaidPlace } from './RaidPlace';
import { createOwnRaid, createRoomRaid, type RaidRoom, type RaidTable } from './RaidTable';

export interface RaidSources {
  readonly place: RaidPlace;
  readonly world: CollisionWorld;
  readonly random: () => number;
  /** The player's place in the room; null outside of one. */
  readonly seat: () => number | null;
  readonly name: () => string;
  readonly room: RaidRoom | null;
  readonly fellows: () => readonly Fellow[];
  /** Whether it is day: at night the garden is left alone, and so is bà Tám. */
  readonly open: () => boolean;
  readonly hush: Pick<Hush, 'asleep' | 'blind' | 'sees'>;
  /** How the children and bà Tám get home; null where no way is laid out. */
  readonly ways: WaysHome | null;
  readonly emit: OnPastime;
  /** Bà Tám has seen somebody, over there. */
  readonly onAlarm: (spot: Spot) => void;
}

/** Tells the children by the garden from those of other games: it says who lives where. */
const HOMES = 7901;
/** Whoever watches runs to the bed first, and then sits there with their eyes shut. */
const TO_BED = 5.6;
/** What the server has not answered yet is asked again after so long. */
const ASK_AGAIN = 0.4;
/** Somebody who watches scolds whoever they have caught for so long. */
const SCOLD = 1.9;

/**
 * Hái trộm rau. Alone one sneaks in with three children while bà Tám nods off on her bamboo bed;
 * with others one of them watches instead of her. What was picked counts once it lies in the
 * basket by the road; whoever is caught says sorry, and starts over from there. The rules are the
 * referee's: see `shared/gardenRaid`.
 */
export class GardenRaid implements Pastime {
  readonly id = 'raid';
  readonly target = 'raid';
  readonly crew: RaidCrew;
  /** Everybody on their way home: the children, and then bà Tám. */
  readonly homegoers: Homegoers;
  readonly #sources: RaidSources;
  readonly #own: RaidTable;
  readonly #shared: RaidTable | null;
  readonly #boards = new BoardKeeper();
  #table: RaidTable;
  #state: RaidState | null = null;
  #me: RaidPlayer | null = null;
  #inside = false;
  /** What the player could pick now, by its number, and whom they could catch. */
  #ripe: number | null = null;
  #prey: { readonly who: number; readonly spot: Spot } | null = null;
  /** Until they have their hands free again; stand there with folded arms; and scold somebody. */
  #busy = 0;
  #sorry = 0;
  #scolds = 0;
  #sinceAsked = Infinity;
  /** How long the player has been away from the garden. */
  #gone = 0;
  #guarded = false;
  #note: RaidLine | null = null;
  #noted = 0;
  #subject: string | null = null;
  /** Where the only other person was who plays, a step ago. */
  #seen: Spot | null = null;
  /** The corners that are still to come on the way to the bed; null before they set out. */
  #way: Spot[] | null = null;
  readonly #spot = new Vector3();
  readonly #velocity = new Vector3();

  constructor(sources: RaidSources) {
    this.#sources = sources;
    const { place, world, random, room, onAlarm } = sources;
    this.#own = createOwnRaid();
    this.#shared = room ? createRoomRaid(room) : null;
    this.#table = this.#own;
    this.crew = new RaidCrew({
      ...{ place, world, random },
      ask: (request) => {
        if (this.#isAlone) this.#table.ask(request);
      },
      onAlarm: (who, spot) => {
        onAlarm(spot);
        if (who === this.#me?.who) sources.emit('alarm', this.id);
      },
    });
    const { kids, granny } = this.crew;
    const people = [...kids.map((kid) => walkerGoesHome(kid)), grannyGoesHome(granny)];
    this.homegoers = new Homegoers(people, sources.hush, sources.ways, HOMES);
  }

  get active(): boolean {
    return this.#me !== null;
  }

  /** Whoever does not play is told that the others are about to. */
  get attended(): boolean {
    return this.#me === null && this.#state?.phase === 'gather' && this.#state.round === 0;
  }

  /** On the way to the bed, on it, and with folded arms before somebody; else on their own feet. */
  get carries(): Pastime['carries'] {
    if (this.#isDozing) return this.#way?.length === 0 ? 'dozing' : 'standing';
    return this.#sorry > 0 ? 'sorry' : null;
  }

  get action(): PastimeAction | null {
    const state = this.#state;
    const role = this.#me?.role;
    if (!role) return state ? 'joinRaid' : 'callRaid';
    if (state?.phase === 'gather') {
      if (role !== 'ready') return 'againRaid';
      return this.#isShared ? 'startRaid' : null;
    }
    if (role === 'guards') return this.#prey && this.#scolds <= 0 ? 'nab' : null;
    return this.#ripe !== null && this.#busy <= 0 ? 'snatch' : null;
  }

  get other(): PastimeAction | null {
    return this.#me && this.#state?.phase === 'gather' ? 'leaveRaid' : null;
  }

  get line(): RaidLine {
    if (this.#note) return this.#note;
    const [state, me] = [this.#state, this.#me];
    if (!state || !me) return 'called';
    if (state.phase === 'gather')
      return me.role === 'ready' ? 'waiting' : outcomeOf(state, this.#guarded);
    if (this.#sorry > 0) return 'sorry';
    return lineOf({ state, me, crew: this.crew, strays: this.#gone > 2 });
  }

  /** Whoever has called, was caught, or keeps an eye on the garden. */
  get subject(): string | null {
    if (this.#subject !== null) return this.#subject;
    const { players = [], phase } = this.#state ?? {};
    const wanted = phase === 'gather' ? 'ready' : 'guards';
    const one = players.find(({ role }) => role === wanted);
    return one ? this.#nameOf(one.who) : null;
  }

  get count(): number | null {
    const state = this.#state;
    return state && state.phase !== 'gather' ? state.basket : null;
  }

  get total(): number | null {
    const state = this.#state;
    return state && state.phase !== 'gather' ? state.goal : null;
  }

  /** How sure bà Tám is that somebody is there. */
  get gauge(): number | null {
    const { crew } = this;
    return this.#picks && crew.plays && this.#me ? crew.granny.doubtOf(this.#me.who) : null;
  }

  /** How many things the player has in their arms. */
  get load(): number {
    return this.#me?.load.length ?? 0;
  }

  /** Whether the player goes on tiptoe between the beds. */
  get creeps(): boolean {
    return this.#picks && this.#inside;
  }

  /** How fast the player walks, and how fast they run; null at their own pace. */
  get stroll(): number | null {
    return this.creeps ? CONFIG.creep : null;
  }

  get haste(): number | null {
    if (!this.#me || this.#state?.phase !== 'raid') return null;
    if (this.#me.role === 'guards') return CONFIG.guard;
    return this.load > 0 ? CONFIG.run - CONFIG.load * this.load : null;
  }

  /** What the player would pick or catch now, for whoever marks it. */
  get mark(): Spot | null {
    if (this.#prey) return this.#prey.spot;
    return this.#ripe === null ? null : (this.#sources.place.ripe[this.#ripe] ?? null);
  }

  /** Whether everybody of the village has gone home for the night. */
  get deserted(): boolean {
    return this.homegoers.left;
  }

  /** How the game stands, for whoever draws it; null while nobody plays. */
  get state(): RaidState | null {
    return this.#state;
  }

  /** What the HUD shows of the game; the same object until something of it changes. */
  get board(): GameBoard | null {
    const state = this.#state;
    if (!this.#me || !state) return this.#boards.show(null);
    const { left } = this.#table;
    const slept = 1 - Math.max(left, 0) / RAID_RULES.doze;
    return this.#boards.show({
      ...{ game: 'raid', phase: state.phase, players: state.players, left, self: this.#self },
      blind: this.#isDozing ? Math.min(Math.max(Math.ceil(slept * 20), 1) * 5, 100) : null,
      nameOf: (who) => this.#nameOf(who),
    });
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || this.#me || this.deserted || !this.#sources.open()) return Infinity;
    const distance = away(player, this.#sources.place.meeting);
    return distance <= CONFIG.join ? distance : Infinity;
  }

  interact(player: Performer): void {
    const { action } = this;
    if (action === 'snatch') this.#pick(player);
    else if (action === 'nab') this.#nab(player);
    else if (action !== null) {
      // To call the others, to join them, or to begin before the time is up.
      this.#ask('call');
      this.#sources.emit('ask', this.id);
      this.#look();
    }
  }

  interactOther(): void {
    if (this.other === 'leaveRaid') this.leave();
  }

  update(dt: number, player: Performer): void {
    this.#busy = Math.max(this.#busy - dt, 0);
    this.#sorry = Math.max(this.#sorry - dt, 0);
    this.#scolds = Math.max(this.#scolds - dt, 0);
    this.#noted = Math.max(this.#noted - dt, 0);
    this.#sinceAsked += dt;
    if (this.#noted <= 0) [this.#note, this.#subject] = [null, null];
    this.#chooseTable();
    this.#table.step(dt);
    this.#look();
    this.#closeUp(dt);
    this.crew.step(dt, this.#state, this.#person(dt, player));
    // What those of the village have just done is known at once.
    this.#look();
    if (!this.#me) return;
    this.#inside = isInside(this.#sources.place.garden, player.position);
    if (this.#isDozing) this.#goToBed(dt, player);
    else if (this.#sorry > 0) this.#standSorry(player);
    this.#lookRound(player);
    this.#comeToBasket(player.position);
    if (this.#strays(dt, player.position)) this.leave();
  }

  leave(): void {
    if (!this.#me) return;
    this.#ask('quit');
    this.#stop();
  }

  reset(): void {
    this.leave();
    if (!this.#isShared) this.crew.reset();
  }

  get #self(): number {
    return this.#sources.seat() ?? 0;
  }

  get #isShared(): boolean {
    return this.#table === this.#shared;
  }

  /** Whether the player picks, and may do so now. */
  get #picks(): boolean {
    return this.#me?.role === 'picks' && this.#state?.phase === 'raid';
  }

  get #isDozing(): boolean {
    return this.#me?.role === 'guards' && this.#state?.phase === 'doze';
  }

  /** Whether nobody but the player is in this round: then this window thinks for the village. */
  get #isAlone(): boolean {
    return this.#onlyPerson?.who === this.#self;
  }

  /** The only one of this round who is not of the village; null without one, or with several. */
  get #onlyPerson(): RaidPlayer | null {
    let only: RaidPlayer | null = null;
    for (const player of this.#state?.players ?? []) {
      if (isVillager(player.who) || player.role === 'waits') continue;
      if (only) return null;
      only = player;
    }
    return only;
  }

  /** Whoever plays with those of the village, as bà Tám sees them: here or in another window. */
  #person(dt: number, player: Performer): Picker | null {
    const only = this.#onlyPerson;
    if (!only) return null;
    const { garden } = this.#sources.place;
    const fair = only.role === 'picks';
    if (only.who === this.#self) {
      const { x, z } = player.position;
      const inside = isInside(garden, player.position);
      const [speed, picking] = [player.horizontalSpeed, this.#busy > 0];
      return { who: only.who, x, z, speed, picking, fair: fair && inside };
    }
    const fellow = this.#sources.fellows().find(({ seat }) => seat === only.who);
    if (!fellow) return null;
    const { x, z } = fellow.feet;
    const speed = this.#seen ? Math.hypot(x - this.#seen.x, z - this.#seen.z) / dt : 0;
    this.#seen = { x, z };
    const inside = isInside(garden, fellow.feet);
    return { who: only.who, x, z, speed, picking: false, fair: fair && inside };
  }

  #ask(act: RaidAct, what = 0): void {
    this.#table.ask({ act, by: this.#self, what });
  }

  #tell(note: RaidLine, subject: string | null = null): void {
    [this.#note, this.#subject, this.#noted] = [note, subject, CONFIG.note];
  }

  #nameOf(who: number): string {
    if (isVillager(who)) return villagerName(who);
    if (who === this.#self) return this.#sources.name();
    return this.#sources.fellows().find(({ seat }) => seat === who)?.name ?? '';
  }

  /** In a room its game counts, outside of one the player's own. */
  #chooseTable(): void {
    const table = this.#shared && this.#sources.seat() !== null ? this.#shared : this.#own;
    if (table === this.#table) return;
    this.leave();
    this.#table = table;
    this.#state = null;
  }

  /** Nothing of the game is left to the player. */
  #stop(): void {
    this.#me = null;
    [this.#ripe, this.#prey, this.#way] = [null, null, null];
    [this.#note, this.#subject] = [null, null];
    this.#sorry = 0;
    this.#inside = false;
  }

  /** Looks how the game stands, and what has happened in it since. */
  #look(): void {
    const { state } = this.#table;
    const before = this.#state;
    if (state === before) return;
    const was = this.#me;
    this.#state = state;
    this.#me = state?.players.find(({ who }) => who === this.#self) ?? null;
    if (!this.#me || !state) {
      this.#stop();
      return;
    }
    if (state.phase !== before?.phase) this.#turnOver(state, before);
    if (state.phase !== 'raid' || !was) return;
    if (was.role === 'picks' && this.#me.role === 'sorry') this.#beCaught();
    else if (state.caught !== null && state.catches !== before?.catches)
      this.#hearOfCatch(state.caught);
    if (was.role === 'sorry' && this.#me.role === 'picks') this.#sources.emit('ask', this.id);
    if (this.#me.points > was.points && this.#me.role === 'picks') {
      this.#tell('dropped');
      this.#sources.emit('unload', this.id);
    }
  }

  /** The game has gone on to its next part. */
  #turnOver(state: RaidState, before: RaidState | null): void {
    const { emit } = this.#sources;
    this.#way = null;
    if (state.phase === 'doze') {
      this.#gone = 0;
      this.#guarded = this.#me?.role === 'guards';
      [this.#note, this.#subject] = [null, null];
      return;
    }
    if (state.phase === 'raid') {
      emit('begin', this.id);
      return;
    }
    if (before?.phase !== 'raid') return;
    [this.#note, this.#subject] = [null, null];
    this.#sorry = 0;
    const played = before.players.find(({ who }) => who === this.#self)?.role !== 'waits';
    if (!played || state.ending === 'broken-off') return;
    // A full basket is for those who picked, and a garden that still has something for the others.
    emit((state.ending === 'full') === this.#guarded ? 'lost' : 'won', this.id);
    emit('done', this.id);
  }

  #beCaught(): void {
    this.#sorry = CONFIG.sorry;
    this.#sources.emit('caught', this.id);
  }

  #hearOfCatch(who: number): void {
    if (this.#me?.role === 'guards') {
      this.#tell('nabbed', this.#nameOf(who));
      this.#sources.emit('nab', this.id);
    } else if (who !== this.#self) {
      this.#tell('gotOne', this.#nameOf(who));
    }
  }

  /** Down to something ripe, and up into the arms with it. */
  #pick(player: Performer): void {
    if (this.#ripe === null) return;
    const spot = this.#sources.place.ripe[this.#ripe];
    if (!spot) return;
    const { x, z } = player.position;
    player.face(Math.atan2(x - spot.x, z - spot.z));
    this.#busy = RAID_RULES.pick;
    this.#ask('pick', this.#ripe);
    this.#sources.emit('snatch', this.id);
    this.#look();
  }

  #nab(player: Performer): void {
    if (!this.#prey) return;
    const { spot, who } = this.#prey;
    const { x, z } = player.position;
    player.face(Math.atan2(x - spot.x, z - spot.z));
    this.#scolds = SCOLD;
    this.#ask('catch', who);
  }

  /** What is within reach just now: something ripe, or somebody who picks it. */
  #lookRound({ position }: Performer): void {
    [this.#ripe, this.#prey] = [null, null];
    if (this.#state?.phase !== 'raid') return;
    if (this.#me?.role === 'guards') {
      let nearest: number = CONFIG.grab;
      for (const { who, role } of this.#state.players) {
        if (role !== 'picks') continue;
        const spot = this.#sources.fellows().find(({ seat }) => seat === who)?.feet;
        if (!spot || !isInside(this.#sources.place.garden, spot)) continue;
        const distance = Math.hypot(spot.x - position.x, spot.z - position.z);
        if (distance >= nearest) continue;
        [nearest, this.#prey] = [distance, { who, spot }];
      }
      return;
    }
    if (!this.#picks || this.load >= RAID_RULES.arms) return;
    let nearest: number = CONFIG.reach;
    const { bare } = this.#state;
    this.#sources.place.ripe.forEach((spot, index) => {
      const distance = Math.hypot(spot.x - position.x, spot.z - position.z);
      if (distance >= nearest || bare.includes(index)) return;
      [nearest, this.#ripe] = [distance, index];
    });
  }

  /** At the basket everything goes into it by itself; and whoever was caught may go in again. */
  #comeToBasket(position: Point3): void {
    const { role } = this.#me ?? {};
    if (this.#state?.phase !== 'raid' || this.#sorry > 0) return;
    if (role !== 'sorry' && (role !== 'picks' || this.load === 0)) return;
    if (away(position, this.#sources.place.basket) > CONFIG.basket) return;
    if (this.#sinceAsked < ASK_AGAIN) return;
    this.#sinceAsked = 0;
    this.#ask('unload');
    this.#look();
  }

  /** Whoever watches runs to the bed, sits down on its edge, and shuts their eyes. */
  #goToBed(dt: number, player: Performer): void {
    const { guard } = this.#sources.place.bench;
    const { position } = player;
    this.#way ??= this.crew.lead(position, guard);
    const [corner] = this.#way;
    if (!corner) {
      this.#carry(player, guard, dt, guard.yaw);
      return;
    }
    const left = Math.hypot(corner.x - position.x, corner.z - position.z);
    if (left <= TO_BED * dt) this.#way.shift();
    this.#carry(player, corner, dt, Math.atan2(position.x - corner.x, position.z - corner.z));
  }

  /** Towards a spot, no farther than one gets in this step. */
  #carry(player: Performer, to: Spot, dt: number, yaw: number): void {
    const { position } = player;
    const [dx, dz] = [to.x - position.x, to.z - position.z];
    const left = Math.hypot(dx, dz);
    const share = left > 1e-4 ? Math.min(TO_BED * dt, left) / left : 0;
    this.#spot.set(position.x + dx * share, position.y, position.z + dz * share);
    this.#spot.y = this.#sources.world.groundHeight(this.#spot.x, this.#spot.z, 0.1, 0.4);
    this.#velocity.set((dx * share) / dt, 0, (dz * share) / dt);
    player.carry(this.#spot, this.#velocity, left > 0.05 ? yaw : player.facing);
    if (left <= 0.05) player.face(yaw);
  }

  /** With folded arms, towards whoever has caught them. */
  #standSorry(player: Performer): void {
    const { x, z } = player.position;
    const guard = this.#state?.players.find(({ role }) => role === 'guards')?.who;
    const by = this.crew.plays
      ? this.crew.granny.body
      : this.#sources.fellows().find(({ seat }) => seat === guard)?.feet;
    const yaw = by ? Math.atan2(x - by.x, z - by.z) : player.facing;
    this.#spot.copy(player.position);
    this.#spot.y = this.#sources.world.groundHeight(x, z, 0.1, 0.4);
    player.carry(this.#spot, this.#velocity.set(0, 0, 0), yaw);
  }

  /** Whether the player has gone far away, or stayed away for long: then they do not play on. */
  #strays(dt: number, { x, z }: Point3): boolean {
    const { minX, maxX, minZ, maxZ } = this.#sources.place.ground;
    const out = Math.hypot(Math.max(minX - x, 0, x - maxX), Math.max(minZ - z, 0, z - maxZ));
    const { room, far, time } = CONFIG.outside;
    const plays = this.#state?.phase !== 'gather';
    this.#gone = out > room && plays ? this.#gone + dt : 0;
    return out > far || this.#gone > time;
  }

  /** In the evening everybody goes home, bà Tám as soon as she has rubbed her eyes. */
  #closeUp(dt: number): void {
    const closed = !this.#sources.open();
    if (closed && this.#me) this.leave();
    this.homegoers.step(dt, closed);
  }
}
