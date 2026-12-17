import {
  botChoice,
  current,
  defaults,
  move,
  powers,
  roll,
  seats,
  start,
  type Rules,
} from "../game/engine";
import type { Room } from "../game/shared";
export function pick(n: number): number {
  const r = crypto.getRandomValues(new Uint32Array(1))[0];
  return r >= 4294967296 - (4294967296 % n) ? pick(n) : r % n;
}
export function practice(
  rules: Rules = defaults(),
  computer = true,
  color = 0,
  names: string[] = [],
  avatar = 0,
): Room {
  const list = (
    rules.count === 2 ? [color, (color + 2) % 4] : seats(rules.count)
  ).map((c, i) => ({
    color: c,
    id: "local" + i,
    avatar: i === 0 ? avatar : (i + (avatar <= 6 ? avatar : 0)) % 7,
    rating: 1000,
    bot: computer && i > 0,
    name:
      names[i]?.trim() ||
      (computer
        ? ["You", "Nova", "Milo", "Pip", "Luna", "Rio", "Finn"][i]
        : "Player " + (i + 1)),
  }));
  const game = start(
    "local" + Date.now(),
    "LOCAL",
    rules,
    list,
    pick(list.length),
    Date.now(),
  );
  return {
    code: "LOCAL",
    name: computer ? "Computer" : "Pass & play",
    host: "local0",
    seats: list,
    rules,
    public: false,
    locked: false,
    created: game.start,
    chat: [],
    game,
    votes: [],
    version: 0,
    spectators: [],
  };
}
export function localStep(
  room: Room,
  action: string,
  token?: number,
  option?: number,
) {
  const next = structuredClone(room),
    g = next.game!,
    p = current(g),
    now = Date.now();
  if (action === "tick") {
    if (
      g.phase === "done" ||
      (now < g.deadline && (!p.bot || now < g.unlock + 600))
    )
      return room;
    if (g.phase === "roll") roll(g, pick(6) + 1, now);
    else
      move(
        g,
        botChoice(g, p.bot ? g.rules.level : "Easy", pick(g.legal.length)),
        now,
        pick(powers.length),
      );
  } else if (!p.bot && now >= g.unlock && now < g.deadline) {
    if (action === "game:roll-dice" && g.phase === "roll")
      roll(g, pick(6) + 1, now);
    if (action === "game:select-token" && g.legal.includes(token!))
      move(g, token!, now, pick(powers.length), option);
    if (action === "game:use-power-up" && p.reroll && g.phase === "move")
      roll(g, pick(6) + 1, now, true);
  }
  return next;
}
