// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { CHOI_RULES, flagsOf, HAND_SIZE, HUT_COUNT } from '../../shared/baiChoi';
import { CHOI_CONFIG as CONFIG } from '../../src/data/choi';
import { FAIR_HOURS } from '../../src/data/fair';
import type { ChoiView, GameBoard } from '../../src/game/GameplayHud';
import {
  HUT as FLOOR,
  NEIGHBORHOOD_FAIR as place,
} from '../../src/game/world/neighborhood/fairGround';
import { playAlone, type Alone } from './playAlone';
import { twoWindows, type GameWindow } from './twoWindows';

const DT = 1 / 60;
const PRESS = { interactPressed: true };
const OTHER = { throwPressed: true };
/** A quiet evening with a fair, before the procession. */
const EVENING = 660;

const at = (hut: number) => {
  const { x = 0, z = 0 } = place.huts[hut]?.foot ?? {};
  return { x, z };
};
/** Before the ladder of a hut, on the evening of a fair. */
function atTheFair(hut: number, time = EVENING): Alone {
  const game = playAlone(at(hut));
  game.progress.clock.restore({ day: 2, time });
  game.run(0.3);
  return game;
}

const boardOf = (game: Pick<Alone, 'hud'>): GameBoard | null => game.hud().game;
const handOf = (game: Pick<Alone, 'hud'>): ChoiView['hand'] => boardOf(game)?.choi?.hand ?? [];
const lineOf = (game: Pick<Alone, 'hud'>): string | undefined => game.hud().pastime?.line;
const points = (game: Pick<Alone, 'hud'>): number =>
  boardOf(game)?.roster.find(({ me }) => me)?.points ?? -1;
/** Whether the card that is called is one of theirs, and nobody has struck for it. */
const isTheirs = (game: Pick<Alone, 'hud'>): boolean => {
  const choi = boardOf(game)?.choi;
  if (choi?.card == null || choi.struck) return false;
  return handOf(game).some(({ card, flag }) => card === choi.card && !flag);
};
/** How many flags each hut has. */
const flagsIn = (game: Alone): number[] =>
  String(game.ask('choi.flags'))
    .split(' ')
    .map((flags) => flagsOf({ flags: Number(flags) }));
const people = (game: Alone): string[] => String(game.ask('choi.people')).split(' ');

/** Joins, gets up into the hut, and waits until the first card is called. */
function begin(game: Alone): void {
  const { run, hud, until, ask } = game;
  expect(hud().prompt?.action).toBe('callChoi');
  run(DT, PRESS);
  until('a seat', () => ask('choi.seated') === true, 12);
  until('the first card', () => boardOf(game)?.phase === 'call', CHOI_RULES.ready + 1);
}

