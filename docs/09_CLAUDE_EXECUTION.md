# 09 — CLAUDE CODE EXECUTION PLAYBOOK

## How to use
1. Open the repository root in Claude Code.
2. Add this handoff package to the repository.
3. Ask Claude to read `CLAUDE.md`, `docs/01_GDD.md`, `docs/02_TDD.md`, `docs/08_ROADMAP.md` and `.claude/rules/`.
4. Run the Phase 01 prompt.
5. Review changed files and test results before asking for Phase 02.
6. Repeat phase-by-phase. Do not ask Claude to “finish everything” in one giant pass.

## Master prompt
You are implementing CHỌC CHÓ: THE GREAT CHASE. Read the root CLAUDE.md and all project docs/rules. Inspect the repository and report the current state before editing. Follow the 10-phase roadmap strictly. Implement only the requested phase. Preserve working code, use TypeScript strict mode, keep simulation separate from React UI, support desktop and mobile, and do not use unlicensed assets. Run typecheck, tests and production build. Fix all failures caused by your changes. Update `docs/IMPLEMENTATION_STATUS.md` and report files changed, verification commands/results, known limitations and next gate. Never claim unverified functionality.

## Phase prompt format
“Implement Phase NN only, using `.claude/phases/phase-NN.md`. First inspect current implementation and identify prerequisites. Do not rewrite unrelated systems. Build the complete vertical slice for this phase, run all required checks, update implementation status and stop at the acceptance gate.”

## Review prompt
Review the current phase as a senior game engineer and QA lead. Do not make broad changes immediately. First list defects by severity, exact reproduction steps, affected files and proposed fixes. Then fix confirmed defects, rerun typecheck/tests/build, and update the status report. Verify desktop and mobile input paths separately.

## Art review prompt
Review the game at normal gameplay camera distance, not only close-up. Check silhouette readability, palette consistency, Vietnamese environmental identity, collision/navigation clarity, visual hierarchy and performance. Replace primitive-looking placeholder arrangements with designed modular low-poly assets. Do not add random decorative clutter.

## AI review prompt
Inspect every dog FSM transition and reproduce each state in debug mode. Verify line of sight, home radius, chase timeout, lost-player search, flee route, cooldown, navigation around obstacles and deterministic behavior. Report any unreachable state or transition loop.
