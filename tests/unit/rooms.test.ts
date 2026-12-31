import { describe, expect, it } from 'vitest';
import { MOST_MOVES, MOST_ROUNDS } from '../../shared/boardGame';
import {
  createMotion,
  mixMotion,
  MOTION_FIELDS,
  POSE_FIELDS,
  readMotion,
  wrapAngle,
  writeMotion,
} from '../../shared/motion';
import {
  GRACE_TIME,
  MESSAGE_LIMIT,
  PROTOCOL,
  readClientMessage,
  readServerMessage,
  writeMessage,
  type ClientMessage,
  type ServerMessage,
} from '../../shared/protocol';
import {
  cleanName,
  CODE_ALPHABET,
  CODE_LENGTH,
  createCode,
  NAME_LENGTH,
  readCode,
} from '../../shared/roomCode';
import {
  FIRST_RAIDER,
  GRANNY,
  RAID_RULES,
  RIPE_COUNT,
  type RaidState,
} from '../../shared/gardenRaid';
import { FIRST_KID, HIDE_RULES, isKid, type HideState } from '../../shared/hideAndSeek';
import {
  FIRST_HELPER,
  HEIST_POSTS,
  HEIST_RULES,
  PAIR_COUNT,
  type HeistState,
} from '../../shared/sandalHeist';
import { reportOf } from '../../shared/report';
import { beatLength, FIRST_ROWER, RACE_RULES, type RaceState } from '../../shared/boatRace';
import { FIRST_PULLER, TUG_RULES, type TugState } from '../../shared/tugOfWar';
import {
  BOAT_COUNT,
  BOAT_TABLE,
  DOG_COUNT,
  DOG_TABLE,
  FERRY,
  FERRY_TABLE,
  KEPT_COUNT,
  PHRASE_COUNT,
  SANDAL_COUNT,
  SANDAL_TABLE,
  SEAT_COUNT,
} from '../../shared/village';
import { OUTFITS } from '../../src/data/outfits';
import { createPose } from '../../src/game/entities/Player/PlayerAnimator';
import { NEIGHBORHOOD_BOUNDS } from '../../src/game/world/neighborhood/layout';
import { DOG_STATES } from '../../src/game/entities/Dog/DogState';
import { createHall, dogWith, FakeWindow, ferryWith, motionWith, reportWith } from './fakeRoom';

describe('a report of how a player looks', () => {
  it('has every joint that a player can bend', () => {
    expect([...POSE_FIELDS].sort()).toEqual(Object.keys(createPose()).sort());
  });

  it('arrives as it was sent, to the millimeter, and is small', () => {
    const motion = motionWith({ time: 12.34567, x: -271.98765, y: 1.2, facing: 1, bells: 3 });
    const read = readMotion(JSON.parse(JSON.stringify(writeMotion(motion))));
    expect(read).toMatchObject({ time: 12.346, x: -271.988, y: 1.2, facing: 1, bells: 3 });
    const text = writeMessage({ type: 'report', report: reportOf(motion) });
    expect(text.length).toBeLessThan(MESSAGE_LIMIT / 4);
  });

  it('fits into a message with every dog of the village, both sandals and the ferry', () => {
    // As long as numbers get: some are only ever one digit, and few have as many as these.
    const wide = <Field extends string>(fields: readonly Field[]): Record<Field, number> =>
      Object.fromEntries(fields.map((field) => [field, -2.142])) as Record<Field, number>;
    const text = writeMessage({
      type: 'report',
      seat: 3,
      report: {
        motion: wide(MOTION_FIELDS),
        dogs: Array.from({ length: DOG_COUNT }, () => wide(DOG_TABLE.fields)),
        sandals: Array.from({ length: SANDAL_COUNT }, () => wide(SANDAL_TABLE.fields)),
        ferry: wide(FERRY_TABLE.fields),
        boats: Array.from({ length: BOAT_COUNT }, () => wide(BOAT_TABLE.fields)),
        board: { side: 1, round: MOST_ROUNDS, moves: '9'.repeat(MOST_MOVES) },
      },
    });
    expect(text.length).toBeLessThan(MESSAGE_LIMIT);
  });

  it('tells angles within one turn, however often somebody has turned', () => {
    const read = readMotion(writeMotion(motionWith({ facing: 7 * Math.PI, wheel: -400 })));
    expect(Math.abs(read?.facing ?? 0)).toBeCloseTo(Math.PI, 2);
    expect(read?.wheel).toBeCloseTo(wrapAngle(-400), 3);
  });

  it('has room for the whole country and for every outfit', () => {
    const { minX, maxX, minZ, maxZ } = NEIGHBORHOOD_BOUNDS;
    for (const [x, z] of [
      [minX, minZ],
      [maxX, maxZ],
    ] as const)
      expect(readMotion(writeMotion(motionWith({ x, z })))).not.toBeNull();
    const outfit = OUTFITS.length - 1;
    expect(readMotion(writeMotion(motionWith({ outfit })))?.outfit).toBe(outfit);
  });

  it('is turned down as a whole when any of it makes no sense', () => {
    const good = writeMotion(createMotion());
    expect(readMotion(good)).not.toBeNull();
    const at = (field: (typeof MOTION_FIELDS)[number], value: unknown): unknown[] =>
      good.map((number, index) => (MOTION_FIELDS[index] === field ? value : number));
    for (const bad of [
      null,
      'x',
      {},
      [],
      good.slice(1),
      [...good, 0],
      at('x', 1e6),
      at('y', null),
      at('z', '3'),
      at('x', Number.NaN),
      at('time', -1),
      at('outfit', 1.5),
      at('leftArm', 99),
      at('bicycle', 3),
    ])
      expect(readMotion(bad), JSON.stringify(bad)).toBeNull();
  });

  it('is mixed with the next: straight, the short way round, or at once', () => {
    const [from, to, out] = [
      motionWith({ x: 0, facing: 3, sandals: 2 }),
      motionWith({ x: 2, facing: -3, sandals: 1 }),
      createMotion(),
    ];
    mixMotion(from, to, 0.5, out);
    expect(out.x).toBe(1);
    // Over the back, not once around the front.
    expect(Math.abs(wrapAngle(out.facing))).toBeCloseTo(Math.PI);
    expect(out.sandals).toBe(2);
    mixMotion(from, to, 1, out);
    expect(out.sandals).toBe(1);
  });
});

