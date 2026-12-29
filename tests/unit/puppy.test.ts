import { describe, expect, it } from 'vitest';
import { PUPPY_DOING_COUNT, PUPPY_LOOKS } from '../../shared/village';
import {
  PUPPY_COATS,
  PUPPY_CONFIG,
  PUPPY_DOINGS,
  PUPPY_NAMES,
  PUPPY_STAGES,
  PUPPY_TRICKS,
  puppyCode,
  puppyDogLook,
  puppyFrom,
  puppyName,
  TRICK_DOINGS,
  trickOf,
  type PuppyDoing,
  type PuppyLook,
} from '../../src/data/puppy';
import type { Spot } from '../../src/game/navigation/Spot';
import { Litter } from '../../src/game/pastimes/Litter';
import type { PastimeEvent } from '../../src/game/pastimes/Pastime';
import { PuppyPlay, type FriendsPuppy, type Playmate } from '../../src/game/pastimes/PuppyPlay';
import { SaveStore } from '../../src/game/save/SaveStore';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { Puppy } from '../../src/game/systems/Puppy';
import { createFakeStorage } from './fakeStorage';
import { Child, DT } from './trading';

/** A puppy in a village whose day the test turns over. */
function litter() {
  const clock = { day: 1 };
  let changes = 0;
  const puppy = new Puppy(
    () => clock.day,
    () => (changes += 1),
  );
  /** It is fed on so many days, one after the other; the night after the last one is over too. */
  const raise = (days: number): void => {
    for (let day = 0; day < days; day += 1) {
      puppy.feed();
      clock.day += 1;
    }
  };
  return { clock, puppy, raise, changes: () => changes };
}

describe('what a puppy looks like', () => {
  it('is told as one number, and read back', () => {
    const codes = new Set<number>();
    for (const coat of PUPPY_COATS)
      for (const [stage] of PUPPY_STAGES.entries())
        for (const { id: name } of PUPPY_NAMES) {
          const look: PuppyLook = { coat, stage, name };
          const code = puppyCode(look);
          expect(puppyFrom(code)).toEqual(look);
          codes.add(code);
        }
    // Every look has a number of its own, and with that of no puppy these are all there are.
    expect(codes.size + 1).toBe(PUPPY_LOOKS);
    expect([Math.min(...codes), Math.max(...codes)]).toEqual([1, PUPPY_LOOKS - 1]);
    expect([puppyCode(null), puppyFrom(0)]).toEqual([0, null]);
    for (const code of [-1, 0.5, Number.NaN, Infinity, PUPPY_LOOKS])
      expect(puppyFrom(code)).toBeNull();
    expect(PUPPY_DOING_COUNT).toBe(PUPPY_DOINGS.length);
  });

  it('grows from a big head on short legs into a dog, but not all the way', () => {
    for (const coat of PUPPY_COATS) {
      const looks = PUPPY_STAGES.map((_, stage) => puppyDogLook({ coat, stage }));
      for (const [index, look] of looks.entries()) {
        const next = looks[index + 1];
        if (!next) continue;
        expect(next.scale).toBeGreaterThan(look.scale);
        expect(next.headScale).toBeLessThan(look.headScale);
        expect(next.snout).toBeGreaterThan(look.snout);
      }
      expect(looks[0]?.ears).toBe('floppy');
      expect(looks.at(-1)?.scale).toBeLessThan(0.8);
    }
    const days = PUPPY_STAGES.map((stage) => stage.days);
    expect(days).toEqual([...days].sort((a, b) => a - b));
    // Friends tell theirs apart by the collar.
    const collars = PUPPY_COATS.map((coat) => puppyDogLook({ coat, stage: 0 }).colors.collar);
    expect(new Set(collars).size).toBe(PUPPY_COATS.length);
  });

  it('has tricks for every age, each with a look of its own', () => {
    expect(new Set(PUPPY_TRICKS.map(({ id }) => TRICK_DOINGS[id])).size).toBe(PUPPY_TRICKS.length);
    for (const { id, tries, stage } of PUPPY_TRICKS) {
      expect(PUPPY_STAGES[stage], id).toBeDefined();
      expect(tries, id).toBeGreaterThan(1);
    }
    expect(new Set(PUPPY_NAMES.map(({ name }) => name)).size).toBe(PUPPY_NAMES.length);
  });
});

