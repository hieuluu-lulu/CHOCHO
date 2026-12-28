import { PALETTE } from '../../../data/palette';
import { addBambooBed } from '../kit/bambooBed';
import { addBicycle } from '../kit/bicycle';
import { VERANDA_FLOOR, WALL } from '../kit/countryHouseFrame';
import { addClayJar } from '../kit/farmyard';
import { addHarvestBasket } from '../kit/gardenTools';
import { frameHouse, type HouseModelId } from '../kit/house/models';
import { addStudyDesk } from '../kit/homeBedroom';
import { addSideboard, addWardrobe, SIDEBOARD } from '../kit/homeFurniture';
import { addDishCupboard, addHearth } from '../kit/homeKitchen';
import {
  addAltarPanel,
  addCeilingLamp,
  addHatPegs,
  addHomeAltar,
  addTeaTable,
  HOME_ALTAR,
} from '../kit/homeRoom';
import { addMealTable } from '../kit/mealTable';
import {
  addFlowerVase,
  addFootball,
  addHangingTyres,
  addRadio,
  addSack,
  addToolBox,
  addVillageMap,
  addWallCalendar,
  addWallKite,
} from '../kit/neighbourThings';
import { addVanity, addWeddingPhoto, addWoodenBed } from '../kit/parentsRoom';
import { addPartition, PARTITION } from '../kit/partition';
import { addCrate } from '../kit/props';
import { addSettee } from '../kit/settee';
import type { WorldBuilder } from '../WorldBuilder';
import type { OpenRoom } from './compounds';
import {
  HANH_SETTEE,
  HANH_TEA,
  HOUSE_PLANS,
  NA_DESK,
  type HousePlan,
  type NeighbourId,
} from './neighbourPlan';

const { PI } = Math;
const y = VERANDA_FLOOR;
/** The front of something against the wall on the right (+X), or on the left. */
const FROM_RIGHT = PI / 2;
const FROM_LEFT = -PI / 2;

/** What hangs on a wall is so far in front of the bare one. */
const SKIN = 0.02;

/** Where the walls are as one sees them from within the house. */
interface Inside {
  readonly right: number;
  readonly rear: number;
}

const insideOf = ({ width, depth }: HousePlan): Inside => ({
  right: width / 2 - WALL - SKIN,
  rear: depth / 2 - WALL - SKIN,
});

