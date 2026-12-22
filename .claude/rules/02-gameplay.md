# Gameplay Rules
- All movement is delta-time or fixed-step based.
- Player movement is camera-relative and normalized diagonally.
- Dog AI uses explicit FSM transitions and tunable data profiles.
- Dogs navigate around solid geometry; no wall clipping as a normal behavior.
- Chase must be readable, fair and end through clear conditions.
- Pursuit challenges use proximity/checkpoint objectives, never harmful contact.
- Prevent repetitive interaction score exploits.
