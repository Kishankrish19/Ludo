import "dotenv/config";
import { createServer } from "node:http";
import express from "express";
import helmet from "helmet";
import { Server } from "socket.io";
import api from "./api";
import { realtime } from "./realtime";
import { readiness } from "./store";
import { fault } from "./ops";
import { open, all, save, serial, close, sessions } from "./store";
const dev = process.argv.includes("--dev"),
  port = Number(process.env.PORT || 3000);
const production = process.env.NODE_ENV === "production";
if (
  production &&
  (!process.env.APP_ORIGIN?.startsWith("https://") ||
    !process.env.MAIL_FROM ||
    !process.env.DATABASE_URL ||
    process.env.SECURE_COOKIE !== "true" ||
    !process.env.SMTP_URL)
)
  throw Error(
    "Production requires HTTPS APP_ORIGIN, MAIL_FROM, DATABASE_URL, SMTP_URL and SECURE_COOKIE=true",
  );
const valid = (origin: string | undefined, host: string | undefined) =>
  !!origin &&
  (process.env.APP_ORIGIN
    ? origin === process.env.APP_ORIGIN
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
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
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
  api(io),
);
if (dev) {
  const next = (await import("next")).default;
  const frontend = next({ dev: true, port, webpack: true });
  await frontend.prepare();
  const handler = frontend.getRequestHandler();
  app.use((req, res) => handler(req, res));
} else app.use(express.static("out"));
const stop = realtime(io);
http.listen(port, process.env.HOST || "127.0.0.1", () =>
  console.log(JSON.stringify({ listening: port, dev })),
);
async function shutdown() {
  stop();
  io.close();
  await close();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
