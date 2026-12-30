import { describe, expect, it } from 'vitest';
import {
  CARD_COUNT,
  CHOI_RULES,
  ChoiGame,
  FIRST_SITTER,
  flagsOf,
  HAND_SIZE,
  HUT_COUNT,
  isSitter,
  playChoi,
  readChoiRequest,
  readChoiState,
  type ChoiPlayer,
  type ChoiState,
} from '../../shared/baiChoi';
import { MESSAGE_LIMIT, writeMessage } from '../../shared/protocol';
import { createRandom } from '../../src/utils/createRandom';

const DT = 0.05;

const begin = (present = 1, seed = 5): ChoiGame =>
  new ChoiGame({ random: createRandom(seed), present: () => present });

const stateOf = (game: ChoiGame): ChoiState => {
  const { state } = game;
  if (!state) throw new Error('Nobody plays');
  return state;
};
const playerOf = (game: ChoiGame, who: number): ChoiPlayer => {
  const player = stateOf(game).players.find((one) => one.who === who);
  if (!player) throw new Error(`${String(who)} does not play`);
  return player;
};

/** Lets time pass until something is so. */
function until(game: ChoiGame, so: (state: ChoiState) => boolean, limit = 400): void {
  for (let time = 0; time < limit; time += DT) {
    if (so(stateOf(game))) return;
    game.update(DT);
  }
  throw new Error('Never happened');
}

/** Whoever has the card that is called, and somebody of the players who has not. */
const ownerOf = (state: ChoiState): ChoiPlayer | undefined =>
  state.players.find(({ cards }) => state.card !== null && cards.includes(state.card));
/** All of them sit in their huts, each in that of their number, and the first card is called. */
function seated(present = 1, seed = 5): ChoiGame {
  const game = begin(present, seed);
  for (let who = 0; who < present; who += 1) game.call(who, who);
  until(game, ({ phase }) => phase === 'call');
  return game;
}

/** The same, and the first card belongs to `who`, or does not. */
function called(who: number, theirs: boolean, present = 1): ChoiGame {
  for (let seed = 1; seed < 200; seed += 1) {
    const game = seated(present, seed);
    if ((ownerOf(stateOf(game))?.who === who) === theirs) return game;
  }
  throw new Error('Never dealt');
}

