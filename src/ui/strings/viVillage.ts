import type { PhraseId } from '../../data/phrases';

/** What can be said to strangers, in the order in which it is offered. */
const PHRASES: Readonly<Record<PhraseId, string>> = {
  hello: 'Chào cả xóm!',
  dogs: 'Đi chọc chó không?',
  hide: 'Ra chợ chơi trốn tìm đi!',
  ride: 'Lên xe mình chở nè!',
  follow: 'Đi theo mình nè!',
  wait: 'Đợi mình với!',
  yes: 'Đi liền!',
  later: 'Để khi khác nha!',
  great: 'Giỏi quá trời!',
  haha: 'Ha ha, vui ghê!',
  thanks: 'Cảm ơn nha!',
  bye: 'Mình về nha, hẹn gặp lại!',
  'new-year': 'Chúc mừng năm mới!',
};

/** Vietnamese copy of xóm chung, the village that is open to everybody. */
export const viVillage = {
  /** The button on the main menu, and the title of what it opens. */
  open: 'Xóm chung',
  intro: 'Bạn vào chung xóm với mọi người đang chơi, tối đa {count} người. Không cần mã phòng.',
  manners: 'Trong xóm chung chỉ nói bằng câu có sẵn. Muốn tự gõ thì rủ bạn vào phòng riêng.',
  entering: 'Đang vào xóm…',
  again: 'Vào xóm',
  people: 'Xóm chung: {count} người',
  lonely: 'Chưa có ai khác. Ai vào sau sẽ gặp bạn ở đây.',
  /** Over the code, in the pause menu. */
  invite: 'Rủ bạn bè vào đúng xóm này',
  leave: 'Rời xóm, về màn hình chính',
  talk: {
    label: 'Nói với cả xóm',
    hint: 'nói chuyện',
    button: 'Nói',
    close: 'Thôi',
  },
  phrases: PHRASES,
} as const;
