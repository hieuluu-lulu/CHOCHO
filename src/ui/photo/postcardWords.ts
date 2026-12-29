import type { PhotoFacts, PhotoPlace } from '../../game/GameplayHud';
import { fill, strings } from '../strings';

/** Everything that is written on a postcard. */
export interface PostcardWords {
  readonly title: string;
  readonly people: string;
  readonly when: string;
  /** Where the game is played, at the foot. */
  readonly address: string;
  /** Round the postmark, and in the middle of it. */
  readonly postmark: string;
  readonly postmarkDay: string;
  readonly stamp: string;
}

const text = strings.photo.card;
/** More names than this do not fit on two lines. */
const NAMED = 6;

/** "Tí, Na và Bờm", and of a crowd only the first few by name. */
export function listNames(names: readonly string[]): string {
  const more = names.length - NAMED;
  const all = more > 0 ? [...names.slice(0, NAMED), fill(text.more, { count: more })] : names;
  if (all.length < 2) return all[0] ?? '';
  return `${all.slice(0, -1).join(', ')} ${text.and} ${all.at(-1) ?? ''}`;
}

/** The address of the page as one writes it down: neither what it asks for nor any room in it. */
export function addressOf({ host, pathname }: Pick<Location, 'host' | 'pathname'>): string {
  return `${host}${pathname}`.replace(/index\.html$/, '').replace(/\/+$/, '');
}

const nameOf = (place: PhotoPlace): string =>
  place === 'home' || place === 'house' ? text[place] : strings.progress.places[place];

/** What there is to say about a photo: where it was, who is on it, when, and where to play. */
export function describePhoto(
  { place, names, day, part }: PhotoFacts,
  page: Pick<Location, 'host' | 'pathname'>,
): PostcardWords {
  const spot = place === null ? null : nameOf(place);
  // The market says itself which hamlet it belongs to.
  const isNamed = spot?.toLowerCase().includes('xóm') === true;
  return {
    title: spot === null ? text.village : isNamed ? spot : fill(text.title, { place: spot }),
    people: names.length === 0 ? text.nobody : fill(text.people, { names: listNames(names) }),
    when: fill(text.when, { part: strings.play.time[part], day }),
    address: addressOf(page),
    postmark: text.postmark,
    postmarkDay: fill(text.postmarkDay, { day }),
    stamp: text.stamp,
  };
}

/** What a screen reader says of a postcard. */
export function altOf({ title, people, when }: PostcardWords): string {
  return fill(text.alt, { title, people, when });
}

/** "chup-hinh-san-dinh-xom-queo-3.jpg": a name that every file system and mailbox takes. */
export function fileNameOf({ title }: PostcardWords, id: number): string {
  const plain = `${text.file} ${title} ${String(id)}`
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${plain}.jpg`;
}
