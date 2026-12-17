# Ludo Skies

A browser Ludo game for 2–7 players. Next.js exports the React application to `out/`. A single Node 24 process serves the export and owns the game clock, Socket.IO sessions, rankings and rewards. Online play needs two or more people unless a host adds bots. Guest play starts automatically.

## Start a seven-player game

Select **7** on the home screen, then choose **Local Play** to name seven people on one device, **Vs Computer** for six computer opponents, or **Create Room** for a private match. Share the six-character code or QR invitation. The host can fill empty seats with **Add bot**. Each human guest marks ready. The host selects **Start Match**. For a public game, **Play Online** searches for the exact number of humans. **More** includes Quick Ludo, Team Play and Chaos Ludo. Team Play is always two versus two.

Use the layers icon to switch between 3D and overhead views. Select a glowing pawn or its number in the move tray. Space rolls and number keys 1–4 move a pawn. Tap an avatar for match statistics. Enable voice in room settings, then choose **Join voice** in Chat. Close Chat to keep talking. Reopen it using the microphone button to mute or leave. Leaving the game, disconnecting or disabling communication stops voice.

## Play on Windows

Use Node 24.5 or later in the Node 24 line and npm. The installed workspace already includes packages. On a fresh checkout, run `npm ci`, then `npx prisma generate`. The project pins Vite and uses legacy peer resolution for npm 11.

```powershell
Set-Location D:\games\Ludo
npm run build
npm start
```

Open [Ludo Skies](http://127.0.0.1:3000). For source development run `npm run dev` instead. Stop with Ctrl+C. If port 3000 is busy, set `$env:PORT='3100'` before starting. No account or environment file is needed for local testing. Do not set NODE_ENV=production for the local fallback. SQLite is built into Node 24 and prints an experimental feature warning. Game data stays under `data/`. To back it up, stop the service and copy the entire data directory. Restore to the same location with the service stopped.

- **Vs Computer** starts a private browser game. **Local Play** lets players share the same device. These games can continue offline after the service worker installs on localhost or HTTPS. They grant no server rewards. Local progress is stored in that browser.
- **Play Online** searches for a classic game with the chosen player count. **Quick Ludo** uses two tokens and shorter timers. **Team Play** and **Chaos Ludo** start public searches. Open Create Room to configure these modes privately or add computer seats. Ranked requires verified accounts and only uses human matchmaking.
- For two people on one PC, use separate browser profiles, or a normal window and an InPrivate window. Copy the room code, join, mark ready, then start. Two tabs in the same browser session share an identity and the most recent connection takes control. A localhost invite only works on that computer. Use a shared HTTPS deployment for remote play.
- In the local email fallback, copy verification or password recovery codes from the server terminal. Set ADMIN_EMAIL to the lowercase verified address of an administrator before starting. For testing email without SMTP, the default local server is intended only for a trusted machine.
- Keyboard players can Tab to the roll control and available tokens, press Enter, and use Escape to dismiss dialogs. Settings include reduced motion, light mode, haptics, volume, music and symbols.

## Rules and rewards

Two to four players use the familiar square board with 52 cells. A token moves from −1 in its yard to 0 at its colored arrow, 1–50 on the track, 51–55 in the home lane and 56 at home. With five, six or seven players, each yard adds a 13-cell sector. The shared circuit has 65, 78 or 91 cells. Enter the five-cell private lane at progress one less than the circuit length and finish at 69, 82 or 95 respectively. By default a six releases a token. A six, capture or finish grants one extra turn. The third consecutive six is forfeited. Captures return all unprotected opponents on the destination cell. Starts and stars are safe. Optional blockades prevent passing and landing on opposing same-color groups on unsafe cells. Team partners sit opposite, cannot capture one another, and retire individually. Both partners must finish. A team surrender ends the match. When play ends early, unfinished players are ordered by total progress, then seat order. A missed deadline triggers an automatic legal action. Disconnected players can be controlled by a bot after 15 seconds, then surrender at the configured grace deadline.

Chaos enables shield, reroll and mystery cells. A mystery cell can bank one of Double, Teleport, Freeze, Swap, Reverse, Protection and Bonus. Tap the ability to see eligible moves. Using one replaces that move and cannot collect another power. A shield stays on one token until it blocks a capture. One replacement roll can be banked per player. A replacement requires a legal selection phase and restarts selection with a fresh server roll. Each new six increments the streak. Powers cannot be bought. No cash redemption or wagering exists.

Eligible completed matches require two human participants, 2+ tokens each, 12+ actions and 30+ seconds. Surrendered players receive no coins or XP. Winners earn 30 coins and 75 XP, other finishers 12 and 30. Missions use UTC day and Monday week boundaries. Five ranked placements use a larger rating adjustment. Rankings compare placement against average pairwise Elo expectations. Surrender costs 18 points. Repeated opponents in the last hour can suppress gains. This is a basic deterrent. Do not rely on it to stop coordinated boosting.

## Validation

```powershell
npm run check
npm test
npm run build
npm run e2e
node scripts/load.mjs
```

The optional scripts/db-test.ps1 uses an isolated PostgreSQL 17 test cluster under tmp/pgcheck, as described in DEPLOY.md. Playwright uses installed Edge on Windows. On Linux run `npx playwright install --with-deps chromium` first. Browser tests require the production export. Tests bind loopback ports 39461–39463 with isolated databases. The small load check targets eight two-player games with queue acknowledgement p95 under one second. It does not benchmark a remote deployment.

Read [API.md](API.md), [DEPLOY.md](DEPLOY.md), [DELIVERY.md](DELIVERY.md), [PLAN.md](PLAN.md) and [ARTWORK.md](ARTWORK.md) for contracts, deployment, test results, limitations and assets.
