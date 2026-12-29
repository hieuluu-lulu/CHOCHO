import { PROTOCOL } from '../../shared/protocol';
import { CODE_ALPHABET, CODE_LENGTH, createCode } from '../../shared/roomCode';

/** So begins every number of this game: other games may use the same exchange. */
const GAME = 'choc-cho';
/** And so the code of every xóm chung, which no room of friends has. */
const VILLAGE = 'XQ';
/** So many villages there can be: nobody comes to the last one. */
export const VILLAGE_LIMIT = 500;

const isVillage = (code: string): boolean => code.startsWith(VILLAGE);

/** The code of the first xóm chung, the second, and so on: the same in every window. */
export function villageCode(index: number): string {
  let [rest, letters] = [index, ''];
  while (letters.length < CODE_LENGTH - VILLAGE.length) {
    letters = CODE_ALPHABET.charAt(rest % CODE_ALPHABET.length) + letters;
    rest = Math.floor(rest / CODE_ALPHABET.length);
  }
  return VILLAGE + letters;
}

/** A whole number below another, that nobody can guess. */
export function pickBelow(below: number): number {
  const [number = 0] = crypto.getRandomValues(new Uint32Array(1));
  return number % below;
}

/** A code for a room of friends. */
export function friendsCode(pick = pickBelow): string {
  let code = createCode(pick);
  while (isVillage(code)) code = createCode(pick);
  return code;
}

/**
 * The number that goes with a code. Strangers have to speak the same version, so that somebody
 * who has not loaded the page for a week does not turn everybody away; friends are told to.
 */
export const numberOf = (code: string): string =>
  isVillage(code) ? `${GAME}-${String(PROTOCOL)}-${code}` : `${GAME}-${code}`;
