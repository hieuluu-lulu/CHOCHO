import { Group, type Camera, type Color, type DataTexture, type Vector3 } from 'three';
import { DINNER } from '../../data/appetite';
import type { VillageHour } from '../../data/evening';
import { HOST_LOOKS } from '../../data/hostLooks';
import { CHATS, greetingAt, VISIT_CONFIG as CONFIG, type HostId } from '../../data/visit';
import type { Word, WordLine } from '../../data/words';
import type { Villager } from '../../game/entities/Villager/Villager';
import { VillagersView } from '../../game/entities/Villager/VillagersView';
import type { Spot } from '../../game/navigation/Spot';
import type { FeastSpot } from '../../game/pastimes/Feast';
import { isInside } from '../../game/pastimes/HomePlaces';
import type { Host } from '../../game/pastimes/Visiting';
import type { Point3 } from '../../game/physics/CollisionWorld';
import { HostFamily } from '../../game/systems/HostFamily';
import type { Hush } from '../../game/systems/Hush';
import type { Homestead } from '../../game/world/Homestead';
import { disposeObject3D } from '../../utils/disposeObject3D';
import { TableMate } from '../life/TableMate';

/** The friend whose parents they are, as far as their window tells. */
export interface HostChild {
  readonly name: string;
  readonly asleep: boolean;
  /** Whether they sit somewhere, and where they are. */
  readonly settled: boolean;
  readonly feet: Point3;
}

export interface HostSources {
  readonly homestead: Homestead;
  /** Which of all the houses it is: nobody's parents look like those of somebody else. */
  readonly index: number;
  readonly hush: Hush;
  readonly tones: DataTexture;
  readonly guest: Point3;
  readonly hour: () => VillageHour | null;
  readonly say: (word: Word, seconds: number) => void;
}

/** So near a stool whoever sits there sits on that one. */
const ON_STOOL = 0.55;

/**
 * The parents of a friend, at home, in a scene. They see to their own child, who eats at their
 * table; whoever else comes in is a guest, and is greeted as that.
 */
export class HostStage {
  readonly object = new Group();
  /** Those of them who are up while the player is in the house, to be spoken to. */
  readonly hosts: Host[] = [];
  readonly family: HostFamily;
  readonly #sources: HostSources;
  readonly #view: VillagersView;
  readonly #mate: TableMate;
  readonly #her: Host;
  readonly #him: Host;
  #child: HostChild | null = null;
  /** Whether the player is in the house, and for how long; and what has been said this time. */
  #inside = false;
  #stayed = 0;
  readonly #said = new Set<WordLine>();
  #chats = 0;
  /** So long ago the last word was said. */
  #since = Infinity;

