import { describe, expect, it } from 'vitest';
import { FIGURE_LOOKS } from '../../src/data/figureLooks';
import { HOST_LOOKS } from '../../src/data/hostLooks';
import { CHATS, GREETINGS, HOST_IDS, isFatherHome, type HostId } from '../../src/data/visit';
import type { PastimeEvent } from '../../src/game/pastimes/Pastime';
import { Visiting, type Host } from '../../src/game/pastimes/Visiting';
import { Obstacle } from '../../src/game/physics/Obstacle';
import { HostFamily } from '../../src/game/systems/HostFamily';
import { Hush } from '../../src/game/systems/Hush';
import { Residence } from '../../src/game/systems/Residence';
import { houseOf, livesApart } from '../../src/game/systems/tenancy';
import type { Homestead, Tenant } from '../../src/game/world/Homestead';
import { HOME_PLANS } from '../../src/game/world/neighborhood/homePlans';
import { OpenHouse } from '../../src/game/world/OpenHouse';
import { stringsOf } from '../../src/ui/strings';
import { Child, DT } from './trading';

/** The houses as they are laid out, without a wall of them built. */
const homesteads = (): Homestead[] =>
  HOME_PLANS.map((plan) => {
    let tenant: Tenant = 'nobody';
    return {
      ...plan,
      house: Object.create(OpenHouse.prototype) as OpenHouse,
      body: new Obstacle({ kind: 'cylinder', x: 0, z: 0, radius: 0.3, minY: 0, maxY: 1.7 }, false),
      get tenant() {
        return tenant;
      },
      settle: (next) => {
        tenant = next;
      },
    };
  });

describe('who lives where', () => {
  it('goes by the place in the room, as long as there are houses', () => {
    const houses = HOME_PLANS.length;
    expect(houses).toBeGreaterThanOrEqual(8);
    const taken = Array.from({ length: houses }, (_, seat) => houseOf(seat, houses));
    expect(new Set(taken).size).toBe(houses);
    expect([houseOf(null, houses), houseOf(houses, houses), houseOf(15, houses)]).toEqual([
      0, 0, 0,
    ]);
    expect([null, 0, houses - 1, houses].map((seat) => livesApart(seat, houses))).toEqual([
      true,
      false,
      false,
      true,
    ]);
  });

  it('is told by the same things all the time, whichever house it is', () => {
    const residence = Residence.in(homesteads());
    if (!residence) throw new Error('No houses');
    const { places, meal } = residence;
    const [bed, beds, stools] = [places.bed, places.garden.beds, meal.stools];
    for (const [index, plan] of [...HOME_PLANS.entries()].reverse()) {
      expect(residence.moveTo(index)).toBe(index !== 0 || HOME_PLANS.length > 1);
      expect([residence.index, residence.homestead.id]).toEqual([index, plan.id]);
      expect(residence.places).toEqual(plan.places);
      expect(residence.meal).toEqual(plan.meal);
    }
    expect(residence.places).toBe(places);
    expect([places.bed, places.garden.beds, meal.stools]).toEqual([bed, beds, stools]);
    expect(places.bed).toBe(bed);
    expect(residence.moveTo(0)).toBe(false);
    expect(residence.moveTo(99)).toBe(false);
    // And nothing of the plan itself has been written over.
    expect(HOME_PLANS[1]?.places.bed.x).not.toBeCloseTo(places.bed.x);
  });
});

