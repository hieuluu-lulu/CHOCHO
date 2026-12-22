/** How a sign is painted. */
export type SignStyle =
  'lacquer' | 'shop' | 'shopBlue' | 'street' | 'warning' | 'stencil' | 'hand' | 'note';

export interface SignDefinition {
  /** Lines of text, top to bottom. Signage in the world stays Vietnamese in every UI language. */
  readonly lines: readonly string[];
  /** Size on the wall, in meters. */
  readonly width: number;
  readonly height: number;
  readonly style: SignStyle;
  /** Pixels per meter in the atlas; small plates need more to stay legible. */
  readonly density?: number;
}

/** Every sign in the world. All names, shops and numbers are fictional. */
export const SIGNS = {
  gateName: { lines: ['XÓM NHỎ'], width: 3.2, height: 0.3, style: 'lacquer', density: 160 },
  shop: { lines: ['TẠP HÓA CÔ BA'], width: 5, height: 0.8, style: 'shop' },
  shopSide: { lines: ['TẠP HÓA'], width: 2.2, height: 0.55, style: 'shop' },
  teaPrice: { lines: ['TRÀ ĐÁ', '3 NGHÌN'], width: 0.7, height: 0.5, style: 'hand', density: 200 },
  barber: { lines: ['CẮT TÓC'], width: 2.4, height: 0.6, style: 'shopBlue' },
  noodles: { lines: ['PHỞ BÒ'], width: 2.4, height: 0.6, style: 'shop' },
  bikeRepair: { lines: ['SỬA XE'], width: 2, height: 0.6, style: 'hand' },
  bikeParking: { lines: ['GIỮ XE'], width: 1.4, height: 0.4, style: 'hand' },
  noDumping: { lines: ['CẤM ĐỔ RÁC'], width: 2.4, height: 0.55, style: 'stencil' },
  dogWarning: {
    lines: ['CHÚ Ý', 'CHÓ DỮ'],
    width: 0.5,
    height: 0.36,
    style: 'warning',
    density: 256,
  },
  alleyLower: { lines: ['NGÕ DƯỚI'], width: 0.9, height: 0.28, style: 'street', density: 256 },
  alleyUpper: { lines: ['NGÕ TRÊN'], width: 0.9, height: 0.28, style: 'street', density: 256 },
  alleyMain: { lines: ['NGÕ GIỮA'], width: 0.9, height: 0.28, style: 'street', density: 256 },
  alleyWest: { lines: ['NGÕ TÂY'], width: 0.9, height: 0.28, style: 'street', density: 256 },
  alleyEast: { lines: ['NGÕ ĐÔNG'], width: 0.9, height: 0.28, style: 'street', density: 256 },
  number3: { lines: ['3'], width: 0.3, height: 0.22, style: 'street', density: 256 },
  number5: { lines: ['5'], width: 0.3, height: 0.22, style: 'street', density: 256 },
  number7: { lines: ['7'], width: 0.3, height: 0.22, style: 'street', density: 256 },
  number8: { lines: ['8'], width: 0.3, height: 0.22, style: 'street', density: 256 },
  number11: { lines: ['11'], width: 0.3, height: 0.22, style: 'street', density: 256 },
  number12: { lines: ['12'], width: 0.3, height: 0.22, style: 'street', density: 256 },
  number14: { lines: ['14'], width: 0.3, height: 0.22, style: 'street', density: 256 },
  number16: { lines: ['16'], width: 0.3, height: 0.22, style: 'street', density: 256 },
  number19: { lines: ['19'], width: 0.3, height: 0.22, style: 'street', density: 256 },
  noteA: { lines: [], width: 0.32, height: 0.42, style: 'note', density: 200 },
  noteB: { lines: [], width: 0.42, height: 0.3, style: 'note', density: 200 },
  lostCat: { lines: ['TÌM MÈO', 'LẠC'], width: 0.36, height: 0.46, style: 'hand', density: 256 },
} as const satisfies Record<string, SignDefinition>;

export type SignId = keyof typeof SIGNS;
