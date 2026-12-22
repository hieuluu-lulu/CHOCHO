# 04 — UI/UX SPECIFICATION

## UX goals
- Player can start within two clicks/taps.
- Controls are discoverable without a long tutorial.
- Chase state is communicated with sound, animation and a clear HUD alert.
- Mobile controls are comfortable and do not obscure the center of the screen.

## Main menu
- Logo/title: CHỌC CHÓ — THE GREAT CHASE.
- Primary CTA: Chơi ngay.
- Secondary: Tiếp tục, Bộ sưu tập, Cài đặt, Credits.
- Background: animated neighborhood diorama with a dog crossing the alley.
- Continue disabled when no save exists.

## Loading
- Progress indicator when measurable; otherwise staged status text.
- Tips rotate from a fixed list.
- Include the playful real-world reminder: “Trong game thôi nhé — ngoài đời hãy để các bạn chó yên bình!”

## HUD
- Top-left: compact compass / minimap.
- Top-center: mission objective, one or two lines.
- Top-right: score / collectible count.
- Bottom-left (mobile): virtual joystick.
- Bottom-right (mobile): jump, sprint and interact buttons.
- Context prompt appears near target and also in a consistent HUD location.
- Chase alert: short banner and subtle screen/audio cue; do not obscure controls.

## Pause menu
Resume, Restart activity, Settings, Return to title.
Confirm before losing unsaved activity progress.

## Settings
- Master, music and SFX volume.
- Camera sensitivity.
- Graphics quality: Low / Medium / High / Auto.
- Language: Vietnamese / English (English can be marked planned until translated).
- Camera invert option.
- Control hints toggle.
- Reset save with explicit confirmation.

## Mobile UX
- Responsive layout and safe-area insets.
- Touch targets minimum 44 CSS px.
- Joystick dead zone and configurable size.
- Camera drag region must not conflict with buttons.
- Landscape recommended; portrait shows a friendly rotate-device overlay if layout cannot support play.
- Test both iOS Safari and Android Chrome.
- Pause on app background/tab hidden.

## Accessibility
- UI text contrast meets WCAG AA where practical.
- Do not rely on color alone for chase state.
- Remappable or alternative controls are a later enhancement; at minimum provide sensitivity and control hints.
- Respect reduced-motion preference for UI transitions.
- Captions/subtitles for important audio cues where feasible.
