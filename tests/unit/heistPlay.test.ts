// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { FIRST_HELPER, HEIST_RULES, type HeistRequest } from '../../shared/sandalHeist';
import { YARD_DOGS } from '../../src/data/dogs';
import { HEIST_CONFIG as CONFIG, HEIST_KIDS } from '../../src/data/heist';
import { createOwnHeist } from '../../src/game/pastimes/heist/HeistTable';
import { isInHole, isWithin } from '../../src/game/pastimes/heist/PostKeeper';
import { HEIST_PLACE as place } from '../../src/game/world/countryside/dogYardLayout';
import {
  heistField,
  lureWell,
  playRound,
  sneakWell,
  STEP,
  watchWell,
  type Field,
} from './heistField';

const [LI, ROM] = HEIST_KIDS.map(({ name }) => name);
const { hole, lure, lookout, basket, heap } = place;
const HEAP = heap[5] ?? hole.inside;

/** A round that has just begun, with the player where they are to be. */
function begun(where = place.meeting, seed = 1) {
  const field = heistField({ seed });
  field.begin();
  field.player.position.set(where.x, 0, where.z);
  field.until('it begins', () => field.phase === 'heist', HEIST_RULES.ready + 1);
  return field;
}

const tell = (field: Field, line: string, limit = 20): void => {
  field.until(line, () => field.heist.line === line, limit);
};
const count = (field: Field, event: string): number =>
  field.heard.filter((one) => one === event).length;