describe('bài chòi', () => {
  it('fills the other huts with those of the village, and deals three cards to everybody', () => {
    const game = begin();
    expect(game.state).toBeNull();
    game.call(0, 3);
    until(game, ({ phase }) => phase === 'ready', 1);
    const { players, round } = stateOf(game);
    expect(round).toBe(1);
    expect(players).toHaveLength(HUT_COUNT);
    expect(new Set(players.map(({ hut }) => hut)).size).toBe(HUT_COUNT);
    expect(playerOf(game, 0).hut).toBe(3);
    // Whoever of the village sits there always sits in the same hut.
    for (const { who, hut } of players) if (isSitter(who)) expect(who).toBe(FIRST_SITTER + hut);
    const cards = players.flatMap((player) => player.cards);
    expect(cards).toHaveLength(HUT_COUNT * HAND_SIZE);
    expect(new Set(cards).size).toBe(cards.length);
    expect(Math.max(...cards)).toBeLessThan(CARD_COUNT);
  });

  it('gives a flag to whoever strikes for their card, and more before its name is said', () => {
    const game = called(0, true);
    game.knock(0, stateOf(game).card ?? -1);
    expect(stateOf(game)).toMatchObject({ struck: 0, early: true });
    const { flag, early } = CHOI_RULES.points;
    expect(playerOf(game, 0)).toMatchObject({ points: flag + early });
    expect(flagsOf(playerOf(game, 0))).toBe(1);
    expect(game.left).toBeCloseTo(CHOI_RULES.flag);
    // Twice is not better.
    game.knock(0, stateOf(game).card ?? -1);
    expect(playerOf(game, 0).points).toBe(flag + early);
  });

  it('gives one point less after the name, though not for a line that is a little slow', () => {
    for (const [late, early] of [
      [CHOI_RULES.grace - 0.1, true],
      [CHOI_RULES.grace + 0.1, false],
    ] as const) {
      const game = called(0, true);
      const { calls } = stateOf(game);
      const since = CHOI_RULES.call - game.left;
      game.update(CHOI_RULES.named + late - since);
      expect(stateOf(game).calls).toBe(calls);
      game.knock(0, stateOf(game).card ?? -1);
      expect(stateOf(game)).toMatchObject({ struck: 0, early });
    }
  });

  it('bars whoever strikes for a card that is not theirs for this one and the next two', () => {
    const game = called(0, false);
    game.knock(0, stateOf(game).card ?? -1);
    expect(stateOf(game).struck).toBeNull();
    expect(playerOf(game, 0)).toMatchObject({ barred: CHOI_RULES.barred, flags: 0, points: 0 });
    // Again and again it stays at that.
    game.knock(0, stateOf(game).card ?? -1);
    expect(playerOf(game, 0).barred).toBe(CHOI_RULES.barred);
    const { calls } = stateOf(game);
    for (let next = 1; next <= CHOI_RULES.barred; next += 1) {
      until(game, (state) => state.calls === calls + next || state.phase === 'gather');
      expect(playerOf(game, 0).barred).toBe(CHOI_RULES.barred - next);
    }
  });

  it('does not hold it against anybody that their strike has come too late', () => {
    const game = called(0, true, 2);
    const card = stateOf(game).card ?? -1;
    // Somebody else was first, or the next card is out by now.
    game.knock(0, card);
    game.knock(1, card);
    expect(playerOf(game, 1).barred).toBe(0);
    const { calls } = stateOf(game);
    until(game, (state) => state.calls > calls);
    game.knock(1, card);
    expect(playerOf(game, 1).barred).toBe(0);
  });

  it('puts a card that was slept through back, and calls it again before the round is over', () => {
    const game = called(0, true);
    const { card, calls, round } = stateOf(game);
    until(game, (state) => state.calls > calls || state.phase === 'gather');
    expect(playerOf(game, 0).flags).toBe(0);
    // Nobody but the player has it, so that it is still to come if nobody wins before.
    const seen: (number | null)[] = [];
    for (let time = 0; time < 400 && stateOf(game).phase === 'call'; time += DT) {
      if (seen.at(-1) !== stateOf(game).card) seen.push(stateOf(game).card);
      game.update(DT);
    }
    expect(stateOf(game).round).toBe(round);
    const again = seen.lastIndexOf(card);
    const won = stateOf(game).won;
    expect(again > 0 || won !== null).toBe(true);
  });

  /** Alone, striking at once for whatever is theirs, until the round is over. */
  function winning(seed: number): ChoiGame {
    const game = seated(1, seed);
    while (stateOf(game).won === null && stateOf(game).phase === 'call') {
      const { card } = stateOf(game);
      if (card !== null && playerOf(game, 0).cards.includes(card)) game.knock(0, card);
      game.update(DT);
    }
    return game;
  }

  it('is won with three flags, and all is ready for another round', () => {
    let game = winning(1);
    for (let seed = 2; stateOf(game).won !== 0; seed += 1) game = winning(seed);
    const { flag, early, won } = CHOI_RULES.points;
    expect(flagsOf(playerOf(game, 0))).toBe(HAND_SIZE);
    expect(playerOf(game, 0).points).toBe(HAND_SIZE * (flag + early) + won);
    until(game, ({ phase }) => phase === 'gather');
    expect(stateOf(game).players.map(({ who }) => who)).toEqual([0]);
    expect(playerOf(game, 0)).toMatchObject({ role: 'waits' });
    game.call(0, 5);
    until(game, ({ phase }) => phase === 'ready', 1);
    // In the hut that is theirs already, with new cards, and the points of before.
    expect(playerOf(game, 0)).toMatchObject({ hut: 0, flags: 0, role: 'plays' });
    expect(stateOf(game).round).toBe(2);
  });

  it('ends after so many cards if everybody sleeps, and nobody has won', () => {
    const awake = CHOI_RULES.longest * CHOI_RULES.call + 5;
    const game = begin(HUT_COUNT);
    for (let who = 0; who < HUT_COUNT; who += 1) game.call(who, who);
    until(game, ({ phase }) => phase === 'call');
    until(game, ({ phase }) => phase === 'gather', awake);
    expect(stateOf(game)).toMatchObject({ won: null, calls: CHOI_RULES.longest });
    // Nobody wants another one: it is over.
    game.update(CHOI_RULES.gather + 1);
    expect(game.state).toBeNull();
  });

  it('leaves the hut, cards and flags of whoever goes to somebody of the village', () => {
    const game = called(1, true, 2);
    game.knock(1, stateOf(game).card ?? -1);
    const { cards, flags, hut } = playerOf(game, 1);
    game.quit(1);
    const heir = playerOf(game, FIRST_SITTER + hut);
    expect(heir).toMatchObject({ cards, flags, hut, role: 'plays', points: 0 });
    expect(stateOf(game).struck).toBe(heir.who);
    expect(stateOf(game).players).toHaveLength(HUT_COUNT);
    // And with the last one of them the round is over; those of the village play by themselves.
    game.quit(0);
    expect(game.state).toBeNull();
  });

  it('has whoever comes in the middle of a round in the next one', () => {
    const game = seated(2);
    game.call(2, 0);
    // Not in a hut in which somebody sits already.
    expect(playerOf(game, 2)).toMatchObject({ role: 'waits', hut: 2, cards: [] });
    game.knock(2, stateOf(game).card ?? -1);
    expect(playerOf(game, 2).barred).toBe(0);
    game.quit(0);
    expect(stateOf(game).phase).toBe('call');
    game.quit(1);
    expect(stateOf(game)).toMatchObject({ phase: 'gather', won: null });
    expect(playerOf(game, 2).role).toBe('ready');
    until(game, ({ phase }) => phase === 'ready');
    expect(playerOf(game, 2)).toMatchObject({ role: 'plays', hut: 2 });
  });

  it('has room for eight, and for nobody of the village who asks', () => {
    const game = begin(12);
    for (let who = 0; who < 10; who += 1) game.call(who, 4);
    game.call(FIRST_SITTER, 1);
    const { players } = stateOf(game);
    expect(players).toHaveLength(HUT_COUNT);
    expect(new Set(players.map(({ hut }) => hut)).size).toBe(HUT_COUNT);
    expect(players.some(({ who }) => isSitter(who))).toBe(false);
  });

  it('takes from a round whoever does not want another one', () => {
    const game = seated(2);
    until(game, ({ phase }) => phase === 'gather');
    game.call(0, 0);
    // It waits for the other one, but not for ever.
    expect(game.left).toBeGreaterThan(CHOI_RULES.gather / 2);
    until(game, ({ phase }) => phase === 'ready');
    expect(stateOf(game).players.some(({ who }) => who === 1)).toBe(false);
    expect(playerOf(game, FIRST_SITTER + 1).role).toBe('plays');
  });
});

