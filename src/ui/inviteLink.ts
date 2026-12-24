import { readCode } from '../../shared/roomCode';

/** The part of the address of a page that links to rooms are made of and read from. */
type PageAddress = Pick<Location, 'href' | 'search' | 'hostname'>;

const PARAMETER = 'room';

/** The code in the address of a page that was opened from an invitation; null without one. */
export function invitedTo(page: PageAddress): string | null {
  return readCode(new URLSearchParams(page.search).get(PARAMETER) ?? '');
}

/** The address that leads friends into a room. */
export function linkToRoom(code: string, page: PageAddress): string {
  const link = new URL(page.href);
  link.search = '';
  link.hash = '';
  link.searchParams.set(PARAMETER, code);
  return link.href;
}

/** Whether the page has an address that means another computer on every computer. */
export function isLocalPage({ hostname }: PageAddress): boolean {
  return ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
}
