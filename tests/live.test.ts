import { test, expect, beforeAll, afterAll } from "vitest";
import { io, type Socket } from "socket.io-client";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { defaults } from "../game/engine";
import { mkdirSync } from "node:fs";
const url = "http://127.0.0.1:39461",
  db = "tmp/" + randomUUID() + ".sqlite";
let server: ChildProcess;
const sockets: Socket[] = [];
const delay = (n: number) => new Promise((r) => setTimeout(r, n));
async function boot() {
  mkdirSync("tmp", { recursive: true });
  server = spawn(process.execPath, ["--import", "tsx", "server/main.ts"], {
    env: {
      ...process.env,
      NODE_ENV: "test",
      LOCAL_DB: db,
      DATABASE_URL: "",
      REDIS_URL: "",
      APP_ORIGIN: url,
      PORT: "39461",
      HOST: "127.0.0.1",
    },
    stdio: "inherit",
  });
  for (let i = 0; i < 200; i++) {
    if (await fetch(url + "/health").catch(() => false)) return;
    await delay(100);
  }
  throw Error("Could not start test server");
}
async function stop() {
  for (const s of sockets) s.disconnect();
  await new Promise<void>((resolve) => {
    server.once("exit", () => resolve());
    server.kill();
  });
}
beforeAll(boot, 30000);
afterAll(stop);
function post(path: string, data = {}, cookie = "") {
  return fetch(url + "/api/v1/" + path, {
    method: "POST",
    headers: { cookie, origin: url, "content-type": "application/json" },
    body: JSON.stringify(data),
  });
}
async function client(cookie = "") {
  if (!cookie)
    cookie = (await post("auth/guest")).headers
      .get("set-cookie")!
      .split(";")[0];
  const s = io(url, {
    autoConnect: false,
    extraHeaders: { Cookie: cookie, Origin: url },
    transports: ["websocket"],
    reconnection: false,
  });
  sockets.push(s);
  const a = {
    cookie,
    s,
    state: null as any,
    user: await (
      await fetch(url + "/api/v1/me", { headers: { cookie } })
    ).json(),
    send: (event: string, d = {}) =>
      s.timeout(5000).emitWithAck(event, { ...d, requestId: randomUUID() }),
  };
  s.on("game:state", (v) => (a.state = v));
  s.connect();
  await expect.poll(() => a.state, { timeout: 5000 }).toBeTruthy();
  return a;
}
test("cookie, CSRF, private lobby, concurrent roll, restart and surrender", async () => {
  expect((await fetch(url + "/api/v1/me")).status).toBe(401);
  expect(
    (await fetch(url + "/api/v1/auth/guest", { method: "POST" })).status,
  ).toBe(403);
  const a = await client(),
    b = await client();
  expect(
    (
      await a.send("room:create", {
        name: "Test room",
        rules: defaults(),
        password: "cats",
        public: false,
      })
    ).ok,
  ).toBe(true);
  const code = a.state.room.code;
  expect((await b.send("room:join", { code })).error).toBeTruthy();
  expect((await b.send("room:join", { code, password: "cats" })).ok).toBe(true);
  expect(b.state.room.password).toBeUndefined();
  expect((await b.send("room:start")).error).toBeTruthy();
  await b.send("room:set-ready", { ready: true });
  await a.send("room:start");
  const game = a.state.room.game,
    d = { game: game.id, version: 0 };
  const [actor, other] = game.current ? [b, a] : [a, b];
  expect((await other.send("game:roll-dice", d)).error).toBeTruthy();
  const replies = await Promise.all([
    actor.send("game:roll-dice", d),
    actor.send("game:roll-dice", d),
  ]);
  expect(replies.filter((x) => x.ok)).toHaveLength(1);
  const die = actor.state.room.game.die;
  await stop();
  await boot();
  const again = await client(actor.cookie);
  expect(again.state.room.game.id).toBe(game.id);
  expect(again.state.room.game.version).toBeGreaterThanOrEqual(1);
  if (again.state.room.game.version === 1)
    expect(again.state.room.game.die).toBe(die);
  else expect(again.state.room.game.turn).toBeGreaterThan(1);
  await again.send("game:surrender");
  const opponent = await client(other.cookie);
  expect(opponent.state.room.game.phase).toBe("done");
  expect(opponent.user.history[0].place).toBe(1);
}, 45000);
test("ranked authorization, public matchmaking, reconnect and chat", async () => {
  const a = await client(),
    b = await client();
  expect(
    (await a.send("matchmaking:join", { mode: "Ranked", count: 2 })).error,
  ).toBeTruthy();
  for (const player of [a, b])
    await player.send("matchmaking:join", { mode: "Quick", count: 2 });
  await expect.poll(() => a.state.room?.game).toBeTruthy();
  const other = await client(a.cookie);
  expect(other.state.room.code).toBe(b.state.room.code);
  await other.send("chat:send-message", { text: "Good game!" });
  await expect.poll(() => b.state.room.chat.length).toBe(1);
  expect(a.s.connected).toBe(false);
}, 15000);

