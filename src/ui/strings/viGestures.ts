import type { GestureId, GestureSheetId } from '../../data/emotes';

/** What the board of gestures says. */
export interface GestureStrings {
  readonly title: string;
  readonly open: string;
  readonly close: string;
  /** Under the board, for whoever has keys. */
  readonly hint: string;
  readonly sheets: Readonly<Record<GestureSheetId, string>>;
  readonly names: Readonly<Record<GestureId, string>>;
}

export const viGestures: GestureStrings = {
  title: 'Tư thế',
  open: 'Tư thế',
  close: 'Đóng',
  hint: 'Bấm số của nhóm rồi số của tư thế, hoặc bấm chuột. Đi tiếp là thôi.',
  sheets: {
    rest: 'Nghỉ chân',
    mood: 'Tâm trạng',
    sport: 'Vận động',
    show: 'Làm trò',
  },
  names: {
    squat: 'Ngồi xổm',
    'sit-back': 'Ngồi bệt duỗi chân',
    'hug-knees': 'Ngồi bó gối',
    gaze: 'Nằm ngắm mây',
    akimbo: 'Chống nạnh',
    stretch: 'Vươn vai ngáp',
    scratch: 'Gãi đầu',
    think: 'Chống cằm nghĩ',
    cry: 'Mếu máo',
    stomp: 'Giậm chân dỗi',
    shrug: 'Nhún vai',
    sneeze: 'Hắt xì',
    shiver: 'Run lập cập',
    salute: 'Chào đội viên',
    flex: 'Khoe bắp tay',
    exercise: 'Tập thể dục',
    'push-up': 'Hít đất',
    flip: 'Lộn santô',
    plane: 'Làm máy bay',
    hop: 'Nhảy lò cò',
    robot: 'Nhảy robot',
    duck: 'Múa con vịt',
    'kung-fu': 'Múa võ',
    peace: 'Giơ hai ngón',
  },
};
