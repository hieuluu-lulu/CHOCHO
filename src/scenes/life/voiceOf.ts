import { createFolkLook } from '../../data/folk';
import type { Folk } from '../../game/entities/Folk/Folk';

const LONG_HAIR = ['bun', 'long', 'bob', 'pigtails'];

/** How one speaks to them, by what they look like. */
export function voiceOf({ placement }: Folk): 'co' | 'chu' | 'ba' | 'ong' {
  const { hair, top } = createFolkLook(placement);
  const woman = LONG_HAIR.includes(hair) || top === 'blouse' || top === 'tunic';
  if (placement.old === true) return woman ? 'ba' : 'ong';
  return woman ? 'co' : 'chu';
}
