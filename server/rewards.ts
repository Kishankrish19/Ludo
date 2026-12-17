import { randomUUID } from "node:crypto";
import { done, type Game } from "../game/engine";
import { badges, level, type Person } from "../game/shared";
import { get, save, config, type User } from "./store";
export function publicUser(u: User): Person {
  const {
    id,
    name,
    avatar,
    region,
    rating,
    highest,
    xp,
    created,
    stats,
    history,
    equip,
  } = u;
  return {
    id,
    name,
    avatar,
    region,
    rating,
    highest,
    xp,
    created,
    stats,
    history,
    equip,
    private: u.private,
  };
}
export function notify(u: User, text: string, code?: string) {
  u.notices.unshift({ text, code });
  u.notices = u.notices.slice(0, 40);
  save("Account", u.id, u);
}
export function credit(
  u: User,
  amount: number,
  reason: string,
  key = randomUUID() as string,
) {
  if (!Number.isSafeInteger(amount) || u.coins + amount < 0)
    throw Error("Not enough coins");
  const tx = { at: Date.now(), reason, amount };
  u.coins += amount;
  u.ledger.unshift(tx);
  u.ledger = u.ledger.slice(0, 100);
  save("Transfer", u.id + "-" + key, { ...tx, owner: u.id, balance: u.coins });
}
export function settle(g: Game) {
  if (g.phase !== "done") throw Error("Match is still running");
  save("Match", g.id, g);
  for (const p of g.players) {
    const u = get("Account", p.id);
    if (p.bot || !u || u.history.some((h) => h.id === g.id)) continue;
    const mode = g.rules.mode,
      ranked = mode === "Ranked",
      s = u.stats,
      before = level(u.xp);
    const place =
      mode === "Team"
        ? g.order.indexOf(p.id) < 2
          ? 1
          : 2
        : g.order.indexOf(p.id) + 1;
    const won = place === 1 && !p.out;
    const duration = g.end - g.start;
    const eligible =
      !p.out &&
      g.version >= 12 &&
      g.rules.tokens >= 2 &&
      duration >= 30000 &&
      g.players.some((q) => q.id !== p.id && !q.bot);
    const opponents = g.players.filter((q) => q !== p);
    let rating = 0;
    if (ranked) {
      const expected =
        opponents.reduce(
          (sum, q) => sum + 1 / (1 + 10 ** ((q.rating - p.rating) / 400)),
          0,
        ) / opponents.length;
      const repeated = u.history.filter(
        (h) =>
          h.mode === "Ranked" &&
          g.end - h.at < 3600000 &&
          opponents.some((q) => h.players.includes(q.id)),
      ).length;
      rating = p.out
        ? -18
        : Math.round(
            (s.ranked < 5 ? 28 : 18) *
              ((g.players.length - place) / opponents.length - expected),
          );
      if (rating > 0 && (!eligible || repeated >= 3)) rating = 0;
      u.rating = Math.max(0, u.rating + rating);
      u.highest = Math.max(u.rating, u.highest);
      s.ranked++;
    }
    const xp = eligible ? (won ? 75 : 30) : 0;
    u.xp += xp;
    const unlocks: string[] = [];
    let coins = eligible ? (won ? 30 : 12) : 0;
    if (eligible || ranked) {
      s.matches++;
      s.captures += p.captures;
      s.homes += done(p);
      s.sixes += p.sixes;
      s.playtime += duration;
      s.modes[mode] = (s.modes[mode] || 0) + 1;
      if (place === 2) s.seconds++;
      if (place === 3) s.thirds++;
      if (place === 4) s.fourths++;
      if (won) {
        s.wins++;
        s.streak++;
        s.best = Math.max(s.best, s.streak);
        if (mode === "Team") s.team++;
      } else s.streak = 0;
    }
    if (eligible) {
      if (level(u.xp) > before) {
        coins += 40;
        unlocks.push("Level " + level(u.xp));
      }
      const day = Math.floor(g.end / 86400000);
      for (const [key, count, max, title] of [
        ["d" + day, 1, 1, "Daily game"],
        ["w" + Math.floor((day + 3) / 7), p.captures, 10, "Weekly captures"],
        ["s" + config().season, won ? 1 : 0, 20, "Season victories"],
      ] as const) {
        const old = u.missions[key] || 0;
        u.missions[key] = old + count;
        if (old < max && old + count >= max) {
          unlocks.push(title);
          coins += config().bonus;
        }
      }
      for (const [title, field, max] of badges)
        if (
          !config().hiddenBadges?.includes(title) &&
          !u.badges.includes(title) &&
          Number(field === "rating" ? u.rating : s[field]) >= max
        ) {
          u.badges.push(title);
          unlocks.push(title);
          coins += 25;
        }
    }
    if (coins) credit(u, coins, mode + " match", g.id);
    u.history.unshift({
      id: g.id,
      mode,
      at: g.end,
      place,
      players: g.players.map((q) => q.id),
      xp,
      coins,
      rating,
      captures: p.captures,
      homes: done(p),
      unlocks,
      duration,
    });
    u.history = u.history.slice(0, 100);
    if (unlocks.length) notify(u, unlocks.join(" · "));
    save("Account", p.id, u);
  }
}