/** What is only to be found with one of them; the rest is the same in every house. */
const OWN: Readonly<Record<NeighbourId, (room: WorldBuilder, inside: Inside) => void>> = {
  // The champion of the lane: kites over the beds, and a ball that is never where one looks.
  ti(room, { right, rear }) {
    addWallKite(room, {
      ...{ x: right, y: y + 1.75, z: 0.95, yaw: FROM_RIGHT },
      ...{ paper: PALETTE.plasticRed, trim: PALETTE.gold },
    });
    addWallKite(room, {
      ...{ x: right, y: y + 1.85, z: -0.35, yaw: FROM_RIGHT },
      ...{ paper: PALETTE.plasticBlue, trim: PALETTE.sunlitCream },
    });
    addFootball(room, { x: 0.68, y, z: 0.72 });
    addWallCalendar(room, { x: -right, y: y + 1.2, z: 0.25, yaw: FROM_LEFT });
    addHatPegs(room, { x: -1.2, y: y + 1.75, z: rear }, [0, 0.32, 0.64]);
  },
  // She plans everything: her map hangs over the desk, and what she will need is in its place.
  na(room, { right, rear }) {
    addStudyDesk(room, { ...NA_DESK, y, yaw: FROM_LEFT });
    addVillageMap(room, { x: -right, y: y + 1.1, z: NA_DESK.z, yaw: FROM_LEFT });
    addSideboard(room, { x: -0.72, y, z: 1.2, yaw: FROM_LEFT });
    addFlowerVase(room, { x: -0.72, y: y + SIDEBOARD.height, z: 1.42, bloom: '#E889A8' });
    addWallCalendar(room, { x: right, y: y + 1.3, z: -1.1, yaw: FROM_RIGHT });
    addClayJar(room, { x: 1.45, y, z: 1.7 });
    addHatPegs(room, { x: -1.7, y: y + 1.75, z: rear }, [0, 0.3]);
  },
  // Whatever finds no room in the shop, and the radio that he listens to of an evening.
  'bac-tu'(room, { right }) {
    addSideboard(room, { x: -0.72, y, z: 0.95, yaw: FROM_LEFT });
    addRadio(room, { x: -0.7, y: y + SIDEBOARD.height, z: 0.95, yaw: FROM_LEFT });
    addWeddingPhoto(room, { x: -1 + PARTITION / 2 + SKIN, y: y + 1.35, z: 1, yaw: FROM_LEFT });
    addWardrobe(room, { x: -2.88, y, z: -0.1, yaw: FROM_LEFT });
    for (const [x, z, load] of [
      [-2.8, -1.8, PALETTE.wallWhite],
      [-2.22, -1.84, '#C9A55C'],
      [-2.78, -1.2, '#8E5A3A'],
    ] as const)
      addSack(room, { x, y, z, load });
    addCrate(room, { x: 2.8, y, z: -1.8, size: 0.52 });
    addCrate(room, { x: 2.82, y: y + 0.52, z: -1.82, size: 0.4 });
    addWallCalendar(room, { x: right, y: y + 1.45, z: -0.7, yaw: FROM_RIGHT });
  },
  // Everything stands straight at cô Hạnh's, and there are flowers on whatever is flat.
  'co-hanh'(room, { rear }) {
    addSettee(room, { ...HANH_SETTEE, y, yaw: FROM_LEFT, table: false });
    addTeaTable(room, { ...HANH_TEA, y, yaw: PI / 2 });
    addSideboard(room, { x: -2.95, y, z: rear - SIDEBOARD.depth / 2 });
    for (const [x, bloom] of [
      [-3.22, '#F2C230'],
      [-2.68, '#E889A8'],
    ] as const)
      addFlowerVase(room, { x, y: y + SIDEBOARD.height, z: rear - 0.2, bloom });
    addWallCalendar(room, { x: -2.95, y: y + 1.35, z: rear });
    addVanity(room, { x: 2.24, y, z: rear - 0.21 });
    addHatPegs(room, { x: 3.4, y: y + 1.75, z: rear }, [0, 0.32]);
    addClayJar(room, { x: -2.16, y, z: -1.7 });
  },
  // Half the kitchen is a workshop, whatever his wife says to it.
  'chu-bay'(room, { right }) {
    addBicycle(room, { x: -3.45, y, z: -0.72, color: PALETTE.plasticBlue });
    addHangingTyres(room, { x: -right, y: y + 1.75, z: -0.65, yaw: FROM_LEFT });
    addToolBox(room, { x: -2.25, y, z: -1.88, yaw: 0.12 });
    addWeddingPhoto(room, { x: 1.65 - PARTITION / 2 - SKIN, y: y + 1.3, z: -0.45, yaw: PI / 2 });
    addFootball(room, { x: 2.1, y, z: -0.85 });
  },
  // Tomorrow's fruit, sorted into its baskets before supper.
  'ba-sau'(room, { rear }) {
    addHarvestBasket(room, { x: 2.15, y, z: -1.72, load: 'tomato', seed: 61 });
    addHarvestBasket(room, { x: 2.98, y, z: -1.74, load: 'pumpkin', seed: 62 });
    addHarvestBasket(room, { x: 3.74, y, z: -1.3, load: 'tomato', seed: 63 });
    addSideboard(room, { x: 1.36, y, z: -0.95, yaw: FROM_RIGHT });
    addFlowerVase(room, { x: 1.36, y: y + SIDEBOARD.height, z: -0.95, bloom: '#F2C230' });
    addWallCalendar(room, { x: -1.65 + PARTITION / 2, y: y + 1.35, z: -0.9, yaw: FROM_LEFT });
    addHatPegs(room, { x: -2.4, y: y + 1.75, z: rear }, [0, 0.32]);
  },
};

/** Everything that stands in a friend's house, in the house's own coordinates. */
function furnishNeighbour(room: WorldBuilder, id: NeighbourId): void {
  const plan = HOUSE_PLANS[id];
  const { model, width, depth, walls, beds, meal, hearth, dishes, lamps } = plan;
  const inside = insideOf(plan);
  const { wallHeight: height } = frameHouse(model, width, depth);
  for (const { x, door } of walls)
    // Turned like this, its X runs towards the front.
    addPartition(room, { x, yaw: PI / 2, width: depth - WALL * 2, height, doors: [-door] });
  const altar = { x: 0, y, z: depth / 2 - WALL - HOME_ALTAR.depth / 2 - 0.02 };
  addAltarPanel(room, altar);
  addHomeAltar(room, altar);
  for (const { kind, ...at } of beds)
    if (kind === 'wood') addWoodenBed(room, { ...at, y });
    else addBambooBed(room, { ...at, y, made: true });
  addMealTable(room, { ...meal, y });
  if (hearth) addHearth(room, { ...hearth, y });
  addDishCupboard(room, { ...dishes, y });
  for (const lamp of lamps) addCeilingLamp(room, { ...lamp, y, ceiling: height - y });
  OWN[id](room, inside);
}

/** A friend lives here: the house and what is in it are theirs, and one can go in. */
export function friendsHouse(id: NeighbourId): {
  readonly model: HouseModelId;
  readonly width: number;
  readonly depth: number;
  readonly open: OpenRoom;
} {
  const { model, width, depth, against } = HOUSE_PLANS[id];
  const furnish = (room: WorldBuilder): void => {
    furnishNeighbour(room, id);
  };
  return { model, width, depth, open: { id, furnish, ...(against && { against }) } };
}
