/** Lấy lại dép, at the house of ông Cửu: everything that is said of it. */
export const viHeist = {
  pastime: {
    title: 'Lấy lại dép ở nhà ông Cửu',
    lines: {
      called: '{name} rủ đi lấy lại dép ở nhà ông Cửu. Ra đó vô chơi chung!',
      waiting: 'Đợi mọi người vào chơi. Đủ rồi thì bấm đi luôn.',
      ready: 'Chia nhau ra: ai ra cổng dụ, ai leo đống gạch canh, ai chui lỗ hàng rào?',
      sneak: 'Vòng ra sau, chui lỗ hàng rào mà vô. Dép nằm đống ở góc vườn.',
      inYard: 'Rón rén tới đống dép. Chạy là tụi nó nghe liền!',
      carry: 'Lấy thêm đôi nữa, hay đem ra rổ cho chắc?',
      handsFull: 'Hết tay rồi! Chui ra, đem về cái rổ cạnh đường.',
      listening: '{name} vểnh tai kìa. Đứng im!',
      suspect: '{name} nghi lắm rồi. Đừng nhúc nhích!',
      chased: 'Bể rồi! {name} rượt tới kìa, chạy mau!',
      bitten: 'Rách quần rồi! Dép rớt hết, nó tha về đống lại.',
      lure: 'Huơ cá khô cho tụi nó ra. Giữ thanh ở khúc xanh, đừng để đầy.',
      lured: 'Tụi nó mê cá rồi! Huơ đều đều, đừng cho quay đầu.',
      tooMuch: 'Thôi thôi, tụi nó sắp nổi khùng! Ngừng tay chút.',
      bolted: 'Nhử dai quá, {name} vọt ra rồi! Chạy!',
      watch: 'Ngó chừng ba con chó. Con mô vểnh tai thì huýt sáo cho nó quay đầu.',
      warn: '{name} nghe động rồi. Huýt sáo mau!',
      whistled: 'Tụi nó ngó về phía mình rồi. Nghỉ lấy hơi đã.',
      gotOne: '{name} bị táp rách quần rồi!',
      spotted: 'Tụi nó thấy {name} rồi. Chạy cả nhóm!',
      warned: '{name} huýt sáo: có con nghe động. Đứng im!',
      dropped: 'Vô rổ rồi! Quay lại lấy tiếp.',
      brought: '{name} đem dép ra tới nơi rồi!',
      nextRound: 'Ván này đang dở, ván sau mình vào.',
      comeBack: 'Nhà ông Cửu ở đằng kia mà! Quay lại kẻo bị tính là nghỉ chơi.',
      full: 'Đủ dép rồi! Cá khô thưởng cho ba con chó, huề nghe.',
      timeUp: 'Ông Cửu về tới, cười ha hả rồi lùa chó đi, trả hết dép cho cả xóm.',
      brokenOff: 'Không còn ai chơi, ván này bỏ. Chơi lại hí!',
    },
    count: 'Trong rổ {count}/{total} đôi',
    gauge: 'Mức độ bị nghi ngờ',
  },
  /** What the same gauge shows to whoever stands at the gate. */
  appetite: 'Tụi nó mê cá tới đâu',
  board: {
    label: 'Lấy lại dép: ai đang chơi',
    phases: { gather: 'Chờ vào ván', ready: 'Vào chỗ', heist: 'Còn lại' },
    roles: {
      waits: 'Đợi ván',
      ready: 'Sẵn sàng',
      sneaks: 'Lẻn vô',
      lures: 'Dụ chó',
      watches: 'Canh chừng',
    },
    /** What the dogs are up to, for whoever stands on the bricks. */
    minds: {
      asleep: 'ngủ',
      calm: 'thong thả',
      listens: 'vểnh tai',
      begs: 'mê cá',
      'after-them': 'đang rượt',
    },
    /** For whoever cannot see the basket, the dogs, or that nobody is at a post. */
    basket: 'Trong rổ {count}/{total} đôi',
    dogs: 'Ba con chó đang làm chi',
    nobody: 'chưa có ai',
    /** At the gate: too little to keep them there, just right, and nearly one wave too many. */
    wants: {
      few: 'Huơ cá thêm chút nữa!',
      good: 'Vừa đẹp, giữ rứa nghe!',
      much: 'Thôi, tụi nó sắp khùng!',
    },
    whistle: { ready: 'Huýt sáo được rồi', rests: 'Lấy hơi, {seconds} giây nữa' },
  },
  /** What the children say as they go to their posts, and those with one bare foot. */
  words: {
    lure: 'Để tau ra cổng dụ cho!',
    watch: 'Tau leo lên đống gạch canh nghe.',
    sneak: 'Rứa thì tau chui vô lấy.',
    run: 'Bể rồi, chạy!',
    lost: [
      'Trời ơi, đôi dép mới mua của tui!',
      'Còn có một chiếc, đi răng chừ con?',
      'Kêu hoài mà ông Cửu đi thăm ruộng mất tiêu.',
    ],
    found: ['Đây rồi! Cảm ơn con nghe.', 'Dép tui đây rồi, mừng ghê!', 'Giỏi quá chừng!'],
  },
  sign: 'NHÀ CÓ CHÓ',
} as const;

type Words<T> = T extends string
  ? string
  : T extends readonly unknown[]
    ? readonly string[]
    : { readonly [Key in keyof T]: Words<T[Key]> };
export type HeistStrings = Words<typeof viHeist>;