  constructor(sources: HostSources) {
    this.#sources = sources;
    const { homestead, index, hush, tones } = sources;
    const { family, meal, places, id } = homestead;
    this.family = new HostFamily(homestead, hush);
    const looks = HOST_LOOKS[index % HOST_LOOKS.length];
    this.#view = new VillagersView(this.family.villagers, tones, (speaker) =>
      speaker === 'mother' ? looks?.mother : looks?.father,
    );
    this.#mate = new TableMate({
      post: family.mother,
      floor: places.floor,
      seats: meal.seats,
      dishes: DINNER.dishes,
      scale: looks?.mother.scale ?? 1.2,
    });
    this.object.name = `hosts-${id}`;
    this.object.add(this.#view.object, this.#mate.object);
    this.#her = this.#hostOf('host-mother', this.family.mother);
    this.#him = this.#hostOf('host-father', this.family.father);
  }

  /** Whoever of them lies in bed, for whoever hears them breathe. */
  get sleepers(): readonly Villager[] {
    return this.family.villagers;
  }

  /** One step of their day; `child` is the friend who lives here. */
  step(dt: number, child: HostChild, clap: number): void {
    const { homestead, guest, hush, hour } = this.#sources;
    const { family } = this;
    this.#child = child;
    const inside = isInside(homestead.places, guest);
    const table = this.#stoolOf(child);
    const eats = this.#mate.away;
    family.step(dt, { guest, inside, eats, hour: hour() }, ({ placement }) => {
      this.#view.greet(placement.id);
    });
    const free = family.isUp(family.mother) && !hush.asleep;
    this.#mate.step(dt, table, free, false);
    this.#view.step(dt, clap);
    this.hosts.length = 0;
    if (inside && family.isUp(family.mother) && !eats) this.hosts.push(this.#her);
    if (inside && family.isUp(family.father)) this.hosts.push(this.#him);
    this.#receive(dt, inside, table !== null);
  }

  interpolate(alpha: number): void {
    const { homestead, guest } = this.#sources;
    const { yard } = homestead.places;
    // Through the door nobody makes them out from farther away than that.
    this.object.visible = Math.hypot(guest.x - yard.x, guest.z - yard.z) < CONFIG.unseen;
    if (!this.object.visible) return;
    this.#view.interpolate(alpha);
    this.#mate.update(alpha);
    this.#view.send('mother', this.#mate.errand);
  }

  /** Lights them by the lamp of their house. */
  shine(lightAt: (spot: Vector3) => Color): void {
    if (this.object.visible) this.#view.shine(lightAt);
  }

  cull(camera: Camera): void {
    if (this.object.visible) this.#view.cull(camera);
  }

  setOutlineDistance(distance: number): void {
    this.#view.setOutlineDistance(distance);
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { mother, father } = this.family;
    const { id } = this.#sources.homestead;
    info[`${id}.mother`] = this.#mate.away ? 'table' : mother.asleep ? 'bed' : 'post';
    info[`${id}.father`] = father.asleep ? 'bed' : father.indoors ? 'out' : 'post';
  }

  /** Somebody else lives here from now on, or nobody. */
  dispose(): void {
    this.family.leave();
    this.#view.dispose();
    disposeObject3D(this.object);
    this.object.removeFromParent();
  }

  #hostOf(id: HostId, villager: Villager): Host {
    const childName = (): string => this.#child?.name ?? '';
    return {
      id,
      get child() {
        return childName();
      },
      get spot() {
        return villager.placement;
      },
      answer: ({ x, z }: Spot) => {
        villager.hail(x, z);
        this.#talk(id);
      },
    };
  }

  /** On which stool of their own table the friend sits; null while they do not. */
  #stoolOf({ settled, feet }: HostChild): FeastSpot | null {
    if (!settled) return null;
    const { stools } = this.#sources.homestead.meal;
    const near = ({ x, z }: Spot): boolean => Math.hypot(feet.x - x, feet.z - z) < ON_STOOL;
    return stools.find(near) ?? null;
  }

  /** Whoever comes in is greeted, and is told once whose dinner that is on the table. */
  #receive(dt: number, inside: boolean, dines: boolean): void {
    const { homestead, guest, hour, hush } = this.#sources;
    const { yard } = homestead.places;
    this.#since += dt;
    this.#inside = inside;
    this.#stayed = inside ? this.#stayed + dt : 0;
    if (!inside) {
      this.#view.speak(null);
      if (Math.hypot(guest.x - yard.x, guest.z - yard.z) > CONFIG.gone) this.#said.clear();
      return;
    }
    if (this.#stayed < CONFIG.notices) return;
    const isUp = this.family.isUp(this.family.mother) && !hush.asleep;
    if (!this.#said.has('visit-night') && !isUp && hush.asleep) {
      this.#said.add('visit-night');
      this.#sources.say({ who: 'self', line: 'visit-night', tone: 'note' }, CONFIG.thinks);
    }
    if (!isUp) return;
    if (!this.#said.has('visit-morning')) {
      // Once a visit, whatever the time of the day is by then.
      this.#said.add('visit-morning');
      const { asleep = false } = this.#child ?? {};
      this.#say('host-mother', dines ? 'visit-dinner' : asleep ? 'visit-asleep' : greeting(hour()));
      return;
    }
    const table = homestead.meal.stools[0]?.table;
    const near = table && Math.hypot(guest.x - table.x, guest.z - table.z) < CONFIG.table;
    if (!near || this.#since < CONFIG.until || this.#said.has('visit-table')) return;
    this.#said.add('visit-table');
    this.#say('host-mother', 'visit-table');
  }

  /** The next thing that one of them has to say to a guest who stays for a chat. */
  #talk(id: HostId): void {
    const lines = CHATS[id];
    const line = lines[this.#chats % lines.length];
    this.#chats += 1;
    if (line && this.#inside) this.#say(id, line);
  }

  #say(who: HostId, line: WordLine): void {
    this.#since = 0;
    const speaker = who === 'host-mother' ? 'mother' : 'father';
    this.#view.speak({ speaker, emotion: 'happy' });
    const child = this.#child?.name;
    this.#sources.say({ who, line, tone: 'kind', ...(child && { child }) }, CONFIG.says);
  }
}

const greeting = (hour: VillageHour | null): WordLine => greetingAt(hour?.time ?? 0);