describe('lấy lại dép, for somebody alone', () => {
  it('is called where the children stand, begins at once, and can be left until then', () => {
    const field = heistField();
    const { heist, player, pack, step } = field;
    step();
    expect([heist.action, heist.line, heist.active, heist.other]).toEqual([
      ...['callHeist', 'called', false, null],
    ]);
    expect(heist.distanceFrom(player.position, false)).toBeLessThan(CONFIG.join);
    // Nobody crawls through a hedge with a bicycle, or from the other end of the path.
    expect(heist.distanceFrom(player.position, true)).toBe(Infinity);
    expect(heist.distanceFrom({ x: 20, y: 0, z: -40 }, false)).toBe(Infinity);
    expect(heist.scene).toBeNull();

    field.begin();
    expect([heist.active, heist.line, heist.other, heist.post]).toEqual([
      ...[true, 'ready', null, 'sneaks'],
    ]);
    // The dogs know which round it is while everybody goes to their post, and take their nap.
    expect(heist.scene).toMatchObject({ round: 1, time: 0, plays: true, appetite: 0 });
    // By the wrong button nobody leaves in the middle of it.
    heist.interactOther();
    expect(heist.active).toBe(true);

    field.until('it begins', () => field.phase === 'heist', 8);
    expect(count(field, 'begin')).toBe(1);
    field.run(5);
    expect(heist.scene?.time).toBeGreaterThan(4.5);
    field.until('time runs out', () => field.phase === 'gather', HEIST_RULES.heist + 1);
    expect([heist.line, heist.action, heist.other]).toEqual(['timeUp', 'againHeist', 'leaveHeist']);
    expect([count(field, 'lost'), count(field, 'done')]).toEqual([1, 1]);
    heist.interactOther();
    step();
    expect([heist.active, heist.state, pack.treats]).toEqual([false, null, []]);
  });

  it('has another round for whoever wants one', () => {
    const field = heistField();
    playRound(field, () => undefined);
    field.press();
    field.until('the next one', () => field.phase === 'ready', 2);
    expect(field.heist.scene?.round).toBe(2);
  });

  it('knows by where somebody stands what they are at, and says so only when it changes', () => {
    const asked: HeistRequest[] = [];
    const table = createOwnHeist();
    const room = {
      get heist() {
        return table.state;
      },
      askHeist: (request: HeistRequest) => {
        asked.push(request);
        table.ask(request);
      },
    };
    const field = heistField({ room, seat: () => 0 });
    const { heist, player } = field;
    const step = (steps = 1): void => {
      for (let time = 0; time < steps; time += 1) {
        table.step(STEP);
        field.step();
      }
    };
    step();
    heist.interact(player);
    heist.interact(player);
    step(30);
    expect(heist.state?.phase).toBe('ready');
    const posts = (): number[] =>
      asked.filter(({ act, by }) => act === 'post' && by === 0).map(({ what }) => what);
    player.position.set(lure.x + CONFIG.lure - 0.1, 0, lure.z);
    step(10);
    expect([heist.post, posts()]).toEqual(['lures', [1]]);
    // Half a step back they are still at the gate; a whole one, and they have left it.
    player.position.x = lure.x + CONFIG.lure + CONFIG.edge - 0.1;
    step(10);
    expect([heist.post, posts()]).toEqual(['lures', [1]]);
    player.position.x += 0.3;
    step(10);
    expect([heist.post, posts()]).toEqual(['sneaks', [1, 0]]);
    player.position.set(lookout.x, 0, lookout.z);
    step(10);
    expect([heist.post, posts()]).toEqual(['watches', [1, 0, 2]]);
  });

  it('waves the fish at the gate: the dogs come for it, and one wave too many is one too many', () => {
    const field = begun(lure);
    const { heist, pack } = field;
    field.step();
    expect([heist.post, heist.action, heist.line]).toEqual(['lures', 'dangleFish', 'lure']);
    field.press();
    field.press();
    expect([heist.state?.waves.count, count(field, 'dangle')]).toEqual([1, 1]);
    expect(heist.gauge).toBeCloseTo(HEIST_RULES.fish.wave, 1);
    const wave = (): void => {
      field.run(HEIST_RULES.fish.rest + STEP);
      field.press();
    };
    while (heist.appetite < CONFIG.wants.khoang) wave();
    tell(field, 'lured');
    expect(heist.scene).toMatchObject({ lurer: { x: lure.x, z: lure.z } });
    while (heist.appetite + HEIST_RULES.fish.wave < 1) wave();
    expect(heist.line).toBe('tooMuch');
    wave();
    field.step();
    // It is the player whom they are after, and nobody else.
    expect([heist.line, pack.bolts.length, heist.hunted]).toEqual(['bolted', 1, true]);
    expect(pack.bolts[0]).toMatchObject({ x: lure.x, z: lure.z });
    expect([heist.action, heist.appetite]).toEqual([null, 0]);
    // A chase is no reason to stop.
    field.run(3);
    expect([heist.active, pack.bolts.length]).toEqual([true, 1]);
  });

  it('whistles from the bricks, once in a breath, and sees what each of the dogs is up to', () => {
    const field = begun(lookout);
    const { heist, pack } = field;
    field.step();
    expect([heist.post, heist.action, heist.line]).toEqual(['watches', 'whistleOut', 'watch']);
    pack.told.set('khoang', 'listens');
    field.step();
    expect([heist.line, heist.subject]).toEqual(['warn', 'Khoang']);
    expect(heist.board?.heist?.minds).toHaveLength(YARD_DOGS.length);
    expect(heist.board?.heist?.minds).toContainEqual(expect.objectContaining({ mind: 'listens' }));
    field.press();
    field.step();
    expect([heist.line, heist.action, count(field, 'whistleOut')]).toEqual(['whistled', null, 1]);
    expect(pack.whistles).toEqual([{ x: lookout.x, z: lookout.z }]);
    field.press();
    expect(heist.state?.whistles.count).toBe(1);
    expect(heist.board?.heist?.breath).toBeGreaterThan(0.8);
    field.run(HEIST_RULES.whistle);
    expect([heist.action, pack.whistles.length]).toEqual(['whistleOut', 1]);
  });

  it('takes the nearest pair that still lies there, two at the most, and drops them by itself', () => {
    const field = begun(HEAP);
    const { heist, player, pack } = field;
    for (const dog of YARD_DOGS) pack.told.set(dog, 'asleep');
    pack.doubt = 0;
    field.step();
    expect([heist.line, heist.action, heist.stroll]).toEqual([
      ...['inYard', 'takeSandals', CONFIG.creep],
    ]);
    expect([heist.mark, heist.haste]).toEqual([heap[5], null]);
    field.press();
    expect([heist.load, count(field, 'snatch'), pack.rustles]).toEqual([1, 1, 1]);
    field.run(HEIST_RULES.take + STEP);
    expect(heist.mark).not.toBeNull();
    expect(heist.mark).not.toBe(heap[5]);
    expect(heist.haste).toBe(CONFIG.run - CONFIG.load);
    field.press();
    field.run(1.5);
    expect([heist.load, heist.line, heist.action, heist.mark]).toEqual([
      ...[2, 'handsFull', null, null],
    ]);
    expect(heist.haste).toBeCloseTo(CONFIG.run - 2 * CONFIG.load, 5);
    // On all fours through the hole, however much of a hurry they are in.
    player.position.set(hole.inside.x, 0, place.yard.minZ);
    field.step();
    expect([heist.stroll, heist.haste]).toEqual([CONFIG.crawl, CONFIG.crawl]);
    player.position.set(basket.x, 0, basket.z);
    field.step();
    expect([heist.load, field.basket, heist.line, heist.stroll]).toEqual([0, 2, 'dropped', null]);
    expect([count(field, 'unload'), heist.count, heist.total]).toEqual([
      ...[1, 2, HEIST_RULES.goal.first],
    ]);
  });

  it('tells how sure the dogs are of whoever sneaks, and lets them run once they are', () => {
    const field = begun(HEAP);
    const { heist, pack } = field;
    for (const dog of YARD_DOGS) pack.told.set(dog, 'asleep');
    field.press();
    field.run(1);
    pack.doubt = CONFIG.noticed.listens + 0.1;
    expect([heist.line, heist.gauge]).toEqual(['listening', pack.doubt]);
    pack.doubt = CONFIG.noticed.sure + 0.1;
    expect(heist.line).toBe('suspect');
    pack.told.clear();
    pack.hunt = 4;
    pack.onAlarm('player', 'Cộc');
    field.step();
    expect([heist.line, heist.subject]).toEqual(['chased', expect.any(String)]);
    // Nobody goes on tiptoe now, nor slowly for what they have in their arms.
    expect([heist.stroll, heist.haste, heist.action]).toEqual([null, null, null]);
    expect([heist.state?.alarms, count(field, 'alarm')]).toEqual([{ count: 1, by: 0 }, 1]);
    expect(heist.load).toBe(1);
    pack.onBite();
    field.step();
    expect([heist.load, heist.line, heist.active]).toEqual([0, 'bitten', true]);
    expect(heist.state?.bites).toEqual({ count: 1, by: 0 });
    pack.hunt = 0;
    field.run(CONFIG.note + STEP);
    expect(heist.line).not.toBe('bitten');
    expect(heist.stroll).toBe(CONFIG.creep);
  });

  it('calls whoever strays back, and goes on without them after a while', () => {
    const field = begun();
    const { heist, player } = field;
    const { ground } = place;
    player.position.set(
      ground.maxX + CONFIG.outside.room + 2,
      0,
      0.5 * (ground.minZ + ground.maxZ),
    );
    field.run(3);
    expect(heist.line).toBe('comeBack');
    field.run(CONFIG.outside.time);
    expect([heist.active, heist.state]).toEqual([false, null]);
  });

  it('is over when it gets dark or a storm comes up, and everybody goes home', () => {
    const field = begun();
    const { heist, pack, sky } = field;
    sky.open = false;
    field.step();
    expect([heist.active, heist.state, heist.scene]).toEqual([false, null, null]);
    expect(heist.distanceFrom(field.player.position, false)).toBe(Infinity);
    sky.seen = false;
    field.until('nobody is there', () => heist.deserted, 60);
    expect(heist.crew.thieves).toHaveLength(0);
    sky.open = true;
    field.until('they are back', () => !heist.deserted, 60);
    expect(pack.whistles).toHaveLength(0);
  });
});

