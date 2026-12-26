import type { BufferGeometry } from 'three';
import type { FurnishingId } from '../../../data/furnishings';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import {
  brocadeRugParts,
  checkedBlanketParts,
  flowerMatParts,
  peacockBlanketParts,
  redRugParts,
  sedgeMatParts,
} from './decorCloth';
import { silkLanternParts, starLanternParts, windChimeParts } from './decorHanging';
import {
  calendarParts,
  clockParts,
  familyPhotoParts,
  fanParts,
  paintingParts,
  radioParts,
  televisionParts,
} from './decorWall';

const PARTS: Readonly<Record<FurnishingId, () => ColoredPart[]>> = {
  calendar: calendarParts,
  'family-photo': familyPhotoParts,
  painting: paintingParts,
  clock: clockParts,
  fan: fanParts,
  radio: radioParts,
  television: televisionParts,
  'flower-mat': flowerMatParts,
  'checked-blanket': checkedBlanketParts,
  'peacock-blanket': peacockBlanketParts,
  'sedge-mat': sedgeMatParts,
  'red-rug': redRugParts,
  'brocade-rug': brocadeRugParts,
  'wind-chime': windChimeParts,
  'star-lantern': starLanternParts,
  'silk-lantern': silkLanternParts,
};

/** Something for the house in one piece, around the place where it goes. */
export function createFurnishingGeometry(id: FurnishingId): BufferGeometry {
  return mergeColoredParts(PARTS[id]());
}
