# Phase 04 — Dog characters and AI

Implement dog actor, animation/state controller, two distinct data-driven profiles and FSM states IDLE, WANDER, NOTICE_PLAYER, BARK_REACT, CHASE_PLAYER, FLEE_PLAYER, SEARCH, RETURN_HOME and COOLDOWN. Add waypoint navigation around walls, line-of-sight/distance perception, turn-rate and acceleration constraints, deterministic random seeds and debug overlay. Include automated transition tests.
Acceptance: dogs demonstrate both chase and flee behavior, return home, do not oscillate or pass through major obstacles; all checks pass.
