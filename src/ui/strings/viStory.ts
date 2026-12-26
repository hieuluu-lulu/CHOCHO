import type { DialogueLine } from '../../data/dialogues';
import type { ChapterId, SpeakerId } from '../../data/story';

/**
 * Vietnamese copy of the story, "Mùa hè náo loạn" and "Chiếc hộp bốn mươi năm". Lines are found by
 * the `textKey` of a `DialogueLine`; keep each under 120 characters, so that it fits the box on a
 * phone held sideways. `{name}` is what the player is called; else the friends say "cậu", which
 * fits a girl as well as a boy.
 */

const SPEAKERS = {
  ti: 'Tí',
  na: 'Na',
  'bac-tu': 'Bác Tư',
  'co-hanh': 'Cô Hạnh',
  'chu-bay': 'Chú Bảy',
  'ba-sau': 'Bà Sáu',
  'ong-lai': 'Ông Lái',
  mother: 'Mẹ',
  father: 'Ba',
} as const satisfies Record<SpeakerId, string>;

const LINES: Readonly<Record<DialogueLine['textKey'], string | undefined>> = {
  // The friends by the shop: the list, the deadline, and the gust of wind.
  'intro-1': 'A, {name} đây rồi! Nghỉ hè rồi đấy! Tớ viết hẳn một danh sách: “Xóm Mình Có Gì Vui?”',
  'intro-2':
    'Tìm cây đa, bấm chuông xe đạp, ngắm chú chó sủa to nhất… Toàn trò vui mà chẳng phiền ai.',
  'intro-3':
    'Xong hết trước khi loa xóm báo giờ cơm tối là vô địch! Hẹn nhau ở tạp hóa bác Tư nhé.',
  'intro-4': 'Khoan đã… gió to quá! Tí ơi, giữ chặt tờ giấy!',
  'intro-5': 'Á! Bay mất rồi! Có một trang bay sang phía cổng nhà Vàng kìa!',
  'intro-6':
    'Cậu nhặt giúp nhé. Đi nhẹ thôi: Vàng mà giật mình sủa thì cứ chạy ra cổng làng là yên.',
  'ti-waiting-1': 'Trang giấy rơi ngay trước cổng nhà Vàng, bên kia ngõ ấy. Cậu thấy chưa?',
  'na-waiting-1':
    'Trang giấy ở trước cổng nhà Vàng. Nhặt xong mà Vàng sủa thì chạy thẳng ra cổng làng nhé.',
  'page-back-1': '{name} nhặt được rồi! Tờ danh sách lại đủ trang.',
  'page-back-2':
    'Vàng sủa to thế mà cậu vẫn mang về được á? Tớ sẽ kể là nó đuổi cậu ba vòng quanh xóm!',
  'page-back-3':
    'Vàng chỉ giật mình thôi mà. Mai mình đi tiếp nhé: nghe nói ngõ này thông sang ngõ kia…',
  'ti-chatter-1': 'Lúc Vàng sủa, tớ nhảy cao ngang nóc tạp hóa luôn. Thật đấy!',
  'na-chatter-1': 'Chó nào cũng có chỗ riêng của nó. Mình đứng xa xa mà ngắm cũng vui rồi.',
  'bac-tu-hello-1': 'Ô, {name} đấy à, nhanh nhẹn thế! Bác Tư đây. Tạp hóa của bác cái gì cũng có.',
  'bac-tu-hello-2':
    'Sân đình ngay bên kia đường đê. Chợ thì theo đường về phía đông, bờ sông về phía tây.',
  'bac-tu-hello-3':
    'Chó trong xóm chỉ sủa dọa thôi. Mình để chúng nó yên là chúng nó quý. Chơi vui nhé cháu!',
  'bac-tu-again-1':
    'Lạc đường thì ra đường đê là thấy lối. Bao giờ loa xóm báo giờ cơm thì nhớ về nhé cháu.',
  // The friends at the crossroads: the shortcuts, and where Mực hides things.
  'shortcuts-1': 'Tớ biết hai lối tắt hay lắm! Một lối sau sân giếng, một lối cạnh nhà ngói lớn.',
  'shortcuts-2': 'Tớ vẽ mũi tên phấn giữa mỗi lối. Cậu đi qua cả hai là thuộc đường ngay.',
  'shortcuts-3': 'Nhớ để ý dấu chân của Mực nữa nhé! Nó hay tha đồ đi giấu ở đâu ấy.',
  'ti-shortcuts-1': 'Dấu chân Mực bắt đầu từ gốc đa ấy. Tớ thề là to bằng cái nón!',
  'na-shortcuts-1':
    'Mũi tên đầu ở lối đi sau sân giếng, mũi tên thứ hai ở ngay bên hông nhà ngói lớn.',
  'na-run-1':
    'Thuộc đường rồi thì chạy một mạch xem! Xuất phát ở cột cờ đuôi nheo ngay ngã tư nhé.',
  'na-ran-1': 'Cậu thuộc đường như người trong xóm rồi! Tí đang nghĩ ra trò thách cậu kìa.',
  // Tí dares the player to keep up with Bông.
  'dare-1': '{name} thuộc hết lối tắt rồi á? Vậy tớ thách: đố cậu theo kịp Bông ở bờ sông!',
  'dare-2': 'Bông mê chạy lắm. Nó dẫn trước, mình theo các dấu chân vàng, đừng chặn đường nó nhé.',
  'dare-3': 'Theo đường đê về phía tây là tới sân bóng. Về kể tớ nghe đấy!',
  'ti-race-1': 'Bông ở cạnh chòi câu cá ven sông. Cậu cứ lại gần là nó chạy trước dẫn đường.',
  'na-race-1': 'Đừng dồn Bông vào góc. Cứ chạy theo sau, nó khắc dừng lại đợi cậu.',
  'race-done-1': 'Một vòng sân luôn á? Thế là Bông đuổi cậu hay cậu đuổi Bông?',
  'race-done-2': 'Chẳng ai đuổi ai cả. Hai bạn chạy cùng nhau thôi!',
  'race-done-3': 'Vậy để tớ kể là cậu chạy nhanh hơn cả xe đạp. À, bác Tư đang tìm người giúp đấy.',
  'ti-parcel-1': 'Bác Tư gọi cậu nãy giờ kìa. Chắc có việc gì hay lắm!',
  'na-parcel-1':
    'Sân đình ở ngay trước làng ấy. Ra khỏi cổng, nhìn chếch bên phải là thấy mái đình.',
  // The parcel, and the uproar at the communal house.
  'parcel-1': '{name} đây rồi! Giúp bác mang gói chè này sang sân đình cho cô Hạnh nhé.',
  'parcel-2': 'Ra cổng làng, qua đường đê, chếch bên phải là cổng đình. Đi chậm thôi kẻo rơi.',
  'ti-yard-1': 'Sân đình lộng gió lắm đấy. Giúp cô Hạnh xong thì về kể tớ nghe với nhé!',
  'bac-tu-parcel-1':
    'Cô Hạnh ở sân đình. Ra cổng làng, qua đường đê, nhìn chếch bên phải nhé cháu.',
  'bac-tu-thanks-1': 'Cô Hạnh khen cháu mãi. Có gì vui cháu cứ kể bác nghe với nhé.',
  'hanh-hello-1':
    'Chào cháu. Sân đình là của chung, cháu chơi thoải mái nhưng nhớ giữ trật tự nhé.',
  'delivery-1': 'Gói chè bác Tư gửi đây à? Cảm ơn cháu, đặt xuống ghế giúp cô.',
  'delivery-2': 'Ối! Gió to quá! Nón bay hết rồi, quả bóng của bọn trẻ cũng lăn ra đường kìa!',
  'delivery-3':
    'Cháu nhặt giúp cô ba cái nón với. Còn quả bóng, ra cổng rẽ trái, tìm dọc mé đường đê.',
  'hanh-tidy-1': 'Ba cái nón trong sân, quả bóng thì ra cổng rẽ trái, nằm đâu đó mé đường đê.',
  'calm-1': 'Nón đủ, bóng cũng về rồi. Sân đình lại gọn như chưa có gì xảy ra!',
  'calm-2': '{name} biết giúp một tay thế này, lần sau có lỡ ồn ào cô cũng bỏ qua.',
  'hanh-calm-1': 'Ú ngoài chợ sủa to thế thôi chứ nhát lắm. Đứng yên một lúc là nó quen hơi cháu.',
  // The last page, and who saw Tí with it.
  'missing-1':
    '{name} ơi, nguy rồi! Trang cuối của danh sách biến đâu mất. Sắp tới giờ loa xóm rồi!',
  'missing-2': 'Tớ… tớ nhớ là để đâu đó mà. Hay là để quên ở chỗ mọi người?',
  'missing-3': 'Cậu hỏi bác Tư, chú Bảy sửa xe và cô Hạnh giúp bọn tớ nhé.',
  'ti-missing-1': 'Ba lô tớ à? Tớ lục rồi… chắc thế. Toàn vỏ kẹo thôi.',
  'na-missing-1': 'Bác Tư ở quầy, chú Bảy cuối chợ, cô Hạnh ở sân đình. Ai cũng tinh mắt lắm.',
  'clue-shop-1': 'Trang giấy à? Bác thấy Tí cầm nó lúc mua kẹo, rồi chạy vù sang phía chợ.',
  'bac-tu-clue-1': 'Cháu hỏi thêm chú Bảy với cô Hạnh xem. Cả xóm ai cũng để ý Tí cả.',
  'clue-repair-1':
    'Tí có ghé đây bơm xe. Tay cầm kẹo, nách kẹp tờ giấy, rồi chạy về phía sân đình.',
  'clue-yard-1': 'Cô thấy Tí gấp tờ giấy lại cho khỏi bay, rồi nhét vào đâu đó trên lưng ấy.',
  'bac-tu-backpack-1':
    'Trên lưng Tí à? Thế thì cháu ra ngã tư hỏi thẳng nó xem. Nó đứng ngay kia kìa.',
  'backpack-1': 'Trên lưng? Tí ơi, cậu xem lại ba lô chưa?',
  'backpack-2': 'Đã bảo tớ lục rồi mà! Trong này làm gì có—',
  'fallen-1': 'Ú sủa tận ngoài chợ mà Tí nhảy dựng! Kìa, trang giấy rơi ra từ ba lô!',
  'reunion-1': 'Hóa ra nó ở trong ba lô tớ suốt! Thôi, cái này đừng kể cho ai nhé.',
  'reunion-2': 'Muộn rồi, tớ kể rồi! Nào là ba vòng quanh xóm, nào là nhảy cao bằng nóc nhà…',
  'reunion-3': 'Đủ trang, đủ trò! Mang ra quầy nhờ bác Tư ghim lên cho cả xóm xem đi!',
  'pin-it-1': 'Mang danh sách ra quầy bác Tư đi cậu. Nhanh kẻo loa xóm gọi giờ cơm!',
  // The ending, and the days after it.
  'ending-1': '“Xóm Mình Có Gì Vui?” Khá lắm! Bác ghim ngay cạnh quầy cho ai cũng thấy.',
  'ending-2': 'Cả xóm cười suốt chiều nay đấy. Tặng {name} tấm bưu thiếp làm kỷ niệm này.',
  'ending-3': 'Loa xóm gọi giờ cơm rồi! Về thôi không mẹ tớ ra tận đây mất!',
  'ending-4': 'Mai chơi tiếp nhé {name}. Nhưng nhớ… đừng làm phiền mấy bạn chó!',
  'bac-tu-after-1': 'Danh sách vẫn ghim ở đây này. Ai vào mua hàng cũng đứng đọc rồi cười.',
  'ti-after-1': 'Mai mình viết danh sách mới nhé! Trang đầu tiên: thi xem ai dậy sớm nhất.',
  'na-after-1': 'Mấy bạn chó về chỗ ngủ cả rồi. Mình cứ dạo quanh xóm, còn khối thứ chưa xem.',
  // Beside the story: the bell, and the snack for the ferryman.
  'bay-hello-1': 'Chú Bảy sửa xe đây. Xe kêu cọt kẹt, chuông không reo, cứ mang ra cho chú.',
  'bay-hello-2':
    'Chú vừa lắp chuông mới. Cháu đạp thử dọc đường đê, tới dấu nào thì bấm chuông nhé.',
  'bay-thanks-1': 'Chuông kêu giòn quá! Đứng tận cuối chợ mà chú nghe rõ mồn một.',
  'snack-1': 'Mua bánh rán đi cháu! À mà, cháu mang hộ bà gói này ra bến đò cho ông Lái với.',
  'snack-2': 'Ông ấy chờ khách từ sáng, chắc đói lắm rồi. Đi hết đường đê về phía tây là tới.',
  'sau-waiting-1': 'Bánh còn nóng đấy, mang ra bến đò cho ông Lái nhanh kẻo nguội nhé cháu.',
  'sau-thanks-1': 'Ông Lái khen bánh bà ngon à? Thế thì mai bà rán thêm!',
  'lai-hello-1': 'Đò qua sông còn lâu mới chạy. Cháu cứ ngồi đây ngắm nước cho mát.',
  'lai-snack-1': 'Bánh rán của bà Sáu! Còn nóng nguyên. {name} đi nhanh thật đấy.',
  'lai-snack-2': 'Cháu ghé đây lúc nào cũng được. Hoàng hôn trên sông là đẹp nhất xóm.',
  'lai-after-1': 'Bông hay chạy quanh sân bóng kia kìa. Nó chỉ thích có người chạy cùng thôi.',

  // Part Two. The photograph behind the list.
  'photo-1': '{name} ơi! Gió lật tờ danh sách trên tường, tớ thấy có gì kẹp phía sau ấy.',
  'photo-2': 'Bản đồ kho báu! Tớ cá ba viên kẹo là bản đồ kho báu!',
  'photo-3': 'Ra cạnh quầy bác Tư xem nhé. Đứng sát vào chỗ mình ghim danh sách là thấy thôi.',
  'ti-photo-1': 'Kho báu mà không có hộp thì gọi là gì? Gọi là… kho thôi!',
  'na-photo-1': 'Ở bức tường cạnh quầy bác Tư ấy. Tờ danh sách của mình đang ghim ở đó.',
  'photo-ask-1': 'Ơ… cháu lấy tấm này ở đâu ra? Lâu lắm rồi bác không nhìn thấy nó.',
  'photo-ask-2': 'Bốn đứa trẻ con ấy mà. Ảnh rách rồi, xem làm gì. Cháu ăn kẹo không?',
  'photo-ask-3': 'Muốn nghe chuyện cũ thì ra chợ hỏi bà Sáu với chú Bảy. Hai người đó nhớ dai lắm.',
  'bac-tu-photo-1': 'Bác bận lắm, để hôm khác nhé. Ơ kìa, hộp kẹo này ai xếp lộn xộn thế nhỉ…',
  // The two at the market.
  'ti-corners-1': 'Bốn góc ảnh, bốn chỗ giấu. Đi đông thì chia nhau mà tìm, nhanh gấp mấy lần!',
  'na-corners-1': 'Bác Tư giấu chuyện gì đó. Mà bác càng giấu thì tớ lại càng muốn biết.',
  'tale-sau-1': 'Trời đất, bốn đứa bà đây mà! Bà, thằng Tư, thằng Lái, với thằng Bảy còn sún răng.',
  'tale-sau-2':
    'Hồi ấy bọn bà cũng có một tờ danh sách: “Xóm Mình Có Gì Vui?”. Y hệt các cháu vậy!',
  'tale-sau-3': 'Bọn bà chôn một cái hộp, hẹn lớn lên cùng mở. Ảnh thì xé tư, mỗi đứa giữ một góc.',
  'tale-sau-4': 'Góc của bà, bà giấu dưới chân trống trường. Chắc nó vẫn ở đó đấy, cháu tìm xem!',
  'sau-corner-1': 'Trống trường ấy à? Từ chợ cứ theo đường đê đi tiếp về phía đông là tới.',
  'tale-bay-1': 'À, cái đứa bé nhất, sún răng kia là chú đấy! Chú được giao canh hộp, mà ngủ quên.',
  'tale-bay-2': 'Góc ảnh của chú, chú giấu dưới chân cầu tre, sợ để trong nhà mẹ giặt mất.',
  'tale-bay-3': 'Từ hồi mất chìa khóa hộp, anh Tư với anh Lái chẳng nói với nhau câu nào nữa.',
  'bay-corner-1': 'Cầu tre bắc qua con kênh ngoài đồng, mạn bắc ấy. Đi xe đạp cho nhanh cháu ạ.',
  // Two sides of a river.
  'tale-lai-1': 'Cái hộp ấy à? Lão Tư giữ chìa, rồi lão làm mất. Có thế mà không chịu nhận.',
  'tale-lai-2': 'Ông đợi một câu xin lỗi bốn mươi năm rồi. Con sông này còn trôi nhanh hơn.',
  'tale-lai-3': 'Góc ảnh đây, cháu cầm đi. Ông có ngắm nó mỗi ngày đâu… thỉnh thoảng thôi.',
  'lai-tale-1': 'Đò của ông chở ai cũng được. Kể cả người bán tạp hóa, nếu người ta chịu hỏi.',
  'tale-tu-1': 'Ông Lái bảo bác làm mất chìa á? Chính ông ấy cầm nó sau cùng!',
  'tale-tu-2': 'Bốn mươi năm bác đợi ông ấy ghé mua gói chè. Ông ấy toàn nhờ người khác mua.',
  'tale-tu-3': 'Góc của bác đây, ép trong sổ nợ. Ép cho phẳng thế thôi, chứ bác quên lâu rồi.',
  'bac-tu-tale-1': 'Ông Lái dạo này có… khỏe không cháu? Bác hỏi cho biết thế thôi.',
  'ti-sides-1': 'Giận nhau bốn mươi năm á? Tớ giận Na lâu nhất là một buổi chiều.',
  'na-sides-1': 'Ông Lái kể một kiểu, bác Tư kể một kiểu. Mình cứ nghe cả hai đã nhé.',
  'mend-1': 'Đủ bốn góc rồi! Khoan… lật lại xem. Mặt sau có hình vẽ này!',
  'mend-2': 'BẢN ĐỒ! Tớ nói rồi mà! Cậu nợ tớ ba viên kẹo!',
  'mend-3': 'Có ba dấu: một mái chùa, một con cò, một ngọn đèn biển. Mỗi chỗ khắc một chữ.',
  'mend-4': 'Chùa ở phía đông, vườn cò trên mạn bắc, hải đăng tít ngoài biển. Lên đường thôi!',
  // A map that children drew.
  'ti-map-1': 'Con cò vẽ xấu quá, tớ tưởng con gà đi cà kheo. Ngày xưa ai vẽ thế không biết?',
  'na-map-1': 'Chùa, vườn cò, hải đăng. Có bạn thì mỗi người đi một nơi, ai thấy cũng tính chung.',
  'ti-box-1': 'Dưới gốc đa giữa đồng! Ra lối sau xóm, thấy cây nào đứng một mình thì là nó.',
  'na-box-1': 'Chờ bốn mươi năm dưới gốc cây, chắc cái hộp cũng sốt ruột lắm rồi.',
  'box-told-1': 'Đúng cái hộp này rồi! Khóa đồng còn tốt nguyên, chú không nỡ cạy đâu.',
  'box-told-2': 'Khoan… mấy vết lõm này là dấu răng chó! Hồi ấy nhà anh Tư có con Vện hay tha đồ.',
  'box-told-3': 'Mực là cháu chắt của Vện đấy. Nhà nó nhặt được gì cũng đem giấu đúng một chỗ.',
  'bay-box-1': 'Đống rơm trong vườn rau ấy. Cả dòng họ nhà nó đều mê cái đống rơm đó.',
  // A culprit on four paws.
  'ti-key-1': 'Mực là cháu của Vện á? Thảo nào dép của tớ chưa bao giờ về nhà đủ đôi!',
  'na-key-1': 'Hóa ra chẳng ai có lỗi cả. Chỉ có một bạn chó rất chăm nhặt đồ.',
  'told-tu-1': 'Chìa khóa! Trong kho báu của Mực á? Vậy là… con Vện nhà bác tha đi?',
  'told-tu-2': 'Thế mà bác giận ông ấy bốn mươi năm. Chỉ cần hỏi lại một câu, mà bác không hỏi.',
  'told-tu-3': '{name} ra bến đò trước nhé. Nói hộ bác là… à thôi, câu này để bác tự nói.',
  'bac-tu-key-1': 'Bác đang tập nói câu xin lỗi trước gương. Khó hơn tính sổ nhiều cháu ạ.',
  'told-lai-1': 'Con Vện á? Ha ha! Nó ngồi ngay đấy nghe hai đứa cãi nhau mà chẳng nói gì!',
  'told-lai-2': 'Bốn mươi năm… Thôi, tối nay cả xóm ra bến đò. Mình mở hộp!',
  'told-lai-3': 'Cô Hạnh còn giữ đèn lồng của đình. Cháu xin cô một cái, soi đường cho mọi người.',
  'lai-key-1': 'Tối nay sông lặng gió. Thả hoa đăng là đẹp nhất đấy cháu.',
  // A night by the river.
  'lanterns-1': 'Tối nay mở hộp à? Đèn lồng đây, cô lau sạch từ hôm hội làng rồi.',
  'lanterns-2': 'Dọc đường đê có bốn cột đèn. Cháu đi qua thì ghé lửa, cho cả xóm thấy lối ra bến.',
  'lanterns-3': 'Cháu cứ đi trước đi. Cô khóa cổng đình rồi ra ngay!',
  'hanh-night-1': 'Bốn cột đèn nằm dọc đường đê, từ cổng làng ra tới bến đò. Đi từ từ thôi nhé.',
  'bac-tu-night-1': 'Suỵt… bác đang đợi đủ đèn. Với lại đợi ông Lái nhìn sang đây một cái.',
  'ti-night-1': 'Tối om mà tớ không sợ tí nào. Cậu đứng gần tớ một chút… cho cậu đỡ sợ!',
  'na-night-1': 'Thắp đủ bốn cột đèn là mở hộp được rồi. Nhìn về phía cổng làng mà xem!',
  'sau-night-1': 'Bà rán hẳn hai chảo bánh. Đêm nay ai cũng phải ăn, không cãi nhau gì hết.',
  'bay-night-1': 'Chú tra dầu cái khóa rồi. Bốn mươi năm mà vặn vẫn êm ru.',
  'lai-night-1': 'Bốn mươi năm ông chưa run tay chèo lần nào. Tối nay tự nhiên lại run.',
  // At home.
  'mother-hello-1': '{name} dậy rồi đấy à? Ba con ra đồng từ sớm rồi. Con ra chơi với Tí và Na đi.',
  'mother-hello-2':
    'Tủ áo ở trong phòng con ấy. Nhặt được món gì hay thì bày lên cái kệ ngoài này, cạnh cửa phòng nhé.',
  'mother-hello-3':
    'Tối thì về giường mà ngủ. Ham chơi thêm chút cũng được, cửa nhà mình không khóa.',
  'mother-day-1': 'Nắng đấy, đội nón vào rồi hẵng đi. Trưa mệt thì về ngả lưng một lát nhé con.',
  'mother-photo-1':
    'Tấm ảnh ở bảng tin à? Hồi bé mẹ có nghe bà ngoại kể, mấy đứa trong ảnh chôn một cái hộp đấy.',
  'mother-after-1': 'Bốn mươi năm người lớn không làm nổi, thế mà các con làm được. Mẹ tự hào lắm.',
  'mother-dark-1':
    'Đèn thắp sẵn rồi, có ba có mẹ ở nhà cả. Buồn ngủ thì vào giường, mẹ buông màn cho.',
  'mother-list-1':
    'Cả xóm khen tờ danh sách của mấy đứa! Ngủ một giấc đi con, mai chắc lại có chuyện.',
  'mother-festival-1': 'Mẹ mang cơm nắm muối vừng ra đây. Cả xóm đông đủ thế này, vui quá con ạ.',
  'father-hello-1':
    'A, {name} ra thăm ba đấy à? Ba đang đắp lại cái bờ ruộng, kẻo nước tràn sang nhà người ta.',
  'father-hello-2':
    'Chiều tan việc ba về cùng các bác, tối cả nhà ăn cơm. Con cứ chơi đi, nhớ về trước khi tối!',
  'father-day-1': 'Đứng nắng lâu là say nắng đấy con. Vào gốc đa sân đình mà ngồi cho mát.',
  'father-after-1':
    'Hồi các bác chôn cái hộp ấy ba còn nằm nôi. Thế mà con với các bạn mở được, giỏi quá!',
  'father-dark-1':
    'Ngồi xuống một lát là hết mỏi lưng ngay. Hôm nay con chơi những trò gì, kể ba nghe nào!',
  'father-festival-1': 'Lên vai ba mà xem cho rõ! Đèn trôi xuống tận khúc quanh kia kìa.',
  // Called to the door of their house, at noon or in the evening.
  'home-ti-1': 'Ơ, {name}! Nhà tớ đang ăn cơm. Cậu vào ăn luôn không? Có canh cua đấy!',
  'home-na-1': 'Mẹ tớ vừa gọi về ăn cơm. Ăn xong tớ còn rửa bát, rồi mình chơi tiếp nhé!',
  'home-bac-tu-1': 'Bác đóng tiệm rồi, đang nghe đài. Có chuyện gì thế {name}?',
  'home-co-hanh-1': 'Cô vừa quét sân xong mới về, đang vo gạo đây. Gì thế {name}?',
  'home-chu-bay-1': 'Chú rửa tay ba lần xà phòng mà vẫn còn dầu xe. Vào chơi đã, {name}!',
  'home-ba-sau-1': 'Bà đang đếm tiền hàng, cháu gọi một cái là quên sạch! Thôi, đếm lại vậy.',
  'home-ong-lai-1': 'Ông buộc đò xong rồi, đang nhóm bếp đun ấm chè. Mai lại chở cháu sang sông.',
  // Woken up at night.
  'abed-ti-1': '(ngáp) Ơ… {name} à? Tớ đang mơ sút tung lưới Bờm…',
  'abed-ti-2': 'Khuya rồi, mai chơi tiếp nhé. Tớ ngủ đây… khò… khò…',
  'abed-na-1': 'Suỵt… nhỏ thôi {name}, cả nhà tớ ngủ hết rồi.',
  'abed-na-2': 'Mai tớ dậy sớm chờ cậu ở ngã tư. Ngủ ngon nhé!',
  'abed-bac-tu-1': 'Ai đấy? À, {name}. Khuya rồi, tiệm bác đóng cửa rồi.',
  'abed-bac-tu-2': 'Kẹo bánh để sáng mai nhé. Về ngủ đi, kẻo mẹ mong.',
  'abed-co-hanh-1': 'Ơi, {name} đấy à? Cô vừa mới chợp mắt.',
  'abed-co-hanh-2': 'Đêm sương xuống lạnh lắm, về ngủ đi. Mai ra sân đình với cô.',
  'abed-chu-bay-1': 'Khò… hả? Xe {name} xịt lốp à?',
  'abed-chu-bay-2': 'Không à? Thế thì mai nhé. Chú đang mơ vá đến cái săm thứ chín mươi chín.',
  'abed-ba-sau-1': 'Giờ này còn ai mua trái cây… Ơ, {name} đấy à?',
  'abed-ba-sau-2': 'Chợ tan từ lâu rồi. Về ngủ đi, mai bà để phần cho quả ngon nhất.',
  'abed-ong-lai-1': 'Đò nghỉ rồi… Ơ, {name} đấy à? Ông vừa mới thiu thiu.',
  'abed-ong-lai-2': 'Đêm hôm đò với ghe nghỉ cả rồi cháu ạ. Sáng mai ra bến, ông chở chuyến đầu.',
  'abed-mother-1': 'Hửm… {name} về rồi à con? Mẹ mới chợp mắt chờ con đấy.',
  'abed-mother-2': 'Khuya rồi, tháo nón rồi vào giường ngủ đi con. Mai lại chơi.',
  'abed-father-1': 'Khò… hửm? {name} đấy à? Đói bụng hay mơ thấy gì sợ?',
  'abed-father-2': 'Không sao, có ba ở đây rồi. Về giường ngủ đi con, mai trời lại đẹp.',
  'festival-1': 'Đèn sáng đủ bốn cột rồi. Này Tư… tôi xin lỗi nhé. Tận bốn mươi năm.',
  'festival-2': 'Tôi cũng xin lỗi. Mai ông sang uống chè. Giờ thì cùng mở: một, hai, ba!',
  'festival-3': 'Con quay, bi ve, cả tờ danh sách ngày xưa! Trời ơi, mực nhòe hết cả rồi.',
  'festival-4': 'Toàn trò tớ chưa chơi bao giờ! Đứng im trong vườn cò? Chào ngọn hải đăng?',
  'festival-5': 'Thế thì mai mình chơi tiếp! Giờ thả đèn thôi, mỗi người một điều ước.',
  'hanh-festival-1': 'Đèn sáng cả khúc sông. Lâu lắm cô mới thấy xóm mình đông đủ thế này.',
  'bac-tu-festival-1':
    'Ảnh dán lại rồi, bác treo cạnh danh sách của các cháu. Hai tờ giống nhau lắm.',
  'ti-festival-1': 'Tớ ước… thôi không nói đâu. Nói ra là Na cười đấy.',
  'na-festival-1': 'Xem mục nhiệm vụ ẩn trong sổ tay đi. Mỗi câu đố là một trò của ngày xưa đấy.',
  'sau-festival-1': 'Danh sách cũ còn khối trò bí mật. Có trò phải đủ hai người mới chơi được đấy.',
  'bay-festival-1': 'Chú vẫn là đứa bé nhất trong ảnh. Nhưng giờ chú có đủ răng rồi nhé!',
  'lai-festival-1': 'Lần sau có giận ai thì hỏi lại một câu đã, cháu nhé. Đỡ được bốn mươi năm.',
};

