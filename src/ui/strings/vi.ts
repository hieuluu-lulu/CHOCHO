/** Vietnamese UI copy. A future locale must provide the same shape (`UiStrings`). */
export const vi = {
  gameTitle: 'CHỌC CHÓ',
  gameSubtitle: 'THE GREAT CHASE',
  loading: {
    booting: 'Đang khởi động…',
    assets: 'Đang dọn đường vào xóm…',
    reminder: 'Trong game thôi nhé — ngoài đời hãy để các bạn chó yên bình!',
  },
  paused: {
    title: 'Tạm dừng',
    resume: 'Tiếp tục',
    respawn: 'Về điểm an toàn',
    controls: 'Điều khiển',
  },
  hud: {
    pause: 'Tạm dừng',
    joystick: 'Cần di chuyển',
    jump: 'Nhảy',
    sprint: 'Chạy',
    interact: 'Chào',
    desktopHint: [
      [['Bấm chuột'], 'xoay camera'],
      [['W', 'A', 'S', 'D'], 'di chuyển'],
      [['Esc'], 'tạm dừng'],
    ],
  },
  controls: {
    desktop: [
      [['W', 'A', 'S', 'D'], 'Di chuyển'],
      [['Chuột'], 'Xoay camera'],
      [['Shift'], 'Chạy nhanh'],
      [['Space'], 'Nhảy'],
      [['E'], 'Vẫy tay chào'],
      [['R'], 'Về điểm an toàn'],
      [['Esc'], 'Tạm dừng'],
    ],
    touch: [
      [['Cần trái'], 'Di chuyển'],
      [['Kéo màn hình'], 'Xoay camera'],
      [['Chạy'], 'Bật hoặc tắt chạy nhanh'],
      [['Chào'], 'Vẫy tay chào'],
    ],
  },
  recovering: {
    title: 'Đang khôi phục đồ họa…',
    body: 'Trình duyệt vừa ngắt kết nối với card đồ họa. Nếu chờ quá lâu, hãy tải lại trang.',
  },
  error: {
    title: 'Ôi, có trục trặc!',
    webgl:
      'Trình duyệt này chưa bật WebGL 2. Hãy cập nhật trình duyệt hoặc bật tăng tốc phần cứng rồi thử lại.',
    asset: 'Không tải được dữ liệu trò chơi. Hãy kiểm tra kết nối mạng rồi thử lại.',
    unexpected: 'Đã xảy ra lỗi không mong muốn.',
    detail: 'Chi tiết',
  },
  retry: 'Thử lại',
  reload: 'Tải lại trang',
} as const;

/** Keys or on-screen controls, and what they do. */
export type ControlHint = readonly [inputs: readonly string[], effect: string];

type Widen<T> = T extends string
  ? string
  : T extends readonly ControlHint[]
    ? readonly ControlHint[]
    : { readonly [K in keyof T]: Widen<T[K]> };

export type UiStrings = Widen<typeof vi>;