describe('bài chòi with those of the village', () => {
  it('goes from the foot of a ladder to three flags, and is a lesson learned', () => {
    const game = atTheFair(1);
    const { hud, run, until, read, ask, sounds, progress } = game;
    // One of the village sits there still, and makes room.
    expect(people(game)[1]).toBe('sits');
    expect(hud().prompt?.action).toBe('callChoi');
    // It is on low ground: heights are told from there.
    const ground = read('y');
    run(DT, PRESS);
    expect(hud().pastime?.other).toBe('leaveChoi');
    let highest = ground;
    let steps = 0;
    until(
      'a seat',
      () => {
        const y = read('y');
        // Rung by rung, and not all at once.
        expect(Math.abs(y - highest)).toBeLessThan(0.2);
        if (y !== highest) steps += 1;
        highest = y;
        return ask('choi.seated') === true;
      },
      12,
    );
    expect(highest - ground).toBeCloseTo(FLOOR.floor, 2);
    expect(steps).toBeGreaterThan(20);
    const hut = place.huts[1] ?? { x: 0, z: 0 };
    expect(Math.hypot(read('x') - hut.x, read('z') - hut.z)).toBeLessThan(0.2);
    expect(boardOf(game)?.roster).toHaveLength(HUT_COUNT);
    expect(handOf(game)).toHaveLength(HAND_SIZE);
    expect(progress.hasLesson('play-choi')).toBe(false);

    // Nobody walks off with their hands in the air: up there one sits.
    const [x, z] = [read('x'), read('z')];
    run(0.5, { moveY: 1 });
    expect(Math.hypot(read('x') - x, read('z') - z)).toBeLessThan(0.01);

    until('the first card', () => boardOf(game)?.phase === 'call', CHOI_RULES.ready + 1);
    // They strike for whatever is theirs, until one of the eight has three flags.
    let struck = 0;
    for (let time = 0; time < 900; time += DT) {
      const { action } = hud().prompt ?? {};
      // Another round, if none of their cards has come in this one.
      const again = action === 'againChoi';
      if (again && struck > 0) break;
      const now = action === 'strikeMo' && isTheirs(game);
      if (now) struck += 1;
      run(DT, now || again ? PRESS : {});
      if (progress.clock.time > 740) progress.clock.restore({ day: 2, time: EVENING });
    }
    expect(struck).toBeGreaterThan(0);
    expect(lineOf(game)).toMatch(/^(won|lost)$/);
    const wins = lineOf(game) === 'won' ? CHOI_RULES.points.won : 0;
    expect(points(game)).toBe(struck * 2 + wins);
    expect(Math.max(...flagsIn(game))).toBe(HAND_SIZE);
    expect(sounds.filter(({ cue }) => cue === 'woodfish').length).toBeGreaterThan(struck * 2);
    expect(progress.hasLesson('play-choi')).toBe(true);
    // And once more, for whoever likes.
    expect(hud().prompt?.action).toBe('againChoi');
    expect(hud().pastime?.other).toBe('leaveChoi');
    run(DT, PRESS);
    until('new cards', () => boardOf(game)?.phase === 'ready', 5);
    expect(flagsIn(game)).toEqual(Array(HUT_COUNT).fill(0));
  }, 240_000);

  it('gives more for a card that is known by its verse, and laughs at a wrong one', () => {
    const game = atTheFair(2);
    const { run, until, hud, read } = game;
    begin(game);
    until('one of the others', () => boardOf(game)?.choi?.sung === 1 && !isTheirs(game), 60);
    run(DT, PRESS);
    expect(lineOf(game)).toBe('wrong');
    expect(read('choi.struck')).toBe(-1);
    expect(boardOf(game)?.choi?.barred).toBe(true);
    // Not again for a while, however hard they strike.
    expect(hud().prompt?.action ?? null).toBeNull();
    expect(points(game)).toBe(0);
    until('they may again', () => boardOf(game)?.choi?.barred === false, 30);

    let before = 0;
    for (let time = 0; time < 400; time += DT) {
      const again = hud().prompt?.action === 'againChoi';
      if (boardOf(game)?.choi?.sung === 1 && isTheirs(game) && hud().prompt?.action === 'strikeMo')
        break;
      before = points(game);
      run(DT, again ? PRESS : {});
    }
    run(DT, PRESS);
    run(DT);
    expect(lineOf(game)).toBe('early');
    expect(boardOf(game)?.choi).toMatchObject({ named: true, struck: { me: true, early: true } });
    expect(points(game)).toBe(before + CHOI_RULES.points.flag + CHOI_RULES.points.early);
    // Bé Cam comes running with the flag, and back again.
    until('the child runs', () => people(game)[HUT_COUNT + 1] !== 'idle', 1);
    until('and is back', () => people(game)[HUT_COUNT + 1] === 'idle', 12);
  }, 240_000);

  it('lets the player down the ladder in the middle of a round, and somebody else up it', () => {
    const game = atTheFair(6);
    const { run, until, hud, read, ask, progress, towards } = game;
    begin(game);
    expect(people(game)[6]).toBe('idle');
    run(DT, OTHER);
    expect(hud().game).toBeNull();
    // Still on the ladder, with the face to it: not thrown down.
    run(0.5);
    expect(read('y')).toBeGreaterThan(0.2);
    until('the ground', () => read('choi.hut') === -1, 2);
    expect(read('y')).toBeLessThan(0.05);
    // Whoever wants up there waits for the player to get out of the way.
    run(1.5);
    expect(people(game)[6]).toBe('idle');
    until(
      'out of the way',
      () => Math.abs(read('x') - place.hieu.x) < 1,
      6,
      () => towards(place.hieu.x, read('z')),
    );
    until('somebody sits there again', () => people(game)[6] === 'sits', 6);
    expect(progress.hasLesson('play-choi')).toBe(false);
    // Bài chòi goes on without them, and it can be had again.
    until('they call on', () => ask('choi.scene') === 'call', CONFIG.idle * 2);
  }, 120_000);

  it('ends with the evening: a round is played out, and no new one is begun', () => {
    const late = atTheFair(3, CONFIG.last + 1);
    expect(late.hud().prompt).toBeNull();
    expect(lineOf(late)).toBe('late');

    const game = atTheFair(3, CONFIG.last - 12);
    const { run, until, hud, ask, read, progress } = game;
    begin(game);
    // Others are off home by now, but whoever runs the game stays for as long as it is on.
    progress.clock.restore({ day: 2, time: FAIR_HOURS.leaves[0] - 5 });
    run(CONFIG.over - FAIR_HOURS.leaves[0] + 4);
    expect(boardOf(game)?.phase).toBe('call');
    expect(people(game).slice(8)).not.toContain('-');
    until('it is too late', () => hud().game === null, 2);
    until('down again', () => read('choi.hut') === -1, 3);
    // Everybody walks home then, the child with the flags too.
    until('all are at home', () => people(game).every((mood) => mood === '-'), 90);
    expect(ask('choi.scene')).toBe('rest');
  }, 120_000);

  it('leaves nothing hanging when the player is suddenly elsewhere', () => {
    const game = atTheFair(4);
    const { run, until, read, scene, hud } = game;
    begin(game);
    scene.respawnPlayer();
    run(0.3);
    expect(hud().game).toBeNull();
    expect(read('choi.hut')).toBe(-1);
    expect(read('y')).toBeLessThan(0.05);
    until('a step', () => read('speed') > 1, 1, { moveY: 1 });
  }, 60_000);
});

