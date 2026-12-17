# Ludo Skies
1. Build deterministic TypeScript engine and invariant tests. Clockwise colors red, green, yellow, blue. Rotate one 13-square quadrant clockwise about (7,7). Progress −1 yard, 0–50 shared at (13 × color + progress) mod 52, 51–55 own lane, 56 home. Starts and stars at +8 protected. Opposing doubles on non-safe cells optionally block crossing and landing. Six releases, six/capture/home bonus rolls do not accumulate. Third six loses that roll. Teams share cells, finished players retire. First win or play through, remaining places by total progress. 
2. Render SVG board with HTML pawn controls, local hotseat and bot games. Offline practice shares the engine but earns nothing.
3–4. Online Express + Socket.IO server. Opaque cookie sessions, same-origin requests, one controlling socket, validated intents with version + request id. Serialize transitions (roll → select or pass → resolve → advance → complete) using absolute deadlines and durable commits before publishing. POST /api/v1/auth/*, GET /api/v1/me, /rooms, /players, /leaderboard, /tournaments. Socket room:*, matchmaking:*, game:*, chat:*, voice:signal, snapshot on reconnect.
5. Responsive Next static PWA, animated dice, movement and original audio.
6–9. Accounts, friends, profile, progression, shop, tournaments, Chaos. Store users, sessions, relationships, rooms, matches, events, ledger, reports, tournaments and settings with unique IDs. Single authority process, transactional PostgreSQL/Prisma with Redis live cache and local durable development fallback. Only online competitive matches affect ratings.
10. Admin, browser and service tests, deployment and operational documentation. Verify against prompt, track limitations.

## Island edition

The revised geometry retains the original square rules through four players. Additional seats use radial layouts with 13 cells each. Three.js renders the board, pieces and display dice, with accessible HTML controls and an overhead option. See README.md for the final movement rules and DELIVERY.md for the tested scope.