describe('a whole round', () => {
  it.each([
    ['at the gate', lureWell, 'lures'],
    ['on the bricks', watchWell, 'watches'],
    ['in the yard', sneakWell, 'sneaks'],
  ] as const)('can be won %s', (_, each, post) => {
    const endings = [1, 2, 3, 4, 5, 6].map((seed) => {
      const field = heistField({ seed });
      const { heist, pack } = field;
      const ending = playRound(field, (one) => {
        each(one);
        if (field.phase === 'heist' && field.arrived && post !== 'sneaks')
          expect(heist.post).toBe(post);
      });
      if (ending !== 'full') return ending;
      expect([heist.line, count(field, 'won'), count(field, 'done')]).toEqual(['full', 1, 1]);
      // Then the fish is theirs, once; and everybody has two shoes on.
      expect(pack.treats).toHaveLength(1);
      expect(isWithin(place.yard, pack.treats[0] ?? place.meeting)).toBe(true);
      field.run(4);
      expect(heist.crew.victims.every(({ shod }) => shod)).toBe(true);
      expect(pack.treats).toHaveLength(1);
      return ending;
    });
    expect(endings.filter((ending) => ending === 'full').length).toBeGreaterThanOrEqual(4);
  });

  it('is lost by whoever only stands about', () => {
    for (const seed of [1, 2, 3]) {
      const field = heistField({ seed });
      expect(playRound(field, () => undefined)).toBe('time-up');
      expect(field.basket).toBe(0);
      expect([field.heist.line, field.pack.treats]).toEqual(['timeUp', []]);
      // Ông Cửu has come home by then, and nobody goes without their sandals.
      field.step();
      expect(field.heist.crew.victims.every(({ shod }) => shod)).toBe(true);
    }
  });

  it('has nobody go in while nobody waves the fish', () => {
    const field = begun(lure);
    field.run(60);
    expect([field.heist.post, field.basket]).toEqual(['lures', 0]);
    expect(field.heist.crew.thieves).toHaveLength(0);
  });
});

