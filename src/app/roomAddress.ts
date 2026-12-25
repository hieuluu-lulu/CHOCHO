import { ROOM_PATH } from '../../shared/protocol';

/**
 * The address of the rooms. They are on the server that the page came from, unless the build
 * names one of their own: a host that only hands out files has no rooms.
 */
export function roomAddress(
  elsewhere: string | undefined,
  page: { readonly protocol: string; readonly host: string },
): string {
  const { protocol, host } = readAddress(elsewhere) ?? page;
  const isSafe = protocol === 'https:' || protocol === 'wss:';
  return `${isSafe ? 'wss' : 'ws'}://${host}${ROOM_PATH}`;
}

/** Null where none is given, or something that is no address. The protocol may be left out. */
function readAddress(text = ''): URL | null {
  const given = text.trim();
  if (given === '') return null;
  const address = given.includes('://') ? given : `https://${given}`;
  return URL.canParse(address) ? new URL(address) : null;
}