describe('the parents of a friend', () => {
  it('look like nobody else’s, and least of all like the player’s own', () => {
    expect(HOST_LOOKS).toHaveLength(HOME_PLANS.length);
    for (const who of ['mother', 'father'] as const) {
      const looks = [...HOST_LOOKS.map((pair) => pair[who]), FIGURE_LOOKS[who]].map((look) =>
        JSON.stringify(look),
      );
      expect(new Set(looks).size).toBe(HOME_PLANS.length + 1);
    }
  });

  it('go by the hour like the player’s own', () => {
    const home = [30, 120, 300, 480, 620, 900].map(isFatherHome);
    expect(home).toEqual([true, false, true, false, true, true]);
    const [, homestead] = homesteads();
    if (!homestead) throw new Error('No house');
    const hush = new Hush();
    const family = new HostFamily(homestead, hush);
    const far = { x: 500, y: 0, z: 500 };
    const at = (time: number, asleep = false): (string | boolean)[] => {
      hush.asleep = asleep;
      const hour = { time } as Parameters<HostFamily['step']>[1]['hour'];
      family.step(DT, { guest: far, inside: false, eats: false, hour }, () => undefined);
      return [family.isUp(family.mother), family.isUp(family.father)];
    };
    expect(at(300)).toEqual([true, true]);
    expect(homestead.body.stands).toBe(homestead.family.mother.solid);
    expect(at(450)).toEqual([true, false]);
    expect(at(620)).toEqual([true, true]);
    expect(at(900, true)).toEqual([false, false]);
    expect(homestead.body.stands).toBe(false);
    expect([family.mother.asleep, family.father.asleep]).toEqual([true, true]);
    // Each in a bed of their own house, and not on top of one another.
    const [her, him] = [family.mother.placement, family.father.placement];
    expect(Math.hypot(her.x - him.x, her.z - him.z)).toBeGreaterThan(0.4);
    const { room } = homestead.places;
    for (const { x, z } of [her, him])
      expect(x > room.minX && x < room.maxX && z > room.minZ && z < room.maxZ).toBe(true);
    at(30);
    family.leave();
    expect(homestead.body.stands).toBe(false);
  });

  it('are greeted by a guest, and answer', () => {
    const events: PastimeEvent[] = [];
    const answered: HostId[] = [];
    const hosts: Host[] = HOST_IDS.map((id, index) => ({
      ...{ id, child: 'Na', spot: { x: index * 3, z: 0 } },
      answer: () => answered.push(id),
    }));
    const visiting = new Visiting(
      () => hosts,
      (event) => events.push(event),
    );
    const child = new Child();
    child.goTo({ x: 0, z: 1 });
    expect(visiting.distanceFrom(child.position, true)).toBe(Infinity);
    expect(visiting.distanceFrom(child.position, false)).toBeCloseTo(1);
    expect([visiting.target, visiting.subject, visiting.attended]).toEqual([
      'host-mother',
      'Na',
      true,
    ]);
    visiting.interact(child);
    expect([answered, events, visiting.attended]).toEqual([['host-mother'], ['greet'], false]);
    child.goTo({ x: 3, z: 1 });
    visiting.distanceFrom(child.position, false);
    visiting.interact(child);
    expect(answered).toEqual(['host-mother', 'host-father']);
    // Out of the house, and in again another time.
    hosts.length = 0;
    visiting.update();
    expect(visiting.distanceFrom(child.position, false)).toBe(Infinity);
  });
});

describe('what the parents of a friend say', () => {
  const said = [
    ...GREETINGS,
    ...CHATS['host-mother'],
    ...CHATS['host-father'],
    ...(['visit-dinner', 'visit-asleep', 'visit-table'] as const),
  ];

  it('is never said to a child of their own', () => {
    const { lines, who } = stringsOf('vi').life;
    for (const id of HOST_IDS) {
      expect([who[id].me, who[id].you]).toEqual(['bác', 'cháu']);
      expect(who[id].name).toContain('{child}');
    }
    for (const line of said) {
      // "Con" is what one's own parents say; to whoever is a guest they are bác, and speak of mạ.
      expect(lines[line], line).not.toMatch(/(^|[\s“"])(con|mẹ)([\s,.!?…]|$)/iu);
      expect(lines[line].length, line).toBeLessThan(95);
    }
    const english = stringsOf('en').life.lines;
    for (const line of said)
      expect(english[line], line).not.toMatch(/\b(son|dear child|my child)\b/i);
  });

  it('sends whoever is hungry home, where their own mother waits', () => {
    const { lines } = stringsOf('vi').life;
    for (const line of ['visit-dinner', 'visit-table'] as const)
      expect(lines[line]).toMatch(/[Mm]ạ \{you\}.*bên nhà/u);
  });
});
