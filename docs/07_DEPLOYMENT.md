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
`npm run preview` serves them as well. A static host has no rooms: there "Chơi cùng bạn" and "Xóm chung" say that they find no server, and everything else works.

### Over the internet (D-223)
The game stays on its static host, such as Vercel, and the rooms run by themselves on any host that keeps one Node process going behind HTTPS:
```bash
ROOMS_ORIGINS=https://game.example npm run rooms
```

| Where | Variable | Value |
|---|---|---|
| Rooms | `ROOMS_ORIGINS` | The address of the game, without a path. Several are divided by commas. Pages from elsewhere are refused, and without any the server does not start |
| Rooms | `PORT` | Set by most hosts. 8080 if it is missing |
| Game, when it is built | `VITE_ROOMS_URL` | The address of the rooms. It takes effect with the next build |
| Game, when it is built | `VITE_ROOMS_PATIENCE` | For how many seconds to ask rooms that do not answer. 75 with `VITE_ROOMS_URL`, otherwise none; `netlify.toml` says 40 |

It has to be **one** process: rooms live in its memory. Vercel's own functions do not fit, although they speak WebSocket: they may put two friends on two instances, and close every connection after some minutes.

Xóm chung (D-265) runs in the same process and needs no variable. People can only meet there while it is up: a free plan that puts the server to sleep makes the first one wait until it wakes, and find nobody. For a village that is always open the server has to be on a plan that never sleeps. Sixteen people standing together took 3 % of a core of an Apple M4, 119 MiB of memory and just under 1 MiB a second of outgoing traffic, about 3.4 GB an hour; less than a fifth of that when they are spread over the village. Look at what a host charges for traffic before inviting many.

A restart of the server closes all rooms; nobody loses progress, which is saved in their own browser. What follows is from the documentation of both hosts in December 2026. The entry for Netlify was tried on its local runtime, and neither host with a real deploy.

**Netlify, the owner's choice: game and rooms at one address.** Connect this repository; `netlify.toml` and `netlify/server/index.ts` say the rest, and no variable has to be set. It uses [Netlify Server](https://docs.netlify.com/build/server/), in Early Access until January 7, 2027.
- The entry asks for one instance, which is what the rooms need, and all that the free plan runs.
- The free plan has 300 credits a month: 15 for each production deploy, 3 for each hour that the server runs. **When they are used up the whole site is paused** until the next month.
- A connection is closed after 30 minutes, and the game mends it by itself.
- The servers are in Ohio and Frankfurt only, which is far from Viet Nam.

**Render: the rooms alone**, with the game on Vercel or anywhere else. It has servers in Singapore.
1. New, Web Service, and this repository. Region Singapore, build command `npm ci --omit=dev`, start command `npm run rooms`, environment variable `ROOMS_ORIGINS`.
2. At the game's host set `VITE_ROOMS_URL` to the address that Render shows, and deploy again.
3. A free service sleeps after 15 minutes without anybody and needs about a minute to wake up. The game keeps asking for 75 seconds and says so.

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
