/** Letters that are narrower, or wider, than the others in the type of the diagrams. */
const NARROW = /[iíìỉĩịljtfrI1.,:;!|'()“”·]/u;
const WIDE = /[mwMWOÔƠQĐ]/u;
const CAPITAL = /\p{Lu}/u;

/** About how wide a line is, in shares of the size of its letters. */
export function widthOf(text: string): number {
  let width = 0;
  for (const letter of text) {
    if (letter === ' ') width += 0.24;
    else if (NARROW.test(letter)) width += 0.31;
    else if (WIDE.test(letter)) width += 0.78;
    else width += CAPITAL.test(letter) ? 0.63 : 0.53;
  }
  return width;
}

/** Breaks a text into lines no wider than `most`, between its words. */
export function wrap(text: string, size: number, most: number): readonly string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line === '' ? word : `${line} ${word}`;
    if (line !== '' && widthOf(longer) * size > most) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  if (line !== '') lines.push(line);
  return lines;
}