describe('the children who help', () => {
  it('go to the bricks and to the gate, and each does what has to be done there', () => {
    const field = begun();
    const { heist, pack } = field;
    const [li, rom] = heist.crew.kids;
    field.until('they are there', () => li?.mood === 'watching' && rom?.mood === 'luring', 6);
    field.until('the dogs want it', () => heist.appetite > CONFIG.wants.khoang, 10);
    expect(heist.scene?.lurer).toBe(rom?.body);
    pack.told.set('coc', 'listens');
    field.until('a whistle', () => pack.whistles.length === 1, 4);
    expect([heist.line, heist.subject]).toEqual(['warned', LI]);
    expect(li?.mood).toBe('whistling');
  });

  it('bring sandals by themselves while the player keeps the dogs at the gate', () => {
    const field = begun(lure);
    const { heist } = field;
    let [crept, thieves] = [false, 0];
    field.until(
      'something is in the basket',
      () => {
        lureWell(field);
        const [, rom] = heist.crew.kids;
        crept ||= rom?.mood === 'creeping' && isInHole(place, rom.body);
        thieves = Math.max(thieves, heist.crew.thieves.length);
        expect(heist.scene?.thieves.length).toBe(heist.crew.thieves.length);
        return field.basket > 0;
      },
      60,
    );
    // Not through the hedge, and only the one whose post it is not.
    expect([crept, thieves]).toEqual([true, 1]);
    expect([heist.line, heist.subject]).toEqual(['brought', ROM]);
    const role = (who: number) => heist.state?.players.find((one) => one.who === who);
    expect(role(FIRST_HELPER)?.role).toBe('watches');
    // The player has helped with it.
    expect(role(0)?.points).toBeGreaterThan(0);
  });

  it('give up their post to the player, and take it again when they leave', () => {
    const field = begun();
    const { heist, player } = field;
    const roleOf = (who: number) => heist.state?.players.find((one) => one.who === who)?.role;
    const [li, rom] = [FIRST_HELPER, FIRST_HELPER + 1];
    field.until('at their posts', () => roleOf(li) === 'watches' && roleOf(rom) === 'lures', 8);
    // Whoever only passes by takes nobody's post.
    player.position.set(lure.x, 0, lure.z);
    field.run(CONFIG.kid.yields / 2);
    player.position.set(place.meeting.x, 0, place.meeting.z);
    field.run(1);
    expect(roleOf(rom)).toBe('lures');
    player.position.set(lure.x, 0, lure.z);
    field.run(CONFIG.kid.yields + 0.5);
    expect([roleOf(rom), roleOf(li)]).toEqual(['sneaks', 'watches']);
    player.position.set(place.meeting.x, 0, place.meeting.z);
    field.until('back at the gate', () => roleOf(rom) === 'lures', 30);
  });

  it('run when the dogs are out, lose what they have when nobody whistles, and dare again', () => {
    const field = begun(lure);
    const { heist, pack } = field;
    const [li, rom] = heist.crew.kids;
    const lures = (): void => {
      lureWell(field);
    };
    const inside = (): boolean => {
      lures();
      return heist.crew.thieves.length > 0;
    };
    field.until('somebody goes in', inside, 40);
    pack.onAlarm('thief', 'Vện');
    pack.hunt = 4;
    field.step();
    expect(heist.state?.alarms).toEqual({ count: 1, by: FIRST_HELPER + 1 });
    // The player is told whom they have seen; nobody rings a bell for that.
    expect([count(field, 'alarm'), rom?.flees, rom?.word]).toEqual([0, true, 'run']);
    // Up on the bricks one is safe.
    expect(li?.flees).toBe(false);
    field.until('out of there', () => heist.crew.thieves.length === 0, 6);
    field.until('in there again', inside, 60);
  });

  it('jump for joy, or hold their heads, and stand where they were in the end', () => {
    for (const [ending, mood] of [
      ['full', 'joy'],
      ['time-up', 'slump'],
    ] as const) {
      const field = heistField({ seed: 2 });
      expect(playRound(field, ending === 'full' ? lureWell : () => undefined)).toBe(ending);
      field.step();
      const { kids } = field.heist.crew;
      expect(kids.map((kid) => kid.mood)).toEqual([mood, mood]);
      field.until('back', () => kids.every((kid) => !kid.walks && kid.mood === 'idle'), 20);
      place.kids.forEach((home, index) => {
        expect(kids[index]?.body.awayFrom(home.x, home.z)).toBeLessThan(0.1);
      });
    }
  });

  it('give those who wait their sandals back, one after the other', () => {
    const field = begun(HEAP);
    const { heist, pack, player } = field;
    for (const dog of YARD_DOGS) pack.told.set(dog, 'asleep');
    const shod = (): number => heist.crew.victims.filter((one) => one.shod).length;
    const seen: number[] = [];
    for (let trip = 0; trip < 3; trip += 1) {
      player.position.set(HEAP.x, 0, HEAP.z);
      field.step();
      field.press();
      field.run(HEIST_RULES.take + STEP);
      field.press();
      player.position.set(basket.x, 0, basket.z);
      field.run(3);
      seen.push(shod());
    }
    expect(seen).toEqual([1, 2, 3]);
    expect(field.phase).toBe('gather');
    // Before the next round the dogs have been at it again.
    field.press();
    field.until('the next one', () => field.phase === 'ready', 2);
    field.step();
    expect(shod()).toBe(0);
  });
});
