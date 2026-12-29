import type { ReviewStore } from './review/reviewStore';

/** The rooms of the workshop, in the order of their tabs. */
export const ROOMS = ['assets', 'motion', 'flows', 'map', 'reviews'] as const;
export type Room = (typeof ROOMS)[number];

export const ROOM_NAMES: Readonly<Record<Room, string>> = {
  assets: 'Tài sản',
  motion: 'Chuyển động',
  flows: 'Luồng',
  map: 'Bản đồ',
  reviews: 'Góp ý',
};

/**
 * Where somebody is: in which room, and in front of what. What that is, each room says for itself;
 * a review of it goes by `<room>:<item>`.
 */
export interface Place {
  readonly room: Room;
  readonly item: string | null;
}

export type Go = (place: Place) => void;

/** What every room is given. */
export interface RoomProps {
  readonly reviews: ReviewStore;
  readonly item: string | null;
  readonly go: Go;
}

const isRoom = (text: string | undefined): text is Room => ROOMS.some((room) => room === text);

/** The place as the part of an address behind `#`, so that it can be shared and gone back to. */
export function hashOf({ room, item }: Place): string {
  return item === null ? `#/${room}` : `#/${room}/${encodeURIComponent(item)}`;
}

export function placeOf(hash: string): Place {
  const [, room, item] = hash.split('/');
  if (!isRoom(room)) return { room: 'assets', item: null };
  try {
    return { room, item: item === undefined || item === '' ? null : decodeURIComponent(item) };
  } catch {
    return { room, item: null };
  }
}

/** The place that a review is about. */
export function placeOfReview(id: string): Place {
  const at = id.indexOf(':');
  const room = id.slice(0, at);
  return isRoom(room) ? { room, item: id.slice(at + 1) } : { room: 'reviews', item: null };
}
