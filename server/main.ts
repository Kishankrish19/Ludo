import "dotenv/config";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { deployment } from "./deployment";
import { createServer } from "node:http";
import express from "express";
import helmet from "helmet";
import { Server } from "socket.io";
import api from "./api";
import { realtime } from "./realtime";
import { readiness } from "./store";
import { fault } from "./ops";
import { open, all, save, serial, close, sessions } from "./store";
const runtime = deployment(process.env);
const { production, port, host } = runtime;
const dev = !production && process.argv.includes("--dev");
if (runtime.temporary) {
  process.env.LOCAL_DB = ":memory:";
  console.warn(
    "Render guest mode. Progress resets on restart. Set DATABASE_URL for persistent storage.",
  );
} else if (runtime.render) {
  // Native Render services start via npm, bypassing the Docker migration command.
  const require = createRequire(import.meta.url);
  const prisma = resolve(
    dirname(require.resolve("prisma/package.json")),
    require("prisma/package.json").bin.prisma,
  );
  execFileSync(process.execPath, [prisma, "migrate", "deploy"], {
    stdio: "inherit",
  });
}
if (!runtime.emailEnabled)
  console.warn(
    "Registration and recovery disabled. Configure PostgreSQL, SMTP_URL and MAIL_FROM to enable email.",
  );
const valid = (origin: string | undefined, host: string | undefined) =>
  !!origin &&
  (runtime.origin
    ? origin === runtime.origin
    : origin === "http://" + host || origin === "https://" + host);
await open();
await serial(() => {
  for (const r of all("Room")) {
    r.spectators = [];
    for (const p of r.seats) if (!p.bot) p.away ??= Date.now();
    save("Room", r.code, r);
  }
  for (const t of all("Ticket")) save("Ticket", t.id);
  for (const [k, s] of sessions())
    if (s.expires < Date.now()) save("Session", k);
});
const app = express(),
  http = createServer(app);
const io = new Server(http, {
  transports: ["websocket"],
  maxHttpBufferSize: 32000,
  allowRequest: (req, cb) =>
    cb(null, valid(req.headers.origin, req.headers.host)),
});
if (runtime.trustProxy) app.set("trust proxy", 1);
app.use(
  helmet({
    crossOriginOpenerPolicy: false,
    contentSecurityPolicy: dev
      ? false
      : {
          directives: {
            "script-src": ["'self'", "'unsafe-inline'"],
            "connect-src": ["'self'", "wss:", "ws:", "blob:"],
            "worker-src": ["'self'", "blob:"],
            "media-src": ["'self'", "blob:", "data:"],
            "img-src": ["'self'", "data:", "blob:"],
            "upgrade-insecure-requests": production ? [] : null,
          },
        },
  }),
);
app.get("/ready", async (_, res) => {
  try {
    await readiness();
    res.json({ ok: true });
  } catch {
    fault("readiness");
    res.status(503).json({ ok: false });
  }
});
app.get("/health", (_, res) =>
  res.json({ ok: true, uptime: process.uptime() }),
);
app.use(
  "/api/v1",
  (req, res, next) => {
    if (
      req.method !== "GET" &&
      (!valid(req.headers.origin, req.headers.host) ||
        !req.is("application/json"))
    ) {
      res.sendStatus(403);
      return;
    }
    next();
  },
  express.json({ limit: "20kb" }),
  api(io, runtime),
);
if (dev) {
  const next = (await import("next")).default;
  const frontend = next({ dev: true, port, webpack: true });
  await frontend.prepare();
  const handler = frontend.getRequestHandler();
  app.use((req, res) => handler(req, res));
} else app.use(express.static("out"));
const stop = realtime(io);
http.listen(port, host, () =>
  console.log(
    JSON.stringify({
      listening: port,
      host,
      dev,
      temporary: runtime.temporary,
    }),
  ),
);
async function shutdown() {
  stop();
  io.close();
  await close();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
