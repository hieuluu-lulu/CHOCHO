import { STUDIO_KEY } from './studioKey';

/**
 * The door of the workshop. The game has no server, so this is a door and not a safe: it keeps
 * visitors out of a page that is of no use to them, and nothing behind it is a secret. The
 * password itself is not in here, only what PBKDF2 makes of it.
 */
export interface StudioKey {
  readonly name: string;
  /** Base64. */
  readonly salt: string;
  readonly rounds: number;
  /** Base64 of what the password comes to. */
  readonly digest: string;
}

const SESSION_KEY = 'choc-cho.studio';
const DIGEST_BITS = 256;

const bytesOf = (base64: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));

async function digestOf(password: string, { salt, rounds }: StudioKey): Promise<Uint8Array> {
  const secret = new TextEncoder().encode(password.normalize('NFC'));
  const key = await crypto.subtle.importKey('raw', secret, 'PBKDF2', false, ['deriveBits']);
  const how = { name: 'PBKDF2', hash: 'SHA-256', salt: bytesOf(salt), iterations: rounds };
  return new Uint8Array(await crypto.subtle.deriveBits(how, key, DIGEST_BITS));
}

/** Browsers only work out digests on pages that came over https or from this computer. */
export const canCheck = (): boolean =>
  (globalThis.crypto as Partial<Crypto> | undefined)?.subtle !== undefined;

/** Whether this name and password open the door. */
export async function isKey(
  name: string,
  password: string,
  key: StudioKey = STUDIO_KEY,
): Promise<boolean> {
  const [given, wanted] = [await digestOf(password, key), bytesOf(key.digest)];
  // Every byte is looked at, whichever of them is wrong.
  let differs = given.length ^ wanted.length;
  given.forEach((byte, index) => (differs |= byte ^ (wanted[index] ?? 0)));
  return differs === 0 && name.trim().toLowerCase() === key.name;
}

/** Whoever is in stays in until they leave, or the password is changed. */
export function isInside(storage: Storage, key: StudioKey = STUDIO_KEY): boolean {
  return storage.getItem(SESSION_KEY) === key.digest.slice(0, 12);
}

export function letIn(storage: Storage, key: StudioKey = STUDIO_KEY): void {
  storage.setItem(SESSION_KEY, key.digest.slice(0, 12));
}

export function leave(storage: Storage): void {
  storage.removeItem(SESSION_KEY);
}