test("seven independent seats, eighth refused, synchronized turn", async () => {
  const people = await Promise.all(Array.from({ length: 8 }, () => client()));
  const a = people[0];
  expect(
    (
      await a.send("room:create", {
        name: "Seven seas",
        public: false,
        rules: defaults("Classic", 7),
      })
    ).ok,
  ).toBe(true);
  const code = a.state.room.code;
  for (const p of people.slice(1, 7)) {
    expect((await p.send("room:join", { code })).ok).toBe(true);
    await p.send("room:set-ready", { ready: true });
  }
  expect((await people[7].send("room:join", { code })).error).toBeTruthy();
  expect((await a.send("room:start")).ok).toBe(true);
  const game = a.state.room.game;
  expect(game.players.map((p: any) => p.color)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  const actor = people[game.current];
  await actor.send("game:roll-dice", { game: game.id, version: 0 });
  for (const p of people.slice(0, 7)) {
    await expect.poll(() => p.state.room?.game?.version).toBe(1);
    expect(p.state.room.game.die).toBe(actor.state.room.game.die);
  }
}, 30000);

test("party invitations persist across reconnect, summon and disband", async () => {
  const a = await client(),
    b = await client();
  const party = async (cookie: string) =>
    (await fetch(url + "/api/v1/party", { headers: { cookie } })).json();
  const invite = () =>
    post("party", { op: "invite", target: b.user.id }, a.cookie);
  expect((await invite()).ok).toBe(false);
  expect(
    (await post("friends", { op: "request", id: b.user.id }, a.cookie)).ok,
  ).toBe(true);
  expect(
    (await post("friends", { op: "accept", id: a.user.id }, b.cookie)).ok,
  ).toBe(true);
  expect((await invite()).ok).toBe(true);
  expect((await party(b.cookie)).invites[0].id).toBe(a.user.id);
  expect(
    (await post("party", { op: "accept", target: a.user.id }, b.cookie)).ok,
  ).toBe(true);
  await client(b.cookie);
  expect((await party(a.cookie)).members).toHaveLength(2);
  await a.send("room:create", {
    name: "Party",
    rules: defaults(),
    public: false,
  });
  expect((await post("party", { op: "summon" }, a.cookie)).ok).toBe(true);
  const notices = await (
    await fetch(url + "/api/v1/notifications", {
      headers: { cookie: b.cookie },
    })
  ).json();
  expect(notices[0].code).toBe(a.state.room.code);
  await post("party", { op: "leave" }, a.cookie);
  expect((await party(b.cookie)).members).toHaveLength(0);
  await invite();
  await post("party", { op: "leave" }, a.cookie);
  expect((await party(b.cookie)).invites).toHaveLength(0);
}, 20000);
