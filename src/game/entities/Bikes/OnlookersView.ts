import type { Vector3 } from 'three';
import { CylinderGeometry, Group, TorusGeometry, type Camera, type DataTexture } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import { createFolkLook, type FolkLook } from '../../../data/folk';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { SERVER, type Onlookers } from '../../pastimes/bikes/Onlookers';
import { Facets } from '../../world/kit/facets';
import { tube, turned } from '../../world/kit/shapes';
import type { FigureBoneName, FigurePart } from '../Figure/figureModel';
import { cheerAlong, drumRoll, fanOneself, holdTray, raiseFlag } from '../Figure/racePoses';
import type { FolkPose } from '../Folk/folkPoses';
import { WalkerCrew } from '../Folk/WalkerCrew';
import { HAND_DROP } from '../Player/playerRig';

/** Fixes what they look like: grown-ups and children, those at the line first. */
const AT_LINE = [
  { seed: 9101, child: false },
  { seed: 9112, child: true },
  { seed: 9123, child: false },
  { seed: 9134, child: true },
  { seed: 9146, child: false },
  { seed: 9157, child: true },
] as const;
const FLAGGER = 9171;
const DRUMMER = 9184;
const FANS = [9203, 9214, 9226, 9237, 9248] as const;

/** Where on whoever has it the tray is, from the shoulders down: its middle, and its height. */
export const TRAY = { y: 0.13, z: -0.4, radius: 0.23 } as const;

const on = (bone: FigureBoneName, parts: readonly ColoredPart[]): FigurePart[] =>
  parts.map((part) => ({ ...part, bone }));

/** Nón lá, held by its brim: it goes on from the hand, and its top looks away from the arm. */
function hatInHand(): ColoredPart[] {
  const [radius, height] = [0.225, 0.155];
  const y = -HAND_DROP - radius * 0.86;
  const cone = (inside: number) =>
    turned(
      [
        [radius, 0],
        [radius * 0.5, height * 0.53 - inside],
        [0.012, height - inside],
        [0, height - inside],
      ],
      20,
    ).rotateX(-Math.PI / 2);
  const rings = [0.02, 0.055, 0.09].map((up): ColoredPart => ({
    geometry: new TorusGeometry(radius * (1 - up / height) + 0.002, 0.005, 4, 20).translate(
      ...([0, 0, -up] as const),
    ),
    color: PALETTE.strawShade,
    y,
  }));
  return [
    { geometry: cone(0), color: PALETTE.straw, y },
    // Its inside, which is seen from below.
    { geometry: cone(0.006).scale(-1, 1, 1), color: PALETTE.strawShade, y },
    ...rings,
  ];
}

/** Cờ lệnh: a red pennant with a golden edge on a stick, which goes on from the hand. */
function startingFlag(): ColoredPart[] {
  const [end, long] = [-HAND_DROP - 0.72, 0.5];
  const cloth = new Facets();
  const edge = new Facets();
  const top = end + 0.03;
  for (const side of [-1, 1]) {
    const z = side * 0.004;
    const behind: readonly [number, number, number] = [0, top, -side * 9];
    cloth.triangle([0.012, top, z], [0.012, top + 0.38, z], [long, top + 0.19, z], behind);
    for (const [from, to] of [
      [top, top + 0.19],
      [top + 0.38, top + 0.19],
    ] as const) {
      const out = Math.sign(from - to) * 0.035;
      edge.quad(
        [0.012, from, z],
        [0.012, from + out, z],
        [long + 0.05, to + out * 0.2, z],
        [long, to, z],
        behind,
      );
    }
  }
  return [
    { geometry: tube([0, -HAND_DROP + 0.12, 0], [0, end, 0], 0.013, 6), color: PALETTE.bambooOld },
    { geometry: cloth.build(), color: PALETTE.plasticRed },
    { geometry: edge.build(), color: PALETTE.gold },
  ];
}

function drumstick(): ColoredPart[] {
  return [
    {
      geometry: tube([0, -HAND_DROP, 0.03], [0, -HAND_DROP - 0.1, -0.24], 0.011, 6, 0.016),
      color: PALETTE.wood,
    },
  ];
}

function tray(): ColoredPart[] {
  const { y, z, radius } = TRAY;
  return [
    {
      geometry: new CylinderGeometry(radius, radius * 0.9, 0.022, 20),
      color: '#D9C49A',
      ...{ y, z },
    },
    {
      geometry: new TorusGeometry(radius, 0.013, 6, 24).rotateX(Math.PI / 2),
      color: PALETTE.woodDark,
      ...{ y: y + 0.014, z },
    },
  ];
}

/** How the race stands for those who look on. */
export interface CrowdMoment {
  /** Seconds since the flag; -Infinity without a race. */
  readonly time: number;
  /** Whether somebody is about to come in, or comes in just now. */
  readonly finishing: boolean;
  /** Whether everybody who is through is handed a glass. */
  readonly serves: boolean;
}

/** Those who look on, whoever has the flag and whoever beats the drum; and those along the course. */
export class OnlookersView {
  readonly object = new Group();
  readonly #people: Onlookers;
  readonly #atLine: WalkerCrew;
  readonly #fans: WalkerCrew;
  #moment: CrowdMoment = { time: -Infinity, finishing: false, serves: false };
  /** How much the flag and the drum greet whoever comes in, from 0 to 1. */
  #greets = 0;
  #offers = 0;

