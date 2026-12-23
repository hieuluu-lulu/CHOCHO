# Phase 06 — Missions, collectibles and progression

Read `docs/12_STORY_DESIGN.md`. Add data-driven story chapter/mission definitions, short skippable dialogue, discovery points, collectibles, score rules, challenge results, cosmetic unlock framework and versioned LocalStorage save. Implement the Prologue and Chapter 1 story slice first; keep later chapters data-ready. Add corrupt-save recovery, migration and reset confirmation. Persist completed missions, collectibles and best scores. Ensure repeated triggering cannot farm points.
Acceptance: progress survives reload, migration tests pass, reset works and no personal data is stored.