describe('a puppy of one’s own', () => {
  it('is one for good once it has been taken in', () => {
    const { puppy, changes } = litter();
    expect([puppy.exists, puppy.look, puppy.code, puppy.name, puppy.tricks]).toEqual([
      ...[false, null, 0, ''],
      [],
    ]);
    expect([puppy.hungry, puppy.along, puppy.feed(), puppy.grew]).toEqual([
      ...[false, false, false, false],
    ]);
    expect(puppy.adopt('inky', 'dau')).toBe(true);
    expect([puppy.exists, puppy.name, puppy.stage, puppy.hungry, puppy.along]).toEqual([
      ...[true, 'Đậu', 0, true, true],
    ]);
    expect(puppy.code).toBe(puppyCode({ coat: 'inky', stage: 0, name: 'dau' }));
    expect(puppy.adopt('golden', 'khoai')).toBe(false);
    expect([puppy.name, changes()]).toEqual(['Đậu', 1]);
  });

  it('can be called something else at any time, from the list or not', () => {
    const { puppy, changes } = litter();
    expect(puppy.rename('Bông')).toBe(false);
    puppy.adopt('inky', 'dau');
    expect([puppy.rename('  Bông   Xù '), puppy.name, puppy.ownName]).toEqual([
      ...[true, 'Bông Xù', 'Bông Xù'],
    ]);
    // Friends are told the number of a name on the list, and any other one in words.
    expect(puppy.code).toBe(puppyCode({ coat: 'inky', stage: 0, name: 'dau' }));
    const back = new Puppy(() => 1);
    back.restore(puppy.save());
    expect(back.name).toBe('Bông Xù');
    for (const none of ['', '  ', '\u200B', 'Bông Xù']) expect(puppy.rename(none)).toBe(false);
    expect([puppy.rename('Cốm'), puppy.name, puppy.ownName]).toEqual([true, 'Cốm', '']);
    expect(puppy.look?.name).toBe('com');
    expect(changes()).toBe(3);
  });

  it('grows overnight after a day on which it was fed, and is only hungry otherwise', () => {
    const { clock, puppy, raise } = litter();
    puppy.adopt('golden', 'khoai');
    expect([puppy.feed(), puppy.feed(), puppy.hungry]).toEqual([true, false, false]);
    clock.day = 2;
    expect([puppy.stage, puppy.hungry]).toEqual([0, true]);
    // Today's meal shows tomorrow.
    puppy.feed();
    expect(puppy.stage).toBe(0);
    clock.day = 3;
    expect([puppy.stage, puppy.grew]).toEqual([1, true]);
    puppy.feed();
    expect([puppy.stage, puppy.grew]).toEqual([1, false]);
    // Forgotten for weeks, it is as it was.
    clock.day = 40;
    expect([puppy.stage, puppy.hungry, puppy.grew]).toEqual([1, true, false]);
    raise(20);
    expect(puppy.stage).toBe(PUPPY_STAGES.length - 1);
    expect(puppy.tricks).toEqual(PUPPY_TRICKS.map(({ id }) => id));
  });

  it('learns a trick by and by, on a full stomach, and forgets none', () => {
    const { clock, puppy, raise } = litter();
    puppy.adopt('brown', 'bap');
    expect([puppy.ask('paw'), puppy.practised('paw')]).toEqual(['hungry', 0]);
    puppy.feed();
    expect([puppy.ask('paw'), puppy.ask('paw'), puppy.knows('paw')]).toEqual([
      ...['puzzled', 'puzzled', false],
    ]);
    // It is not yet old enough for that one, whatever it is asked.
    expect([puppy.tricks, puppy.ask('bow'), puppy.practised('bow')]).toEqual([
      ...[['sit', 'paw'], 'hungry', 0],
    ]);
    clock.day = 2;
    expect([puppy.practised('paw'), puppy.ask('paw')]).toEqual([2, 'hungry']);
    puppy.feed();
    expect([puppy.ask('paw'), puppy.knows('paw')]).toEqual(['learned', true]);
    clock.day = 30;
    // Hungry or not: what it knows, it knows.
    expect([puppy.hungry, puppy.ask('paw')]).toEqual([true, 'does']);
    raise(8);
    puppy.feed();
    for (const { id } of PUPPY_TRICKS) {
      const answers = Array.from({ length: trickOf(id).tries + 1 }, () => puppy.ask(id));
      expect(answers.at(-1), id).toBe('does');
      expect(answers.filter((answer) => answer === 'learned').length, id).toBe(
        id === 'paw' ? 0 : 1,
      );
    }
  });

  it('is saved, and read back as far as it makes sense', () => {
    const { puppy, clock, raise } = litter();
    expect(puppy.save()).toBeNull();
    puppy.adopt('patched', 'nep');
    raise(3);
    puppy.feed();
    puppy.ask('sit');
    puppy.send(false);
    const saved = puppy.save();
    expect(saved).toEqual({
      ...{ coatId: 'patched', nameId: 'nep', ownName: '', meals: 4, fedOn: 4 },
      ...{ along: false, practice: { sit: 1 } },
    });
    const back = new Puppy(() => clock.day);
    back.restore(saved);
    expect([back.look, back.hungry, back.along, back.practised('sit')]).toEqual([
      ...[puppy.look, false, false, 1],
    ]);
    back.restore({
      ...{ coatId: 'patched', nameId: 'nep', ownName: '', meals: 4, fedOn: 4, along: true },
      practice: { sit: 99, fetch: 3 },
    });
    expect([back.practised('sit'), back.save()?.practice]).toEqual([
      trickOf('sit').tries,
      { sit: trickOf('sit').tries },
    ]);
    // A coat or a name that there is none of is no puppy.
    for (const strange of [{ coatId: 'blue' }, { nameId: 'rex' }]) {
      back.restore({ ...(saved ?? strange), ...strange } as Parameters<Puppy['restore']>[0]);
      expect([back.exists, back.practised('sit')]).toEqual([false, 0]);
    }
  });

  it('is kept by the save of the game, and counts as having begun to play', () => {
    const { storage } = createFakeStorage();
    const progress = new ProgressSystem({ store: new SaveStore(storage) });
    expect(progress.getSnapshot().started).toBe(false);
    progress.puppy.adopt('golden', 'keo');
    progress.puppy.feed();
    expect(progress.getSnapshot().started).toBe(true);
    const next = new ProgressSystem({ store: new SaveStore(storage) });
    expect([next.puppy.name, next.puppy.hungry]).toEqual(['Kẹo', false]);
    next.clock.restore({ day: 2, time: 0 });
    expect(next.puppy.hungry).toBe(true);
    next.reset();
    expect([next.puppy.exists, next.getSnapshot().started]).toEqual([false, false]);
  });
});

