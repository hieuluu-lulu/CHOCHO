import { YARD_DOGS, type YardDogId } from '../data/dogs';
import type { Dog } from '../game/entities/Dog/Dog';
import { PackWatch, type PackSources } from '../game/systems/PackWatch';
import type { Area } from '../game/world/Area';

/** The dogs of an area who guard a yard, if it has one, and they are all there. */
export function createPack(
  area: Area,
  dogs: readonly Dog[],
  onAlarm: PackSources['onAlarm'],
): PackWatch | null {
  const place = area.pastimes.heist;
  const pack = YARD_DOGS.map((id) => dogs.find(({ profile }) => profile.id === id));
  const [ven, khoang, coc] = pack;
  if (!place || !ven || !khoang || !coc) return null;
  const byName: Readonly<Record<YardDogId, Dog>> = { ven, khoang, coc };
  return new PackWatch({ dogs: byName, place, onAlarm });
}
