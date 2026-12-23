import type { PastimeId } from '../../data/pastimes';

interface PastimeText {
  readonly title: string;
  /** What is said of it as it goes on, by the line the game reports. */
  readonly lines: Readonly<Record<string, string>>;
  /** How its count is told; without one it is not. */
  readonly count?: string;
  /** What its gauge shows, for whoever cannot see it. */
  readonly gauge?: string;
}

/** Vietnamese copy about what there is to do in the village besides teasing dogs. */
export const viPastimes = {
  /** Which way the ferry goes, by the side it goes to. */
  ways: { islet: 'sang cồn', village: 'về làng' } as Readonly<Record<string, string>>,
  about: {
    ferry: {
      title: 'Đò ông Lái',
      lines: {
        leave: 'Đò rời bến. Ngồi yên ngắm sông nhé!',
        leak: 'Đò rỉ nước! Cầm gáo dừa tát nước ra nào.',
        flood: 'Nước vào nhiều quá, tát nhanh lên!',
        help: 'Ông Lái tát giúp một tay. Không sao đâu!',
        sail: 'Đò trôi êm ru giữa sông.',
        arrive: 'Sắp cập bến rồi.',
      },
      gauge: 'Nước trong đò',
    },
    fishing: {
      title: 'Câu cá',
      lines: {
        flying: 'Phao bay ra…',
        waiting: 'Yên lặng chờ cá. Nhìn cái phao kìa.',
        nibble: 'Phao nhấp nháy… khoan hãy giật!',
        bite: 'Cá cắn câu! Giật ngay!',
        early: 'Giật sớm quá, cá chạy mất rồi.',
        late: 'Chậm một nhịp, cá ăn hết mồi rồi.',
        'caught-ro': 'Một chú cá rô đồng! Thả nó về nước nhé.',
        'caught-chep': 'Cá chép vàng óng! Thả nó về nước nhé.',
        'caught-loc': 'Cá lóc to bằng bắp tay! Thả nó về nước nhé.',
        'caught-tre': 'Cá trê râu dài! Thả nó về nước nhé.',
        'caught-tom': 'Một con tôm càng! Thả nó về nước nhé.',
        'caught-sandal': 'Ơ… chiếc dép của ai thế này?',
      },
      count: 'Đã câu được: {count}',
    },
    kite: {
      title: 'Thả diều',
      lines: {
        run: 'Chạy lấy đà cho diều lên!',
        tug: 'Gió yếu, diều đang rơi. Giật dây đi!',
        climb: 'Gió lên rồi, thả thêm dây.',
        high: 'Diều no gió! Giữ nó trên cao nhé.',
        done: 'Diều đứng im trên trời. Khéo tay ghê!',
      },
      count: 'Cao {count} m',
      gauge: 'Giữ diều trên cao',
    },
    drum: {
      title: 'Trống trường',
      lines: {
        steady: 'Tùng… tùng… Đánh đều tay nào.',
        hasty: 'Nhanh quá! Đánh chậm và đều thôi.',
        done: 'Tùng tùng tùng! Vào học thôi các bạn ơi!',
      },
      count: '{count}/{total} tiếng',
    },
    planting: {
      title: 'Cấy lúa',
      lines: {
        start: 'Lội xuống ruộng rồi cắm từng nắm mạ.',
        row: 'Lùi dần mà cấy cho thẳng hàng.',
        done: 'Xong cả thửa! Chờ ngày lúa chín thôi.',
      },
      count: '{count}/{total} khóm',
      gauge: 'Phần ruộng đã cấy',
    },
    buffalo: {
      title: 'Cưỡi trâu',
      lines: {
        sit: 'Ngồi vững nhé. Đẩy hướng nào trâu đi hướng ấy.',
        walk: 'Thong dong trên lưng trâu.',
        tune: 'Gió mát, sáo thổi, chẳng cần đi đâu vội.',
      },
    },
  } as const satisfies Record<PastimeId, PastimeText> as Readonly<Record<PastimeId, PastimeText>>,
} as const;