describe('the litter in the yard', () => {
  it('is looked at one by one, and the one that is taken gets a name', () => {
    const { puppy } = litter();
    const events: PastimeEvent[] = [];
    const nest = { x: 0, z: 0 };
    const basket = new Litter(nest, puppy, (event) => events.push(event));
    const child = new Child();
    child.goTo({ x: 5, z: 0 });
    basket.update(DT, child);
    expect([basket.distanceFrom(child.position, false), basket.attended]).toEqual([
      ...[Infinity, false],
    ]);
    child.goTo({ x: 0, z: 1 });
    basket.update(DT, child);
    expect([basket.distanceFrom(child.position, true), basket.attended]).toEqual([Infinity, true]);
    expect([basket.distanceFrom(child.position, false), basket.action, basket.line]).toEqual([
      ...[1, 'seePuppies', 'litter'],
    ]);
    const seen: (string | null)[] = [];
    for (let look = 0; look < PUPPY_COATS.length + 1; look += 1) {
      basket.interact(child);
      seen.push(basket.pup);
      expect([basket.action, basket.other, basket.line]).toEqual([
        ...['nextPuppy', 'takePuppy', basket.pup],
      ]);
    }
    expect(seen).toEqual([...PUPPY_COATS, PUPPY_COATS[0]]);
    // Whoever walks on has taken none.
    child.goTo({ x: 0, z: PUPPY_CONFIG.leave + 0.1 });
    basket.update(DT, child);
    expect([basket.active, puppy.exists]).toEqual([false, false]);

    child.goTo({ x: 0, z: 1 });
    basket.interact(child);
    basket.interact(child);
    basket.interactOther();
    expect([basket.action, basket.other, basket.line]).toEqual(['nextName', 'callPuppy', 'name']);
    const names = PUPPY_NAMES.map(() => {
      const { subject } = basket;
      basket.interact(child);
      return subject;
    });
    expect([...names].sort()).toEqual(PUPPY_NAMES.map(({ name }) => name).sort());
    expect(puppy.exists).toBe(false);
    basket.interactOther();
    expect([puppy.look?.coat, puppy.name, basket.active]).toEqual(['inky', names[0], false]);
    expect(events.at(-1)).toBe('adopt');
    // The basket is its bed from now on.
    basket.update(DT, child);
    expect([basket.distanceFrom(child.position, false), basket.attended]).toEqual([
      ...[Infinity, false],
    ]);
    basket.interact(child);
    expect(basket.active).toBe(false);
  });
});

