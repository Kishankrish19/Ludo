# Single-server deployment

## Render web service

Use one **Node** web service at the repository root with Node 24. The build command is `npm ci --include=dev && npm run build` and the start command is `npm run start`. Set the health check path to `/ready`. The existing `npm install && npm run build` command also works.

The server detects [Render's platform variables](https://render.com/docs/environment-variables), binds to `0.0.0.0` on its [assigned port](https://render.com/docs/web-services#port-binding), enables Secure cookies and checks both HTTP writes and WebSocket handshakes against the Render HTTPS URL. For a custom domain, set `APP_ORIGIN` to the exact public HTTPS origin. All players should use that origin.

- **Guest games** work without a database. Sessions, online progress, purchases with virtual coins and rooms are temporary. Restarting, redeploying or spinning down the service clears them. Local practice is saved in the player's browser.
- **Persistent games** require a PostgreSQL connection string in `DATABASE_URL`. Use the private connection URL when available. Set `REQUIRE_DATABASE=true` to prevent guest fallback if the variable is removed. Startup applies pending Prisma migrations before accepting connections. A configured database that fails to open or migrate stops startup.
- **Account registration and recovery** also require `SMTP_URL` and `MAIL_FROM`. Existing registered users can still sign in if mail is disabled. Check [Render's free service restrictions](https://render.com/docs/free) before choosing mail delivery. Free web services block outbound ports 25, 465 and 587. Use a supported port and a sender verified with the provider.

Keep credentials in service environment settings. Never commit a populated .env file. Local and Docker deployments retain their separate startup requirements.

## Docker Compose

Use a Linux host with Docker Engine and the Compose plugin. Node 24, Postgres 17, Redis 7 and Nginx images are selected for common AMD64/ARM64 systems. Verify the target architecture and dependencies before using this externally. Build and test in staging first.

1. Route your domain to the server. Open TCP 80 and 443. Keep database, Redis and Node ports private. Obtain a TLS certificate and place the full chain and private key in certs/fullchain.pem and certs/privkey.pem. Restrict permissions, renew externally and reload Nginx after renewal.
2. Copy .env.example to .env. Set APP_ORIGIN to your exact https origin without a trailing slash. Use a random alphanumeric POSTGRES_PASSWORD, a verified MAIL_FROM address, an SMTP_URL with escaped credentials, and your administrator's lowercase email. Keep .env and certs outside version control. Register and verify the administrator account through email.
3. Run `docker compose config --quiet`, `docker compose build`, `docker compose up -d`, then `docker compose ps`. The backend runs Prisma migrations on startup. Check /health and /ready over HTTPS, then try two independent browser sessions and test mail delivery. Keep one backend instance. For updates, back up the database first and recreate the frontend if the backend IP changes.
4. For a backup on Linux run `docker compose exec -T database pg_dump -U skies -Fc skies > skies.dump`. Store encrypted copies off-host. For a restore drill on a separate clean deployment with just the database started, run `docker compose exec -T database pg_restore -U skies -d skies --no-owner < skies.dump`. Use an empty database and empty Redis. Start remaining services and check account, match and ledger counts. Never restore over live traffic.
5. To stop without deleting volumes use `docker compose down`. Inspect logs with `docker compose logs backend frontend`. Keep request logs private. Monitor CPU, database capacity, mail and reconnects. Use /health for process uptime and /ready for SQL and configured Redis availability.

The database stores JSON aggregates in Prisma-managed tables. A single FIFO mutation queue serializes changes and flushes them in one SQL transaction per operation. Persisted match snapshots survive restarts. Redis receives expiring live room and matchmaking copies. After a restart outstanding searches must be submitted again. The database is authoritative. Do not run multiple writers. See DELIVERY.md before any public rollout.

## Voice and storage

Voice is opt-in and requires a secure browser context, including localhost. For internet matches configure STUN_URL and a comma-separated TURN_URLS list on your own relay. Set TURN_SECRET to the matching shared secret for time-limited TURN credentials. The service issues credentials valid for two hours. Verify relay traffic and microphone playback on independent networks before enabling voice for public rooms.

Keep both migrations. The second adds relational projections with keys, checks and indexes. Transactional triggers populate them from the JSON records. Completed games, ledger entries, game events and administrative audit rows use insert-only writes. Run only one backend against this database. Check a staging copy before migrating existing data.

For the optional Windows test harness, use a disposable PostgreSQL 17 installation with binaries under tmp/pgcheck/node_modules/@embedded-postgres/windows-x64/native/bin. Initialize tmp/pgcheck/cluster with initdb, role skies, UTF-8, SCRAM and a private random alphanumeric password supplied via --pwfile=tmp/pgcheck/secret.txt. Use only a throwaway cluster. Run ./scripts/db-test.ps1 to bind it to 127.0.0.1:39467, migrate, insert test data, check projections and rollback, then stop it. The test retains its synthetic rows. Never use deployment credentials or a production data directory.