  constructor(people: Onlookers, tones: DataTexture, heightAt: (x: number, z: number) => number) {
    this.#people = people;
    const { atLine, fans } = people;
    this.#atLine = new WalkerCrew(
      'race-crowd',
      atLine.map(({ body }) => body),
      [...AT_LINE.map(lookOf), lookOf({ seed: FLAGGER, child: false }), lookOf({ seed: DRUMMER })],
      tones,
      heightAt,
      [
        on('torso', tray()),
        ...AT_LINE.slice(1).map((_, index) => handsOf(index + 1)),
        on('right-forearm', startingFlag()),
        [...on('left-forearm', drumstick()), ...on('right-forearm', drumstick())],
      ],
    );
    this.#fans = new WalkerCrew(
      'race-fans',
      fans.map(({ body }) => body),
      FANS.map((seed, index) => lookOf({ seed, child: index % 2 === 1 })),
      tones,
      heightAt,
      FANS.map((_, index) => handsOf(index)),
    );
    this.object.name = 'race-onlookers';
    this.object.add(this.#atLine.object, this.#fans.object);
  }

  setOutlineDistance(distance: number): void {
    this.#atLine.setOutlineDistance(distance);
    this.#fans.setOutlineDistance(distance);
  }

  step(dt: number, moment: CrowdMoment): void {
    this.#moment = moment;
    this.#greets += ((moment.finishing ? 1 : 0) - this.#greets) * Math.min(dt * 5, 1);
    this.#offers += ((moment.serves ? 1 : 0) - this.#offers) * Math.min(dt * 5, 1);
    this.#atLine.step(dt);
    this.#fans.step(dt);
  }

  /** Poses whoever can be seen. Call after the camera has been placed. */
  update(alpha: number, camera: Camera): void {
    const { atLine, fans } = this.#people;
    const noneOf = (people: typeof atLine): boolean => people.every(({ mood }) => mood === 'gone');
    this.#atLine.update(
      ...([alpha, camera, noneOf(atLine), this.#pose, this.#feeling] as const),
      (index) => atLine[index]?.mood === 'gone',
    );
    this.#fans.update(
      ...([alpha, camera, noneOf(fans), this.#cheer, this.#delight] as const),
      (index) => fans[index]?.mood === 'gone',
    );
  }

  /** Where a spot over the tray is; null while nobody is to be seen with it. */
  trayAt(x: number, y: number, z: number, target: Vector3): Vector3 | null {
    if (this.#people.atLine[SERVER]?.mood === 'gone' || !this.#atLine.object.visible) return null;
    target.set(x, TRAY.y + 0.012 + y, TRAY.z + z);
    return this.#atLine.spotOn(SERVER, 'torso', target, target);
  }

  dispose(): void {
    this.#atLine.dispose();
    this.#fans.dispose();
  }

  readonly #pose = (index: number, pose: FolkPose): void => {
    const { joy, heed, flagger, drummer } = this.#people;
    const { time } = this.#moment;
    const clock = this.#atLine.clockOf(index);
    if (this.#people.atLine[index]?.mood === 'running') {
      // On the way the tray stays level, and the flag on the shoulder.
      if (index === SERVER) holdTray(pose, 0);
      else if (index === flagger) raiseFlag(pose, -Infinity, 0, clock);
      return;
    }
    pose.headYaw = heed[index] ?? 0;
    if (index === SERVER) {
      holdTray(pose, this.#offers);
      pose.bob += Math.abs(Math.sin(clock * 6)) * 0.03 * (joy[index] ?? 0) * (1 - this.#offers);
    } else if (index === flagger) raiseFlag(pose, time, this.#greets, clock);
    else if (index === drummer) drumRoll(pose, time, this.#greets, clock);
    else this.#cheers(index, pose, joy[index] ?? 0, clock);
  };

  readonly #cheer = (index: number, pose: FolkPose): void => {
    const { joy, heed, atLine } = this.#people;
    pose.headYaw = heed[atLine.length + index] ?? 0;
    this.#cheers(index, pose, joy[atLine.length + index] ?? 0, this.#fans.clockOf(index));
  };

  #cheers(index: number, pose: FolkPose, joy: number, clock: number): void {
    if (index % 3 === 0) fanOneself(pose, clock, 1 - joy);
    cheerAlong(pose, index, clock, joy);
  }

  readonly #feeling = (index: number): ExpressionId => this.#look(index);

  readonly #delight = (index: number): ExpressionId =>
    this.#look(this.#people.atLine.length + index);

  #look(index: number): ExpressionId {
    const { joy, flagger } = this.#people;
    const { time } = this.#moment;
    if (index === flagger && time > -4 && time < 1.4) return time > -0.2 ? 'singing' : 'determined';
    return (joy[index] ?? 0) > 0.4 ? 'laughing' : 'happy';
  }
}

const lookOf = ({ seed, child = true }: { seed: number; child?: boolean }): FolkLook =>
  createFolkLook({ seed, task: child ? 'play' : 'chat', child, hold: 'none', hat: 'none' });

/** Every third of them waves a leaf hat. */
const handsOf = (index: number): FigurePart[] =>
  index % 3 === 0 ? on('right-forearm', hatInHand()) : [];
