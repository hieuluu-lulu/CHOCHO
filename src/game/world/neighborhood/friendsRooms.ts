import { Group, Mesh } from 'three';
import { PALETTE } from '../../../data/palette';
import { bodyOf } from '../../entities/Villager/VillagerBodies';
import { Obstacle } from '../../physics/Obstacle';
import type { Solid } from '../../physics/Solid';
import { BACK_DOOR, DOOR, VERANDA_FLOOR, WALL, WINDOW } from '../kit/countryHouseFrame';
import { addCountryRoom } from '../kit/countryRoom';
import { addDoorLeaf, addPlankLeaf } from '../kit/doorLeaf';
import { Backyard } from '../Backyard';
import type { SurfaceMaterials } from '../surfaces';
import { WorldBuilder, type LightSpot, type PropBuilder } from '../WorldBuilder';
import { GATE_GAP, GATE_HINGE, raiseWicketLeaf } from './backyard';
import type { CompoundOptions } from './compounds';
import { FRIEND_COMPOUNDS } from './friendsLane';
import { HOME } from './homePlan';
import { HOME_PLANS } from './homePlans';
import { furnishHome } from './homeRooms';
import { HOME_COMPOUND } from './compoundPlan';

const SURFACES = ['plain', 'plaster', 'brick', 'roof', 'wood'] as const;
const ROOM = 'friends-room';
/** Who locks up is out of the way of nobody: as tall as whatever cannot be climbed. */
const LOCKED = { height: 2.5, depth: 0.2 } as const;
/** Mành tre: a blind of split bamboo behind the bars of a window. */
const BLIND = { slats: 11, thick: 0.02, shades: ['#C9B677', '#BBA768'] } as const;

/** What there is of a home beside its walls and its yard, on the map. */
export interface HomeFittings {
  readonly compound: CompoundOptions;
  /** What is solid behind the house and in the room; the one by the gate has that already. */
  readonly solids: readonly Solid[];
  /** The lamps in there, and the one in the yard behind. */
  readonly lights: readonly LightSpot[];
  /** The front door and the back one while they are shut. */
  readonly locks: readonly Obstacle[];
  /** And the mother of the house, by day; the player's has her body from the story. */
  readonly mother: Obstacle | null;
}

const { front: FRONT, rear: REAR } = {
  front: HOME.house.middle - HOME.house.depth / 2,
  rear: HOME.house.middle + HOME.house.depth / 2,
};

const BACK = HOME.back.door;

/** The room as all the friends have it, in the coordinates of a compound. */
function raiseRoom(): WorldBuilder {
  const room = new WorldBuilder();
  const { width, depth, middle } = HOME.house;
  const { parents, bedroom } = HOME.windows;
  room.within({ z: middle }, () => {
    addCountryRoom(room, {
      ...{ width, depth, rear: [parents], gable: bedroom - middle, back: HOME.back.door.x },
      // Bars stand before the windows outside: all that differs in the houses of the lane.
      model: 'chu-l',
    });
    furnishHome(room);
  });
  return room;
}

function addBlind(prop: PropBuilder, x: number, z: number, along: 'x' | 'z'): void {
  const { slats, thick, shades } = BLIND;
  const high = WINDOW.size / slats;
  const y = VERANDA_FLOOR + WINDOW.lift;
  for (let slat = 0; slat < slats; slat += 1) {
    const color = shades[slat % 2] ?? shades[0];
    const deep = thick + (slat % 2) * 0.008;
    const [wide, thin] = along === 'x' ? [WINDOW.size, deep] : [deep, WINDOW.size];
    prop.box(color, wide, high, thin, { x, y: y + slat * high, z });
  }
}

/** What shuts a house up: both leaves of its door and that of the back door, bars, and blinds. */
function addShutters(world: WorldBuilder): void {
  const { width } = HOME.house;
  const z = FRONT + 0.04;
  for (const side of [-1, 1] as const)
    world.place({ x: (side * DOOR.width) / 2, y: VERANDA_FLOOR, z }, (prop) => {
      addDoorLeaf(prop, side < 0 ? 1 : -1);
    });
  world.place({}, (prop) => {
    const bar = { y: VERANDA_FLOOR + 1.06, z: z - 0.06 };
    prop.box(PALETTE.woodDark, 0.62, 0.07, 0.05, bar, 'wood');
    const hinge = { x: BACK.x + BACK_DOOR.width / 2 - 0.03, y: VERANDA_FLOOR, z: REAR - 0.05 };
    addPlankLeaf(prop, hinge);
    const across = { x: BACK.x, y: VERANDA_FLOOR + 1.16, z: REAR + 0.03 };
    prop.box(PALETTE.woodDark, BACK_DOOR.width + 0.16, 0.08, 0.05, across, 'wood');
    const inside = WALL - 0.03;
    for (const side of [-1, 1]) addBlind(prop, (side * width) / 3, FRONT + inside, 'x');
    addBlind(prop, HOME.windows.parents, REAR - inside, 'x');
    addBlind(prop, width / 2 - inside, HOME.windows.bedroom, 'z');
  });
}

