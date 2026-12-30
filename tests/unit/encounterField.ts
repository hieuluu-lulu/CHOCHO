import { expect } from 'vitest';
import type { AnimalPlacement } from '../../src/data/animals';
import { DOG_AI_CONFIG, DOG_PROFILES } from '../../src/data/dogs';
import type { Dog, DogPlacement } from '../../src/game/entities/Dog/Dog';
import type { EncounterResult } from '../../src/game/GameplayHud';
import type { Waypoint } from '../../src/game/navigation/NavGraph';
import type { Spot } from '../../src/game/navigation/Spot';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { DogAISystem } from '../../src/game/systems/DogAISystem';
import { EncounterSystem, type EncounterRules } from '../../src/game/systems/EncounterSystem';
import { FaunaSystem } from '../../src/game/systems/FaunaSystem';
import {
  InteractionSystem,
  type AreaNotice,
  type Ride,
} from '../../src/game/systems/InteractionSystem';
import { NavigationSystem } from '../../src/game/systems/NavigationSystem';
import { SandalSystem, type SandalEvent } from '../../src/game/systems/SandalSystem';

export const DT = 1 / 60;
export const { vang: VANG, muc: MUC } = DOG_PROFILES;
const FIELD = { minX: -40, maxX: 60, minZ: -40, maxZ: 40 };
/** West of the field no dog follows. */
export const SAFE_ZONE = { minX: -40, maxX: -12, minZ: -40, maxZ: 40 };
/** Far from both dogs and out of the safe zone. */
export const NOWHERE = { x: 0, y: 0, z: 30 };
export const VANG_HOME = { x: 0, z: 0 };
export const MUC_HOME = { x: 30, z: 0 };
/** Mực's round: east along the field, north, and back west. */
export const ROUTE = {
  markers: [
    { x: 36, z: 0 },
    { x: 42, z: 0 },
    { x: 42, z: 8 },
    { x: 34, z: 8 },
  ],
  timeLimit: 30,
};
const RULES: EncounterRules = { safeZones: [SAFE_ZONE], pursuits: { muc: ROUTE } };
const PLACEMENTS: readonly DogPlacement[] = [
  { profile: VANG, ...VANG_HOME, facing: 0 },
  { profile: MUC, ...MUC_HOME, facing: 0 },
];

/** A waypoint every four meters: an open field in which a dog can go anywhere. */
const WAYPOINTS: readonly Waypoint[] = Array.from({ length: 26 * 21 }, (_, index) => {
  const [column, row] = [index % 26, Math.floor(index / 26)];
  return { id: `${String(column)}-${String(row)}`, x: -40 + column * 4, z: -40 + row * 4 };
});

export interface FieldOptions {
  readonly solids?: readonly Solid[];
  readonly rules?: EncounterRules;
  readonly notices?: readonly AreaNotice[];
  readonly animals?: readonly AnimalPlacement[];
}

export type Field = ReturnType<typeof setupField>;

/**
 * An open field with Vàng and Mực in it, a safe zone to the west and the systems of the chase
 * games wired up as a scene does. The player is a point that the test puts where it wants.
 */
export function setupField({
  solids = [],
  rules = RULES,
  notices = [],
  animals = [],
}: FieldOptions = {}) {
  const world = new CollisionWorld(solids, FIELD);
  const nav = new NavigationSystem(world, WAYPOINTS, {
    radius: VANG.radius,
    height: VANG.height,
    stepHeight: DOG_AI_CONFIG.stepHeight,
    area: FIELD,
    maxLinkLength: 6,
  });
  const results: EncounterResult[] = [];
  const log: string[] = [];
  // No missions: the points are those of the chase games alone.
  const progress = new ProgressSystem({ missions: [] });
  const encounters = new EncounterSystem(rules, progress, (result) => results.push(result));
  const events: SandalEvent[] = [];
  const dogs: DogAISystem = new DogAISystem(world, nav, PLACEMENTS, 3, (dog, from, to, reason) => {
    log.push(`${dog.profile.id} ${from}>${to}:${reason}`);
    encounters.onDogTransition(dog, from, to, reason);
    sandals.onDogTransition(dog, from, to, reason);
  });
  const fauna = new FaunaSystem(world, animals, () => undefined);
  const sandals = new SandalSystem(world, dogs.dogs, encounters, fauna.bystanders, (event) =>
    events.push(event),
  );
  /** No bicycle, until a test puts the player on one. */
  const ride: { -readonly [Key in keyof Ride]: Ride[Key] } = {
    riding: false,
    bicycle: null,
    canMount: () => false,
  };
  const interactions = new InteractionSystem(dogs.dogs, notices, encounters, ride);
  const player = {
    position: { ...NOWHERE },
    horizontalSpeed: 0,
    riding: false,
    /** On the bank of the ditch they have fallen into, once a test has them fall. */
    bank: null as Spot | null,
  };
  const dog = (id: string): Dog => {
    const found = dogs.dogs.find(({ profile }) => profile.id === id);
    if (!found) throw new Error(`No dog ${id}`);
    return found;
  };

  const step = (): void => {
    player.riding = ride.riding;
    interactions.update(DT, player.position);
    dogs.update(DT, player);
    encounters.update(DT, player.position);
    const { x, z } = player.position;
    fauna.update(DT, { x, z, facing: 0, speed: player.horizontalSpeed, riding: ride.riding });
    sandals.update(DT, player.position);
  };
  const run = (seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / DT); i += 1) step();
  };
  /** Steps until the condition holds; fails if it does not within the time. */
  const until = (what: string, condition: () => boolean, seconds = 30): void => {
    for (let i = 0; i < seconds / DT; i += 1) {
      if (condition()) return;
      step();
    }
    throw new Error(`Never happened: ${what}\n${log.slice(-8).join('\n')}`);
  };
  const stand = (x: number, z: number, y = 0): void => {
    Object.assign(player.position, { x, y, z });
  };
  /** Walks the player towards a spot at a speed, for one step. */
  const walkTowards = (x: number, z: number, speed: number): void => {
    const { position } = player;
    const distance = Math.hypot(x - position.x, z - position.z);
    const stride = Math.min(speed * DT, distance);
    if (distance > 1e-6) {
      position.x += ((x - position.x) / distance) * stride;
      position.z += ((z - position.z) / distance) * stride;
    }
    player.horizontalSpeed = speed;
    step();
  };
  /** Stands next to Vàng, lets it settle, and sets it off with the interact action. */
  const teaseVang = (): void => {
    stand(VANG_HOME.x + 5.5, VANG_HOME.z);
    until('Vàng can be teased', () => {
      const { x, z } = dog('vang').body.position;
      stand(x + 2.6, z);
      return interactions.action === 'tease';
    });
    expect(interactions.target).toBe('Vàng');
    expect(interactions.trigger(player.position)).toBe('tease');
  };
  return {
    world,
    dogs,
    encounters,
    progress,
    interactions,
    sandals,
    bystanders: fauna.bystanders,
    events,
    ride,
    player,
    results,
    log,
    dog,
    step,
    run,
    until,
    stand,
    walkTowards,
    teaseVang,
  };
}
