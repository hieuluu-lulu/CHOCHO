# 07 — DEPLOYMENT AND RELEASE

## Hosting
Static hosting is sufficient for the single-player client:
- Cloudflare Pages, or
- GitHub Pages.

No backend is required for the game played alone. If GitHub Pages is used, configure Vite `base` correctly for the repository path.

## Playing together
The rooms (D-165) are served by Vite itself, so that nothing has to be set up to try them:
```bash
npm run dev                 # two windows on one machine: http://localhost:5173
npm run dev -- --host       # friends in the same network, at the address that Vite prints
```
`npm run preview` serves them as well. A static host has no rooms: there "Chơi cùng bạn" says that it finds no server, and everything else works. To play over the internet, `server/attachRooms.ts` has to be attached to a small Node server behind HTTPS; where that is to run is not decided.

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
