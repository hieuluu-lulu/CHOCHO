import type { ExpressionId } from '../../data/expressions';
import type { Kit } from '../stage/kit';
import { faceModel } from '../stage/actors';
import { table, type StudioAsset } from './asset';

/** What each expression is called, and when it is to be seen in the game. */
export const FACE_NAMES: Readonly<Record<ExpressionId, readonly [name: string, when: string]>> = {
  calm: ['Bình thường', 'đứng, đi bộ'],
  happy: ['Vui', 'vẫy tay, reo hò, thắng, nhặt được đồ'],
  laughing: ['Cười ngặt nghẽo', 'cười, ú oà, nhảy ùm xuống nước'],
  eager: ['Hăng hái', 'chạy, nhảy'],
  tender: ['Trìu mến', 'vuốt mèo, chăm cún, chúc Tết'],
  proud: ['Tự hào', 'chống nạnh, khoe cơ bắp'],
  cheeky: ['Tinh nghịch', 'rón rén, ôm đồ chạy, ném dép'],
  taunting: ['Lêu lêu', 'chọc chó, phất khăn đỏ'],
  curious: ['Tò mò', 'suy nghĩ, ngắm trời, gọi người dậy'],
  focused: ['Chăm chú', 'câu cá, ô ăn quan, gói bánh, tưới cây'],
  determined: ['Quyết tâm', 'cuốc đất, sút banh, chèo ghe'],
  straining: ['Gồng hết sức', 'kéo co, hít đất, hắt xì'],
  surprised: ['Ngạc nhiên', 'chó sủa cảnh cáo'],
  scared: ['Hoảng sợ', 'bị chó rượt, bị trâu dí'],
  yelping: ['Ui da', 'bị ngoạm quần, té'],
  embarrassed: ['Quê độ', 'che quần rách, thua'],
  sorry: ['Hối lỗi', 'bị la, xin lỗi'],
  crying: ['Khóc', 'khóc nhè'],
  angry: ['Giận', 'mắng, giậm chân'],
  tired: ['Mệt, đói', 'đói bụng, vừa chạy xong'],
  cold: ['Lạnh run', 'run cầm cập'],
  sleepy: ['Buồn ngủ', 'vươn vai, nằm chưa ngủ'],
  asleep: ['Ngủ', 'ngủ'],
  serene: ['Thành kính', 'thắp hương, lạy Phật'],
  eating: ['Ăn', 'ăn cơm, ăn đám giỗ'],
  breathless: ['Nín thở', 'dưới nước'],
  chatting: ['Trò chuyện', 'tán gẫu, rao hàng'],
  busy: ['Chú tâm làm việc', 'cấy lúa, quét sân, nấu ăn'],
  scolding: ['La mắng', 'dân làng la, mẹ la'],
  upset: ['Buồn lòng', 'rau bị giẫm, công việc bị phá'],
  singing: ['Hát', 'hát đám giỗ, rao tàu hũ'],
  beaming: ['Cười chụp hình', 'nhìn vào ống kính, không chớp mắt'],
};

export const FACES: readonly StudioAsset[] = table(
  'faces',
  (Object.keys(FACE_NAMES) as ExpressionId[]).map((id) => {
    const [name, when] = FACE_NAMES[id];
    const title = `${name}: ${when}`;
    return [`mat-${id}`, title, 'data/expressions.ts', (kit: Kit) => faceModel(kit, id)] as const;
  }),
  true,
);
