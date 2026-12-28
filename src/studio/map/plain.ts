/** Letters without their accents, so that "cho" finds "chợ" and "chó" as well. */
export const plain = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