describe('the village that is shared', () => {
  it('has room for every state that a dog can be in', () => {
    const last = dogWith({ dog: DOG_COUNT - 1, state: DOG_STATES.length - 1 });
    expect(DOG_TABLE.read(DOG_TABLE.write(last))).toEqual(last);
  });
});

describe('codes and names', () => {
  it('makes codes that can be read out, and reads what people make of them', () => {
    let next = 0;
    const code = createCode((below) => (next += 7) % below);
    expect(code).toHaveLength(CODE_LENGTH);
    expect(readCode(code)).toBe(code);
    expect(readCode(` ${code.toLowerCase().slice(0, 2)} - ${code.slice(2)} `)).toBe(code);
    for (const letter of 'O0I1L') expect(CODE_ALPHABET).not.toContain(letter);
    for (const bad of ['', 'ABCD', 'ABCDEF', 'ABCD0', 'ABC!E']) expect(readCode(bad)).toBeNull();
  });

  it('keeps names of any language, and nothing that is not to be seen', () => {
    expect(cleanName('  Bé   Út ')).toBe('Bé Út');
    expect(cleanName('Tí\u202E\u0000\n')).toBe('Tí');
    expect(cleanName('\u200B\t ')).toBe('');
    // Letters with marks of their own count as one, and none is cut in two.
    expect(cleanName('e\u0302\u0301'.repeat(NAME_LENGTH + 3))).toBe('\u1EBF'.repeat(NAME_LENGTH));
    expect(cleanName('👩‍🌾'.repeat(2)).length).toBeGreaterThan(0);
  });
});