interface ChapterText {
  readonly title: string;
  readonly summary: string;
}

const CHAPTERS = {
  prologue: {
    title: 'Mở đầu — Nghỉ hè rồi!',
    summary: 'Gặp Tí và Na cạnh tạp hóa, nhận danh sách “Xóm Mình Có Gì Vui?”.',
  },
  'chapter-1': {
    title: 'Chương 1 — Cả xóm thức giấc',
    summary: 'Tìm trang giấy bị gió cuốn đi và làm quen với bác Tư.',
  },
  'chapter-2': {
    title: 'Chương 2 — Ngõ này thông ngõ kia',
    summary: 'Na chỉ lối tắt, còn Mực dẫn tới một góc sân bí mật.',
  },
  'chapter-3': {
    title: 'Chương 3 — Ai đuổi ai?',
    summary: 'Thi chạy với Bông theo con đường có đánh dấu.',
  },
  'chapter-4': {
    title: 'Chương 4 — Náo loạn sân đình',
    summary: 'Giao đồ, trả bóng và giúp sân đình yên ắng trở lại.',
  },
  'chapter-5': {
    title: 'Chương 5 — Trước giờ cơm tối',
    summary: 'Tìm trang cuối của danh sách và về tạp hóa trước giờ loa xóm.',
  },
  epilogue: {
    title: 'Kết phần 1 — Chuyện kể đầu ngõ',
    summary: 'Danh sách ghim cạnh quầy, loa xóm gọi cơm, và cả làng vẫn mở cửa cho bạn dạo chơi.',
  },
  'chapter-6': {
    title: 'Chương 6 — Tấm ảnh sau tờ danh sách',
    summary: 'Một tấm ảnh cũ rách góc, bốn đứa trẻ, và một câu chuyện bác Tư không muốn kể.',
  },
  'chapter-7': {
    title: 'Chương 7 — Hai người ở chợ',
    summary: 'Bà Sáu và chú Bảy nhớ ra cái hộp, tờ danh sách và chỗ giấu hai góc ảnh.',
  },
  'chapter-8': {
    title: 'Chương 8 — Hai phía dòng sông',
    summary: 'Ông Lái kể một kiểu, bác Tư kể một kiểu. Tấm ảnh thì chỉ có một.',
  },
  'chapter-9': {
    title: 'Chương 9 — Bản đồ con nít',
    summary: 'Ba chữ khắc ở ba góc trời chỉ tới chiếc hộp chôn bốn mươi năm trước.',
  },
  'chapter-10': {
    title: 'Chương 10 — Thủ phạm bốn chân',
    summary: 'Hộp khóa, chìa mất, và những dấu răng nói lên tất cả.',
  },
  'epilogue-2': {
    title: 'Kết phần 2 — Đêm hội bên sông',
    summary: 'Thắp đèn dọc đường đê, mở chiếc hộp cũ và thả hoa đăng cùng cả xóm.',
  },
} as const satisfies Record<ChapterId, ChapterText>;

export const viStory = {
  speakers: SPEAKERS,
  lines: LINES,
  chapters: CHAPTERS,
  /** The dialogue box. */
  next: 'Tiếp',
  done: 'Xong',
  skip: 'Bỏ qua',
  nextKey: 'E',
  skipKey: 'Q',
  /** Read out after the name of whoever speaks. */
  says: 'nói:',
  /** The journal. */
  title: 'Câu chuyện',
} as const;
