import { fault, incident } from "./ops";
import { sessions } from "./store";
import { Server, type Socket } from "socket.io";
import { randomUUID, randomInt } from "node:crypto";
import { z } from "zod";
import { current, defaults, type Seat } from "../game/engine";
import {
  action,
  allowed,
  roomInput,
  id,
  queue,
  string,
  entry,
} from "./schemas";
import {
  controllers,
  online,
  occupied,
  commit,
  room,
  begin,
  seat,
  clean,
  play,
  presence,
  lobby,
  leave,
  tick,
  inCup,
} from "./matches";
import { identity, sessionKey, hash, verify } from "./auth";
import { serial, get, all, save, config, type User } from "./store";
import { notify } from "./rewards";
import type { Room } from "../game/shared";
const nextColor = (r: Room) =>
  r.rules.count === 2 && r.seats.length
    ? (r.seats[0].color + 2) % 4
    : Array.from({ length: Math.max(4, r.rules.count) }, (_, i) => i).find(
        (c) => !r.seats.some((p) => p.color === c),
      )!;
function add(r: Room, p: Seat) {
  if (
    r.game ||
    r.seats.length >= r.rules.count ||
    r.seats.some((q) => q.id === p.id)
  )
    throw Error("No open seat");
  r.seats.push(p);
}
export async function intent(
  u: User,
  event: string,
  d: any,
  changes: Set<string>,
  io: Server,
) {
  const me = u.id,
    r = lobby(me),
    now = Date.now();
  if (event === "matchmaking:cancel") {
    save("Ticket", me);
    return;
  }
  if (["room:create", "room:join", "matchmaking:join"].includes(event)) {
    if (occupied(me) || inCup(me))
      throw Error("Already in a room, queue or tournament");
    if (event === "room:create") {
      const v = roomInput.parse(d);
      allowed(v.rules, u.inventory);
      const a = room(u, v.rules, v.name);
      Object.assign(a, {
        public: v.public,
        locked: !!v.password,
        password: v.password ? await hash(v.password) : undefined,
      });
      commit(a, changes);
    } else if (event === "room:join") {
      const { code, password, watch } = entry.parse(d);
      const a = get("Room", code);
      if (
        !a ||
        a.cup ||
        a.game?.phase === "done" ||
        a.game?.players.some((q) => q.id === me) ||
        (a.password && !(await verify(password || "", a.password))) ||
        a.seats.some(
          (p) =>
            u.blocked.includes(p.id) ||
            get("Account", p.id)?.blocked.includes(me),
        )
      )
        throw Error("Check room code and password");
      if (watch) {
        if (!a.rules.spectate || a.spectators.length >= 20)
          throw Error("Spectating unavailable");
        a.spectators.push(me);
      } else add(a, seat(u, nextColor(a)));
      commit(a, changes);
    } else {
      const q = queue.parse(d);
      if (q.mode === "Ranked" && !u.verified)
        throw Error("Verify your email to play ranked");
      if (config().disabled.includes(q.mode)) throw Error("Mode paused");
      save("Ticket", me, {
        ...q,
        count: q.mode === "Team" ? 4 : q.count,
        id: me,
        at: now,
      });
    }
    return;
  }
  if (!r) throw Error("No active room");
  if (event === "room:leave" || event === "game:surrender") {
    leave(r, me, changes);
    return;
  }
  const p = r.seats.find((p) => p.id === me);
  if (!p) throw Error("Spectator access only");
  if (event === "room:invite") {
    const to = get("Account", id.parse(d.id));
    if (!to || !u.friends.includes(to.id) || to.blocked.includes(me))
      throw Error("Friend unavailable");
    notify(to, u.name + " invited you to " + r.name, r.code);
    return;
  }
  if (event === "voice:signal") {
    const v = z
      .object({
        to: id,
        signal: z.object({
          description: z
            .object({
              type: z.enum(["offer", "answer"]),
              sdp: z.string().max(16000),
            })
            .optional(),
          candidate: z.record(z.string(), z.unknown()).optional(),
          hello: z.boolean().optional(),
          bye: z.boolean().optional(),
        }),
      })
      .parse(d);
    if (
      !r.rules.voice ||
      u.muted ||
      !r.seats.some((a) => a.id === v.to) ||
      get("Account", v.to)?.blocked.includes(me) ||
      u.blocked.includes(v.to)
    )
      throw Error("Voice unavailable");
    io.to(controllers.get(v.to) || "").emit("voice:signal", {
      from: me,
      signal: v.signal,
    });
    return;
  }
  if (event === "chat:send-message" || event === "reaction:send") {
    if (!r.rules.chat || u.muted) throw Error("Chat disabled");
    if (r.chat.filter((m) => m.author === me && now - m.at < 5000).length >= 4)
      throw Error("Slow down");
    const text = string.parse(d.text);
    if (/https?:|www\.|[\u0000-\u001F]/i.test(text))
      throw Error("Links and control characters are disabled");
    r.chat.push({
      author: me,
      name: u.name,
      text,
      id: randomUUID(),
      at: now,
      reaction: event === "reaction:send",
    });
    r.chat = r.chat.slice(-60);
    commit(r, changes);
    return;
  }
  const g = r.game;
  if (g) {
    if (
      event === "game:rematch-request" &&
      g.phase === "done" &&
      !r.cup &&
      g.rules.mode !== "Ranked"
    ) {
      if (!r.votes.includes(me)) r.votes.push(me);
      if (
        r.seats.length === r.rules.count &&
        r.seats.every((q) => q.bot || r.votes.includes(q.id))
      ) {
        delete r.game;
        r.seats.forEach((q) => (q.ready = true));
        begin(r);
        commit(r, changes, true);
        return;
      }
      commit(r, changes);
      return;
    }
    const a = action.parse(d);
    if (
      !["game:roll-dice", "game:select-token", "game:use-power-up"].includes(
        event,
      ) ||
      a.game !== g.id ||
      a.version !== g.version ||
      current(g).id !== me ||
      now >= g.deadline
    )
      throw Error("Turn has changed");
    play(g, event, now, a.token, a.option);
    commit(r, changes, true);
    return;
  }
  if (event === "room:select-color") {
    const c = z
      .int()
      .min(0)
      .max(Math.max(4, r.rules.count) - 1)
      .parse(d.color);
    if (
      r.seats.some((q) => q.color === c) ||
      (r.rules.count === 2 && r.seats.length > 1)
    )
      throw Error("Color unavailable");
    p.color = c;
    p.ready = false;
  } else if (event === "room:set-ready") p.ready = z.boolean().parse(d.ready);
  else {
    if (r.host !== me) throw Error("Host only");
    if (event === "room:start") {
      begin(r);
      commit(r, changes, true);
      return;
    } else if (event === "room:add-bot" && r.rules.bots) {
      const color = nextColor(r);
      add(r, {
        id: "bot-" + randomUUID(),
        name: ["Ember", "Pip", "Sunny", "Nova", "Luna", "Rio", "Finn"][color],
        bot: true,
        rating: 1000,
        avatar: (color + 1) % 7,
        color,
        ready: true,
      });
    } else if (event === "room:update-settings") {
      const v = roomInput.parse(d);
      allowed(v.rules, u.inventory);
      if (
        v.rules.count < r.seats.length ||
        (!v.rules.bots && r.seats.some((q) => q.bot))
      )
        throw Error("Remove extra seats first");
      if (v.password !== undefined) {
        r.password = v.password ? await hash(v.password) : undefined;
        r.locked = !!v.password;
      }
      r.name = v.name;
      r.rules = v.rules;
      r.public = v.public;
      r.seats.forEach((q, i) => {
        q.ready = false;
        if (q.color >= Math.max(4, v.rules.count)) q.color = nextColor(r);
        if (i === 1 && v.rules.count === 2)
          q.color = (r.seats[0].color + 2) % 4;
      });
    } else {
      const q = r.seats.find((s) => s.id === id.parse(d.id) && s !== p);
      if (!q) throw Error("Select another player");
      if (event === "room:remove") {
        leave(r, q.id, changes);
        return;
      } else if (event === "room:transfer" && !q.bot && !q.away) r.host = q.id;
      else throw Error("Unknown action");
    }
  }
  commit(r, changes);
}
export function realtime(io: Server) {
  function sync(id: string, r = lobby(id), full = true) {
    const s = io.sockets.sockets.get(controllers.get(id) || "");
    if (!s) return;
    const u = identity(s.data.key);
    if (!u) {
      s.disconnect(true);
      return;
    }
    const room = r
      ? {
          ...clean(r),
          chat: r.chat.filter((m) => !u.blocked.includes(m.author)),
        }
      : null;
    const prev: Room | null = s.data.previous;
    s.data.code = room?.code;
    const state = { queue: get("Ticket", id) || null, now: Date.now() };
    const patches = s.handshake.auth?.patches === true;
    if (
      patches &&
      !full &&
      room &&
      room.version % 25 !== 0 &&
      prev &&
      prev.code === room.code &&
      room.game &&
      prev.game?.id === room.game.id
    ) {
      const diff = (old: object, next: object) =>
        Object.fromEntries(
          Object.entries(next).filter(
            ([k, v]) =>
              JSON.stringify(v) !== JSON.stringify(Reflect.get(old, k)),
          ),
        );
      const { game, ...other } = room;
      const unset = Object.keys(prev.game).filter(
        (k) => !Object.hasOwn(game, k),
      );
      s.emit("game:delta", {
        ...state,
        code: room.code,
        base: prev.version,
        room: diff(prev, other),
        game: diff(prev.game, game),
        unset,
      });
    } else s.emit("game:state", { ...state, room });
    if (patches) s.data.previous = room;
  }
  function broadcast(changed: Set<string>) {
    if (!changed.size) return;
    const targets = new Map<string, Room>();
    for (const code of changed) {
      const r = get("Room", code);
      if (r)
        for (const id of [...r.spectators, ...r.seats.map((p) => p.id)])
          targets.set(id, r);
    }
    for (const [id, sid] of controllers) {
      const s = io.sockets.sockets.get(sid);
      if (s && (changed.has(s.data.code) || targets.has(id)))
        sync(id, targets.get(id), false);
    }
  }
  io.use((s, next) => {
    const key = sessionKey(s.handshake.headers.cookie);
    serial(() => identity(key))
      .then((u) => {
        if (!u) return next(Error("Sign in first"));
        s.data.key = key;
        s.data.user = u.id;
        next();
      })
      .catch(() => next(Error("Unavailable")));
  });
  io.on("connection", (s: Socket) => {
    const me = s.data.user,
      old = controllers.get(me);
    controllers.set(me, s.id);
    if (old) {
      io.to(old).emit("replaced");
      io.sockets.sockets.get(old)?.disconnect(true);
    }
    const changed = new Set<string>();
    serial(() => presence(me, false, changed))
      .then(() => {
        s.data.code = lobby(me)?.code;
        broadcast(changed);
        sync(me);
      })
      .catch(() => {
        fault("connect");
        s.disconnect(true);
      });
    let rejected = 0;
    let budget = 60,
      last = Date.now();
    const seen = new Set<string>();
    s.onAny((event, d, ack) => {
      if (typeof ack !== "function") return;
      const now = Date.now();
      budget = Math.min(60, budget + (now - last) * 0.012);
      last = now;
      if (--budget < 0) {
        if (++rejected === 5) {
          void serial(() => incident(me, "Socket rate limit")).catch(() =>
            fault("audit"),
          );
          s.disconnect(true);
        }
        return ack({ error: "Slow down" });
      }
      const codes = new Set<string>();
      serial(async () => {
        const u = identity(s.data.key);
        if (!u || controllers.get(me) !== s.id) {
          s.disconnect(true);
          throw Error("Session ended");
        }
        if (event === "game:request-state" || event === "game:reconnect")
          return;
        const req = id.parse(d?.requestId);
        if (seen.has(req)) throw Error("Already received");
        seen.add(req);
        if (seen.size > 256) seen.delete(seen.values().next().value!);
        await intent(u, event, d, codes, io);
      })
        .then(() => {
          broadcast(codes);
          if (!codes.size && event !== "voice:signal") sync(me);
          ack({ ok: true });
        })
        .catch((e) =>
          ack({
            error:
              e instanceof z.ZodError
                ? "Check your input"
                : e.message?.length < 100
                  ? e.message
                  : "Unable to complete request",
          }),
        );
    });
    s.on("disconnect", () => {
      if (controllers.get(me) !== s.id) return;
      controllers.delete(me);
      const codes = new Set<string>();
      serial(() => {
        if (!online(me)) presence(me, true, codes);
      })
        .then(() => broadcast(codes))
        .catch(() => fault("disconnect"));
    });
  });
  let sweep = Date.now();
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    const codes = new Set<string>();
    try {
      await serial(() => {
        const now = Date.now();
        if (now - sweep >= 60000) {
          sweep = now;
          for (const [key, session] of sessions())
            if (session.expires <= now) save("Session", key);
          for (const s of io.sockets.sockets.values())
            if (!identity(s.data.key)) s.disconnect(true);
        }
        tick(now, codes);
      });
      broadcast(codes);
    } catch (e) {
      fault("tick");
    } finally {
      running = false;
    }
  }, 250);
  return () => clearInterval(timer);
}
