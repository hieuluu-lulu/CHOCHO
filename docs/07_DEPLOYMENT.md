# 07 — DEPLOYMENT AND RELEASE

## Hosting
The game is files and nothing else. Any static host will do: Vercel, where the owner has it, Cloudflare Pages or GitHub Pages. If GitHub Pages is used, configure Vite `base` correctly for the repository path.

There is no backend, no account and no variable to set. Playing together needs none either.

## Playing together (D-287, D-288)
The windows of those who play talk to each other directly, with [PeerJS](https://peerjs.com) over WebRTC:
- Whoever opens a room keeps it: the rules run in their window, and the others are connected to that window.
- Windows find each other at the public exchange of PeerJS, which hears who wants to talk to which number (`choc-cho-` and the code of the room) and nothing of what is said. Two public STUN servers, of Google and of Cloudflare, tell a window under which address it is seen from outside.
- "Xóm chung" is a room whose code everybody knows. Whoever comes first keeps it.
- When the keeper leaves, one of the others goes on with the room under the same code within seconds, and the rest come back into it.
- Whoever plays alone loads nothing of this and asks nobody.

To try it, open two windows side by side, at `npm run dev`, at `npm run preview` or at the published address. A window that is covered completely is paused by the browser.

### What this cannot do
| Limit | What happens | What would mend it |
|---|---|---|
| **No relay.** Some networks let no window through to another: offices, some mobile networks, two strict routers | The game says that there is no way through, and what to try. | A TURN server, `iceServers` in `src/net/peerSwitchboard.ts`. It passes all traffic on, so it costs money |
| **The exchange is somebody else's**, free, and promises nothing | While it is down nobody new finds the others. Those who are connected play on | An exchange of one's own: `npx peerjs --port 9000 --path /signals` on any host that keeps a process going, and `VITE_EXCHANGE=https://…/signals` when the game is built |
| **The keeper carries the room**: everything goes through their line and their computer | The more there are the less often each hears of those who are far away (`src/net/crowd.ts`), so that it does not grow with every guest: measured with everybody standing together, 8 guests take 500 KiB a second of the keeper's upload, 30 take 470 and 60 take 670, which is 5.5 Mbit. A keeper with a slow line makes it slow for all | Nothing without a server |
| **Addresses are known to each other.** Windows that are connected directly know each other's IP address | It is said in the game before one goes in | A relay |
| The keeper's window could cheat | It is a game without prizes. What it says is read as strictly as anything else that comes over the wire | |

| Variable | When | Value |
|---|---|---|
| `VITE_EXCHANGE` | The game is built | Where windows ask for each other, if not at the public exchange of PeerJS: `https://exchange.example/signals`. The browser tests have one of their own (`playwright.config.ts`) |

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
- Add privacy note: initial game stores progress/settings locally and does not require an account. Whoever plays with others is connected to them directly, so that they could learn each other's IP address.
- Tag release and retain previous deploy for rollback.

## Future backend boundary
Only introduce backend for an explicitly approved feature such as global leaderboard or cloud save. Before doing so, define privacy, abuse prevention, moderation, uptime and operational costs.
