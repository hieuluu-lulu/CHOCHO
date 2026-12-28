import { NAME_LENGTH } from '../shared/roomCode.ts';

/** What somebody is called whose own name is not for strangers to read. */
export const PLAIN_NAME = 'Bạn mới';

/**
 * Not as words of a name, one or two in a row, spelt like this. As whole words, for among
 * the letters of good names one finds nearly all of these: "oc ho" is in the middle of "Ngọc Hoa".
 */
const WORDS = [
  ...['lồn', 'cặc', 'cặk', 'buồi', 'địt', 'đụ', 'đù', 'đéo', 'đĩ', 'điếm', 'dâm', 'chịch', 'cứt'],
  ...['ỉa', 'dit', 'cac', 'đm', 'đmm', 'đcm', 'đkm', 'dm', 'dmm', 'dcm', 'dkm', 'vl', 'vcl', 'vkl'],
  ...['cc', 'clm', 'cmm', 'clgt', 'sex', 'dick', 'cock', 'ass', 'cum', 'cunt', 'nazi'],
  ...['mẹ mày', 'me may', 'memay', 'óc chó', 'oc cho', 'occho', 'bú cu', 'bu cu', 'bucu'],
  ...['du ma', 'duma', 'dich me', 'dicme', 'ditme', 'vai lon', 'vailon'],
];
/** And not anywhere in it, however it is accented, spaced, drawn out or spelt with figures. */
const PARTS = [
  ...['fuck', 'shit', 'bitch', 'nigger', 'nigga', 'penis', 'vagina', 'pussy', 'porn', 'hitler'],
  ...['whore', 'slut', 'rapist'],
];
/** Enough of them to be the number of a telephone, or a part of one. */
const DIGITS = 5;

const FIGURES: Readonly<Record<string, string>> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '@': 'a',
  $: 's',
  '!': 'i',
};

/** Without accents, spaces and signs. */
const bare = (name: string): string =>
  Array.from(name.toLowerCase().normalize('NFD'))
    .map((letter) => (letter === 'đ' ? 'd' : (FIGURES[letter] ?? letter)))
    .filter((letter) => letter >= 'a' && letter <= 'z')
    .join('');

/**
 * The name under which somebody goes among strangers: their own, unless it is a rude one, or a
 * way to reach them. It is no fence that nobody gets over, but nobody reads such a name by chance.
 */
export function decentName(name: string): string {
  const words = ` ${name
    .toLowerCase()
    .normalize('NFC')
    .split(/[^\p{L}]+/u)
    .join(' ')} `;
  const letters = bare(name);
  const once = letters.replace(/(.)\1+/g, '$1');
  const rude =
    WORDS.some((word) => words.includes(` ${word} `)) ||
    PARTS.some((part) => letters.includes(part) || once.includes(part));
  const digits = name.replace(/\D/g, '').length;
  return rude || digits >= DIGITS || name.length > NAME_LENGTH * 4 ? PLAIN_NAME : name;
}