describe('a round of bài chòi, many times over', () => {
  type Way = 'listens' | 'blind';
  /** How long a round takes, and what everybody has at its end. */
  function play(seed: number, ways: readonly Way[]): { time: number; state: ChoiState } {
    const own = createRandom(seed * 7 + 1);
    const game = begin(ways.length, seed);
    ways.forEach((_, who) => {
      game.call(who, who);
    });
    until(game, ({ phase }) => phase === 'ready');
    let [time, calls, since] = [0, 0, 0];
    let strikes: number[] = [];
    while (stateOf(game).phase !== 'gather') {
      game.update(0.1);
      time += 0.1;
      since += 0.1;
      const { card, phase, calls: now } = stateOf(game);
      if (phase !== 'call' || card === null) continue;
      if (now !== calls) {
        [calls, since] = [now, 0];
        strikes = ways.map((way, who) => {
          if (way === 'blind') return 0.3;
          const hears = playerOf(game, who).cards.includes(card) && own() < 0.95;
          return hears ? CHOI_RULES.named + 0.5 + own() * 1.4 : Infinity;
        });
      }
      strikes.forEach((at, who) => {
        if (since < at) return;
        strikes[who] = Infinity;
        game.knock(who, card);
      });
    }
    return { time, state: stateOf(game) };
  }

  const many = (ways: readonly Way[], rounds = 150): { time: number; state: ChoiState }[] =>
    Array.from({ length: rounds }, (_, index) => play(index + 1, ways));
  const wins = (rounds: readonly { state: ChoiState }[], who: number): number =>
    rounds.filter(({ state }) => state.won === who).length / rounds.length;

  it('takes about two minutes', () => {
    const times = many(['listens'])
      .map(({ time }) => time)
      .sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)] ?? 0;
    expect(median).toBeGreaterThan(90);
    expect(median).toBeLessThan(135);
    expect(times.at(-1)).toBeLessThan(CHOI_RULES.longest * CHOI_RULES.call);
  }, 20_000);

  it('goes to whoever listens much more often than to whoever strikes at everything', () => {
    const rounds = many(['listens', 'blind']);
    expect(wins(rounds, 0)).toBeGreaterThan(0.15);
    expect(wins(rounds, 1)).toBeLessThan(wins(rounds, 0) / 4);
    // Also alone against the seven of the village, of whom each wins as often as chance has it.
    expect(wins(many(['blind']), 0)).toBeLessThan(0.06);
    expect(wins(many(['listens']), 0)).toBeGreaterThan(1 / HUT_COUNT);
  }, 30_000);
});