describe('bài chòi in a room', () => {
  const nameIn = (window: GameWindow): string[] =>
    (boardOf(window)?.roster ?? []).map(({ name }) => name);

  it('has both in huts of their own, with the same cards in the air', async () => {
    const spawn = { ...at(1), y: 0, yaw: 0 };
    const { ti, na, run, until, dispose } = await twoWindows({ spawn }, [], {
      spawn: { ...at(5), y: 0, yaw: 0 },
    });
    for (const { progress } of [ti, na]) progress.clock.restore({ day: 2, time: EVENING });
    run(0.5);
    run(DT, PRESS);
    until('Na hears of it', () => na.hud().prompt?.action === 'joinChoi', 3);
    run(DT, {}, PRESS);
    const both = [ti, na];
    until('both sit', () => both.every(({ read }) => read('choi.hut') >= 0), 12);
    until('the first card', () => both.every((one) => boardOf(one)?.phase === 'call'), 40);
    expect([ti.read('choi.hut'), na.read('choi.hut')]).toEqual([1, 5]);
    expect(nameIn(ti)).toContain('Na');
    expect(nameIn(na)).toHaveLength(HUT_COUNT);
    // Up there, and not on the ground under it.
    run(0.5);
    expect(ti.read('friend1.y')).toBeCloseTo(na.read('y'), 1);
    expect(na.read('friend0.y')).toBeCloseTo(ti.read('y'), 1);
    expect(ti.read('y')).toBeGreaterThan(FLOOR.floor - 0.2);
    for (let call = 0; call < 3; call += 1) {
      until('it is sung', () => both.every((one) => boardOf(one)?.choi?.sung === 1), 20);
      expect(boardOf(ti)?.choi?.card).toBe(boardOf(na)?.choi?.card);
      until('the next one', () => boardOf(ti)?.choi?.sung !== 1, 20);
    }
    // No two of them have the same card.
    const cards = both.flatMap((one) => handOf(one).map(({ card }) => card));
    expect(new Set(cards).size).toBe(HAND_SIZE * 2);

    // Na goes, and Tí plays on with one more of the village.
    run(DT, {}, OTHER);
    until('Tí knows', () => !nameIn(ti).includes('Na'), 3);
    expect(nameIn(ti)).toHaveLength(HUT_COUNT);
    expect(boardOf(na)).toBeNull();
    expect(boardOf(ti)?.phase).toBe('call');
    dispose();
  }, 240_000);
});
