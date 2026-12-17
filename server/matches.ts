import { randomBytes, randomInt, randomUUID, createHash } from "node:crypto";
import {
  active,
  powers,
  botChoice,
  current,
  defaults,
  move,
  roll,
  start,
  surrender,
  type Game,
  type Rules,
  type Seat,
} from "../game/engine";
import { get, save, all, config, type User } from "./store";
import { settle, notify, credit } from "./rewards";
import type { Room, Cup } from "../game/shared";
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export const controllers = new Map<string, string>();
export const online = (id: string) => controllers.has(id);
export const seat = (u: User, color: number): Seat => ({
  id: u.id,
  name: u.name,
  avatar: u.avatar,
  rating: u.rating,
  color,
  ready: false,
});
export const lobby = (id: string) =>
  all("Room").find(
    (r) => r.spectators.includes(id) || r.seats.some((p) => p.id === id),
  );
export const occupied = (id: string) => lobby(id) || get("Ticket", id);
export function clean(r: Room & { password?: string }) {
  const { password, ...view } = r;
  return view;
}
export function room(host: User, rules: Rules, name: string): Room {
  let code = "";
  do {
    code = randomBytes(4).toString("hex").slice(0, 6).toUpperCase();
  } while (get("Room", code));
  return {
    code,
    host: host.id,
    name,
    public: false,
    locked: false,
    rules,
    seats: [seat(host, 0)],
    created: Date.now(),
    chat: [],
    votes: [],
    spectators: [],
    version: 0,
  };
}
export function begin(r: Room, now = Date.now()) {
  if (!r.cup && config().disabled.includes(r.rules.mode))
    throw Error("Mode paused");
  if (
    r.game ||
    r.seats.length !== r.rules.count ||
    r.seats.some(
      (p) => (p.away && !r.cup) || (!p.ready && p.id !== r.host && !p.bot),
    )
  )
    throw Error("Waiting for players");
  r.game = start(
    randomUUID(),
    r.code,
    r.rules,
    r.seats,
    randomInt(r.seats.length),
    now,
  );
  r.votes = [];
}
export function commit(r: Room, changed: Set<string>, gameChanged = false) {
  r.version++;
  // Stage the snapshot before advancing the bracket. A later round can
  // retire this room in the same transaction without resurrecting it.
  save("Room", r.code, r.seats.some((p) => !p.bot) ? r : undefined);
  changed.add(r.code);
  if (gameChanged && r.game) {
    const g = r.game;
    save("GameEvent", g.id + "-" + g.version, {
      at: Date.now(),
      die: g.die,
      last: g.last,
      turn: g.turn,
      phase: g.phase,
      order: g.order,
      actor: g.rolledBy,
      note: g.note,
    });
    if (g.phase === "done") {
      settle(g);
      if (r.cup) advanceCup(r.cup, g, changed);
    }
  }
}
export function leave(r: Room, id: string, changed: Set<string>) {
  const seated = r.seats.some((p) => p.id === id);
  let updated = false;
  if (
    seated &&
    r.game &&
    r.game.phase !== "done" &&
    active(r.game).some((p) => p.id === id)
  ) {
    surrender(r.game, id, Date.now());
    updated = true;
  }
  r.seats = r.seats.filter((p) => p.id !== id);
  r.spectators = r.spectators.filter((i) => i !== id);
  if (r.host === id)
    r.host =
      (r.seats.find((p) => !p.bot && !p.away) || r.seats.find((p) => !p.bot))
        ?.id || "";
  if (!r.seats.some((p) => !p.bot) && r.game && r.game.phase !== "done") {
    while (!r.game.end) {
      surrender(r.game, active(r.game)[0].id, Date.now());
      updated = true;
    }
  }
  commit(r, changed, updated);
}
export function presence(id: string, away: boolean, changed: Set<string>) {
  const r = lobby(id);
  if (away) save("Ticket", id);
  if (!r) return;
  const p = r.seats.find((p) => p.id === id);
  if (!p) {
    if (away) leave(r, id, changed);
    return;
  }
  if (away) p.away = Date.now();
  else delete p.away;
  if (!r.game && r.seats.find((q) => q.id === r.host)?.away)
    r.host = r.seats.find((q) => !q.away && !q.bot)?.id || r.host;
  commit(r, changed);
}
export function play(
  g: Game,
  event: string,
  now: number,
  token?: number,
  option?: number,
) {
  if (event === "game:select-token")
    move(g, token!, now, randomInt(powers.length), option);
  else roll(g, randomInt(1, 7), now, event === "game:use-power-up");
}
export function tick(now: number, changed: Set<string>) {
  for (const r of all("Room")) {
    const g = r.game;
    if ((g?.end && now - g.end > 900000) || (!g && now - r.created > 7200000)) {
      save("Room", r.code);
      changed.add(r.code);
      continue;
    }
    const expired = r.seats.find(
      (p) => p.away && now - p.away > r.rules.grace * 1000,
    );
    if (expired) {
      leave(r, expired.id, changed);
      continue;
    }
    if (!g || g.phase === "done") continue;
    const p = current(g),
      offline = r.seats.find((q) => q.id === p.id)?.away;
    if (
      now >= g.deadline ||
      (p.bot && now >= g.unlock + 700) ||
      (offline && now >= Math.max(offline + 15000, g.unlock + 1100))
    ) {
      if (g.phase === "roll") play(g, "game:roll-dice", now);
      else
        move(
          g,
          botChoice(
            g,
            p.bot ? r.rules.level : "Medium",
            randomInt(g.legal.length),
          ),
          now,
          randomInt(powers.length),
        );
      commit(r, changed, true);
    }
  }
  match(now, changed);
  for (const cup of all("Tournament"))
    if (!cup.rounds.length && !cup.closed && cup.time <= now) {
      if (
        cup.ready.length !== cup.size ||
        cup.ready.some(
          (id) => !online(id) || occupied(id) || !get("Account", id),
        ) ||
        config().disabled.includes("Tournament")
      ) {
        cup.closed = "Cancelled • missing ready players or mode unavailable";
        save("Tournament", cup.id, cup);
        continue;
      }
      const ids = [...cup.ids];
      for (let i = ids.length - 1; i; i--) {
        const j = randomInt(i + 1);
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      round(cup, ids, changed);
    }
}
function match(now: number, changed: Set<string>) {
  const tickets = all("Ticket").sort((a, b) => a.at - b.at);
  for (const a of tickets) {
    if (
      !get("Ticket", a.id) ||
      !online(a.id) ||
      config().disabled.includes(a.mode)
    )
      continue;
    const u = get("Account", a.id);
    if (!u || u.ban) {
      save("Ticket", a.id);
      continue;
    }
    const group = tickets
      .filter((b) => {
        if (
          !get("Ticket", b.id) ||
          b.mode !== a.mode ||
          a.count !== b.count ||
          !online(b.id)
        )
          return false;
        const v = get("Account", b.id),
          wait = (now - Math.min(a.at, b.at)) / 1000;
        return (
          v &&
          !v.ban &&
          !v.blocked.includes(u.id) &&
          !u.blocked.includes(v.id) &&
          Math.abs(u.rating - v.rating) <= 100 + wait * 10 &&
          Math.abs(a.ping - b.ping) <= 250 + wait * 20
        );
      })
      .sort((b, c) => Number(c.id === a.id) - Number(b.id === a.id))
      .slice(0, a.count);
    if (
      group.length < a.count ||
      group.some((t) =>
        group.some((other) => get("Account", t.id)!.blocked.includes(other.id)),
      )
    )
      continue;
    const r = room(
      u,
      { ...defaults(a.mode, a.count), bots: false },
      a.mode + " match",
    );
    r.seats = group.map((t, i) => ({
      ...seat(get("Account", t.id)!, a.count === 2 ? i * 2 : i),
      ready: true,
    }));
    for (const t of group) save("Ticket", t.id);
    begin(r, now);
    commit(r, changed, true);
  }
}
function round(c: Cup, ids: string[], changed: Set<string>) {
  const games: Cup["rounds"][number] = [];
  const heat = c.format === "Qualification" && ids.length >= 4 ? 4 : 2;
  for (let i = 0; i < ids.length; i += heat) {
    const pair = ids.slice(i, i + heat);
    const r = room(
      get("Account", pair[0])!,
      { ...defaults("Tournament", heat), bots: false, all: heat === 4 },
      c.name,
    );
    r.cup = c.id;
    r.seats = pair.map((id, k) => ({
      ...seat(get("Account", id)!, heat === 2 ? k * 2 : k),
      ready: true,
      ...(!online(id) ? { away: Date.now() } : {}),
    }));
    begin(r);
    commit(r, changed, true);
    games.push({ ids: pair, code: r.code });
  }
  c.rounds.push(games);
  save("Tournament", c.id, c);
}
export const inCup = (id: string) =>
  all("Tournament").find(
    (c) =>
      !c.closed &&
      !c.winner &&
      ((c.ready.includes(id) && !c.rounds.length) ||
        (c.rounds.length &&
          c.rounds
            .at(-1)!
            .some(
              (m) =>
                m.ids.includes(id) &&
                (!m.winner || m.winner === id || c.format === "Points"),
            ))),
  );
function advanceCup(id: string, g: Game, changed: Set<string>) {
  const c = get("Tournament", id)!,
    latest = c.rounds.at(-1)!,
    m = latest.find((x) => x.code === g.code)!;
  if (m.winner) return;
  m.winner = g.order[0];
  c.points[m.winner] = (c.points[m.winner] || 0) + 3;
  const winners = latest.map((x) => x.winner).filter(Boolean) as string[];
  if (winners.length === latest.length) {
    const points = c.format === "Points";
    if (points ? c.rounds.length >= c.size - 1 : winners.length === 1) {
      c.winner = points
        ? [...c.ids].sort((a, b) => (c.points[b] || 0) - (c.points[a] || 0))[0]
        : winners[0];
      const u = get("Account", c.winner);
      if (u) {
        u.stats.cups++;
        credit(u, 150, "Tournament winner", id);
        notify(u, "You won " + c.name + "! +150 coins");
      }
    } else {
      let next = winners;
      if (points) {
        const front = c.rounds[0].map((m) => m.ids[0]);
        const ids = front.concat(c.rounds[0].map((m) => m.ids[1]).reverse());
        const rotated = ids.slice(1);
        for (let k = 0; k < c.rounds.length; k++)
          rotated.push(rotated.shift()!);
        const ring = [ids[0], ...rotated];
        next = ring.flatMap((_, i) =>
          i < ring.length / 2 ? [ring[i], ring[ring.length - i - 1]] : [],
        );
      }
      for (const old of latest) {
        const r = get("Room", old.code);
        if (r) {
          save("Room", r.code);
          changed.add(r.code);
        }
      }
      round(c, next, changed);
    }
  }
  save("Tournament", id, c);
}
