import { test, expect } from "vitest";
import { guest } from "../server/auth";
import { get, open, serial, save, close } from "../server/store";
import { tick, commit, lobby } from "../server/matches";
import { start, defaults, move, roll } from "../game/engine";
import { settle } from "../server/rewards";
test("atomic settlement, rating, wallet, tournament and deadlines", async () => {
  process.env.LOCAL_DB = ":memory:";
  process.env.DATABASE_URL = "";
  process.env.REDIS_URL = "";
  await open();
  const list = Array.from({ length: 4 }, guest);
  const { controllers } = await import("../server/matches");
  const now = Date.now();
  await serial(() => {
    list.forEach((u) => {
      save("Account", u.id, u);
      controllers.set(u.id, u.id);
    });
    const g = start(
      "ranked",
      "abc",
      defaults("Ranked"),
      list.slice(0, 2).map((u, i) => ({ ...u, color: 2 * i })),
      0,
      now - 45000,
    );
    g.players[0].pieces = [55, 56, 56, 56];
    g.version = 14;
    roll(g, 1, now - 1000);
    move(g, 0, now);
    settle(g);
    settle(g);
    const u = get("Account", list[0].id)!;
    expect(u.ledger).toHaveLength(1);
    expect(u.rating).toBeGreaterThan(1000);
    expect(u.coins).toBeGreaterThan(0);
    expect(get("Account", list[1].id)!.rating).toBeLessThan(1000);
    const ids = list.map((u) => u.id);
    save("Tournament", "cup", {
      id: "cup",
      host: ids[0],
      size: 4,
      ids,
      ready: ids,
      time: now,
      format: "Elimination",
      visibility: "Public",
      points: {},
      rounds: [],
      name: "Test",
    });
    const changes = new Set<string>();
    tick(now, changes);
    const cup = get("Tournament", "cup")!;
    expect(cup.rounds[0].length).toBe(2);
    tick(now + 30000, changes);
    for (const m of cup.rounds[0]) {
      const r = get("Room", m.code)!;
      expect(r.game!.version).toBe(1);
      r.game!.phase = "done";
      r.game!.order = m.ids;
      r.game!.end = now + 40000;
      commit(r, changes, true);
    }
    const final = get("Tournament", "cup")!.rounds[1][0];
    for (const id of final.ids) expect(lobby(id)?.code).toBe(final.code);
    const table = get("Room", final.code)!;
    table.game!.order = final.ids;
    table.game!.phase = "done";
    table.game!.end = now + 60000;
    commit(table, changes, true);
    expect(get("Tournament", "cup")!.winner).toBe(final.ids[0]);
    expect(get("Account", final.ids[0])!.stats.cups).toBe(1);
  });

  const group = Array.from({ length: 16 }, guest);
  await serial(() => {
    for (const u of group) {
      save("Account", u.id, u);
      controllers.set(u.id, u.id);
    }
    const ids = group.map((u) => u.id);
    save("Tournament", "heats", {
      id: "heats",
      name: "Islands",
      host: ids[0],
      ids,
      ready: ids,
      size: 16,
      visibility: "Public",
      time: now,
      format: "Qualification",
      points: {},
      rounds: [],
    });
    tick(now, new Set());
  });
  for (const count of [4, 1]) {
    const games = get("Tournament", "heats")!.rounds.at(-1)!;
    expect(games).toHaveLength(count);
    for (const m of games) {
      expect(m.ids).toHaveLength(4);
      await serial(() => {
        const r = get("Room", m.code)!;
        r.game!.version++;
        r.game!.end = now + 60000;
        r.game!.order = m.ids;
        r.game!.phase = "done";
        commit(r, new Set(), true);
      });
    }
  }
  const cup = get("Tournament", "heats")!;
  expect(cup.winner).toBe(cup.rounds[1][0].ids[0]);
  const w = get("Account", cup.winner!)!;
  const balance = w.coins;
  await expect(
    serial(() => {
      w.coins += 1000;
      save("Account", w.id, w);
      save("Transfer", w.id + "-heats", { amount: 1000 });
    }),
  ).rejects.toThrow();
  expect(get("Account", w.id)!.coins).toBe(balance);
  await close();
});
