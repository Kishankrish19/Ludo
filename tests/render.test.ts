import { spawn } from "node:child_process";
import { once } from "node:events";
import { io } from "socket.io-client";
import { test, expect } from "vitest";
import { deployment } from "../server/deployment";

const origin = "https://ludo-test.onrender.com";
const render = {
  RENDER: "true",
  NODE_ENV: "production" as const,
  RENDER_EXTERNAL_URL: origin,
};

test("Render uses its HTTPS URL and proxy while local and strict deployments stay isolated", () => {
  expect(deployment({}).host).toBe("127.0.0.1");
  expect(deployment({ ...render, PORT: "39464" })).toMatchObject({
    host: "0.0.0.0",
    port: 39464,
    origin,
    temporary: true,
    emailEnabled: false,
    trustProxy: true,
  });
  expect(
    deployment({
      ...render,
      RENDER_EXTERNAL_URL: "",
      RENDER_EXTERNAL_HOSTNAME: "ludo-test.onrender.com",
    }).origin,
  ).toBe(origin);
  expect(
    deployment({ ...render, APP_ORIGIN: "https://play.example.org/" }).origin,
  ).toBe("https://play.example.org");
  for (const APP_ORIGIN of [
    "http://play.example.org",
    "https://play.example.org/path",
    "*",
  ]) {
    expect(() => deployment({ ...render, APP_ORIGIN })).toThrow(/APP_ORIGIN/);
  }
  expect(() => deployment({ ...render, REQUIRE_DATABASE: "true" })).toThrow(
    /DATABASE_URL/,
  );
  expect(() =>
    deployment({ NODE_ENV: "production", APP_ORIGIN: origin }),
  ).toThrow(/DATABASE_URL/);
  const persistent = { ...render, DATABASE_URL: "postgresql://localhost/test" };
  expect(deployment(persistent)).toMatchObject({
    temporary: false,
    emailEnabled: false,
  });
  expect(
    deployment({
      ...persistent,
      MAIL_FROM: "sender@example.org",
      SMTP_URL: "smtps://example.org",
    }).emailEnabled,
  ).toBe(true);
});

test("Render starts with platform defaults, serves guests, and checks HTTP and socket origins", async () => {
  const base = "http://127.0.0.1:39464";
  const child = spawn(process.execPath, ["--import", "tsx", "server/main.ts"], {
    env: {
      ...process.env,
      ...render,
      PORT: "39464",
      APP_ORIGIN: "",
      SECURE_COOKIE: "",
      REQUIRE_DATABASE: "",
      DATABASE_URL: "",
      REDIS_URL: "",
      SMTP_URL: "",
      MAIL_FROM: "",
      LOCAL_DB: ":memory:",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  child.stderr.on("data", (b) => (log += b));
  child.stdout.on("data", (b) => (log += b));
  const done = once(child, "exit");
  const post = (path: string, source: string, cookie = "") =>
    fetch(base + "/api/v1/auth/" + path, {
      method: "POST",
      headers: { origin: source, "content-type": "application/json", cookie },
      body: "{}",
    });
  const socket = io(base, {
    autoConnect: false,
    transports: ["websocket"],
    reconnection: false,
  });
  try {
    await expect
      .poll(() => log, { timeout: 20000 })
      .toContain('"listening":39464');
    expect((await fetch(base + "/ready")).status).toBe(200);
    expect((await post("guest", "https://other.example.org")).status).toBe(403);
    const response = await post("guest", origin);
    expect(response.status).toBe(200);
    const header = response.headers.get("set-cookie")!;
    expect(header).toMatch(/; Secure/);
    expect(header).toContain("HttpOnly");
    const cookie = header.split(";")[0];
    const user = await (
      await fetch(base + "/api/v1/me", { headers: { cookie } })
    ).json();
    expect(user).toMatchObject({ temporary: true, emailEnabled: false });
    for (const action of ["register", "resend", "forgot"])
      expect((await post(action, origin, cookie)).status).toBe(503);
    expect(log).not.toContain("Local email");
    socket.io.opts.extraHeaders = {
      Cookie: cookie,
      Origin: "https://other.example.org",
    };
    const refused = new Promise<void>((resolve) =>
      socket.once("connect_error", () => resolve()),
    );
    socket.connect();
    await refused;
    socket.io.opts.extraHeaders = { Cookie: cookie, Origin: origin };
    const connected = new Promise<{ room: unknown }>((resolve) =>
      socket.once("game:state", resolve),
    );
    socket.connect();
    expect((await connected).room).toBeNull();
  } finally {
    socket.close();
    child.kill();
    await done;
  }
}, 30000);