describe('what windows tell each other of bài chòi', () => {
  it('fits into a message, however many play', () => {
    const game = seated(4);
    for (let who = 4; who < HUT_COUNT; who += 1) game.call(who, who);
    const state = structuredClone(stateOf(game));
    expect(state.players).toHaveLength(12);
    const long = state.players.map((player) => ({
      ...{ ...player, points: 9999, flags: 7, barred: 3, cards: [24, 25, 26] },
    }));
    // Four play, four of the village do, and four wait: more there can be only if fewer play.
    const most = [...long, ...long.slice(0, 3)];
    const choi: ChoiState = { ...state, players: most, left: 7.299999999999997, calls: 40 };
    const text = writeMessage({ type: 'choi', game: choi });
    expect(new TextEncoder().encode(text).length).toBeLessThan(MESSAGE_LIMIT);
    expect(readChoiState(JSON.parse(JSON.stringify(choi)))).toEqual(choi);
  });

  it('is read only if it makes sense', () => {
    const state = structuredClone(stateOf(seated())) as unknown as Record<string, unknown>;
    expect(readChoiState(state)).toEqual(state);
    const [first] = state.players as Record<string, unknown>[];
    for (const broken of [
      ...[null, 7, 'choi', [], {}],
      { ...state, phase: 'sing' },
      { ...state, left: 'soon' },
      { ...state, left: Infinity },
      { ...state, left: NaN },
      { ...state, card: CARD_COUNT },
      { ...state, card: 1.5 },
      { ...state, struck: FIRST_SITTER + HUT_COUNT },
      { ...state, won: -1 },
      { ...state, early: 1 },
      { ...state, players: 'all' },
      { ...state, players: [{ ...first, hut: HUT_COUNT }] },
      { ...state, players: [{ ...first, cards: [1, 2] }] },
      { ...state, players: [{ ...first, cards: [1, 2, CARD_COUNT] }] },
      { ...state, players: [{ ...first, flags: 8 }] },
      { ...state, players: [{ ...first, barred: CHOI_RULES.barred + 1 }] },
      { ...state, players: [{ ...first, role: 'cheats' }] },
    ])
      expect(readChoiState(broken)).toBeNull();
  });

  it('asks for a hut there is, and for a card there is', () => {
    expect(readChoiRequest({ act: 'call', what: 7 })).toEqual({ act: 'call', what: 7 });
    expect(readChoiRequest({ act: 'knock', what: 26 })).toEqual({ act: 'knock', what: 26 });
    expect(readChoiRequest({ act: 'quit', what: 0 })).toEqual({ act: 'quit', what: 0 });
    for (const broken of [
      ...[{}, { act: 'call' }, { act: 'call', what: HUT_COUNT }, { act: 'call', what: -1 }],
      ...[
        { act: 'knock', what: CARD_COUNT },
        { act: 'knock', what: 0.5 },
        { act: 'sing', what: 0 },
      ],
      { act: 'knock', what: '3' },
    ])
      expect(readChoiRequest(broken)).toBeNull();
    const game = begin();
    playChoi(game, 0, { act: 'call', what: 6 });
    expect(playerOf(game, 0).hut).toBe(6);
    playChoi(game, 0, { act: 'quit', what: 0 });
    expect(game.state).toBeNull();
  });
});
