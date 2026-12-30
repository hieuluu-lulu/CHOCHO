import type { PhraseId } from '../../data/phrases';

/** What can be said to strangers, in the order in which it is offered. */
const PHRASES: Readonly<Record<PhraseId, string>> = {
  hello: 'Chào cả xóm hí!',
  dogs: 'Đi chọc chó không bây?',
  hide: 'Ra chợ chơi trốn tìm hè!',
  ride: 'Lên xe tui chở nì!',
  follow: 'Đi theo tui nì!',
  wait: 'Đợi tui với!',
  yes: 'Đi liền chừ!',
  later: 'Để bữa khác hí!',
  great: 'Giỏi hung!',
  haha: 'Ha ha, vui hung!',
  thanks: 'Cảm ơn nghe!',
  bye: 'Tui về hí, hẹn gặp lại!',
  'new-year': 'Chúc mừng năm mới!',
};

/** Vietnamese copy of xóm chung, the village that is open to everybody. */
export const viVillage = {
  /** The button on the main menu, and the title of what it opens. */
  open: 'Xóm chung',
  intro:
    'Bạn vào chung xóm với mọi người đang chơi, bao nhiêu người cũng được. Không cần mã phòng.',
  /** As in a room of friends, only that here it is strangers who may learn it. */
  direct:
    'Máy của mọi người nối thẳng với máy của một người đang giữ xóm, nên hai bên có thể biết địa chỉ IP của nhau.',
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
