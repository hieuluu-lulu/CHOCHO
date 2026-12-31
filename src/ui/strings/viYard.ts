/** What the panel of a back yard says, and what is in the cage that somebody carries. */
export const viYard = {
  title: 'Sân sau nhà mình',
  /** In the yard of a friend. */
  hosted: 'Sân sau nhà {name}',
  kinds: { chicken: 'Gà', duck: 'Vịt', pig: 'Heo' },
  count: '{count}/{room}',
  hungry: 'Đói',
  fed: 'No rồi',
  /** Nobody lives there yet. */
  none: 'Chưa nuôi',
  nights: '{nights} đêm nữa lớn',
  grown: 'Lớn hết rồi',
  clean: 'Heo sạch bong',
  brood: 'Ấp {eggs} trứng, {nights} đêm nữa nở',
  tired: 'Heo mệt tới đâu',
  /** Read out, a sentence for each kind of them. */
  spoken: {
    some: '{kind}: {count} con, đủ chỗ cho {room}.',
    none: '{kind}: chưa nuôi con nào, đủ chỗ cho {room}.',
    hungry: 'Đang đói.',
    fed: 'Ăn no rồi.',
    eggs: 'Có {eggs} trứng trong ổ.',
    nights: '{nights} đêm nữa lớn.',
    grown: 'Lớn hết rồi.',
  },
  /** Beside the purse. */
  cage: {
    young: 'Trong lồng: {count} {name} con',
    grown: 'Trong lồng: {count} con {name} lớn',
    names: { chicken: 'gà', duck: 'vịt', pig: 'heo' },
  },
} as const;

type Words<T> = T extends string ? string : { readonly [Key in keyof T]: Words<T[Key]> };
export type YardStrings = Words<typeof viYard>;