/** Everything of the homes that one bumps into or that burns there, in their order; with `yard`. */
export function fitHomes(yard: WorldBuilder): readonly HomeFittings[] {
  const { solids, lights } = raiseRoom();
  return [HOME_COMPOUND, ...FRIEND_COMPOUNDS].map((compound, index) => {
    const lot = new WorldBuilder();
    const { x, z, yaw } = compound;
    lot.place({ x, z, yaw }, (prop) => {
      const { height, depth } = LOCKED;
      prop.solidBox(DOOR.width, height, depth, { z: FRONT + WALL / 2 });
      prop.solidBox(BACK_DOOR.width, height, depth, { x: BACK.x, z: REAR - WALL / 2 });
      prop.solids.push(...yard.solids);
      prop.lights.push(...yard.lights);
      // The room of the one by the gate is a part of the hamlet.
      if (index === 0) return;
      prop.solids.push(...solids);
      prop.lights.push(...lights);
    });
    const [door, back, ...inside] = lot.solids;
    if (!door || !back) throw new Error('A house without a door');
    const plan = HOME_PLANS[index];
    return {
      compound,
      solids: inside,
      lights: lot.lights,
      // Whoever plays alone lives by the gate; the others are shut until somebody moves in.
      locks: [door, back].map((each) => new Obstacle(each, index !== 0)),
      mother: index === 0 || !plan ? null : away(bodyOf(plan.family.mother)),
    };
  });
}

function away(body: Obstacle): Obstacle {
  body.stands = false;
  return body;
}

/** Puts one more yard behind the house of a compound. */
export type BackyardMaker = (compound: CompoundOptions, name: string) => Backyard;

/** The meshes of something that is built once and stands in several places. */
export class SharedPart {
  readonly #name: string;
  readonly #built: Group;

  constructor(name: string, build: WorldBuilder, materials: SurfaceMaterials, castShadow = false) {
    this.#name = name;
    this.#built = build.build(name, materials, { castShadow });
  }

  /** One more of it, over there, made of these materials. */
  at({ x, z, yaw }: CompoundOptions, materials: SurfaceMaterials): Group {
    const group = new Group();
    group.name = this.#name;
    group.position.set(x, 0, z);
    group.rotation.y = yaw;
    for (const surface of SURFACES) {
      const mesh = this.#built.getObjectByName(`${this.#name}-${surface}`);
      if (!(mesh instanceof Mesh)) continue;
      const copy = new Mesh((mesh as Mesh).geometry, materials[surface]);
      copy.name = mesh.name;
      copy.receiveShadow = true;
      group.add(copy);
    }
    // Nobody sees what throws its shadow, so that is made of the same everywhere.
    const shadow = this.#built.getObjectByName(`${this.#name}-shadow`);
    if (shadow) group.add(shadow.clone());
    group.updateMatrixWorld(true);
    return group;
  }
}

export const shareRoom = (materials: SurfaceMaterials): SharedPart =>
  new SharedPart(ROOM, raiseRoom(), materials);

/** The yard behind the house that `raiseBackyard` has raised, and the leaf of its gate. */
export function shareBackyard(yard: WorldBuilder, materials: SurfaceMaterials): BackyardMaker {
  const [ground, leaf] = [
    new SharedPart('backyard', yard, materials, true),
    new SharedPart('wicket', raiseWicketLeaf(), materials, true),
  ];
  return (compound, name) =>
    new Backyard(name, {
      yard: ground.at(compound, materials),
      leaf: leaf.at({ ...compound, x: 0, z: 0, yaw: 0 }, materials),
      ...{ hinge: GATE_HINGE, gap: GATE_GAP },
    });
}

export function shareShutters(materials: SurfaceMaterials): SharedPart {
  const world = new WorldBuilder();
  addShutters(world);
  return new SharedPart('shut-house', world, materials);
}
