import { partyAction, partyView, leaveParty } from "./party";
import { faults, voiceServers } from "./ops";
import { recent } from "./store";
import { randomUUID } from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { admin, auth, identity, sessionKey, self, revoke } from "./auth";
import { get, save, all, serial, config, type User } from "./store";
import { online, lobby, controllers, occupied, inCup } from "./matches";
import { publicUser, notify, credit } from "./rewards";
import { catalog } from "../game/shared";
import { id, string, edit, cupInput } from "./schemas";
import type { Server } from "socket.io";
const router = Router();
const api = (
  io: Server,
  { temporary, emailEnabled }: { temporary: boolean; emailEnabled: boolean },
) => {
  router.use((req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  router.use(rateLimit({ windowMs: 60000, limit: 300 }));
  router.use("/auth", rateLimit({ windowMs: 60000, limit: 25 }));
  router.all("/*path", async (req, res) => {
    let status = 400;
    const key = sessionKey(req.headers.cookie);
    const path = req.path.slice(1),
      d = req.body || {},
      q = req.query;
    const now = Date.now();
    try {
      const refreshIds: string[] = [];
      const data = await serial(async () => {
        const u = identity(key);
        if (req.method === "POST" && path.startsWith("auth/")) {
          if (
            !emailEnabled &&
            ["auth/register", "auth/resend", "auth/forgot"].includes(path)
          ) {
            status = 503;
            throw Error(
              "Account email is unavailable. You can still play as a guest.",
            );
          }
          const result = await auth(path.slice(5), d, key, res);
          if (u && !identity(key))
            io.sockets.sockets
              .get(controllers.get(u.id) || "")
              ?.disconnect(true);
          return result;
        }
        if (!u) {
          status = 401;
          throw Error("Sign in first");
        }
        const me = u.id;
        if (path === "party") {
          if (req.method === "GET") return partyView(u);
          if (req.method === "POST") return partyAction(u, d);
        }
        if (req.method === "GET") {
          const offset = z.coerce
            .number()
            .int()
            .nonnegative()
            .default(0)
            .parse(q.offset);
          const page = <T>(items: T[]) => items.slice(offset, offset + 100);
          if (path === "me")
            return {
              ...self(u),
              temporary,
              emailEnabled,
              muted: !!u.muted,
              onlineCount: controllers.size,
              iceServers: voiceServers(me),
              settings: config(),
              serverTime: now,
            };
          if (path === "notifications") return u.notices;
          if (path === "history") return u.history;
          if (path === "stats") return u.stats;
          if (path === "inventory")
            return { owned: u.inventory, equipped: u.equip };
          if (path === "store")
            return catalog.filter(([item]) => !config().retired.includes(item));
          if (path === "transactions") return u.ledger;
          if (path === "achievements" || path === "challenges")
            return { badges: u.badges, missions: u.missions };
          if (path === "rooms")
            return page(
              all("Room")
                .filter(
                  (r) =>
                    r.public &&
                    (!r.game || (r.rules.spectate && r.game.phase !== "done")),
                )
                .map((r) => ({
                  code: r.code,
                  name: r.name,
                  mode: r.rules.mode,
                  count: r.rules.count,
                  players: r.seats.length,
                  locked: r.locked,
                  started: !!r.game,
                })),
            );
          if (path === "tournaments")
            return page(
              all("Tournament")
                .filter(
                  (c) =>
                    c.visibility === "Public" ||
                    c.host === me ||
                    c.ids.includes(me) ||
                    (c.visibility === "Friends" &&
                      u.friends.includes(c.host)) ||
                    (c.visibility === "Private" && c.id === q.code),
                )
                .sort((a, b) => b.time - a.time),
            );
          if (["players", "leaderboard", "friends"].includes(path)) {
            const search = String(q.q || "")
              .toLowerCase()
              .slice(0, 40);
            const users = all("Account").filter(
              (a) =>
                !a.ban &&
                !a.blocked.includes(me) &&
                !u.blocked.includes(a.id) &&
                (!a.private ||
                  u.friends.includes(a.id) ||
                  u.requests.includes(a.id) ||
                  me === a.id) &&
                a.name.toLowerCase().includes(search),
            );
            const weekly = (a: User) =>
              a.history.filter(
                (h) =>
                  h.at > now - 604800000 &&
                  h.mode === "Ranked" &&
                  h.place === 1,
              ).length;
            const filtered = users.filter(
              (a) =>
                (path !== "leaderboard" || a.stats.ranked > 0) &&
                (path !== "friends" || u.friends.includes(a.id)) &&
                (q.scope !== "Requests" || u.requests.includes(a.id)) &&
                (q.scope !== "Recent" ||
                  u.history.some((h) => h.players.includes(a.id))) &&
                (q.scope !== "Friends" ||
                  u.friends.includes(a.id) ||
                  a.id === me) &&
                (q.scope !== "Regional" || (a.region && a.region === u.region)),
            );
            return page(
              filtered.sort((a, b) =>
                q.scope === "Weekly"
                  ? weekly(b) - weekly(a)
                  : b.rating - a.rating,
              ),
            ).map((a) => ({
              ...publicUser(a),
              online: online(a.id),
              playing: !!lobby(a.id)?.game,
              weekly: weekly(a),
            }));
          }
        }
        if (path === "admin") {
          if (!admin(u)) {
            status = 403;
            throw Error("Administrator access required");
          }
          if (req.method === "GET")
            return {
              audit: await recent("Audit"),
              errors: faults(),
              completed: (await recent("Match")).map((g) => ({
                mode: g.rules.mode,
                count: g.players.length,
                id: g.id,
                seconds: Math.round((g.end - g.start) / 1000),
                end: g.end,
              })),
              accounts: all("Account").map((a) => ({
                id: a.id,
                name: a.name,
                ban: a.ban,
                muted: a.muted,
                registered: !!a.email,
                matches: a.stats.matches,
              })),
              reports: all("Report"),
              rooms: all("Room").map((r) => ({
                name: r.name,
                code: r.code,
                phase: r.game?.phase,
                chat: r.chat,
              })),
              queue: all("Ticket").length,
              uptime: process.uptime(),
              memory: Math.round(process.memoryUsage().rss / 1048576),
              settings: config(),
            };
          if (req.method !== "POST") throw Error("Use POST");
          const op = z
            .enum([
              "ban",
              "mute",
              "announcement",
              "season",
              "mode",
              "item",
              "bonus",
              "badge",
              "clear",
            ])
            .parse(d.op);
          const value = string.parse(d.value);
          const c = config();
          if (op === "ban" || op === "mute") {
            const a = get("Account", id.parse(value));
            if (!a || admin(a)) throw Error("Invalid account");
            if (op === "ban") {
              a.ban = !a.ban;
              revoke(a.id);
              io.sockets.sockets
                .get(controllers.get(a.id) || "")
                ?.disconnect(true);
            } else a.muted = !a.muted;
            save("Account", a.id, a);
          } else if (op === "clear") {
            const r = get("Room", value);
            if (r) {
              r.chat = [];
              r.version++;
              refreshIds.push(...r.seats.map((p) => p.id), ...r.spectators);
              save("Room", value, r);
            }
          } else if (op === "announcement") c.announcement = value;
          else if (op === "bonus")
            c.bonus = z.coerce.number().int().min(0).max(100).parse(value);
          else if (op === "season") {
            if (
              all("Room").some(
                (r) =>
                  r.game?.rules.mode === "Ranked" && r.game.phase !== "done",
              ) ||
              value === c.season
            )
              throw Error("Use a new name after ranked games finish");
            c.season = value;
            for (const a of all("Account")) {
              if (a.stats.ranked >= 5) credit(a, 50, "Season reward");
              a.rating = 1000;
              a.stats.ranked = 0;
              save("Account", a.id, a);
            }
          } else {
            const list =
              op === "badge"
                ? (c.hiddenBadges ??= [])
                : op === "mode"
                  ? c.disabled
                  : c.retired;
            if (list.includes(value)) list.splice(list.indexOf(value), 1);
            else list.push(value);
          }
          save("Config", "active", c);
          save("Audit", randomUUID(), { actor: me, op, value, now });
          return {};
        }
        if (req.method !== "POST") {
          status = 404;
          throw Error("Unknown endpoint");
        }
        if (path === "profile") {
          const v = edit.parse(d);
          Object.assign(u, v);
        } else if (path === "notifications") u.notices = [];
        else if (path === "store") {
          const item = catalog.find(([item]) => item === d.item);
          if (
            !item ||
            (config().retired.includes(item[0]) &&
              !u.inventory.includes(item[0]))
          )
            throw Error("Item unavailable");
          const [title, kind, cost] = item;
          if (!u.inventory.includes(title)) {
            credit(u, -cost, title);
            u.inventory.push(title);
          }
          if (u.equip[kind] === title && d.remove === true)
            delete u.equip[kind];
          else u.equip[kind] = title;
        } else if (path === "friends" || path === "reports") {
          const a = get("Account", id.parse(d.id));
          if (!a || a.id === me) throw Error("Player unavailable");
          const op = d.op;
          if (path === "reports") {
            save("Report", randomUUID(), {
              from: me,
              to: a.id,
              text: string.parse(d.text),
              at: now,
            });
            return {};
          }
          if (op === "unblock") u.blocked = u.blocked.filter((x) => x !== a.id);
          else if (op === "block" || op === "remove") {
            if (u.leader && u.leader === a.leader) {
              if (u.leader === u.id) {
                u.group = u.group?.filter((k) => k !== a.id);
                delete a.leader;
              } else if (a.leader === a.id) {
                a.group = a.group?.filter((k) => k !== u.id);
                delete u.leader;
              } else {
                leaveParty(u);
              }
            }
            u.invites = u.invites?.filter((k) => k !== a.id);
            a.invites = a.invites?.filter((k) => k !== u.id);
            for (const [x, y] of [
              [u, a],
              [a, u],
            ]) {
              x.friends = x.friends.filter((i) => i !== y.id);
              x.requests = x.requests.filter((i) => i !== y.id);
            }
            if (op === "block" && !u.blocked.includes(a.id))
              u.blocked.push(a.id);
          } else if (a.blocked.includes(me) || u.blocked.includes(a.id))
            throw Error("Player unavailable");
          else if (op === "request") {
            if (a.requests.includes(me) || u.friends.includes(a.id))
              throw Error("Already requested or connected");
            a.requests.push(me);
            notify(a, u.name + " sent a friend request");
          } else if (u.requests.includes(a.id)) {
            u.requests = u.requests.filter((i) => i !== a.id);
            if (op === "accept") {
              u.friends.push(a.id);
              a.friends.push(me);
              a.requests = a.requests.filter((i) => i !== me);
              notify(a, u.name + " accepted your friend request");
            }
          } else throw Error("Request unavailable");
          save("Account", a.id, a);
        } else if (path === "tournaments") {
          if (d.op === "create") {
            const v = cupInput.parse(d);
            if (v.time < now + 30000 || v.time > now + 2592000000)
              throw Error("Schedule 30 seconds to 30 days ahead");
            if (
              all("Tournament").filter(
                (c) => c.host === me && !c.closed && !c.winner,
              ).length >= 3
            )
              throw Error("Finish an existing tournament first");
            const key = randomUUID().slice(0, 12);
            save("Tournament", key, {
              ...v,
              id: key,
              host: me,
              ids: [me],
              ready: [],
              rounds: [],
              points: {},
            });
            return { id: key };
          }
          const c = get("Tournament", id.parse(d.id));
          if (
            !c ||
            c.time <= now ||
            (c.visibility === "Friends" &&
              c.host !== me &&
              !u.friends.includes(c.host))
          )
            throw Error("Tournament unavailable");
          if (d.op === "leave") {
            c.ids = c.ids.filter((i) => i !== me);
            c.ready = c.ready.filter((i) => i !== me);
          } else if (!c.ids.includes(me) && c.ids.length < c.size)
            c.ids.push(me);
          else if (c.ids.includes(me) && !occupied(me) && !inCup(me))
            c.ready.push(me);
          else throw Error("No seat or already active");
          save("Tournament", c.id, c);
          return {};
        } else {
          status = 404;
          throw Error("Unknown endpoint");
        }
        save("Account", me, u);
        return self(u);
      });
      for (const id of refreshIds) {
        const sid = controllers.get(id);
        if (sid) io.to(sid).emit("room:refresh");
      }
      res.json(data);
    } catch (e: any) {
      res.status(status).json({
        error:
          e instanceof z.ZodError
            ? "Check fields • use a valid email, 2–24 character name and 10+ character password where required"
            : e.message?.length < 100
              ? e.message
              : "Please try again",
      });
    }
  });
  return router;
};
export default api;
