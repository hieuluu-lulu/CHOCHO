import type { PastimeId } from '../../data/pastimes';

interface PastimeText {
  readonly title: string;
  /** What is said of it as it goes on, by the line the game reports. */
  readonly lines: Readonly<Record<string, string>>;
  /** How its count is told; without one it is not. */
  readonly count?: string;
  /** What its gauge shows, for whoever cannot see it. */
  readonly gauge?: string;
  /** Its numbers are amounts of money. */
  readonly money?: boolean;
}

/** Vietnamese copy about what there is to do in the village besides teasing dogs. */
export const viPastimes = {
  /** Which way the ferry goes, by the side it goes to; and a boat, by the wharf where it puts in. */
  ways: {
    islet: 'sang cồn',
    village: 'về làng',
    north: 'sang bến trên của cồn',
    south: 'sang bến dưới của cồn',
    'ferry-village': 'về bến đò làng',
    'ferry-islet': 'sang bến đò cồn',
    over: 'sang bờ bên kia',
  } as Readonly<Record<string, string>>,
  /** What the stalls by the landings sell for the altar. */
  gifts: {
    sweets: 'giỏ bánh kẹo',
    fruit: 'giỏ trái cây',
    flowers: 'giỏ bông cúc',
  } as Readonly<Record<string, string>>,
  /** Who waits for a parcel. */
  customers: {
    'chu-bay': 'chú Bảy',
    'co-hanh': 'cô Hạnh',
    landing: 'cô bán bánh trái',
    fisherman: 'chú Tám thuyền chài',
    hall: 'cô văn thư',
    school: 'thầy giáo',
    pagoda: 'chú tiểu',
    kiln: 'cô Út lò gạch',
    pasture: 'bác Năm',
    'xom-dong': 'cô Ba xóm Đồng',
    'field-hut': 'ông Chín',
  } as Readonly<Record<string, string>>,
  about: {
    ferry: {
      title: 'Đò ông Lái',
      lines: {
        away: 'Đò đang ở bờ bên kia. Gọi một tiếng là ông Lái chèo qua.',
        called: 'Ông Lái nghe rồi, đò qua liền!',
        coming: 'Đò đang sang, chờ chút xíu nhé.',
        asleep: 'Ông Lái ngủ rồi, đò nghỉ. Gọi một tiếng, ghe chợ đêm sẽ ghé chở.',
        board: 'Mọi người đang lên đò. Ngồi vững nhé!',
        leave: 'Đò rời bến. Ngồi yên ngắm sông nhé!',
        leak: 'Đò rỉ nước! Cầm gáo dừa tát nước ra nào.',
        flood: 'Nước vào nhiều quá, tát nhanh lên!',
        help: 'Ông Lái tát giúp một tay. Không sao đâu!',
        sail: 'Đò trôi êm ru giữa sông.',
        arrive: 'Sắp cập bến rồi.',
      },
      gauge: 'Nước trong đò',
    },
    lift: {
      title: 'Quá giang ghe hàng',
      lines: {
        wait: 'Bến đang trống. Gọi một tiếng, chiếc gần nhất sẽ chèo tới đón!',
        called: 'Nghe rồi! Chiếc ghe gần nhất đang chèo tới đón.',
        near: 'Ghe tới rồi kìa, chuẩn bị xuống ghe nghen!',
        comes: 'Có ghe sắp cập bến kìa!',
        there: 'Ghe đang đậu ở đầu kia bến. Lại gần xin quá giang nhé.',
        board: 'Ngồi vững nghen, ghe tách bến liền!',
        leave: 'Ghe rời bến rồi. Gió sông mát rượi!',
        sail: 'Cầm dầm chèo phụ một tay cho ghe chạy lẹ nào.',
        yield: 'Nhường đường cho người ta qua đã, mình đi liền nè!',
        swift: 'Ghe chạy vèo vèo! Chèo khéo ghê!',
        arrive: 'Sắp tới bến rồi, chuẩn bị lên bờ.',
      },
      count: 'Còn cách bến {count} m',
      gauge: 'Sức chèo phụ',
    },
    fishing: {
      title: 'Câu cá',
      lines: {
        ready: 'Mồi mới rồi, thả câu tiếp đi. Muốn đứng dậy thì cứ bước.',
        flying: 'Phao bay ra…',
        waiting: 'Yên lặng chờ cá. Nhìn cái phao kìa.',
        nibble: 'Phao nhấp nháy… khoan hãy giật!',
        bite: 'Cá cắn câu! Giật ngay!',
        early: 'Giật sớm quá, cá chạy mất rồi.',
        late: 'Chậm một nhịp, cá ăn hết mồi rồi.',
        'caught-ro': 'Một chú cá rô đồng! Cho vào giỏ, đem bán được đó.',
        'caught-chep': 'Cá chép vàng óng! Cho vào giỏ nào.',
        'caught-loc': 'Cá lóc to bằng bắp tay! Con này được giá lắm.',
        'caught-tre': 'Cá trê râu dài! Cho vào giỏ nào.',
        'caught-tom': 'Một con tôm càng! Hàng quý, bán được giá nhất đó.',
        'caught-sandal': 'Ơ… chiếc dép của ai thế này?',
        released: 'Giỏ đầy rồi, thả con này về nước. Đem cá ra sạp bán thôi!',
      },
      count: 'Trong giỏ: {count}/{total} con',
    },
    kite: {
      title: 'Thả diều',
      lines: {
        run: 'Chạy lấy đà cho diều lên!',
        tug: 'Gió yếu, diều đang rơi. Giật dây đi!',
        climb: 'Gió lên rồi, thả thêm dây.',
        high: 'Diều no gió! Giữ nó trên cao nhé.',
        done: 'Diều đứng im trên trời. Khéo tay ghê!',
        reel: 'Cuốn dây từ từ, diều đang về tay.',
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
        done: 'Xong cả thửa! Lên bờ gặp chủ ruộng mà lấy tiền công.',
        deal: 'Đưa và nhận bằng hai tay cho lễ phép nào.',
        paid: '“Cấy thẳng hàng quá! Tiền công đây con. Lát còn thửa khác nữa nghen.”',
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
    football: {
      title: 'Đá banh',
      lines: {
        ready: 'Banh giữa sân. Nghe còi là chạy vào giành banh nhé!',
        play: 'Chạy vào banh để dẫn. Sút vào khung thành của Bờm áo vàng!',
        ours: 'VÀO!!! Bờm chỉ biết đứng nhìn!',
        theirs: 'Tèo ghi bàn rồi. Gỡ lại thôi!',
        saved: 'Thủ môn bắt dính!',
        post: 'Coong! Trúng cột rồi!',
        out: 'Banh ra ngoài sân.',
        won: 'Thắng rồi! Tèo hẹn mai đá phục thù.',
        lost: 'Thua sát nút. Đá ván nữa không?',
      },
      count: 'Đội mình {count} – {total} Đội Tèo',
    },
    gift: {
      title: 'Đồ cúng đám giỗ',
      lines: {
        sweets: 'Đang xách giỏ bánh kẹo. Đem đặt lên bàn thờ nhà bác Sáu bên cồn.',
        fruit: 'Đang xách giỏ trái cây. Đem đặt lên bàn thờ nhà bác Sáu bên cồn.',
        flowers: 'Đang xách giỏ bông cúc. Đem đặt lên bàn thờ nhà bác Sáu bên cồn.',
        raising: 'Nâng giỏ quà ngang mày, mời ông về ăn giỗ.',
        placing: 'Đặt ngay ngắn lên bàn thờ.',
        bowing: 'Chắp tay xá ông ba xá.',
        thanks: 'Bác Sáu: “Quý hóa quá, cảm ơn con! Vô mâm ngồi ăn với bà con nghen.”',
      },
    },
    shop: {
      title: 'Sạp bánh trái',
      lines: {
        sweets: '“Giỏ bánh kẹo nè con, đủ bánh tét, kẹo dừa. Đi giỗ ai cũng khen!”',
        fruit: '“Trái cây hái hồi sáng, có thanh long, chuối, cam. Còn tươi rói!”',
        flowers: '“Bông cúc vàng, cúc trắng, chưng bàn thờ là đẹp nhất!”',
        deal: 'Đưa và nhận bằng hai tay cho lễ phép nào.',
        thanks: '“Cảm ơn con nghen! Xách cẩn thận, đừng để dốc.”',
        ask: '“Chưa đủ tiền hả con? Đi giao hàng, bán cá, cấy lúa hay hái chè đi nghen!”',
      },
      count: 'Đang có {count}, cần {total}',
      money: true,
    },
    trade: {
      title: 'Bán cá',
      lines: {
        weigh: '“Để cân coi được nhiêu… Cá còn giãy đành đạch nè!”',
        sold: '“Cá tươi quá! Tiền đây con, mai câu được nữa thì đem lại nghen.”',
      },
    },
    tea: {
      title: 'Hái chè',
      lines: {
        start: 'Lên đồi, lại sát luống chè rồi hái từng nắm bỏ vào gùi.',
        pick: 'Một tôm hai lá thôi nhé. Hái tới đâu nhích tới đó.',
        bare: 'Chỗ này hái rồi, nhích sang bên cạnh đi.',
        full: 'Gùi đầy ắp! Đem về trạm cân dưới chân đồi thôi.',
        deal: 'Đưa và nhận bằng hai tay cho lễ phép nào.',
        weigh: '“Đặt gùi lên cân nào… Để coi được bao nhiêu tiền.”',
        paid: '“Chè đọt non, ngon lắm! Tiền công đây con.”',
      },
      count: '{count}/{total} nắm',
      gauge: 'Chè trong gùi',
    },
    'swim-ring': {
      title: 'Phao bơi',
      lines: {
        deal: 'Đưa và nhận bằng hai tay nhé.',
        lent: '“Phao nè con! Chui vô rồi hãy ra chỗ sâu, chơi xong nhớ đem trả chú nghen.”',
        float: 'Nằm phao lênh đênh, đã ghê! Muốn đi đâu thì đạp chân.',
        back: '“Ngoan quá, biết đem trả. Mai ra tắm nữa nghen con!”',
      },
    },
    delivery: {
      title: 'Giao hàng',
      lines: {
        'chu-bay': 'Mang cho chú Bảy sửa xe ở cuối chợ.',
        'co-hanh': 'Mang cho cô Hạnh ở sân đình.',
        landing: 'Mang ra sạp bánh trái cạnh bến đò.',
        fisherman: 'Mang cho chú Tám ở nhà thuyền chài bên bờ sông.',
        hall: 'Mang tới sân ủy ban xã, cạnh đường đê.',
        school: 'Mang tới sân trường cho thầy giáo.',
        pagoda: 'Mang tới cổng chùa Sen cho chú tiểu.',
        kiln: 'Mang ra lò gạch phía bắc cho cô Út.',
        pasture: 'Mang ra bãi chăn trâu cho bác Năm.',
        'xom-dong': 'Mang vào xóm Đồng cho cô Ba.',
        'field-hut': 'Mang ra chòi canh ruộng cho ông Chín.',
        late: 'Trễ mất rồi! Không sao, người ta vẫn đang chờ hàng.',
        dented: 'Ôi, chó đớp một phát, thùng hàng móp luôn rồi!',
        deal: 'Đưa và nhận bằng hai tay cho lễ phép nào.',
        tipped: '“Nhanh dữ thần! Cho con thêm tiền uống nước nè.”',
        paid: '“Nhận được hàng rồi, cảm ơn con nghen!”',
      },
      count: 'Còn {count} giây để được thưởng',
    },
    feast: {
      title: 'Ăn giỗ nhà bác Sáu',
      lines: {
        'empty-handed': 'Bác Sáu: “Tới là vui rồi con! Bữa sau nhớ xách bánh trái cúng ông nghen.”',
        laden: 'Bác Sáu: “Có quà cúng ông hả con? Ăn miếng đi rồi đặt lên bàn thờ cũng được!”',
        welcome: 'Vô mâm đi con! Để bác Sáu gắp cho.',
        chicken: 'Gà luộc lá chanh, da vàng giòn sần sật!',
        rolls: 'Chả giò mới vớt, vừa thổi vừa ăn.',
        pork: 'Thịt kho hột vịt. Chan nước thịt là hết veo chén cơm!',
        soup: 'Canh khổ qua: đắng một chút cho cái khổ nó qua.',
        rice: 'Xôi gấc đỏ au, ăn lấy hên cả năm.',
        salad: 'Gỏi đu đủ chua chua ngọt ngọt, ăn hoài không ngán.',
        more: 'Chén vừa vơi, thím Sáu đã gắp thêm!',
        full: 'No căng bụng! Muốn đứng dậy thì cứ bước.',
      },
      count: 'Đã nếm {count}/{total} món',
      gauge: 'Đồ ăn trong chén',
    },
    worship: {
      title: 'Lễ chùa Sen',
      lines: {
        lighting: 'Thắp ba nén hương, vẩy nhẹ cho tắt lửa.',
        greeting: 'Chắp tay xá ba xá, cầu cho cả xóm bình an.',
        planting: 'Cắm hương ngay ngắn vào lư.',
        kneeling: 'Quỳ xuống bồ đoàn, chắp tay trước ngực.',
        upright: 'Lạy Phật ba lạy, thật chậm thôi.',
        bowing: 'Nam mô A Di Đà Phật.',
        rising: 'Đứng dậy, xá Phật một xá.',
        raising: 'Nâng mâm hoa quả ngang trán, thành tâm dâng cúng.',
        placing: 'Đặt mâm lên bàn thờ bằng cả hai tay.',
        'next-incense': 'Ra lư hương giữa sân thắp ba nén hương nhé.',
        'next-prayer': 'Vào chánh điện, quỳ ở bồ đoàn giữa để lạy Phật.',
        'next-offering': 'Tới bàn thờ, dâng mâm hoa quả cúng dường.',
        blessed: 'Lòng nhẹ tênh. Sư thầy mỉm cười gật đầu chào con.',
      },
      count: 'Việc lễ Phật: {count}/{total}',
      gauge: 'Đã lạy, trên ba lạy',
    },
    sleep: {
      title: 'Ở nhà',
      lines: {
        down: 'Ngả lưng xuống giường tre cho mát…',
        wait: 'Cả nhóm nằm hết thì trời mới mau sáng. Muốn dậy thì cứ bước.',
        sleep: 'Khò khò… Ngoài vườn dế kêu ri ri.',
        nap: 'Khò khò… Nắng ngoài sân nghiêng dần.',
      },
    },
    wardrobe: {
      title: 'Tủ áo',
      lines: {
        only: 'Mới có một bộ thôi. Làm xong nhiệm vụ sẽ được tặng đồ mới.',
        football: 'Áo số 10 quen thuộc. Ra sân là có bóng!',
        festival: 'Áo đỏ ngày hội, đứng đâu cũng thấy.',
        lotus: 'Nón lá sen, đi giữa đầm không ai nhận ra.',
        harvest: 'Vàng như lúa chín, thơm mùi rơm mới.',
        moonlight: 'Màu đêm trăng, hợp với đom đóm lắm.',
        evening: 'Màu trời giờ cơm tối, nhìn là thấy đói.',
        'best-friend': 'Áo của bạn thân cả xóm, chó cũng phải nể.',
        'lantern-night': 'Áo đêm hoa đăng, mặc vào là nhớ bờ sông.',
        'old-days': 'Áo ngày xưa, y như trong tấm ảnh cũ.',
      },
      count: 'Bộ {count}/{total}',
    },
  } as const satisfies Record<PastimeId, PastimeText> as Readonly<Record<PastimeId, PastimeText>>,
} as const;