describe('messages', () => {
  const member = { seat: 1, name: 'Na', away: false, puppy: 'Bông' };
  const kept = {
    dogs: [dogWith({ dog: 2, x: 4, state: 3 })],
    sandals: [
      { state: 1, x: 1, y: 2, z: 3, yaw: 1, spin: 4 },
      { state: 0, x: 0, y: 0, z: 0, yaw: 0, spin: 0 },
    ],
    ferry: ferryWith({ trip: 3, crossing: 1, gone: 0.5 }),
  };
  const keepers = Array.from({ length: KEPT_COUNT }, () => 0);
  const hiding: HideState = {
    ...{ phase: 'seek', left: 61.5, round: 2, seed: 7, caught: FIRST_KID, ending: null, safe: [] },
    players: [
      { who: 0, role: 'seeks', points: 2, toots: 0 },
      { who: FIRST_KID, role: 'found', points: 0, toots: 0 },
      { who: 1, role: 'hides', points: 6, toots: 1 },
    ],
  };
  const raiding: RaidState = {
    ...{ phase: 'raid', left: 80.25, round: 1, bare: [3, 9], basket: 4, goal: 12 },
    ...{ caught: FIRST_RAIDER, catches: 1, ending: null },
    players: [
      { who: 0, role: 'picks', points: 4, load: [3, 9] },
      { who: FIRST_RAIDER, role: 'sorry', points: 0, load: [] },
      { who: GRANNY, role: 'guards', points: 2, load: [] },
    ],
  };
  const tugging: TugState = {
    ...{ phase: 'pull', left: 20, round: 3, beat: 4, rope: -0.72, before: -0.5, won: null },
    players: [
      { who: 15, role: 'pulls', side: 0, points: 3 },
      { who: FIRST_PULLER + 5, role: 'pulls', side: 1, points: 0 },
    ],
  };
  const racing: RaceState = {
    ...{ phase: 'race', left: 0.4, round: 2, beat: 17, won: 1 },
    ...{ gone: [61.25, 58.5], before: [57.75, 55], together: [true, false] },
    players: [
      { who: 3, role: 'rows', side: 0, seat: 2, points: 6 },
      { who: 15, role: 'waits', side: 1, seat: null, points: 0 },
    ],
  };
  const heist: HeistState = {
    ...{ phase: 'heist', left: 80.25, round: 2, basket: [0, 11], goal: 6, appetite: 0.41 },
    ...{ waves: { count: 9, by: FIRST_HELPER + 1 }, bolts: { count: 1, by: 0 } },
    ...{ whistles: { count: 0, by: null }, alarms: { count: 2, by: 0 } },
    ...{ bites: { count: 1, by: 0 }, ending: 'time-up' },
    players: [
      { who: 0, role: 'sneaks', points: 4, load: [3, 9] },
      { who: FIRST_HELPER, role: 'watches', points: 2, load: [] },
    ],
  };
  const fromWindows: ClientMessage[] = [
    { type: 'create', protocol: PROTOCOL, name: 'Tí' },
    { type: 'join', protocol: PROTOCOL, code: 'ABCDE', name: 'Na' },
    { type: 'resume', protocol: PROTOCOL, code: 'ABCDE', token: 't' },
    { type: 'report', report: reportWith({}, kept) },
    { type: 'report', report: reportWith() },
    { type: 'take', dog: 6 },
    { type: 'lure', dog: 0, x: 1.5, z: -3 },
    { type: 'hide', act: 'call', by: 1, whom: null },
    { type: 'hide', act: 'find', by: 0, whom: FIRST_KID + 2 },
    { type: 'raid', act: 'pick', by: 1, what: RIPE_COUNT - 1 },
    { type: 'raid', act: 'catch', by: GRANNY, what: 1 },
    { type: 'tug', act: 'pull', effort: 100 },
    { type: 'tug', act: 'change', effort: 0 },
    { type: 'race', act: 'row', effort: 100 },
    { type: 'race', act: 'quit', effort: 0 },
    { type: 'heist', act: 'take', by: 1, what: PAIR_COUNT - 1 },
    { type: 'heist', act: 'post', by: FIRST_HELPER + 1, what: 2 },
    { type: 'away', away: true },
    { type: 'stroll', protocol: PROTOCOL, name: 'Tí' },
    { type: 'phrase', phrase: 0 },
    { type: 'puppy', name: 'Bông Xù' },
    { type: 'puppy', name: '' },
    { type: 'leave' },
  ];
  const friends = { open: false, clock: null };
  const open = { open: true, clock: 12.5 };
  const fromServer: ServerMessage[] = [
    { type: 'welcome', code: 'ABCDE', token: 't', seat: 1, members: [member], keepers, ...friends },
    { type: 'welcome', code: 'ABCDE', token: 't', seat: 15, members: [member], keepers, ...open },
    { type: 'phrased', seat: 15, phrase: PHRASE_COUNT - 1 },
    { type: 'refused', reason: 'full' },
    { type: 'member', member },
    { type: 'left', seat: 3 },
    { type: 'report', seat: 0, report: reportWith({}, kept) },
    { type: 'keepers', keepers },
    { type: 'lure', dog: 0, x: 1.5, z: -3 },
    { type: 'hiding', game: null },
    { type: 'hiding', game: hiding },
    { type: 'raiding', game: null },
    { type: 'raiding', game: raiding },
    { type: 'tugging', game: null },
    { type: 'tugging', game: tugging },
    { type: 'racing', game: null },
    { type: 'racing', game: racing },
    { type: 'heist', game: null },
    { type: 'heist', game: heist },
  ];

  it('are read as they were written', () => {
    for (const message of fromWindows)
      expect(readClientMessage(writeMessage(message))).toEqual(message);
    for (const message of fromServer)
      expect(readServerMessage(writeMessage(message))).toEqual(message);
  });

  it('are nothing at all when anything about them is wrong', () => {
    const still = JSON.stringify(writeMotion(createMotion()));
    for (const text of [
      '',
      '{',
      'null',
      '7',
      '[]',
      '{"type":"shout"}',
      '{"type":"create","name":"Tí"}',
      '{"type":"join","protocol":1,"code":7,"name":"Na"}',
      '{"type":"resume","protocol":1,"code":"ABCDE"}',
      '{"type":"report","motion":[1,2]}',
      `{"type":"report","motion":${still},"dogs":[[1]]}`,
      `{"type":"report","motion":${still},"dogs":"all"}`,
      `{"type":"report","motion":${still},"ferry":7}`,
      `{"type":"take","dog":${String(DOG_COUNT)}}`,
      '{"type":"lure","dog":1,"x":"here","z":0}',
      '{"type":"away","away":"yes"}',
      '{"type":"hide","act":"win","by":0,"whom":null}',
      '{"type":"hide","act":"find","by":-1,"whom":null}',
      '{"type":"hide","act":"find","by":0,"whom":"Na"}',
      '{"type":"raid","act":"steal","by":0,"what":0}',
      '{"type":"raid","act":"pick","by":0}',
      `{"type":"raid","act":"pick","by":0,"what":${String(GRANNY + 1)}}`,
      '{"type":"tug","act":"pull","effort":101}',
      '{"type":"tug","act":"pull","effort":"all"}',
      '{"type":"tug","act":"let go","effort":0}',
      '{"type":"race","act":"row","effort":101}',
      '{"type":"race","act":"row"}',
      '{"type":"race","act":"swim","effort":0}',
      '{"type":"heist","act":"kick","by":0,"what":0}',
      '{"type":"heist","act":"take","by":0}',
      `{"type":"heist","act":"take","by":0,"what":${String(PAIR_COUNT)}}`,
      '{"type":"heist","act":"wave","by":99,"what":0}',
    ])
      expect(readClientMessage(text), text).toBeNull();
    for (const text of [
      'nonsense',
      '{"type":"welcome","code":"ABCDE","token":"t","seat":9,"members":[]}',
      '{"type":"welcome","code":"ABCDE","token":"t","seat":0,"members":[]}',
      '{"type":"keepers","keepers":[0,1]}',
      '{"type":"welcome","code":"ABCDE","token":"t","seat":0,"members":[{"seat":0}]}',
      '{"type":"refused","reason":"because"}',
      '{"type":"member","member":null}',
      '{"type":"left","seat":-1}',
      '{"type":"hiding"}',
      '{"type":"hiding","game":{"phase":"seek"}}',
      JSON.stringify({ type: 'raiding', game: { ...raiding, bare: [RIPE_COUNT] } }),
      JSON.stringify({ type: 'raiding', game: { ...raiding, players: [{ who: 0 }] } }),
      JSON.stringify({ type: 'tugging', game: { ...tugging, rope: 99 } }),
      JSON.stringify({ type: 'tugging', game: { ...tugging, won: 2 } }),
      JSON.stringify({ type: 'racing', game: { ...racing, gone: [61] } }),
      JSON.stringify({ type: 'racing', game: { ...racing, gone: [0, 9e9] } }),
      JSON.stringify({ type: 'racing', game: { ...racing, won: 2 } }),
      JSON.stringify({
        type: 'racing',
        game: { ...racing, players: [{ ...racing.players[0], who: FIRST_ROWER }] },
      }),
      JSON.stringify({
        type: 'racing',
        game: { ...racing, players: [{ ...racing.players[0], seat: 8 }] },
      }),
      JSON.stringify({ type: 'heist', game: { ...heist, basket: [PAIR_COUNT] } }),
      JSON.stringify({ type: 'heist', game: { ...heist, appetite: 7 } }),
      JSON.stringify({ type: 'heist', game: { ...heist, whistles: 3 } }),
      JSON.stringify({ type: 'heist', game: { ...heist, players: [{ who: 0 }] } }),
      '{"type":"report","seat":0,"motion":[]}',
      '{"type":"create","protocol":1,"name":"Tí"}',
    ])
      expect(readServerMessage(text), text).toBeNull();
  });
});