/** A puppy that does as it is told at once. */
class Mate implements Playmate {
  readonly body = { position: { x: 0, y: 0, z: -1 } };
  busy = false;
  riding = false;
  attends = false;
  readonly done: PuppyDoing[] = [];
  went: { readonly spot: Spot; readonly doing: PuppyDoing } | null = null;

  perform(doing: PuppyDoing): void {
    this.done.push(doing);
  }
  goAndDo(spot: Spot, doing: PuppyDoing): void {
    this.went = { spot, doing };
  }
}

function playing(adopted = true) {
  const village = litter();
  if (adopted) village.puppy.adopt('golden', 'khoai');
  const mate = new Mate();
  const friends: FriendsPuppy[] = [];
  const events: PastimeEvent[] = [];
  const places = { nest: { x: 20, z: 0 }, bowl: { x: 20, z: 1 } };
  const play = new PuppyPlay(
    places,
    village.puppy,
    mate,
    () => friends,
    (event) => events.push(event),
  );
  const child = new Child();
  const stand = (spot: Spot, speed = 0): number => {
    child.goTo(spot);
    child.horizontalSpeed = speed;
    play.update(DT, child);
    return play.distanceFrom(child.position, false);
  };
  /** Thinks of the next thing to do until it is this one. */
  const choose = (line: string): void => {
    play.update(PUPPY_CONFIG.told, child);
    for (let next = 0; next < 12 && play.line !== line; next += 1) play.interact(child);
    expect(play.line).toBe(line);
  };
  return { ...village, mate, friends, events, places, play, child, stand, choose };
}

