# 07 — DEPLOYMENT AND RELEASE

## Hosting
Static hosting is sufficient for the single-player client:
- Cloudflare Pages, or
- GitHub Pages.

No backend is required for initial release. If GitHub Pages is used, configure Vite `base` correctly for the repository path.

## Build
```bash
npm ci
npm run typecheck
npm run test
npm run build
npm run preview
```

## Release checklist
- Set production base path and metadata.
- Add favicon, social preview image and title/description.
- Verify asset paths are case-sensitive and relative-path safe.
- Test direct refresh on nested routes if routing is used.
- Test WebGL support and graceful error UI.
- Compress GLB and textures.
- Verify all asset licenses and credits.
- Test mobile landscape and safe areas.
- Test save version migration.
- Check console/network for 404s and errors.
- Add privacy note: initial game stores progress/settings locally and does not require an account.
- Tag release and retain previous deploy for rollback.

## Future backend boundary
Only introduce backend for an explicitly approved feature such as global leaderboard or cloud save. Before doing so, define privacy, abuse prevention, moderation, uptime and operational costs.