describe('the rooms', () => {
  it('lets one open a room and another in with its code, and tells each of the other', () => {
    const { hall } = createHall();
    const host = new FakeWindow(hall).create('Tí');
    const { code, seat, members } = host.welcome;
    expect(readCode(code)).toBe(code);
    expect(seat).toBe(0);
    // Away until their window says that they play.
    expect(members).toEqual([{ seat: 0, name: 'Tí', away: true, puppy: '' }]);
    host.news();

    const guest = new FakeWindow(hall).join(code.toLowerCase(), ' Na ');
    expect(guest.welcome.seat).toBe(1);
    expect(guest.welcome.members.map(({ name }) => name)).toEqual(['Tí', 'Na']);
    const na = { seat: 1, name: 'Na', away: true, puppy: '' };
    expect(host.news()).toEqual([{ type: 'member', member: na }]);
    guest.say({ type: 'away', away: false });
    // Tí has not begun to play: until then the village is Na's to look after.
    const keepers = Array.from({ length: KEPT_COUNT }, () => 1);
    expect(host.news()).toEqual([
      { type: 'member', member: { ...na, away: false } },
      { type: 'keepers', keepers },
    ]);
    // Nobody is told the token of another.
    expect(JSON.stringify(host.told)).not.toContain(guest.welcome.token);
    expect(hall.rooms).toBe(1);
  });

  it('passes on how somebody moves, to the others only, and to who comes later', () => {
    const { hall } = createHall();
    const host = new FakeWindow(hall).create('Tí');
    const { code } = host.welcome;
    const guest = new FakeWindow(hall).join(code, 'Na');
    host.news();
    guest.news();
    const report = reportWith({ time: 1, x: 3 });
    guest.say({ type: 'report', report });
    expect(host.news()).toEqual([{ type: 'report', seat: 1, report }]);
    expect(guest.news()).toEqual([]);

    const late = new FakeWindow(hall).join(code, 'Bi');
    expect(late.told.filter(({ type }) => type === 'report')).toEqual([
      { type: 'report', seat: 1, report },
    ]);
    // One that cannot keep up is spared the next report, but not the news.
    host.news();
    host.backlog = 1e6;
    guest.say({ type: 'report', report });
    guest.say({ type: 'leave' });
    expect(host.news()).toEqual([{ type: 'left', seat: 1 }]);
  });

  it('tells whoever it is about, and nobody else, what was done for their animals', () => {
    const { hall, wait } = createHall();
    const host = new FakeWindow(hall).create('Tí');
    const { code } = host.welcome;
    const [na, bi] = ['Na', 'Bi'].map((name) => new FakeWindow(hall).join(code, name));
    if (!na || !bi) throw new Error('Nobody came');
    const caredFor = (window: FakeWindow): ServerMessage[] =>
      window.news().filter(({ type }) => type === 'cared');
    for (const window of [host, na, bi]) window.news();
    na.say({ type: 'care', to: 0, deed: 2 });
    expect(caredFor(host)).toEqual([{ type: 'cared', seat: 1, deed: 2 }]);
    expect([...caredFor(na), ...caredFor(bi)]).toEqual([]);
    // Nobody is thanked for what they do for themselves, nor for somebody who is not there.
    wait(60);
    for (const to of [1, 7]) na.say({ type: 'care', to, deed: 0 });
    for (const window of [host, na, bi]) expect(caredFor(window)).toEqual([]);
    // Nor is anything done that cannot be done.
    wait(60);
    for (const text of ['"to":0,"deed":99', '"to":0,"deed":-1', '"to":0', '"to":"0","deed":1'])
      na.babble(`{"type":"care",${text}}`);
    expect(caredFor(host)).toEqual([]);
    // Whoever says it over and over again is not heard for a while.
    wait(60);
    for (let time = 0; time < 30; time += 1) na.say({ type: 'care', to: 0, deed: 4 });
    const heard = caredFor(host).length;
    expect(heard).toBeGreaterThan(1);
    expect(heard).toBeLessThan(6);
  });

  it('keeps a game of trốn tìm, and believes nobody who points from the other end of the village', () => {
    const { hall } = createHall();
    const host = new FakeWindow(hall).create('Tí').say({ type: 'away', away: false });
    const { code } = host.welcome;
    const guest = new FakeWindow(hall).join(code, 'Na').say({ type: 'away', away: false });
    const last = (window: FakeWindow): HideState | null => {
      const told = window.told.filter((message) => message.type === 'hiding').at(-1);
      if (!told) throw new Error('Told nothing of the game');
      return told.game;
    };
    const roleOf = (who: number): string | undefined =>
      last(guest)?.players.find((player) => player.who === who)?.role;
    host.say({ type: 'hide', act: 'call', by: 0, whom: null });
    expect(last(guest)).toMatchObject({ phase: 'gather', players: [{ who: 0, role: 'ready' }] });
    // Whoever is meant, one can only speak for oneself.
    guest.say({ type: 'hide', act: 'call', by: 0, whom: null });
    expect(last(host)?.players.map(({ who }) => who)).toEqual([0, 1]);
    hall.tick(HIDE_RULES.gather);
    expect(last(guest)?.phase).toBe('count');
    expect(last(guest)?.players.filter(({ who }) => isKid(who)).length).toBeGreaterThan(0);
    hall.tick(HIDE_RULES.count.people);
    expect([last(guest)?.phase, roleOf(0), roleOf(1)]).toEqual(['seek', 'seeks', 'hides']);

    const stand = (window: FakeWindow, x: number): void => {
      window.say({ type: 'report', report: reportWith({ x }) });
    };
    const point = { type: 'hide', act: 'find', by: 0, whom: 1 } as const;
    host.say(point);
    expect(roleOf(1), 'nobody knows where they are').toBe('hides');
    stand(host, 0);
    stand(guest, 40);
    host.say(point);
    expect(roleOf(1), 'too far away').toBe('hides');
    // Nor does whoever hides find anybody, nor a child for them while others play.
    guest.say({ type: 'hide', act: 'find', by: 1, whom: 0 });
    guest.say({ type: 'hide', act: 'find', by: FIRST_KID, whom: 1 });
    expect(roleOf(1)).toBe('hides');
    stand(guest, 2);
    host.say(point);
    expect(roleOf(1)).toBe('found');

    // Whoever comes later hears of it, with the time that is left by then.
    hall.tick(10);
    const late = new FakeWindow(hall).join(code, 'Bi');
    expect(last(late)?.left).toBeCloseTo(HIDE_RULES.seek.person - 10, 1);
    host.vanish();
    expect(last(guest)?.players.some(({ who }) => who === 0)).toBe(false);
    guest.say({ type: 'leave' });
    hall.tick(HIDE_RULES.gather);
    expect(last(late)).toBeNull();
  });

  it('keeps the game in the garden, and only who is alone in it thinks for the village', () => {
    const { hall } = createHall();
    const host = new FakeWindow(hall).create('Tí').say({ type: 'away', away: false });
    const guest = new FakeWindow(hall).join(host.welcome.code, 'Na');
    guest.say({ type: 'away', away: false });
    const last = (window: FakeWindow): RaidState | null =>
      window.told.filter((message) => message.type === 'raiding').at(-1)?.game ?? null;
    const roleOf = (who: number): string | undefined =>
      last(guest)?.players.find((player) => player.who === who)?.role;
    host.say({ type: 'raid', act: 'call', by: 0, what: 0 });
    hall.tick(RAID_RULES.gather);
    hall.tick(RAID_RULES.doze);
    expect([last(guest)?.phase, roleOf(0), roleOf(GRANNY)]).toEqual(['raid', 'picks', 'guards']);
    // Somebody who only looks on does not catch anybody with the hands of bà Tám...
    guest.say({ type: 'raid', act: 'catch', by: GRANNY, what: 0 });
    // ...nor when they wait for the next round; and it goes on for whoever is in this one.
    guest.say({ type: 'raid', act: 'call', by: 1, what: 0 });
    guest.say({ type: 'raid', act: 'catch', by: GRANNY, what: 0 });
    expect([roleOf(0), roleOf(1)]).toEqual(['picks', 'waits']);
    host.say({ type: 'raid', act: 'pick', by: FIRST_RAIDER, what: 5 });
    host.say({ type: 'raid', act: 'catch', by: GRANNY, what: FIRST_RAIDER });
    expect([roleOf(FIRST_RAIDER), last(guest)?.bare]).toEqual(['sorry', [5]]);
    // Nobody can send bà Tám away.
    host.say({ type: 'raid', act: 'quit', by: GRANNY, what: 0 });
    expect(last(guest)?.players.map(({ who }) => who)).not.toContain(0);
  });

  it('believes nobody who catches somebody from the other end of the garden', () => {
    const { hall } = createHall();
    const host = new FakeWindow(hall).create('Tí').say({ type: 'away', away: false });
    const guest = new FakeWindow(hall).join(host.welcome.code, 'Na');
    guest.say({ type: 'away', away: false });
    const last = (): RaidState | null =>
      host.told.filter((message) => message.type === 'raiding').at(-1)?.game ?? null;
    host.say({ type: 'raid', act: 'call', by: 0, what: 0 });
    guest.say({ type: 'raid', act: 'call', by: 1, what: 0 });
    hall.tick(RAID_RULES.gather);
    hall.tick(RAID_RULES.doze);
    expect(last()?.players.map(({ role }) => role)).toEqual(['guards', 'picks']);
    const stand = (window: FakeWindow, x: number): void => {
      window.say({ type: 'report', report: reportWith({ x }) });
    };
    const grab = { type: 'raid', act: 'catch', by: 0, what: 1 } as const;
    host.say(grab);
    stand(host, 0);
    stand(guest, 9);
    host.say(grab);
    expect(last()?.catches).toBe(0);
    stand(guest, 2);
    host.say(grab);
    expect([last()?.catches, last()?.caught]).toEqual([1, 1]);
  });

  it('keeps lấy lại dép, and has nobody do anything for others than the children who help them', () => {
    const { hall } = createHall();
    const host = new FakeWindow(hall).create('Tí').say({ type: 'away', away: false });
    const guest = new FakeWindow(hall).join(host.welcome.code, 'Na');
    guest.say({ type: 'away', away: false });
    const last = (window: FakeWindow): HeistState | null =>
      window.told.filter((message) => message.type === 'heist').at(-1)?.game ?? null;
    const seen = (who: number) => last(guest)?.players.find((player) => player.who === who);
    const [lure, watch] = [FIRST_HELPER + 1, FIRST_HELPER];
    const [sneaks, lures, watches] = [0, 1, 2];
    host.say({ type: 'heist', act: 'call', by: 0, what: 0 });
    hall.tick(HEIST_RULES.gather);
    expect(last(guest)?.phase).toBe('ready');
    host.say({ type: 'heist', act: 'post', by: lure, what: lures });
    host.say({ type: 'heist', act: 'post', by: watch, what: watches });
    hall.tick(HEIST_RULES.ready);
    expect([seen(0)?.role, seen(lure)?.role, seen(watch)?.role]).toEqual([
      ...[HEIST_POSTS[sneaks], HEIST_POSTS[lures], HEIST_POSTS[watches]],
    ]);

    // Somebody who only looks on, or waits for the next round, has no say in it: neither for the
    // children, nor for whoever plays, nor for themselves.
    for (const waits of [false, true]) {
      if (waits) guest.say({ type: 'heist', act: 'call', by: 1, what: 0 });
      const before = JSON.stringify({ ...last(guest), players: seen(0) });
      for (const by of [0, 1, lure, watch]) {
        guest.say({ type: 'heist', act: 'post', by, what: lures });
        for (const act of ['wave', 'whistle', 'unload', 'alarm', 'bitten'] as const)
          guest.say({ type: 'heist', act, by, what: 0 });
        guest.say({ type: 'heist', act: 'take', by, what: 4 });
      }
      expect(JSON.stringify({ ...last(guest), players: seen(0) })).toBe(before);
    }
    // `call` and `quit` are always about oneself: nobody sends anybody else away.
    guest.say({ type: 'heist', act: 'quit', by: 0, what: 0 });
    expect([seen(0)?.role, seen(1)]).toEqual(['sneaks', undefined]);

    // Whoever is alone thinks for the children; the referee sees to the rest.
    host.say({ type: 'heist', act: 'wave', by: lure, what: 0 });
    host.say({ type: 'heist', act: 'wave', by: lure, what: 0 });
    host.say({ type: 'heist', act: 'whistle', by: lure, what: 0 });
    expect([last(guest)?.waves.count, last(guest)?.whistles.count]).toEqual([1, 0]);
    for (const what of [4, 4, 5, 6]) {
      host.say({ type: 'heist', act: 'take', by: 0, what });
      hall.tick(HEIST_RULES.take);
    }
    expect(seen(0)?.load).toEqual([4, 5]);
    host.say({ type: 'heist', act: 'unload', by: 0, what: 0 });
    expect([last(guest)?.basket, seen(0)?.points, seen(lure)?.points]).toEqual([[4, 5], 4, 2]);

    // Nobody can send one of the children away: whoever tries goes themselves.
    host.say({ type: 'heist', act: 'quit', by: lure, what: 0 });
    expect(last(guest)).toBeNull();
  });

  it('has no children for two, who then have to do everything themselves', () => {
    const { hall } = createHall();
    const host = new FakeWindow(hall).create('Tí').say({ type: 'away', away: false });
    const guest = new FakeWindow(hall).join(host.welcome.code, 'Na');
    guest.say({ type: 'away', away: false });
    const last = (): HeistState | null =>
      guest.told.filter((message) => message.type === 'heist').at(-1)?.game ?? null;
    host.say({ type: 'heist', act: 'call', by: 0, what: 0 });
    guest.say({ type: 'heist', act: 'call', by: 0, what: 0 });
    // Everybody who is there wants to play: nobody waits any longer.
    hall.tick(0.6);
    hall.tick(HEIST_RULES.ready);
    expect(last()?.players.map(({ who }) => who)).toEqual([0, 1]);
    expect(last()?.goal).toBe(HEIST_RULES.goal.first + HEIST_RULES.goal.each);
    host.say({ type: 'heist', act: 'post', by: FIRST_HELPER, what: 1 });
    host.say({ type: 'heist', act: 'post', by: 1, what: 1 });
    expect(last()?.players.map(({ role }) => role)).toEqual(['sneaks', 'sneaks']);
    // One of them goes for good, and their window with them: the other one goes on.
    host.say({ type: 'leave' });
    expect(last()).toMatchObject({ phase: 'heist', players: [{ who: 1 }] });
  });

  it('counts what everybody pulls on the rope', () => {
    const { hall } = createHall();
    const host = new FakeWindow(hall).create('Tí').say({ type: 'away', away: false });
    const guest = new FakeWindow(hall).join(host.welcome.code, 'Na');
    guest.say({ type: 'away', away: false });
    const last = (): TugState | null =>
      guest.told.filter((message) => message.type === 'tugging').at(-1)?.game ?? null;
    for (const window of [host, guest]) window.say({ type: 'tug', act: 'call', effort: 0 });
    expect(last()?.players.map(({ side }) => side)).toEqual([0, 1]);
    hall.tick(TUG_RULES.gather);
    hall.tick(TUG_RULES.ready);
    expect(last()).toMatchObject({ phase: 'pull', beat: 0 });
    host.say({ type: 'tug', act: 'pull', effort: 100 });
    hall.tick(TUG_RULES.beat);
    expect(last()?.beat).toBe(1);
    // Whoever goes leaves the children to it.
    host.vanish();
    expect(last()?.players.some(({ who }) => who === 0)).toBe(false);
    expect(last()?.phase).toBe('pull');
  });

  it('has both boats go as well as those in them row', () => {
    const { hall } = createHall();
    const host = new FakeWindow(hall).create('Tí').say({ type: 'away', away: false });
    const guest = new FakeWindow(hall).join(host.welcome.code, 'Na');
    guest.say({ type: 'away', away: false });
    const last = (): RaceState | null =>
      guest.told.filter((message) => message.type === 'racing').at(-1)?.game ?? null;
    for (const window of [host, guest]) window.say({ type: 'race', act: 'call', effort: 0 });
    expect(last()?.players.map(({ side }) => side)).toEqual([0, 1]);
    hall.tick(RACE_RULES.gather);
    hall.tick(RACE_RULES.ready);
    expect(last()).toMatchObject({ phase: 'race', beat: 0, gone: [0, 0] });
    host.say({ type: 'race', act: 'row', effort: 100 });
    hall.tick(beatLength(0));
    const [first = 0, second = 0] = last()?.gone ?? [];
    expect(last()).toMatchObject({ beat: 1, before: [0, 0], together: [true, false] });
    expect(first).toBeGreaterThan(second + 1);
    // Whoever goes leaves their seat to the village.
    host.vanish();
    expect(last()?.players.some(({ who }) => who === 0)).toBe(false);
    expect(last()?.phase).toBe('race');
  });

  it('has one window at a time keep each dog, and believes nobody else about it', () => {
    const { hall } = createHall();
    const host = new FakeWindow(hall).create('Tí');
    const { code } = host.welcome;
    host.say({ type: 'away', away: false });
    const guest = new FakeWindow(hall).join(code, 'Na');
    guest.say({ type: 'away', away: false });
    const everything = Array.from({ length: KEPT_COUNT }, () => 0);
    expect(guest.welcome.keepers).toEqual(everything);
    const tell = (window: FakeWindow, loose: 0 | 1): void => {
      const dogs = [dogWith({ dog: 2, loose }), dogWith({ dog: 3, loose })];
      window.say({ type: 'report', report: reportWith({}, { dogs, ferry: ferryWith() }) });
    };
    const heard = (window: FakeWindow): unknown[] =>
      window
        .news()
        .flatMap((message) =>
          message.type === 'report' ? [[message.report.dogs.length, message.report.ferry]] : [],
        );
    guest.news();
    tell(host, 0);
    expect(heard(guest)).toEqual([[2, ferryWith()]]);

    // It is busy with somebody: whoever asks for it now does not get it.
    host.news();
    guest.say({ type: 'take', dog: 2 });
    expect([...host.news(), ...guest.news()]).toEqual([]);
    tell(host, 1);
    guest.news();
    guest.say({ type: 'take', dog: 2 });
    const keepers = everything.map((_, index) => (index === 2 ? 1 : 0));
    expect(host.news()).toEqual([{ type: 'keepers', keepers }]);
    expect(guest.news()).toEqual([{ type: 'keepers', keepers }]);
    // From now on only the new keeper is heard about it, and only about what is theirs.
    tell(host, 1);
    tell(guest, 1);
    expect(heard(guest)).toEqual([[1, ferryWith()]]);
    expect(heard(host)).toEqual([[1, null]]);

    // A sandal beside it is for whoever keeps it.
    host.say({ type: 'lure', dog: 2, x: 1, z: 2 });
    guest.say({ type: 'lure', dog: 2, x: 1, z: 2 });
    expect(guest.news()).toEqual([{ type: 'lure', dog: 2, x: 1, z: 2 }]);
    expect(host.news()).toEqual([]);
  });

  it('leaves the dogs and the ferry to somebody who is there', () => {
    const { hall } = createHall();
    const host = new FakeWindow(hall).create('Tí');
    host.say({ type: 'away', away: false });
    const guest = new FakeWindow(hall).join(host.welcome.code, 'Na');
    guest.news();
    // With nobody else playing they stay with whoever only looks into the menu.
    host.say({ type: 'away', away: true });
    expect(guest.news().map(({ type }) => type)).toEqual(['member']);
    guest.say({ type: 'away', away: false });
    const theirs = { type: 'keepers', keepers: Array.from({ length: KEPT_COUNT }, () => 1) };
    expect(guest.news()).toEqual([theirs]);
    // Coming back takes nothing from anybody; asking does, but never the ferry.
    host.say({ type: 'away', away: false });
    host.say({ type: 'take', dog: 0 });
    const shared = host.news().at(-1);
    expect(shared?.type === 'keepers' && [shared.keepers[0], shared.keepers[FERRY]]).toEqual([
      0, 1,
    ]);
    guest.vanish();
    expect(host.news().at(-1)).toEqual({
      type: 'keepers',
      keepers: Array.from({ length: KEPT_COUNT }, () => 0),
    });
  });

  it('keeps rooms apart', () => {
    const { hall } = createHall();
    const [here, there] = [new FakeWindow(hall).create('Tí'), new FakeWindow(hall).create('Na')];
    expect(here.welcome.code).not.toBe(there.welcome.code);
    here.news();
    there.say({ type: 'report', report: reportWith() });
    expect(here.news()).toEqual([]);
  });

  it('turns away whom it has to, says why, and closes the door', () => {
    const { hall } = createHall();
    const { code } = new FakeWindow(hall).create('Tí').welcome;
    const lost = new FakeWindow(hall).join('ZZZZZ', 'Na');
    expect([lost.refusal, lost.closed]).toEqual(['no-room', true]);
    expect(new FakeWindow(hall).join('what?', 'Na').refusal).toBe('no-room');
    const old = new FakeWindow(hall).say({ type: 'join', protocol: 0, code, name: 'Na' });
    expect(old.refusal).toBe('outdated');
    for (let seat = 1; seat < SEAT_COUNT; seat += 1)
      expect(new FakeWindow(hall, String(seat)).join(code, 'Na').welcome.seat).toBe(seat);
    expect(new FakeWindow(hall, 'late').join(code, 'Na').refusal).toBe('full');
  });

  it('tells two of the same name apart, and calls somebody without one something', () => {
    const { hall } = createHall();
    const { code } = new FakeWindow(hall).create('Tí').welcome;
    new FakeWindow(hall).join(code, 'Tí');
    const third = new FakeWindow(hall).join(code, 'Tí');
    expect(third.welcome.members.map(({ name }) => name)).toEqual(['Tí', 'Tí 2', 'Tí 3']);
    expect(new FakeWindow(hall).join(code, '\u200B').welcome.members[3]?.name).toBe('?');
  });

  it('tells what somebody calls their puppy, also to who comes later; to strangers nothing rude', () => {
    const { hall } = createHall();
    const host = new FakeWindow(hall).create('Tí');
    const { code } = host.welcome;
    const guest = new FakeWindow(hall).join(code, 'Na');
    host.news();
    guest.news();
    guest.say({ type: 'puppy', name: ' Bông \n Xù ' });
    const na = { seat: 1, name: 'Na', away: true, puppy: 'Bông Xù' };
    expect([host.news(), guest.news()]).toEqual([[{ type: 'member', member: na }], []]);
    // The same again is no news.
    guest.say({ type: 'puppy', name: 'Bông Xù' });
    expect(host.news()).toEqual([]);
    const { welcome } = new FakeWindow(hall).join(code, 'Bi');
    expect(welcome.members.map(({ puppy }) => puppy)).toEqual(['', 'Bông Xù', '']);

    const one = new FakeWindow(hall, 'one').say({ type: 'stroll', protocol: PROTOCOL, name: 'A' });
    const two = new FakeWindow(hall, 'two').say({ type: 'stroll', protocol: PROTOCOL, name: 'B' });
    one.news();
    two.say({ type: 'puppy', name: 'fuck' });
    expect(one.news()).toEqual([]);
    two.say({ type: 'puppy', name: 'Mít' });
    expect(one.news()).toMatchObject([{ type: 'member', member: { puppy: 'Mít' } }]);
  });

  it('keeps the place of somebody whose connection breaks, for a while', () => {
    const { hall, wait } = createHall();
    const host = new FakeWindow(hall).create('Tí');
    const { code } = host.welcome;
    const guest = new FakeWindow(hall).join(code, 'Na');
    const { token } = guest.welcome;
    guest.say({ type: 'away', away: false });
    host.news();
    guest.vanish();
    const away = { type: 'member', member: { seat: 1, name: 'Na', away: true, puppy: '' } };
    expect(host.news()).toEqual([away]);
    wait(GRACE_TIME - 1);
    const back = new FakeWindow(hall).resume(code, token);
    expect(back.welcome).toMatchObject({ seat: 1, token });
    expect(host.news()).toMatchObject([{ type: 'member', member: { seat: 1, away: false } }]);

    back.vanish();
    wait(GRACE_TIME + 1);
    expect(host.news().at(-1)).toEqual({ type: 'left', seat: 1 });
    expect(new FakeWindow(hall).resume(code, token).refusal).toBe('no-room');
    expect(new FakeWindow(hall).resume(code, 'a guess').refusal).toBe('no-room');
  });

  it('takes somebody back before it has noticed that their old connection is dead', () => {
    const { hall } = createHall();
    const host = new FakeWindow(hall).create('Tí');
    const { code, token } = host.welcome;
    const again = new FakeWindow(hall).resume(code, token);
    expect(again.welcome.seat).toBe(0);
    expect(host.closed).toBe(true);
    // The end of the old one, when it comes, is not the end of the new one.
    host.vanish();
    const guest = new FakeWindow(hall).join(code, 'Na');
    expect(again.news().at(-1)).toMatchObject({ type: 'member', member: { name: 'Na' } });
    expect(guest.welcome.members).toHaveLength(2);
  });

  it('gives a free place to the next, and closes a room that stays empty', () => {
    const { hall, wait } = createHall();
    const host = new FakeWindow(hall).create('Tí');
    const { code } = host.welcome;
    host.say({ type: 'leave' });
    expect(host.closed).toBe(true);
    // Long enough to load the page again.
    wait(50);
    const back = new FakeWindow(hall).join(code, 'Tí');
    expect(back.welcome.seat).toBe(0);
    back.say({ type: 'leave' });
    wait(61);
    expect(hall.rooms).toBe(0);
    expect(new FakeWindow(hall).join(code, 'Tí').refusal).toBe('no-room');
  });

  it('is not impressed by nonsense, silence, floods or guessing', () => {
    const { hall, wait, clock } = createHall({ capacity: 2 });
    const silent = new FakeWindow(hall);
    const host = new FakeWindow(hall).create('Tí');
    const { code } = host.welcome;
    host.babble('{"type":"report","motion":[9]}');
    host.babble('hello');
    // Already in a room: another one is for another connection.
    host.news();
    host.create('Tí');
    expect(host.news()).toEqual([]);
    wait(11);
    expect([silent.closed, host.closed]).toEqual([true, false]);

    const report = reportWith();
    const guest = new FakeWindow(hall).join(code, 'Na');
    host.news();
    for (let count = 0; count < 200; count += 1) guest.say({ type: 'report', report });
    expect(host.news().length).toBeLessThan(130);
    expect(guest.closed).toBe(false);
    for (let count = 0; count < 400; count += 1) guest.say({ type: 'report', report });
    expect(guest.closed).toBe(true);
    expect(host.news().at(-1)).toEqual({ type: 'left', seat: 1 });

    const guesses = Array.from({ length: 40 }, () =>
      new FakeWindow(hall, 'far').join('AAAAA', '?'),
    );
    expect(guesses.at(-1)?.refusal).toBe('busy');
    // Others are not made to wait for it, and in time neither is that address.
    new FakeWindow(hall, 'near').create('Bi');
    clock.now += 60;
    expect(new FakeWindow(hall, 'far').join('AAAAA', '?').refusal).toBe('no-room');
    expect(new FakeWindow(hall, 'other').create('Bi').refusal).toBe('busy');
    hall.close();
    expect(host.closed).toBe(true);
  });
});
