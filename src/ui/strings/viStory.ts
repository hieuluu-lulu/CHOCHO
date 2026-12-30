import type { DialogueLine } from '../../data/dialogues';
import type { ChapterId, SpeakerId } from '../../data/story';

/**
 * Vietnamese copy of the story, "Mùa hè náo loạn" and "Chiếc hộp bốn mươi năm". Lines are found by
 * the `textKey` of a `DialogueLine`; keep each under 120 characters, so that it fits the box on a
 * phone held sideways. `{name}` is what the player is called; else Tí says "mi" and Na "bạn", which
 * fit a girl as well as a boy.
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
  'intro-1': 'A, {name} đây rồi! Nghỉ hè rồi nì! Tui viết hẳn một danh sách: “Xóm Mình Có Gì Vui?”',
  'intro-2':
    'Tìm cây đa, bấm chuông xe đạp, ngắm con chó sủa to nhất… Toàn trò vui mà không phiền ai hết.',
  'intro-3': 'Xong hết trước khi loa xóm báo giờ cơm tối là vô địch! Hẹn nhau ở tạp hóa bác Tư hí.',
  'intro-4': 'Khoan đã… gió chi mà to rứa! Tí ơi, giữ chặt tờ giấy!',
  'intro-5': 'Á! Bay mất rồi! Có một trang bay qua phía cổng nhà Vàng tề!',
  'intro-6':
    'Bạn nhặt giùm nghe. Đi nhẹ thôi: Vàng mà giật mình sủa thì cứ chạy ra cổng làng là yên.',
  'ti-waiting-1': 'Trang giấy rơi ngay trước cổng nhà Vàng, bên kia ngõ đó. Mi thấy chưa?',
  'na-waiting-1':
    'Trang giấy ở trước cổng nhà Vàng. Nhặt xong mà Vàng sủa thì chạy thẳng ra cổng làng nghe.',
  'page-back-1': '{name} nhặt được rồi tề! Rứa là tờ danh sách lại đủ trang.',
  'page-back-2':
    'Vàng sủa to rứa mà mi vẫn đem về được hả? Tui sẽ kể là hắn rượt mi ba vòng quanh xóm!',
  'page-back-3': 'Vàng giật mình chút thôi mà. Mai mình đi tiếp hí: nghe nói ngõ ni thông ngõ tê…',
  'ti-chatter-1': 'Hồi Vàng sủa, tui nhảy cao ngang nóc tạp hóa luôn. Thiệt mà, nói xạo làm chi!',
  'na-chatter-1': 'Con chó mô cũng có chỗ riêng của hắn. Mình đứng xa xa mà ngó cũng vui rồi.',
  'bac-tu-hello-1': 'Ui, {name} đó hả, lanh lợi hung! Bác Tư đây. Tạp hóa của bác cái chi cũng có.',
  'bac-tu-hello-2':
    'Sân đình ngay bên kia đường đê. Đi chợ thì theo đường về phía đông, ra sông thì về phía tây.',
  'bac-tu-hello-3':
    'Chó trong xóm sủa dọa rứa thôi. Mình để yên cho tụi hắn là tụi hắn thương. Chơi vui nghe con!',
  'bac-tu-again-1':
    'Lạc đường thì ra đường đê là thấy lối. Khi mô loa xóm báo giờ cơm thì nhớ về nghe con.',
  // The friends at the crossroads: the shortcuts, and where Mực hides things.
  'shortcuts-1': 'Tui biết hai lối tắt hay hung! Một lối sau sân giếng, một lối cạnh nhà ngói lớn.',
  'shortcuts-2': 'Tui vẽ mũi tên phấn giữa mỗi lối. Bạn đi qua cả hai là thuộc đường liền.',
  'shortcuts-3': 'Nhớ để ý dấu chân của Mực nữa nghe! Hắn hay tha đồ đi giấu ở mô không biết.',
  'ti-shortcuts-1': 'Dấu chân Mực bắt đầu từ gốc đa đó. Tui thề là to bằng cái nón luôn!',
  'na-shortcuts-1':
    'Mũi tên đầu ở lối đi sau sân giếng, mũi tên thứ hai ở ngay bên hông nhà ngói lớn nghe.',
  'na-run-1':
    'Thuộc đường rồi thì chạy một mạch coi hè! Xuất phát ở cột cờ đuôi nheo ngay ngã tư đó.',
  'na-ran-1':
    'Rứa là bạn thuộc đường như người trong xóm rồi! Tí đang nghĩ ra trò chi thách bạn tề.',
  // Tí dares the player to keep up with Bông.
  'dare-1': '{name} thuộc hết lối tắt rồi hả? Rứa tui thách: đố mi theo kịp Bông ở bờ sông!',
  'dare-2':
    'Bông mê chạy lắm. Hắn dẫn trước, mình theo các dấu chân vàng, đừng chặn đường hắn nghe.',
  'dare-3': 'Theo đường đê về phía tây là tới sân bóng. Về nhớ kể tui nghe hí!',
  'ti-race-1': 'Bông ở cạnh chòi câu cá ven sông. Mi cứ lại gần là hắn chạy trước dẫn đường liền.',
  'na-race-1': 'Đừng dồn Bông vô góc. Cứ chạy theo sau, rồi hắn dừng lại đợi bạn mà.',
  'race-done-1': 'Hết một vòng sân luôn hả? Rứa là Bông đuổi mi hay mi đuổi Bông?',
  'race-done-2': 'Có ai đuổi ai mô. Hai bạn chạy chung với nhau thôi!',
  'race-done-3': 'Rứa để tui kể là mi chạy nhanh hơn cả xe đạp. À, bác Tư đang tìm người giúp đó.',
  'ti-parcel-1': 'Bác Tư kêu mi nãy giờ tề. Chắc có việc chi hay lắm!',
  'na-parcel-1':
    'Sân đình ở ngay trước làng đó. Ra khỏi cổng, ngó chếch bên phải là thấy mái đình.',
  // The parcel, and the uproar at the communal house.
  'parcel-1': '{name} đây rồi! Đem giùm bác gói chè ni qua sân đình cho cô Hạnh hí.',
  'parcel-2':
    'Ra cổng làng, qua đường đê, chếch bên phải là cổng đình. Đi từ từ thôi kẻo rớt nghe con.',
  'ti-yard-1': 'Ngoài sân đình gió hung. Giúp cô Hạnh xong thì về kể tui nghe với hí!',
  'bac-tu-parcel-1': 'Cô Hạnh ở sân đình. Ra cổng làng, qua đường đê, ngó chếch bên phải nghe con.',
  'bac-tu-thanks-1': 'Cô Hạnh khen con miết. Có chi vui thì con cứ kể bác nghe với hí.',
  'hanh-hello-1': 'Chào con. Sân đình là của chung, con cứ chơi thoải mái mà nhớ giữ trật tự nghe.',
  'delivery-1': 'Gói chè bác Tư gửi đây hả? Cảm ơn con hí, để xuống ghế giùm cô.',
  'delivery-2':
    'Ui chao, gió chi mà to rứa! Nón bay hết rồi, quả bóng của tụi nhỏ cũng lăn ra đường tề!',
  'delivery-3':
    'Con nhặt giùm cô ba cái nón với. Còn quả bóng, ra cổng rẽ trái, tìm dọc mé đường đê.',
  'hanh-tidy-1':
    'Ba cái nón ở trong sân, quả bóng thì ra cổng rẽ trái, nằm dọc mé đường đê đó con.',
  'calm-1': 'Nón đủ, bóng cũng về rồi. Sân đình gọn lại như chưa có chi xảy ra hết!',
  'calm-2': '{name} biết phụ một tay như ri, lần sau có lỡ ồn ào cô cũng bỏ qua cho.',
  'hanh-calm-1':
    'Con Ú ngoài chợ sủa to rứa chơ nhát lắm. Đứng yên một lúc là hắn quen hơi con liền.',
  // The last page, and who saw Tí with it.
  'missing-1':
    '{name} ơi, nguy rồi! Trang cuối của danh sách biến mô mất. Sắp tới giờ loa xóm rồi!',
  'missing-2': 'Tui… tui nhớ là để mô đó mà. Hay là bỏ quên ở chỗ mọi người hè?',
  'missing-3': 'Bạn hỏi giùm tụi tui bác Tư, chú Bảy sửa xe với cô Hạnh nghe.',
  'ti-missing-1': 'Ba lô tui hả? Tui lục rồi… chắc rứa. Toàn vỏ kẹo chơ có chi mô.',
  'na-missing-1': 'Bác Tư ở quầy, chú Bảy cuối chợ, cô Hạnh ở sân đình. Mắt ai cũng tinh hung!',
  'clue-shop-1': 'Trang giấy hả? Bác thấy thằng Tí cầm lúc mua kẹo, rồi hắn chạy vù qua phía chợ.',
  'bac-tu-clue-1': 'Con hỏi thêm chú Bảy với cô Hạnh thử coi. Cả xóm ni ai mà không để ý thằng Tí!',
  'clue-repair-1':
    'Thằng Tí có ghé đây bơm xe. Tay cầm kẹo, nách kẹp tờ giấy, rồi hắn chạy về phía sân đình.',
  'clue-yard-1': 'Cô thấy Tí gấp tờ giấy lại cho khỏi bay, rồi nhét vô chỗ mô đó trên lưng.',
  'bac-tu-backpack-1':
    'Trên lưng thằng Tí hả? Rứa thì con ra ngã tư hỏi thẳng hắn coi. Hắn đứng ngoài đó tề.',
  'backpack-1': 'Trên lưng? Tí ơi, mi coi lại ba lô chưa rứa?',
  'backpack-2': 'Đã nói tui lục rồi mà! Trong ni làm chi có—',
  'fallen-1': 'Ú sủa tận ngoài chợ mà Tí nhảy dựng! Ngó tề, trang giấy rơi ra từ ba lô!',
  'reunion-1': 'Té ra hắn nằm trong ba lô tui suốt! Ốt dột quá, đừng kể cho ai nghe hí.',
  'reunion-2': 'Trễ mất rồi, tui kể rồi! Nào là ba vòng quanh xóm, nào là nhảy cao bằng nóc nhà…',
  'reunion-3': 'Đủ trang, đủ trò! Đem ra quầy nhờ bác Tư ghim lên cho cả xóm coi hè!',
  'pin-it-1': 'Đem danh sách ra quầy bác Tư đi bạn. Mau kẻo loa xóm gọi giờ cơm chừ!',
  // The ending, and the days after it.
  'ending-1': '“Xóm Mình Có Gì Vui?” Hay hung! Bác ghim ngay cạnh quầy cho ai cũng thấy.',
  'ending-2': 'Cả xóm cười suốt chiều ni đó. Tặng {name} tấm bưu thiếp làm kỷ niệm nì.',
  'ending-3': 'Loa xóm gọi giờ cơm rồi! Về mau không thôi mạ tui ra tận đây chừ!',
  'ending-4': 'Mai chơi tiếp hí {name}. Mà nhớ nghe… đừng làm phiền mấy bạn chó!',
  'bac-tu-after-1': 'Danh sách vẫn ghim ở đây nì. Ai vô mua hàng cũng đứng đọc rồi cười.',
  'ti-after-1': 'Mai mình viết danh sách mới hí! Trang đầu tiên: thi coi ai dậy sớm nhất.',
  'na-after-1':
    'Mấy bạn chó về chỗ ngủ hết rồi. Mình cứ dạo quanh xóm đi, còn nhiều thứ chưa coi lắm.',
  // Beside the story: the bell, and the snack for the ferryman.
  'bay-hello-1':
    'Chú Bảy sửa xe đây. Xe kêu cọt kẹt, chuông không reo, hư chi cũng đem ra cho chú.',
  'bay-hello-2':
    'Chú mới lắp cái chuông. Con đạp thử dọc đường đê, tới dấu nào thì bấm chuông nghe.',
  'bay-thanks-1': 'Chuông kêu giòn hung! Đứng tận cuối chợ mà chú nghe rõ mồn một.',
  'snack-1': 'Mua bánh rán đi con! À nì, đem giùm mệ gói ni ra bến đò cho ông Lái với.',
  'snack-2': 'Ông nớ chờ khách từ sáng, chắc đói lắm rồi. Đi hết đường đê về phía tây là tới.',
  'sau-waiting-1': 'Bánh còn nóng đó, đem ra bến đò cho ông Lái mau kẻo nguội nghe con.',
  'sau-thanks-1': 'Ông Lái khen bánh mệ ngon hả? Rứa thì mai mệ rán thêm!',
  'lai-hello-1': 'Đò qua sông còn lâu mới chạy. Con cứ ngồi đây ngó nước cho mát hí.',
  'lai-snack-1': 'Bánh rán của bà Sáu! Còn nóng hổi tề. {name} đi mau thiệt hè.',
  'lai-snack-2': 'Con ghé đây khi mô cũng được. Hoàng hôn trên sông là đẹp nhất xóm.',
  'lai-after-1':
    'Con Bông hay chạy vòng vòng ngoài sân bóng tề. Hắn chỉ ưng có người chạy chung thôi.',

  // Part Two. The photograph behind the list.
  'photo-1': '{name} ơi! Gió lật tờ danh sách trên tường, tui thấy có cái chi kẹp phía sau tề.',
  'photo-2': 'Bản đồ kho báu chơ chi nữa! Tui cá ba viên kẹo là bản đồ kho báu!',
  'photo-3': 'Ra cạnh quầy bác Tư coi hí. Đứng sát vô chỗ mình ghim danh sách là thấy thôi.',
  'ti-photo-1': 'Kho báu mà không có hộp thì kêu là chi? Kêu là… kho thôi!',
  'na-photo-1': 'Ở bức tường cạnh quầy bác Tư đó. Tờ danh sách của mình đang ghim chỗ nớ.',
  'photo-ask-1': 'Ơ… tấm ni con lấy ở mô ra? Lâu lắm rồi bác mới thấy lại.',
  'photo-ask-2': 'Bốn đứa con nít rứa thôi mà. Ảnh rách rồi, coi làm chi. Con ăn kẹo không?',
  'photo-ask-3':
    'Muốn nghe chuyện cũ thì ra chợ hỏi bà Sáu với chú Bảy. Hai người nớ nhớ dai hung.',
  'bac-tu-photo-1': 'Bác bận lắm, để bữa khác nghe. Ơ, hộp kẹo ni ai xếp lộn xộn rứa hè…',
  // The two at the market.
  'ti-corners-1': 'Bốn góc ảnh, bốn chỗ giấu. Đi đông thì chia nhau mà tìm, mau hơn mấy lần chơ!',
  'na-corners-1': 'Bác Tư giấu chuyện chi đó. Mà bác càng giấu thì tui lại càng muốn biết.',
  'tale-sau-1':
    'Trời đất ơi, bốn đứa mệ đây chơ ai! Mệ, thằng Tư, thằng Lái, với thằng Bảy còn sún răng.',
  'tale-sau-2':
    'Hồi nớ tụi mệ cũng có một tờ danh sách: “Xóm Mình Có Gì Vui?”. Y chang mấy đứa bây chừ!',
  'tale-sau-3': 'Tụi mệ chôn một cái hộp, hẹn lớn lên cùng mở. Ảnh thì xé tư, mỗi đứa giữ một góc.',
  'tale-sau-4':
    'Góc của mệ, mệ giấu dưới chân trống trường. Chắc hắn vẫn còn ở đó, con tìm thử coi!',
  'sau-corner-1': 'Trống trường hả con? Từ chợ cứ theo đường đê đi tiếp về phía đông là tới.',
  'tale-bay-1': 'À, đứa nhỏ nhất, sún răng nớ là chú đó! Chú được giao canh hộp, rứa mà ngủ quên.',
  'tale-bay-2': 'Góc ảnh của chú, chú giấu dưới chân cầu tre, sợ để trong nhà mạ giặt mất.',
  'tale-bay-3': 'Từ hồi mất chìa khóa hộp, anh Tư với anh Lái không nói với nhau câu mô nữa.',
  'bay-corner-1': 'Cầu tre bắc qua con kênh ngoài đồng, phía bắc đó. Đi xe đạp cho mau nghe con.',
  // Two sides of a river.
  'tale-lai-1': 'Cái hộp nớ hả? Lão Tư giữ chìa, rồi lão làm mất. Có rứa mà không chịu nhận.',
  'tale-lai-2': 'Ôn đợi một câu xin lỗi bốn mươi năm rồi. Con sông ni còn trôi nhanh hơn.',
  'tale-lai-3': 'Góc ảnh đây, con cầm đi. Ôn có phải ngày mô cũng ngó đâu… lâu lâu thôi.',
  'lai-tale-1':
    'Đò của ôn chở ai cũng được. Kể cả cái người bán tạp hóa tê, nếu người ta chịu hỏi.',
  'tale-tu-1': 'Ông Lái nói bác làm mất chìa hả? Chính ông nớ cầm sau cùng chơ ai!',
  'tale-tu-2': 'Bốn mươi năm bác đợi ông nớ ghé mua gói chè. Rứa mà toàn nhờ người khác mua.',
  'tale-tu-3': 'Góc của bác đây, ép trong sổ nợ. Ép cho phẳng rứa thôi, chơ bác quên lâu rồi.',
  'bac-tu-tale-1': 'Ông Lái dạo ni có… khỏe không con? Bác hỏi cho biết rứa thôi.',
  'ti-sides-1': 'Giận chi mà tới bốn mươi năm! Tui giận Na lâu nhất là một buổi chiều.',
  'na-sides-1': 'Ông Lái kể một kiểu, bác Tư kể một kiểu. Mình cứ nghe cả hai đã hí.',
  'mend-1': 'Đủ bốn góc rồi! Khoan… lật lại coi. Mặt sau có hình vẽ nì!',
  'mend-2': 'BẢN ĐỒ! Tui nói rồi mà! Mi nợ tui ba viên kẹo nghe!',
  'mend-3': 'Có ba dấu: một mái chùa, một con cò, một ngọn đèn biển. Mỗi chỗ khắc một chữ đó.',
  'mend-4': 'Chùa ở phía đông, vườn cò ở phía bắc, hải đăng tít ngoài biển. Lên đường thôi hè!',
  // A map that children drew.
  'ti-map-1': 'Con cò vẽ xấu hung, tui tưởng con gà đi cà kheo. Hồi xưa ai vẽ rứa không biết?',
  'na-map-1':
    'Chùa, vườn cò, hải đăng. Có bạn thì mỗi người đi một nơi, ai thấy cũng tính chung hí.',
  'ti-box-1': 'Dưới gốc đa giữa đồng! Ra lối sau xóm, thấy cây nào đứng một mình thì là hắn đó.',
  'na-box-1': 'Chờ bốn mươi năm dưới gốc cây, chắc cái hộp cũng sốt ruột hung rồi.',
  'box-told-1': 'Đúng cái hộp ni rồi! Khóa đồng còn tốt nguyên, chú không nỡ cạy mô.',
  'box-told-2': 'Khoan… mấy vết lõm ni là dấu răng chó! Hồi nớ nhà anh Tư có con Vện hay tha đồ.',
  'box-told-3':
    'Con Mực là cháu chắt của Vện đó. Nhà hắn nhặt được chi cũng đem giấu đúng một chỗ.',
  'bay-box-1': 'Đống rơm trong vườn rau đó con. Cả dòng họ nhà hắn đều mê cái đống rơm nớ.',
  // A culprit on four paws.
  'ti-key-1': 'Mực là cháu của Vện hả? Hèn chi dép của tui chưa khi mô về nhà đủ đôi!',
  'na-key-1': 'Té ra không ai có lỗi chi hết. Chỉ có một bạn chó siêng nhặt đồ thôi.',
  'told-tu-1': 'Chìa khóa! Trong kho báu của con Mực hả? Rứa là… con Vện nhà bác tha đi?',
  'told-tu-2': 'Rứa mà bác giận ông nớ bốn mươi năm. Chỉ cần hỏi lại một câu, mà bác không hỏi.',
  'told-tu-3': '{name} ra bến đò trước hí. Nói giùm bác là… à thôi, câu ni để bác tự nói.',
  'bac-tu-key-1': 'Bác đang tập nói câu xin lỗi trước gương nì. Khó hơn tính sổ nhiều con à.',
  'told-lai-1': 'Con Vện hả? Ha ha! Hắn ngồi ngay đó nghe hai đứa cãi nhau mà có nói chi mô!',
  'told-lai-2': 'Bốn mươi năm… Thôi, tối ni cả xóm ra bến đò. Mình mở hộp!',
  'told-lai-3': 'Cô Hạnh còn giữ đèn lồng của đình. Con xin cô một cái, soi đường cho bà con hí.',
  'lai-key-1': 'Tối ni sông lặng gió. Thả hoa đăng là đẹp nhất đó con.',
  // A night by the river.
  'lanterns-1': 'Tối ni mở hộp hả? Đèn lồng đây, cô lau sạch từ bữa hội làng rồi.',
  'lanterns-2':
    'Dọc đường đê có bốn cột đèn. Con đi qua thì ghé lửa, cho cả xóm thấy lối ra bến nghe.',
  'lanterns-3': 'Con cứ đi trước đi. Cô khóa cổng đình rồi ra liền chừ!',
  'hanh-night-1':
    'Bốn cột đèn nằm dọc đường đê, từ cổng làng ra tới bến đò. Đi từ từ thôi nghe con.',
  'bac-tu-night-1': 'Suỵt… bác đang đợi đủ đèn. Với lại đợi ông Lái ngó qua đây một cái.',
  'ti-night-1': 'Tối om mà tui có sợ chi mô. Mi đứng gần tui một chút… cho mi đỡ sợ!',
  'na-night-1': 'Thắp đủ bốn cột đèn là mở hộp được rồi. Ngó về phía cổng làng tề!',
  'sau-night-1': 'Mệ rán hẳn hai chảo bánh. Đêm ni ai cũng phải ăn, không cãi nhau chi hết.',
  'bay-night-1': 'Chú tra dầu cái khóa rồi nì. Bốn mươi năm mà vặn vẫn êm ru.',
  'lai-night-1': 'Bốn mươi năm ôn chưa run tay chèo lần mô. Tối ni tự nhiên lại run.',
  // At home.
  'mother-hello-1':
    '{name} dậy rồi đó hả? Ba con ra đồng từ sớm rồi. Con ra chơi với Tí với Na đi.',
  'mother-hello-2':
    'Tủ áo ở trong phòng con đó. Nhặt được món chi hay thì bày lên cái kệ ngoài ni, cạnh cửa phòng nghe.',
  'mother-hello-3':
    'Tối thì về giường mà ngủ. Ham chơi thêm chút cũng không răng, cửa nhà mình không khóa.',
  'mother-day-1': 'Nắng hung đó, đội nón vô rồi hãy đi. Trưa mệt thì về ngả lưng một lát nghe con.',
  'mother-photo-1':
    'Tấm ảnh ở bảng tin hả? Hồi nhỏ mạ có nghe mệ ngoại kể, mấy đứa trong ảnh chôn một cái hộp đó.',
  'mother-after-1': 'Bốn mươi năm người lớn làm không nổi, rứa mà mấy đứa mần được. Mạ tự hào lắm.',
  'mother-dark-1':
    'Đèn thắp sẵn rồi, có ba có mạ ở nhà hết. Buồn ngủ thì vô giường, mạ buông mùng cho.',
  'mother-list-1':
    'Cả xóm khen hung tờ danh sách của mấy đứa! Ngủ một giấc đi con, mai chắc lại có chuyện.',
  'mother-festival-1': 'Mạ đem cơm nắm muối mè ra đây nì. Cả xóm đông đủ như ri, vui hung con hè.',
  'father-hello-1':
    'A, {name} ra thăm ba đó hả? Ba đang đắp lại cái bờ ruộng, kẻo nước tràn qua ruộng người ta.',
  'father-hello-2':
    'Chiều xong việc ba về với mấy bác, tối cả nhà ăn cơm. Con cứ chơi đi, nhớ về trước khi tối nghe!',
  'father-day-1': 'Nắng ri mà đứng lâu là say nắng đó con. Vô gốc đa sân đình mà ngồi cho mát.',
  'father-after-1':
    'Hồi mấy bác chôn cái hộp nớ ba còn nằm nôi. Rứa mà con với tụi bạn mở được, giỏi hung!',
  'father-dark-1':
    'Ngồi xuống một lát là hết mỏi lưng liền. Bữa ni con chơi những trò chi, kể ba nghe coi!',
  'father-festival-1': 'Lên vai ba mà coi cho rõ! Đèn trôi xuống tận khúc quanh đằng tê tề.',
  // Called to the door of their house, at noon or in the evening.
  'home-ti-1': 'Ơ, {name}! Nhà tui đang ăn cơm nì. Mi vô ăn luôn không? Có canh cua đó!',
  'home-na-1': 'Mạ tui mới gọi về ăn cơm. Ăn xong tui còn rửa chén, rồi mình chơi tiếp hí!',
  'home-bac-tu-1': 'Bác đóng tiệm rồi, đang nghe đài. Có chuyện chi rứa {name}?',
  'home-co-hanh-1': 'Cô quét sân xong mới về, đang vo gạo nì. Chi rứa {name}?',
  'home-chu-bay-1': 'Chú rửa tay ba lần xà bông mà dầu xe vẫn còn nguyên tề. Vô chơi đã, {name}!',
  'home-ba-sau-1': 'Mệ đang đếm tiền hàng, con kêu một cái là quên sạch! Thôi, đếm lại chơ răng.',
  'home-ong-lai-1': 'Ôn cột đò xong rồi, đang nhóm bếp nấu ấm chè. Mai lại chở con qua sông hí.',
  // Woken up at night.
  'fair-ti-1': 'Ê {name}! Tối ni hội mà, tui coi từ nãy chừ. Mi lên chòi ngồi thử đi, vui lắm!',
  'fair-na-1': 'Tui rửa chén xong là chạy ra liền đó. Đông ghê hí! Bạn làm lồng đèn chưa?',
  'abed-ti-1': '(ngáp) Ơ… {name} hả? Tui đang mơ sút tung lưới thằng Bờm…',
  'abed-ti-2': 'Khuya rồi, mai chơi tiếp hí. Tui ngủ đây… khò… khò…',
  'abed-na-1': 'Suỵt… nói nhỏ thôi {name}, cả nhà tui ngủ hết rồi.',
  'abed-na-2': 'Mai tui dậy sớm chờ bạn ở ngã tư. Ngủ ngon hí!',
  'abed-bac-tu-1': 'Ai rứa? À, {name}. Khuya rồi, tiệm bác đóng cửa rồi.',
  'abed-bac-tu-2': 'Kẹo bánh để sáng mai hí. Về ngủ đi, kẻo mạ trông.',
  'abed-co-hanh-1': 'Ơi, {name} đó hả? Cô vừa mới chợp mắt.',
  'abed-co-hanh-2': 'Đêm sương xuống lạnh lắm, về ngủ đi con. Mai ra sân đình với cô hí.',
  'abed-chu-bay-1': 'Khò… hả? Xe {name} xì lốp rồi hả?',
  'abed-chu-bay-2': 'Không à? Rứa thì mai hí. Chú đang mơ vá tới cái ruột xe thứ chín mươi chín.',
  'abed-ba-sau-1': 'Giờ ni còn ai mua trái cây rứa… Ơ, {name} đó hả?',
  'abed-ba-sau-2': 'Chợ tan lâu rồi. Về ngủ đi con, mai mệ để dành cho trái ngon nhất.',
  'abed-ong-lai-1': 'Đò nghỉ rồi… Ơ, {name} đó hả? Ôn vừa mới thiu thiu.',
  'abed-ong-lai-2': 'Khuya ri đò với ghe nghỉ hết rồi con. Sáng mai ra bến, ôn chở chuyến đầu cho.',
  'abed-mother-1': 'Hửm… {name} về rồi hả con? Mạ nằm chờ con, mới chợp mắt đây nì.',
  'abed-mother-2': 'Khuya rồi, cất nón rồi vô giường ngủ đi con. Mai lại chơi.',
  'abed-father-1': 'Khò… hửm? {name} đó hả? Đói bụng hay nằm mơ thấy chi sợ rứa?',
  'abed-father-2': 'Không răng mô, có ba ở đây rồi. Về giường ngủ đi con, mai trời lại đẹp.',
  'festival-1': 'Đèn sáng đủ bốn cột rồi. Tư nì… tui xin lỗi ông nghe. Bốn mươi năm trời.',
  'festival-2': 'Tui cũng xin lỗi. Mai ông qua uống chè hí. Chừ thì cùng mở: một, hai, ba!',
  'festival-3': 'Con quay, bi ve, cả tờ danh sách hồi nớ! Trời đất ơi, mực nhòe hết rồi tề.',
  'festival-4': 'Toàn trò tui chưa chơi khi mô! Đứng im trong vườn cò? Chào ngọn hải đăng?',
  'festival-5': 'Rứa thì mai mình chơi tiếp! Chừ thả đèn thôi, mỗi người một điều ước.',
  'hanh-festival-1': 'Đèn sáng cả khúc sông. Lâu lắm cô mới thấy xóm mình đông đủ như ri.',
  'bac-tu-festival-1':
    'Ảnh dán lại rồi, bác treo cạnh danh sách của tụi con. Hai tờ giống nhau hung.',
  'ti-festival-1': 'Tui ước… thôi không nói mô. Nói ra là Na cười cho coi.',
  'na-festival-1': 'Coi mục nhiệm vụ ẩn trong sổ tay đi. Mỗi câu đố là một trò của ngày xưa đó.',
  'sau-festival-1':
    'Danh sách cũ còn nhiều trò bí mật hung. Có trò phải đủ hai người mới chơi được đó con.',
  'bay-festival-1': 'Chú vẫn là đứa nhỏ nhất trong ảnh. Mà chừ chú có đủ răng rồi nghe!',
  'lai-festival-1': 'Sau ni có giận ai thì hỏi lại một câu đã, nghe con. Đỡ được bốn mươi năm.',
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
