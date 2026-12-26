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
- "Chơi cùng bạn": a name, then a new room or the code of one; the room shows its code, a link to copy and who is there. A link opens the same screen with the code filled in (D-165).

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
- In a room: who is there, in the colour of their shirt, and a pointer to each of them on the compass.
- The compass has a small house on its rim towards the player's home, with the distance below while the mission leads nowhere (D-246).
- Whatever is in the player's hand and meant for somewhere, like the basket for the feast, has the compass point there (D-176).
- Money under the score, and beside it the fish in the creel once there are any; what a job has paid is said like other news. A prompt that costs or earns something says how much (D-181).
- While a basket is held up at a stall: its name and price, interact to buy it, throw (F, Ném) for the next one.
- In a room Enter opens a line to write on, Enter sends it and Esc puts it away; the last lines are listed in the corner. The keys 1 to 6 are gestures (D-224, D-225).
- Wherever there is something to choose, interact and throw (F) are both named with what they do: the next thing and buy it, the next seed and sow it, the next trick and do it, sow to the left and to the right (D-226 to D-239).
- At the board of ô ăn quan the line at the top says whose turn it is and what has just happened, with the score below; the square that is chosen lights up on the board, with an arrow to either side. The camera looks over the player's shoulder, and the hat lies beside them (D-249).
- A speech bubble in the world shrinks away right before the camera, so that it never covers the picture indoors (D-260).
- On a landing without a boat: the prompt to call one, then how many meters it still has to come (D-178).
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
