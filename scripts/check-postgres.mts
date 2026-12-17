import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { open, save, serial, get, close } from "../server/store";
import { guest } from "../server/auth";
import { start, defaults, roll, move } from "../game/engine";
import { seat, room, commit, begin } from "../server/matches";
import { settle } from "../server/rewards";
import { partyAction } from "../server/party";
if (
  !process.env.DATABASE_URL?.includes("@127.0.0.1:39467/postgres") ||
  process.env.REDIS_URL
)
  throw Error("Use only the disposable local cluster");
const pg = new PrismaClient();
const now = Date.now(),
  users = Array.from({ length: 7 }, guest),
  ids = users.map((u) => u.id);
const id = randomUUID();
try {
  await open();
  await serial(() => {
    users[0].friends.push(users[1].id);
    users[1].friends.push(users[0].id);
    for (const u of users) save("Account", u.id, u);
    partyAction(users[0], { op: "invite", target: ids[1] });
    partyAction(get("Account", ids[1])!, { op: "accept", target: ids[0] });
    const rules = defaults("Classic", 7);
    const r = room(users[0], rules, "Database Test");
    r.seats = users.map((u, i) => ({ ...seat(u, i), ready: true }));
    begin(r, now);
    commit(r, new Set(), true);
    const g = start(id, r.code, defaults("Ranked", 7), r.seats, 0, now - 65000);
    g.version = 13;
    g.players[0].pieces = [94, 95, 95, 95];
    g.rules.all = false;
    roll(g, 1, now - 1000);
    move(g, 0, now);
    settle(g);
    save("Tournament", id, {
      id,
      ids,
      ready: ids,
      time: now,
      host: ids[0],
      visibility: "Public",
      size: 7,
      format: "Qualification",
      points: {},
      rounds: [[{ ids, code: r.code }]],
      name: "Cup",
    });
  });
  const rows = await pg.$queryRaw<
    { balance: number; rating: number }[]
  >`SELECT w.balance,p.rating FROM "Wallet" w JOIN "PlayerProfile" p ON p.account=w.account WHERE w.account=${ids[0]}`;
  assert(
    rows[0].rating > 1000 && rows[0].balance === get("Account", ids[0])!.coins,
  );
  const seats =
    (await pg.$queryRaw`SELECT * FROM "MatchSeat" WHERE match_id=${id}`) as unknown[];
  assert.equal(seats.length, 7);
  const rounds =
    (await pg.$queryRaw`SELECT * FROM "TournamentRound" WHERE tournament=${id}`) as unknown[];
  assert.equal(rounds.length, 1);
  const persisted = await pg.match.findUnique({ where: { id } });
  assert(persisted);
  const tx =
    (await pg.$queryRaw`SELECT * FROM "Transfer" WHERE value->>'owner'=${ids[0]}`) as unknown[];
  assert.equal(tx.length, 1);
  await assert.rejects(serial(() => save("Match", id, persisted.value as any)));
  const prior = get("Account", ids[0])!;
  await assert.rejects(
    serial(() => save("Account", prior.id, { ...prior, coins: -1 })),
  );
  assert.equal(get("Account", prior.id)!.coins, prior.coins);
  console.log(
    "PostgreSQL verification passed: party, seven seats, tournament, result, rank, wallet, ledger and rollback",
  );
} finally {
  await close();
  await pg.$disconnect();
}
