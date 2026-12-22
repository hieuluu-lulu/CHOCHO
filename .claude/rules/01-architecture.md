# Architecture Rules
- Keep rendering, simulation, UI, persistence and input separate.
- React must not own the per-frame game loop.
- Use typed interfaces and explicit dependency injection where useful.
- Avoid circular imports and global mutable singletons.
- Keep modules small and cohesive; do not create mega-files.
- Document architecture changes in `docs/DECISIONS.md`.
