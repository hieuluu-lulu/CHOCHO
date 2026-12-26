import { addBambooBed } from '../kit/bambooBed';
import { frameCountryHouse, VERANDA_FLOOR } from '../kit/countryHouseFrame';
import { addClayJar } from '../kit/farmyard';
import { addStudyDesk } from '../kit/homeBedroom';
import { addKeepsakeShelf, addSideboard, addWardrobe } from '../kit/homeFurniture';
import { addDishCupboard, addHearth } from '../kit/homeKitchen';
import {
  addAltarPanel,
  addCeilingLamp,
  addHatPegs,
  addHomeAltar,
  addTeaTable,
} from '../kit/homeRoom';
import { addMealTable } from '../kit/mealTable';
import { addVanity, addWeddingPhoto, addWoodenBed } from '../kit/parentsRoom';
import { addPartition, PARTITION } from '../kit/partition';
import { addSettee } from '../kit/settee';
import type { WorldBuilder } from '../WorldBuilder';
import { HOME } from './homePlan';

/** Everything that stands in the player's home; `HOME` says where, from the edge of the lane. */
export function furnishHome(home: WorldBuilder): void {
  home.within({ z: -HOME.house.middle }, () => {
    furnish(home);
  });
}

function furnish(room: WorldBuilder): void {
  const y = VERANDA_FLOOR;
  const { house, room: whole, walls } = HOME;
  const { wallHeight: height } = frameCountryHouse(house.width, house.depth);
  const { cross, doors } = walls;
  const width = whole.maxX - whole.minX;
  addPartition(room, { z: cross, width, height, doors: [doors.kitchen, doors.bedroom] });
  addAltarPanel(room, { ...HOME.altar, y });
  const deep = whole.maxZ - cross - PARTITION / 2;
  const middle = whole.maxZ - deep / 2;
  addPartition(room, {
    x: walls.between,
    z: middle,
    yaw: Math.PI / 2,
    width: deep,
    height,
    // Turned like this, its X runs towards the lane.
    doors: [middle - doors.parents],
  });
  const wide = whole.maxX - walls.between - PARTITION / 2;
  addPartition(room, { x: whole.maxX - wide / 2, z: walls.bedrooms, width: wide, height });
  addHomeAltar(room, { ...HOME.altar, y });
  addKeepsakeShelf(room, { ...HOME.shelf, y, yaw: Math.PI / 2 });
  addSideboard(room, { ...HOME.sideboard, y, yaw: -Math.PI / 2 });
  addTeaTable(room, { ...HOME.table, y });
  addSettee(room, { ...HOME.settee, y, yaw: Math.PI / 2 });
  // The player's room.
  addBambooBed(room, { x: HOME.bed.x, y, z: HOME.bed.z, made: true });
  addWardrobe(room, { ...HOME.wardrobe, y, yaw: -Math.PI / 2 });
  addStudyDesk(room, { ...HOME.desk, y, yaw: Math.PI });
  // The parents'.
  const { bed, vanity, photo } = HOME.parents;
  addWoodenBed(room, { x: bed.x, y, z: bed.z });
  addVanity(room, { ...vanity, y, yaw: Math.PI });
  addWeddingPhoto(room, { ...photo, y: y + photo.y, yaw: Math.PI });
  // The kitchen.
  addMealTable(room, { ...HOME.meal, y });
  addHearth(room, { ...HOME.hearth, y });
  addDishCupboard(room, { ...HOME.dishes, y, yaw: -Math.PI / 2 });
  addClayJar(room, { ...HOME.waterJar, y });
  for (const lamp of HOME.lamps) addCeilingLamp(room, { ...lamp, y });
  // The board looks into the room: along it one goes back towards the bed.
  const { x, y: high, z } = HOME.hats;
  const pegs = z.map((each) => each - z[0]);
  addHatPegs(
    room,
    { x, y: y + high, z: z[0], yaw: Math.PI / 2 },
    pegs.map((peg) => -peg),
  );
}