describe('playing with it', () => {
  it('comes after everything else that is near, and only for whoever stands still', () => {
    const { play, stand, mate, child } = playing();
    expect(stand({ x: 0, z: 0 })).toBeGreaterThan(50);
    expect(stand({ x: 0, z: 0 })).toBeLessThan(Infinity);
    expect([play.action, play.target, play.subject]).toEqual(['playPuppy', 'Khoai', 'Khoai']);
    expect(play.distanceFrom(child.position, true)).toBe(Infinity);
    expect(stand({ x: 0, z: 0 }, 3)).toBe(Infinity);
    expect(stand({ x: 0, z: PUPPY_CONFIG.near })).toBe(Infinity);
    mate.riding = true;
    expect([stand({ x: 0, z: 0 }), play.action]).toEqual([Infinity, null]);
    // And there is nobody to play with before it has been taken in.
    const none = playing(false);
    expect([none.stand({ x: 0, z: 0 }), none.play.action]).toEqual([Infinity, null]);
    expect(none.stand(none.places.bowl)).toBe(Infinity);
    expect(none.play.attended).toBe(false);
  });

  it('pets it, and it is happy', () => {
    const { play, stand, mate, child, events } = playing();
    stand({ x: 0, z: 0 });
    play.interact(child);
    expect([play.active, play.line, play.action, play.other]).toEqual([
      ...[true, 'pet', 'nextTrick', 'doTrick'],
    ]);
    // It is called over, and stays with whoever plays with it.
    expect([mate.attends, mate.went?.doing]).toEqual([true, 'sits']);
    expect(mate.went?.spot.z).toBeCloseTo(-PUPPY_CONFIG.front);
    play.interactOther(child);
    expect([mate.done, play.line, events]).toEqual([['happy'], 'petted', ['yip', 'pet']]);
    mate.busy = true;
    play.interactOther(child);
    expect(mate.done).toHaveLength(1);
    mate.busy = false;
    // Whoever walks on has stopped playing.
    stand({ x: 0, z: PUPPY_CONFIG.stray + 0.1 });
    expect([play.active, mate.attends]).toEqual([false, false]);
  });

  it('asks for another name, and it likes the one that it gets', () => {
    const { play, stand, mate, child, events, puppy, choose } = playing();
    let asked = 0;
    puppy.onNaming(() => (asked += 1));
    stand({ x: 0, z: 0 });
    play.interact(child);
    choose('rename');
    expect([play.other, play.count, play.subject]).toEqual(['renamePuppy', null, 'Khoai']);
    play.interactOther(child);
    expect([asked, play.active]).toEqual([1, true]);
    play.update(DT, child);
    expect([play.line, mate.done]).toEqual(['rename', []]);
    // While the player types the game stands still; then it hears its name.
    puppy.rename('Bông');
    play.update(DT, child);
    expect([play.line, play.subject, mate.done]).toEqual(['renamed', 'Bông', ['happy']]);
    expect(events.at(-1)).toBe('yip');
    play.update(DT, child);
    expect(mate.done).toHaveLength(1);
    // Whoever has thought better of it hears nothing of a name that comes from elsewhere.
    choose('rename');
    play.interactOther(child);
    play.interact(child);
    puppy.rename('Mít');
    play.update(DT, child);
    expect(mate.done).toHaveLength(1);
  });

  it('teaches it a trick, counting how often it was practised', () => {
    const { play, stand, mate, child, events, puppy, choose } = playing();
    stand({ x: 0, z: 0 });
    play.interact(child);
    choose('paw');
    expect([play.count, play.total, play.gauge]).toEqual([0, trickOf('paw').tries, 0]);
    // On an empty stomach nothing comes of it.
    play.interactOther(child);
    expect([play.line, mate.done, play.count]).toEqual(['unfed', ['puzzled'], 0]);
    puppy.feed();
    for (let turn = 1; turn < trickOf('paw').tries; turn += 1) {
      play.interactOther(child);
      expect([play.line, mate.done.at(-1), play.count]).toEqual(['puzzled', 'puzzled', turn]);
    }
    play.interactOther(child);
    expect([play.line, mate.done.at(-1), events.at(-1)]).toEqual(['learned', 'paw', 'done']);
    // What it knows needs no counting any more.
    expect([play.count, play.total, play.gauge]).toEqual([null, null, null]);
    play.interactOther(child);
    expect([play.line, mate.done.at(-1)]).toEqual(['good', 'paw']);
    play.update(PUPPY_CONFIG.told + 0.1, child);
    expect(play.line).toBe('paw');
  });

  it('knows more tricks the older it is, and says so by its voice', () => {
    const { play, stand, child, puppy, raise, mate, events, choose } = playing();
    const offered = (): string[] => {
      const lines: string[] = [];
      stand({ x: 0, z: 0 });
      play.interact(child);
      for (;;) {
        if (lines.includes(play.line)) break;
        lines.push(play.line);
        play.interact(child);
      }
      play.leave();
      return lines;
    };
    expect(offered()).toEqual(['pet', 'sit', 'paw', 'rename']);
    raise(9);
    expect(offered()).toEqual(['pet', ...PUPPY_TRICKS.map(({ id }) => id), 'rename']);
    puppy.feed();
    stand({ x: 0, z: 0 });
    play.interact(child);
    choose('speak');
    for (let turn = 0; turn <= trickOf('speak').tries; turn += 1) play.interactOther(child);
    expect([mate.done.at(-1), events.at(-1)]).toEqual(['speaks', 'yip']);
  });

  it('feeds it at its bowl once a day, before anything else', () => {
    const { play, stand, places, mate, child, events, puppy, clock } = playing();
    mate.body.position = { x: 20, y: 0, z: 0.4 };
    expect(stand(places.bowl)).toBe(0);
    expect([play.action, play.target, play.line, play.attended]).toEqual([
      ...['feed', 'Khoai', 'hungry', true],
    ]);
    play.interact(child);
    expect([puppy.hungry, mate.went?.doing, play.line, events]).toEqual([
      ...[false, 'eats', 'fed', ['feed']],
    ]);
    // Beside its bowl, on the side of its bed.
    expect(mate.went?.spot.z).toBeLessThan(places.bowl.z);
    play.update(PUPPY_CONFIG.told + 0.1, child);
    expect([play.line, play.attended]).toEqual(['full', true]);
    // Then the same key plays with it.
    expect([play.action, stand(places.bowl) > 50]).toEqual(['playPuppy', true]);
    clock.day = 2;
    puppy.feed();
    clock.day = 3;
    stand(places.bowl);
    expect(play.line).toBe('grew');
  });

  it('is told to stay, or to come along, at home only', () => {
    const { play, stand, mate, child, puppy, choose } = playing();
    stand({ x: 0, z: 0 });
    play.interact(child);
    for (let next = 0; next < 8; next += 1) {
      play.interact(child);
      expect(['stay', 'come']).not.toContain(play.line);
    }
    play.leave();
    mate.body.position = { x: 20, y: 0, z: -1 };
    stand({ x: 20, z: -2 });
    play.interact(child);
    choose('stay');
    play.interactOther(child);
    expect([puppy.along, play.active, play.line]).toEqual([false, false, 'stays']);
    play.interact(child);
    choose('come');
    play.interactOther(child);
    expect([puppy.along, play.line]).toEqual([true, 'comes']);
  });

  it('pets the puppy of a friend too, by its name', () => {
    const { play, stand, friends, child, events } = playing(false);
    friends.push({ name: 'Mực', x: 1, z: 0 }, { name: 'Vàng', x: -0.6, z: 0 });
    expect(stand({ x: 0, z: 0 })).toBeGreaterThan(50);
    expect([play.action, play.target]).toEqual(['petPuppy', 'Vàng']);
    play.interact(child);
    expect([play.line, play.subject, play.attended, play.active, events]).toEqual([
      ...['petted', 'Vàng', true, false],
      ['pet'],
    ]);
    // Facing it: to the west.
    expect(child.facing).toBeCloseTo(Math.PI / 2);
    play.reset();
    expect([play.attended, play.action]).toEqual([false, null]);
    // Of two that sit there, the nearer one is meant, whoever it belongs to.
    const both = playing();
    both.friends.push({ name: 'Mực', x: 0.4, z: 0 });
    both.stand({ x: 0, z: 0 });
    expect(both.play.action).toBe('petPuppy');
    both.mate.body.position = { x: 0, y: 0, z: -0.2 };
    both.stand({ x: 0, z: 0 });
    expect([both.play.action, both.play.target]).toEqual(['playPuppy', puppyName('khoai')]);
  });
});
