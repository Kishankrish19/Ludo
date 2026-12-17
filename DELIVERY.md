# Ludo Skies · Island edition

The app is installed under D:\games\Ludo. This build runs locally at [127.0.0.1:3000](http://127.0.0.1:3000) using SQLite. The original database was backed up to data/before-island-1797390028353.sqlite before restarting the service. Both local accounts and sessions were kept. The updated server writes to data/island.log and data/island-error.log. Treat those files and the database as private. A local verification email or reset code is printed to the server log when SMTP is absent.

## Playing

Select **7** on the home screen, then **Local Play** for seven people on one device, **Vs Computer** to practice, or **Create Room** for a mix of people and bots. Share the code or QR invitation with players on the same server. Each guest marks ready before the host starts. **Play Online** looks for the selected number of live players. Ranked requires verified accounts. Teams always play two versus two.

[Home](tmp/desktop.png) · [Seven players](tmp/seven.png) · [Phone](tmp/seven-mobile.png) · [Small phone](tmp/compact.png) · [Overhead](tmp/seven-top.png) · [Landscape](tmp/seven-wide.png) · [Four players](tmp/arena-wide.png)

The larger boards use one yard, thirteen track cells and a private lane per color. The layout draws on the geometry seen in a [six-player board](https://yabaaa.com/pdfs/board-games/ludo/ludo-board-6-players-a3.pdf) and an [eight-sided set](https://image.made-in-china.com/2f0j00bjmtcfqZnEki/8-Sides-Children-Wooden-Ludo-Board-Game-with-Pawns-Dice.jpg). The seven-sided layout is an original extension. No commercial artwork was imported. See [artwork and generation prompts](ARTWORK.md).

## Implementation map

| Files | Changes and features |
|---|---|
| game/engine.ts, geometry.ts, shared.ts | Common engine for local and server play, square and radial coordinates, team and custom rules, 2–7 seats, 9 Chaos effects, three computer levels and cosmetics |
| ui/Home.tsx, models.ts, scene.ts, Surface.tsx, tabletop.ts, Board.tsx | Three.js board, lathed pawns, dice models, projected interactive controls, path highlights, shadows, camera angles, fallback graphics and tumbling dice |
| ui/Playfield.tsx, Arena.tsx, audio.ts, local.ts | Active-player indicator, remaining time, progress, quick statistics, keyboard and touch input, audio, captures, results, rematches and offline games |
| app/page.tsx, island.css, arena.css, styles.css, public/ | Responsive interface, light and reduced-motion settings, illustration, portraits, PWA icons and service worker registration |
| ui/Rooms.tsx, Community.tsx, Chat.tsx, Party.tsx, common.tsx, context.ts | Lobby, room invites, search, parties, reactions, voice with individual volume, shop, statistics, tournaments and administration |
| server/main.ts, auth.ts, api.ts, schemas.ts, ops.ts | Account conversion, email challenges, scrypt, session revocation, origin and input checks, readiness, TURN credentials, reports, audit, recent errors and match activity |
| server/realtime.ts, matches.ts, party.ts, rewards.ts | Server dice, legal actions, versioned updates, reconnects, deadlines, matchmaking, parties, placement ratings, rewards, tournament progression and rematches |
| server/store.ts, prisma/migrations/ | Serialized state changes, durable snapshots, append-only inserts for completed results, transactions, events and audits, local SQLite and PostgreSQL with ten relational projection tables |
| Dockerfile.frontend, Dockerfile.backend, compose.yaml, deploy/nginx.conf, .env.example | Single-authority deployment with separate static frontend, SQL storage, Redis mirror, TLS reverse proxy and health checks |
| scripts/, tests/ | Static cache hashing, PostgreSQL verification, small matchmaking benchmark, engine, integration and browser tests |

## Executed validation

- TypeScript checking and Next.js optimized static export passed. The installed Node 24.5 runtime reports its built-in SQLite module as experimental.
- 55 Vitest tests passed in seven files. Coverage includes all player counts, full simulated games, safe squares, blockades, teams, special abilities, duplicate actions, login and recovery, reconnect, restart, match settlement and rollback. Seven independent clients joined one game and saw the same die. An eighth seat was rejected. Party tests checked invitations, reconnect, summon and disband. Tournament tests simulated winners through a four-entrant knockout and sixteen-entrant qualification heats.
- Five Playwright scenarios passed in headless Microsoft Edge using the exported build. These covered keyboard controls, portrait and landscape, two independent human sessions, offline reload against the computer, a 28-pawn match, camera changes and a seven-seat room with five bots. Two browser contexts exchanged simulated WebRTC audio tracks with chat closed. Mute and leave controls worked. The dashboard axe WCAG A/AA scan and mobile board contrast scan reported zero violations on their tested views.
- PostgreSQL 17 ran on loopback in a disposable test cluster. Both migrations deployed. The script verified party membership, seven match seats, tournament round data, ratings, a coin balance, a ledger entry and rollback of invalid writes. It also rejected a duplicate match insert. The cluster was stopped.
- One local benchmark matched 16 guests into eight two-person games in 263 ms with a p95 queue acknowledgement of 17 ms. This used an isolated in-memory SQLite database. It measures a short local burst.
- The restarted host returned HTTP 200 for /ready, /health, /, /sw.js, /lagoon.webp and /faces.webp. The homepage, worker and two assets matched the build byte for byte.

## Deployment and remaining limits

1. For local startup, see [README.md](README.md). If the server has stopped, run Play Ludo.cmd in this folder. If a tab still shows the previous UI, reload after the new service worker activates. Localhost invitations only work on this machine.
2. For hosting, follow [DEPLOY.md](DEPLOY.md). Set the HTTPS origin, TLS certificate, database password, administrator address, sender address and SMTP credentials. Configure STUN/TURN for voice across networks. Build with Docker Compose, migrate, check /ready and test an invite from another device. API and socket contracts are in [API.md](API.md).
3. Public launch is pending. This environment did not verify Docker, Nginx, ARM64, Redis, live mail delivery, real microphone playback, external TURN, backup restoration, real phones, other browsers, screen readers, sustained traffic or an independent security review. Complete those checks in staging before a public rollout.
4. Run one backend. State mutations are serialized per process. Redis mirrors transient state. Horizontal multi-writer scaling and a distributed Socket.IO adapter remain unimplemented. The server loads active aggregate collections in memory. Persisted matches recover after restart. Queues reset. History and account ledger views show the latest 100 items. Admin activity and error views are recent summaries. There is no full historical replay or long-term analytics service.
5. Optional social-provider login and push notifications are absent. Authentication uses guest or email accounts. Anti-boosting and content filtering are basic. Administration can toggle availability and configure mission rewards, with no general achievement authoring tool. The store is a curated selection. Some effects have symbolic previews. Earned currency is cosmetic only. Offline games cannot grant server rewards.
