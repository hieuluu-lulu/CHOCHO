import { Group, Vector3, type Camera, type Object3D } from 'three';
import { courseOf, type CourseId } from '../../shared/bikeCourses';
import { BIKE_CONFIG, VILLAGE_RIDERS } from '../data/bikeRace';
import type { ExpressionId } from '../data/expressions';
import type { SpeakerId } from '../data/story';
import { CourseMarks, type Guidance } from '../game/entities/Bikes/CourseMarks';
import { OnlookersView } from '../game/entities/Bikes/OnlookersView';
import { Podium } from '../game/entities/Bikes/Podium';
import { RaceLamps } from '../game/entities/Bikes/RaceLamps';
import { Ribbon } from '../game/entities/Bikes/Ribbon';
import { RidersView } from '../game/entities/Bikes/RidersView';
import { StartGround } from '../game/entities/Bikes/StartGround';
import { Treats, type Guest } from '../game/entities/Bikes/Treats';
import { WindLines } from '../game/entities/Bikes/WindLines';
import { createToneRamp } from '../game/entities/celShading';
import { Confetti } from '../game/entities/Effects/Confetti';
import { DustPuffs } from '../game/entities/Effects/DustPuffs';
import type { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import { DRUM, TugDrum } from '../game/entities/Tug/TugDrum';
import type { Spot } from '../game/navigation/Spot';
import { standOf, type BikePlace } from '../game/pastimes/bikes/BikePlace';
import { BikeRace, type Saddle, type TimeKeeper } from '../game/pastimes/bikes/BikeRace';
import type { BikeRoom } from '../game/pastimes/bikes/BikeTable';
import { Onlookers, type Attraction, type Spectacle } from '../game/pastimes/bikes/Onlookers';
import { dressCourse } from '../game/pastimes/bikes/roadside';
import type { Fellow } from '../game/pastimes/group/Fellow';
import { passersOf } from '../game/pastimes/group/PassingBody';
import type { OnPastime } from '../game/pastimes/Pastime';
import type { CollisionWorld } from '../game/physics/CollisionWorld';
import type { FairNight } from '../game/systems/FairNight';
import type { Hush } from '../game/systems/Hush';
import type { Passerby } from '../game/systems/Passerby';
import { createRandom } from '../utils/createRandom';
import { AT_ONCE, type Works } from '../utils/Works';
import { floorOf } from './floorOf';
import type { GameStage } from './GameStage';
import { MovingPosts } from './MovingPosts';

/** Fixes how those of the village ride, for somebody who plays alone. */
const SEED = 6106;
const SIGHT = 95;
/** The feet of the arch, the posts of the board, and the drum: nobody walks through them. */
const POSTS = { arch: 0.09, board: 0.8 } as const;
/** The ribbon is put up when somebody is so close, and greeted with flag and drum. */
const NEARLY = { ribbon: 75, greeted: 26 } as const;
/** Whoever is so near to the line does not see those twice who have come to ride. */
const ABOUT = 24;
const DUST = { every: 0.2, size: 0.13, from: 4.5 } as const;
/** Lamps hang at the handlebar, on the flags of a gate, and under the bow. */
const LAMPS = { bar: 0.6, ahead: 0.45, flag: 1.75, arch: 2.35, throws: 1.7 } as const;

export interface BikeStageSources {
  readonly place: BikePlace;
  readonly world: CollisionWorld;
  readonly hush: Hush;
  readonly night: Pick<FairNight, 'late'>;
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  readonly name: () => string;
  readonly seat: () => number | null;
  readonly room: BikeRoom | null;
  readonly fellows: () => readonly Fellow[];
  readonly saddle: Saddle;
  readonly times: TimeKeeper;
  /** Whether somebody of the village is talking to the player: nobody leaves then. */
  readonly talking: () => boolean;
  /** How wet the road is, from 0 to 1, and how dark it has got, from 0 to 2. */
  readonly wet: () => number;
  readonly dusk: () => number;
  /** Chú Bảy rings, over there; and somebody races by whoever stands here. */
  readonly onBell: (spot: Spot) => void;
  readonly onRacedBy: (spot: Spot) => void;
  readonly emit: OnPastime;
  /** What does not have to be made in the same breath as the rest. */
  readonly works?: Works;
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/**
 * Đua xe đạp in a scene: the race, everybody of the village who rides in it, looks on, starts it
 * and drums for it, and what is put up for it at the line and along the course.
 */
export class BikeStage implements GameStage {
  readonly object: Object3D = new Group();
  readonly pastime: BikeRace;
  readonly passersby: readonly Passerby[];
  readonly #sources: BikeStageSources;
  readonly #tones = createToneRamp();
  readonly #floorAt: (x: number, z: number) => number;
  readonly #people: Onlookers;
  // Made before anybody looks, see `works`.
  #crowd!: OnlookersView;
  #riders!: RidersView;
  #ground!: StartGround;
  readonly #podium = new Podium();
  readonly #drum: TugDrum;
  readonly #marks: CourseMarks;
  readonly #ribbon: Ribbon;
  readonly #treats: Treats;
  readonly #wind: WindLines;
  readonly #lamps = new RaceLamps();
  readonly #dust: DustPuffs;
  readonly #confetti: Confetti;
  readonly #posts: MovingPosts;
  readonly #middle: Vector3;
  readonly #attractions: Attraction[] = [];
  readonly #self = { x: 0, z: 0, speed: 0 };
  readonly #show: Mutable<Spectacle> = {
    ...{ on: false, under: false, honours: false, riders: this.#attractions, stands: [], next: 0 },
  };
  readonly #guests: Guest[] = [];
  readonly #guidance: Mutable<Guidance> = {
    ...{ course: null, next: null, at: new Vector3(), yaw: 0, lost: false },
  };
  /** How far the podium and the drum have been put up, from 0 to 1. */
  #up = 0;
  #beaten = 9;
  #sinceDust = 0;
  #sinceCheer = 0;
  #shownAt = 0;
  #finishing = false;

  constructor(sources: BikeStageSources) {
    this.#sources = sources;
    const { place, world, hush, times } = sources;
    this.#floorAt = floorOf(world);
    const random = createRandom(SEED);
    const sees = (x: number, z: number): boolean => hush.sees(x, z);
    this.pastime = new BikeRace({
      ...{ place, world, random, times, sees },
      ...{ seat: sources.seat, name: sources.name, room: sources.room },
      ...{ fellows: sources.fellows, saddle: sources.saddle, wet: sources.wet },
      // Nobody rides round the village at the hour of the lanterns, though nobody sleeps yet.
      open: () => !hush.asleep && !hush.storm && !sources.night.late,
      storm: () => hush.storm,
      wanted: () => sources.talking(),
      onBell: sources.onBell,
      emit: (event, id) => {
        if (event === 'chant' || event === 'thump') this.#beaten = 0;
        sources.emit(event, id);
      },
    });
    this.#people = new Onlookers(place, sees);
    const { works = AT_ONCE } = sources;
    works.soon(() => {
      this.#crowd = new OnlookersView(this.#people, this.#tones, this.#floorAt);
      this.#riders = new RidersView(this.pastime.field.riders, this.#tones);
      this.#ground = new StartGround(place, this.#floorAt, (course) => times.bestOf(course));
      this.object.add(this.#ground.object, this.#riders.object, this.#crowd.object);
    });
    const { arch, podium, board, drum } = place;
    this.#podium.object.position.set(podium.x, this.#floorAt(podium.x, podium.z), podium.z);
    this.#podium.object.rotation.y = podium.yaw + Math.PI;
    this.#drum = new TugDrum(drum, this.#floorAt(drum.x, drum.z), this.#tones);
    this.#marks = new CourseMarks((course) => dressCourse(course, world));
    const floor = this.#floorAt(arch.x, 6);
    this.#ribbon = new Ribbon(arch.x, floor, arch.north + 0.2, arch.south - 0.2);
    this.#treats = new Treats((x, y, z, target) => this.#crowd.trayAt(x, y, z, target));
    this.#wind = new WindLines(random);
    this.#dust = new DustPuffs(random);
    this.#confetti = new Confetti(random);
    this.#middle = new Vector3(arch.x, floor, 6);

    const posts: readonly (Spot & { readonly radius: number })[] = [
      { x: arch.x, z: arch.north, radius: POSTS.arch },
      { x: arch.x, z: arch.south, radius: POSTS.arch },
      { x: board.x - POSTS.board, z: board.z, radius: POSTS.arch },
      { x: board.x, z: board.z, radius: 0.12 },
      { x: board.x + POSTS.board, z: board.z, radius: POSTS.arch },
      { ...drum, radius: DRUM.radius },
    ];
    const bounds = {
      minX: Math.min(...posts.map(({ x }) => x)) - 1,
      maxX: Math.max(...posts.map(({ x }) => x)) + 1,
      minZ: Math.min(...posts.map(({ z }) => z)) - 1,
      maxZ: Math.max(...posts.map(({ z }) => z)) + 1,
    };
    this.#posts = new MovingPosts(world, bounds, posts.length, (index) => posts[index]?.radius);
    posts.slice(0, -1).forEach((spot, index) => {
      this.#posts.put(index, spot, true);
    });

    this.passersby = passersOf<'gone'>([...this.#people.atLine, ...this.#people.fans], {
      ...{ seed: SEED, floorAt: this.#floorAt, ease: { gone: null } },
      gone: () => false,
    });
    this.object.name = 'bike-stage';
    this.object.add(
      ...[this.#podium.object, this.#drum.object, this.#marks.object],
      ...[this.#ribbon.object, this.#treats.object],
      ...[this.#wind.object, this.#lamps.object, this.#dust.object, this.#confetti.object],
    );
  }

  /** What is to be read in the player's face while they race; null while nothing is. */
  get mood(): ExpressionId | null {
    return this.pastime.active ? this.pastime.manner.mood : null;
  }

  /** Whether somebody of the story is here, as far as the player can tell, and not at home. */
  isAway(id: SpeakerId): boolean {
    const index = VILLAGE_RIDERS.findIndex(({ speaker }) => speaker === id);
    return index >= 0 && this.pastime.field.isOut(index) && this.#isAbout;
  }

  /** The same for one of those without a part in it, by their number among those who ride. */
  isOut(index: number): boolean {
    return this.pastime.field.isOut(index) && this.#isAbout;
  }

  setOutlineDistance(distance: number): void {
    this.#riders.setOutlineDistance(distance);
    this.#crowd.setOutlineDistance(distance);
  }

  step(dt: number): void {
    const { pastime } = this;
    const { state, time, honoured } = pastime;
    this.#beaten += dt;
    this.#look();
    const { phase } = state ?? {};
    const show = this.#show;
    show.on = state !== null;
    show.under = phase === 'race' || (phase === 'ready' && time > -4);
    show.honours = phase === 'podium';
    show.stands = state ? this.#sources.place.roadside[state.course] : [];
    show.next = state ? this.#nextStand(state.course) : 0;
    this.#people.step(dt, show);
    this.#crowd.step(dt, {
      ...{ time: phase === 'ready' || phase === 'race' ? time : -Infinity },
      ...{ finishing: this.#finishing, serves: honoured !== null && honoured > 3 },
    });
    this.#riders.step(dt);
    this.#dust.step(dt);
    this.#confetti.step(dt);
    this.#finish(dt);
    this.#raiseDust(dt);
    this.#up = Math.min(Math.max(this.#up + (state ? dt : -dt) / 0.5, 0), 1);
    this.#posts.put(5, this.#sources.place.drum, this.#up > 0.5);
  }

  update(alpha: number, time: number): void {
    const dt = Math.max(time - this.#shownAt, 0);
    this.#shownAt = time;
    this.#dust.update();
    this.#confetti.update();
    this.#ribbon.update(time);
    this.#marks.update(dt, time, this.#guide());
    const { player } = this.#sources;
    const { pedals, rides } = this.pastime;
    const { x, y, z } = this.#guidance.at.lerpVectors(
      player.previousPosition,
      player.position,
      alpha,
    );
    this.#wind.update(...([dt, rides && pedals.tucked, x, y, z, player.facing, time] as const));
  }

  cull(alpha: number, _time: number, camera: Camera): void {
    const { state, time, honoured } = this.pastime;
    const phase = state?.phase;
    this.#riders.update(alpha, camera, {
      ...{ time, honoured },
      named: phase === 'ready' || phase === 'race' || phase === 'podium',
    });
    this.#crowd.update(alpha, camera);
    const near = this.#middle.distanceTo(camera.position) < SIGHT;
    this.#ground.object.visible = near;
    const up = near && this.#up > 0;
    this.#podium.object.visible = up;
    this.#drum.object.visible = up;
    if (near) this.#ground.update();
    if (up) {
      const grown = this.#up + Math.sin(this.#up * Math.PI) * 0.14;
      this.#podium.object.scale.setScalar(grown);
      this.#drum.object.scale.setScalar(grown);
      this.#drum.update(this.#beaten);
    }
    this.#treats.object.visible = up;
    if (up) this.#treats.update(this.#whoIsHonoured(), honoured, this.#riders.crew);
    this.#shine(alpha, near);
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { state, time, pedals, manner, field, board } = this.pastime;
    const me = board?.roster.find((one) => one.me);
    info['bikes.phase'] = state?.phase ?? '';
    info['bikes.course'] = state?.course ?? '';
    info['bikes.time'] = Math.round(time * 100) / 100;
    info['bikes.role'] = me?.role ?? '';
    info['bikes.place'] = board?.bikes?.place ?? 0;
    info['bikes.gone'] = Math.round(pedals.track.gone * 10) / 10;
    info['bikes.gate'] = pedals.track.gates;
    info['bikes.steers'] = pedals.steers;
    info['bikes.breath'] = Math.round(pedals.breath.left * 100) / 100;
    info['bikes.tucked'] = pedals.tucked;
    info['bikes.risen'] = Math.round(manner.risen * 100) / 100;
    info['bikes.riders'] = field.riders.map(({ mood }) => mood).join(' ');
    info['bikes.crowd'] = this.#people.atLine.map(({ mood }) => mood).join(' ');
    info['bikes.fans'] = this.#people.fans.filter(({ mood }) => mood !== 'gone').length;
  }

  dispose(): void {
    this.#riders.dispose();
    this.#crowd.dispose();
    this.#ground.dispose();
    this.#podium.dispose();
    this.#lamps.dispose();
    this.#tones.dispose();
  }

  get #isAbout(): boolean {
    const { position } = this.#sources.player;
    return (
      this.pastime.active ||
      Math.hypot(position.x - this.#middle.x, position.z - this.#middle.z) < ABOUT
    );
  }

  /** Who is on the road just now, for heads to turn after. */
  #look(): void {
    const { field, rides, state } = this.pastime;
    const { player, fellows } = this.#sources;
    const seen = this.#attractions;
    seen.length = 0;
    if (state?.phase !== 'race') return;
    for (const { mood, body } of field.riders) if (mood === 'races') seen.push(body);
    if (rides) {
      const self = this.#self;
      [self.x, self.z] = [player.position.x, player.position.z];
      self.speed = player.horizontalSpeed;
      seen.push(self);
    }
    // Nobody tells how fast the others are, but they do not stand still in a race.
    for (const { seat, feet } of fellows())
      if (this.pastime.playerOf(seat)?.role === 'rides') seen.push({ ...spotOf(feet), speed: 5 });
  }

  /** Which of the stands along the course is the next one for the player. */
  #nextStand(id: CourseId): number {
    const { pedals, rides } = this.pastime;
    if (!rides) return 0;
    const { lap } = courseOf(id);
    const gone = ((pedals.track.gone % lap) + lap) % lap;
    const next = this.#sources.place.roadside[id].findIndex((stand) => stand.gone > gone - 14);
    return Math.max(next, 0);
  }

  /** The ribbon, for the first; and flag, drum and paper for everybody who comes in. */
  #finish(dt: number): void {
    const { state, front, pedals, field, rides } = this.pastime;
    this.#ribbon.step(dt);
    this.#finishing = false;
    if (!state || state.phase === 'ready') this.#ribbon.clear();
    if (state?.phase !== 'race') return;
    const { length } = courseOf(state.course);
    if (front > length - NEARLY.ribbon && front < length) this.#ribbon.raise();
    const comesIn = (gone: number): boolean => gone > length - NEARLY.greeted && gone < length + 5;
    this.#finishing =
      (rides && comesIn(pedals.track.gone)) ||
      field.riders.some(({ mood, gone }) => mood === 'races' && comesIn(gone));
    if (front < length || !this.#ribbon.stands) return;
    const { player } = this.#sources;
    const first = field.riders.find(({ mood, gone }) => mood === 'races' && gone >= length);
    const z = rides && pedals.track.gone >= length ? player.position.z : (first?.body.z ?? 6);
    this.#ribbon.tear(z);
    const { x, y } = this.#middle;
    this.#confetti.burst(x + 0.4, y + 2.5, z - 0.9, 34);
    this.#confetti.burst(x + 0.4, y + 2.5, z + 0.9, 34);
  }

  /** Dry earth flies from under whoever is fast, and people by the road wave. */
  #raiseDust(dt: number): void {
    this.#sinceDust += dt;
    this.#sinceCheer += dt;
    const { rides, time, manner } = this.pastime;
    if (time < 0) return;
    if (rides && this.#sinceCheer > BIKE_CONFIG.cheers.every) {
      this.#sinceCheer = 0;
      this.#sources.onRacedBy(this.#sources.player.position);
    }
    if (this.#sinceDust < DUST.every || this.#sources.wet() > 0.2) return;
    this.#sinceDust = 0;
    for (const { mood, body, y, risen } of this.pastime.field.riders)
      if (mood === 'races' && body.speed > DUST.from)
        this.#puff(body.x, y, body.z, body.facing, risen > 0.5 ? 2 : 1);
    const { position, facing, horizontalSpeed } = this.#sources.player;
    if (rides && horizontalSpeed > DUST.from)
      this.#puff(position.x, position.y, position.z, facing, manner.risen > 0.5 ? 2 : 1);
  }

  #puff(x: number, y: number, z: number, yaw: number, count: number): void {
    const [behindX, behindZ] = [Math.sin(yaw) * 0.42, Math.cos(yaw) * 0.42];
    this.#dust.burst(x + behindX, y + 0.02, z + behindZ, count, DUST.size);
  }

  #guide(): Guidance {
    const { state, nextGate, pedals } = this.pastime;
    const { player } = this.#sources;
    const guidance = this.#guidance;
    guidance.course = state?.course ?? null;
    const count = state ? courseOf(state.course).gates.length : 1;
    guidance.next = nextGate === null || this.pastime.time < 0 ? null : nextGate % count;
    guidance.at.copy(player.position);
    guidance.yaw = player.facing;
    guidance.lost = pedals.track.off > 0.6;
    return guidance;
  }

  /** Everybody with a place, the winner first; those of the village by their number in the crew. */
  #whoIsHonoured(): readonly Guest[] {
    const { state, field } = this.pastime;
    const guests = this.#guests;
    guests.length = 0;
    if (state?.phase !== 'podium') return guests;
    const { place, animator, seat } = this.#sources;
    const self = seat() ?? 0;
    for (const player of state.players) {
      if (player.place === null || player.role !== 'home') continue;
      const rider = field.riders.findIndex(({ who }) => who === player.who);
      if (rider >= 0 && field.riders[rider]?.mood !== 'stands') continue;
      const stand = standOf(place, player.place);
      guests.push({
        ...{ x: stand.x, y: this.#floorAt(stand.x, stand.z) + stand.y, z: stand.z, yaw: stand.yaw },
        ...{ place: player.place, rider, pose: player.who === self ? animator.pose : null },
      });
    }
    return guests;
  }

  /** At night everybody has a lamp on their handlebar, and so have the gates and the arch. */
  #shine(alpha: number, near: boolean): void {
    const lamps = this.#lamps;
    const { state, field, rides, nextGate } = this.pastime;
    const lit = lamps.begin(state || near ? this.#sources.dusk() : 0);
    if (!lit) return;
    const { arch } = this.#sources.place;
    if (near)
      for (const z of [arch.north + 0.45, arch.south - 0.45])
        lamps.put(arch.x + 0.1, this.#middle.y + LAMPS.arch, z, 0, 0, this.#middle.y, 2.6);
    for (const { mood, body, y } of field.riders) {
      if (mood === 'gone' || mood === 'walks' || mood === 'stands') continue;
      const x = body.previousX + (body.x - body.previousX) * alpha;
      const z = body.previousZ + (body.z - body.previousZ) * alpha;
      this.#lamp(x, y, z, body.facing);
    }
    const { player, fellows } = this.#sources;
    if (rides) {
      const { x, y, z } = this.#guidance.at;
      this.#lamp(x, y, z, player.facing);
    }
    for (const { seat, feet, yaw } of fellows())
      if (this.pastime.playerOf(seat)?.role === 'rides')
        this.#lamp(feet.x, this.#floorAt(feet.x, feet.z), feet.z, yaw);
    const gates = this.#marks.shown?.gates ?? [];
    const first = nextGate ?? 0;
    // The next few are lit: farther than that nobody sees them, and nobody pays for them.
    for (let index = 0; index < Math.min(gates.length - 1, 4); index += 1) {
      const gate = gates[(first + index) % gates.length];
      if (!gate || gate === gates.at(-1)) continue;
      for (const { x, y, z } of gate.flags) lamps.put(x, y + LAMPS.flag, z, 0, 0, y, 1.5);
    }
    lamps.end();
  }

  #lamp(x: number, y: number, z: number, yaw: number): void {
    const [ahead, side] = [-Math.sin(yaw) * LAMPS.ahead, -Math.cos(yaw) * LAMPS.ahead];
    this.#lamps.put(x + ahead, y + LAMPS.bar, z + side, yaw, LAMPS.throws, y, 1.1);
  }
}

const spotOf = ({ x, z }: Spot): Spot => ({ x, z });
