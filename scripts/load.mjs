// Small loopback-only regression benchmark for the dev deployment.
import { io } from "socket.io-client";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
const origin = "http://127.0.0.1:39463";
const server = spawn(process.execPath, ["--import", "tsx", "server/main.ts"], {
  env: {
    ...process.env,
    NODE_ENV: "test",
    HOST: "127.0.0.1",
    PORT: "39463",
    LOCAL_DB: ":memory:",
    APP_ORIGIN: origin,
    DATABASE_URL: "",
    REDIS_URL: "",
  },
  stdio: "inherit",
});
const clients = [],
  ack = [],
  games = new Set();
try {
  for (let i = 0; i < 200; i++) {
    if (await fetch(origin + "/health").catch(() => false)) break;
    await wait(100);
  }
  const start = Date.now();
  await Promise.all(
    Array.from({ length: 16 }, async () => {
      const res = await fetch(origin + "/api/v1/auth/guest", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: "{}",
      });
      const cookie = res.headers.get("set-cookie").split(";")[0];
      const s = io(origin, {
        extraHeaders: { Origin: origin, Cookie: cookie },
        transports: ["websocket"],
      });
      clients.push(s);
      s.on("game:state", (v) => {
        if (v.room?.game) games.add(v.room.game.id);
      });
      await new Promise((resolve, reject) => {
        s.once("game:state", resolve);
        s.once("connect_error", reject);
      });
      const now = Date.now();
      const r = await s
        .timeout(3000)
        .emitWithAck("matchmaking:join", {
          mode: "Quick",
          count: 2,
          requestId: randomUUID(),
        });
      if (!r.ok) throw Error(r.error);
      ack.push(Date.now() - now);
    }),
  );
  for (let i = 0; i < 100 && games.size < 8; i++) await wait(50);
  const p95 = ack.sort((a, b) => a - b)[Math.ceil(ack.length * 0.95) - 1];
  console.log(
    JSON.stringify({
      clients: clients.length,
      games: games.size,
      p95ms: p95,
      elapsedMs: Date.now() - start,
    }),
  );
  if (games.size !== 8 || p95 > 1000) process.exitCode = 1;
} finally {
  clients.forEach((s) => s.disconnect());
  server.kill();
}
