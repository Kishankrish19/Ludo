export const colors = [
  "Red",
  "Green",
  "Yellow",
  "Blue",
  "Violet",
  "Orange",
  "Aqua",
];
export const paint = [
  "#fb2746",
  "#15c663",
  "#ffc417",
  "#2374ff",
  "#9941ff",
  "#ff750e",
  "#05c5d8",
];
export const avatars = [
  "🦊",
  "🐼",
  "🐯",
  "🐸",
  "🐨",
  "🦁",
  "🐵",
  "🐳",
  "🐲",
  "🐧",
  "🦉",
  "🦄",
  "🤖",
];
export type Mode =
  "Classic" | "Quick" | "Ranked" | "Team" | "Chaos" | "Custom" | "Tournament";
export type Level = "Easy" | "Medium" | "Hard";
export type Rules = {
  mode: Mode;
  count: number;
  tokens: number;
  turn: number;
  roll: number;
  select: number;
  release: "Six" | "One or six" | "Any";
  six: boolean;
  capture: boolean;
  home: boolean;
  triple: boolean;
  exact: boolean;
  stars: boolean;
  block: boolean;
  auto: boolean;
  bots: boolean;
  level: Level;
  spectate: boolean;
  voice: boolean;
  chat: boolean;
  grace: number;
  all: boolean;
  theme: string;
  powers: boolean;
};
export function defaults(mode: Mode = "Classic", count = 2): Rules {
  const fast = mode === "Quick";
  return {
    mode,
    count: mode === "Team" ? 4 : count,
    tokens: fast ? 2 : 4,
    turn: fast ? 15 : 40,
    roll: fast ? 8 : 20,
    select: fast ? 7 : 20,
    release: "Six",
    six: true,
    capture: true,
    home: true,
    triple: true,
    exact: true,
    stars: true,
    block: false,
    auto: true,
    bots: true,
    level: "Medium",
    spectate: true,
    voice: false,
    chat: true,
    grace: 60,
    all: mode === "Ranked",
    theme: "Sky",
    powers: mode === "Chaos",
  };
}
export type Seat = {
  id: string;
  name: string;
  color: number;
  avatar: number;
  rating: number;
  bot?: boolean;
  ready?: boolean;
  away?: number;
};
export const powers = [
  "Double",
  "Teleport",
  "Freeze",
  "Swap",
  "Reverse",
  "Protection",
  "Bonus",
] as const;
export type Ability = (typeof powers)[number];
export type PowerMove = {
  token: number;
  to: number;
  target?: number;
  other?: number;
};
export type Player = Seat & {
  ability?: Ability;
  frozen?: number;
  protection?: number;
  pieces: number[];
  captures: number;
  sixes: number;
  goal?: number;
  shield: number[];
  reroll: boolean;
  out?: boolean;
};
export type Game = {
  id: string;
  code: string;
  rules: Rules;
  players: Player[];
  current: number;
  phase: "roll" | "move" | "done";
  turn: number;
  version: number;
  die: number;
  consecutive: number;
  legal: number[];
  options?: PowerMove[];
  order: string[];
  start: number;
  end: number;
  deadline: number;
  turnEnd: number;
  unlock: number;
  note: string;
  last?: {
    player: number;
    token: number;
    from: number;
    to: number;
    captured: number;
    shield: boolean;
  };
  rolledBy?: number;
};
export function rotate([x, y]: number[], n: number): number[] {
  return n ? rotate([14 - y, x], n - 1) : [x, y];
}
const quadrant = [
  [1, 6],
  [2, 6],
  [3, 6],
  [4, 6],
  [5, 6],
  [6, 5],
  [6, 4],
  [6, 3],
  [6, 2],
  [6, 1],
  [6, 0],
  [7, 0],
  [8, 0],
];
export const track = colors
  .slice(0, 4)
  .flatMap((_, i) => quadrant.map((p) => rotate(p, i)));
export const arms = (r: Rules) => Math.max(4, r.count);
export const circuit = (r: Rules) => 13 * arms(r);
export const goal = (r: Rules) => circuit(r) + 4;
export const cell = (color: number, pos: number, r?: Rules) =>
  (color * 13 + pos) % (r ? circuit(r) : 52);
export function point(color: number, pos: number, i = 0) {
  if (pos === -1)
    return rotate(
      [1.42 + (i % 2) * 2.16, 1.42 + Math.floor(i / 2) * 2.16],
      color,
    );
  if (pos >= 51) return rotate([pos - 50, 7], color);
  return track[cell(color, pos)];
}
export const safe = (rules: Rules, c: number) =>
  c % 13 === 0 || (rules.stars && c % 13 === 8);
export const magic = (r: Rules, c: number) =>
  r.mode === "Chaos" && r.powers && [3, 6, 10].includes(c % 13);
export const seats = (n: number) =>
  n === 2 ? [0, 2] : Array.from({ length: n }, (_, i) => i);
export const ally = (g: Game, a: Player, b: Player) =>
  a === b || (g.rules.mode === "Team" && a.color % 2 === b.color % 2);
export const done = (p: Player) =>
  p.pieces.filter((x) => x === (p.goal ?? 56)).length;
export const active = (g: Game) =>
  g.players.filter((p) => !p.out && !g.order.includes(p.id));
export const score = (p: Player) => p.pieces.reduce((a, b) => a + b + 1, 0);
export const current = (g: Game) => g.players[g.current];
export const landing = (v: number, d: number, r?: Rules) =>
  v < 0 ? 0 : Math.min(v + d, r ? goal(r) : 56);
export function start(
  id: string,
  code: string,
  rules: Rules,
  list: Seat[],
  index: number,
  now: number,
): Game {
  if (
    !Number.isInteger(rules.count) ||
    rules.count < 2 ||
    rules.count > 7 ||
    (rules.mode === "Team" && rules.count !== 4) ||
    list.length !== rules.count ||
    new Set(list.map((p) => p.color)).size !== list.length ||
    !list[index] ||
    new Set(list.map((p) => p.id)).size !== list.length ||
    list.some(
      (p) =>
        !Number.isInteger(p.color) || p.color < 0 || p.color >= arms(rules),
    ) ||
    (list.length === 2 && Math.abs(list[0].color - list[1].color) !== 2)
  )
    throw Error("Invalid seats");
  const players = [...list]
    .sort((a, b) => a.color - b.color)
    .map((p) => ({
      ...p,
      goal: goal(rules),
      pieces: Array<number>(rules.tokens).fill(-1),
      captures: 0,
      sixes: 0,
      shield: [] as number[],
      reroll: false,
    }));
  return {
    id,
    code,
    rules,
    players,
    current: index,
    phase: "roll",
    turn: 1,
    version: 0,
    die: 0,
    consecutive: 0,
    legal: [],
    order: [],
    start: now,
    end: 0,
    deadline: now + Math.min(rules.roll, rules.turn) * 1000,
    turnEnd: now + rules.turn * 1000,
    unlock: now,
    note: "Roll to begin",
  };
}
function enemies(g: Game, p: Player, c: number) {
  return g.players
    .filter((q) => !q.out && !ally(g, p, q))
    .flatMap((q) =>
      q.pieces.flatMap((v, i) =>
        v >= 0 && v <= circuit(g.rules) - 2 && cell(q.color, v, g.rules) === c
          ? [{ q, i }]
          : [],
      ),
    );
}
export function legalMoves(g: Game, d: number) {
  const p = current(g),
    r = g.rules;
  return p.pieces.flatMap((v, i) => {
    if (i === p.frozen) return [];
    if (v < 0)
      return d === 6 ||
        r.release === "Any" ||
        (d === 1 && r.release === "One or six")
        ? [i]
        : [];
    if (v === goal(g.rules) || (r.exact && v + d > goal(g.rules))) return [];
    if (r.block)
      for (let x = v + 1; x <= Math.min(v + d, circuit(g.rules) - 2); x++) {
        const c = cell(p.color, x, g.rules);
        if (!safe(r, c)) {
          const others = enemies(g, p, c);
          if (new Set(others.map((a) => a.q)).size < others.length) return [];
        }
      }
    return [i];
  });
}
function finish(g: Game, now: number) {
  const remaining = active(g).sort((a, b) => score(b) - score(a));
  const quit = g.players.filter((p) => p.out).reverse();
  g.order.push(...remaining.map((p) => p.id), ...quit.map((p) => p.id));
  if (g.rules.mode === "Team") {
    const winners = g.players.filter(
      (p) => !p.out && done(p) === g.rules.tokens,
    );
    const side = g.players.find((p) => p.out)
      ? 1 - (g.players.find((p) => p.out)!.color % 2)
      : winners.find((p) => winners.some((q) => q !== p && ally(g, p, q)))!
          .color % 2;
    const sideOf = (id: string) =>
      g.players.find((p) => p.id === id)!.color % 2;
    g.order.sort(
      (a, b) => Number(sideOf(a) !== side) - Number(sideOf(b) !== side),
    );
  }
  g.phase = "done";
  g.end = now;
  g.deadline = 0;
  g.legal = [];
  g.note = "Match complete";
}
function advance(g: Game, now: number, extra: boolean, delay: number) {
  const actor = current(g);
  delete actor.frozen;
  delete actor.protection;
  delete g.options;
  if (!extra) {
    do {
      g.current = (g.current + 1) % g.players.length;
    } while (current(g).out || g.order.includes(current(g).id));
    g.consecutive = 0;
  }
  g.turn++;
  g.phase = "roll";
  g.legal = [];
  g.unlock = now + delay;
  g.turnEnd = g.unlock + 1000 * g.rules.turn;
  g.deadline = Math.min(g.turnEnd, g.unlock + g.rules.roll * 1000);
}
function check(g: Game, phase: Game["phase"], now: number) {
  if (g.phase !== phase || now < g.unlock)
    throw Error("Wait for the next action");
}
export function roll(g: Game, d: number, now: number, reroll = false) {
  check(g, reroll ? "move" : "roll", now);
  if (!Number.isInteger(d) || d < 1 || d > 6) throw Error("Invalid die");
  const p = current(g),
    r = g.rules;
  if (reroll) {
    if (!p.reroll || !r.powers || r.mode !== "Chaos") throw Error("No reroll");
    p.reroll = false;
  }
  g.version++;
  delete g.last;
  g.rolledBy = p.color;
  g.die = d;
  if (d === 6) p.sixes++;
  g.consecutive = d === 6 ? g.consecutive + 1 : 0;
  const lost = r.triple && g.consecutive >= 3;
  g.legal = lost ? [] : legalMoves(g, d);
  g.options = !lost && p.ability && g.legal.length ? abilityOptions(g) : [];
  if (!g.legal.length) {
    g.note = lost
      ? "Third six forfeited"
      : p.name + " rolled " + d + " · No moves";
    advance(g, now, !lost && d === 6 && r.six, r.mode === "Quick" ? 760 : 1100);
  } else {
    g.note = p.name + " rolled " + d;
    g.phase = "move";
    g.unlock = now + (r.mode === "Quick" ? 400 : 620);
    g.deadline = Math.max(
      g.unlock,
      Math.min(g.turnEnd, g.unlock + r.select * 1000),
    );
    if (r.auto && g.legal.length === 1 && !g.options?.length && !p.reroll)
      g.deadline = Math.min(g.deadline, g.unlock + 400);
  }
}
// Only these positions and targets are offered by the authority. Power moves
// consume the die, never jump an opposing blockade, and cannot chain prizes.
function abilityOptions(g: Game) {
  const p = current(g),
    r = g.rules,
    limit = circuit(r) - 2;
  const options: PowerMove[] = [];
  if (!p.ability || r.mode !== "Chaos" || !r.powers) return options;
  for (const i of g.legal) {
    const v = p.pieces[i],
      to = landing(v, g.die, r);
    if (p.ability === "Protection" || p.ability === "Bonus") {
      if (p.ability === "Bonus" || to < limit) options.push({ token: i, to });
      continue;
    }
    if (v < 0 || v > limit) continue;
    if (p.ability === "Double") {
      if (legalMoves(g, 2 * g.die).includes(i) && v + 2 * g.die <= goal(r))
        options.push({ token: i, to: v + 2 * g.die });
    } else if (p.ability === "Teleport") {
      for (let step = 1; step <= 13 && v + step <= limit; step++)
        if (safe(r, cell(p.color, v + step, r))) {
          if (legalMoves(g, step).includes(i))
            options.push({ token: i, to: v + step });
          break;
        }
    } else if (p.ability === "Reverse") {
      if (v < g.die) continue;
      let pass = true;
      for (let x = v - 1; x >= v - g.die; x--) {
        const c = cell(p.color, x, r),
          hits = enemies(g, p, c);
        if (
          r.block &&
          !safe(r, c) &&
          new Set(hits.map((h) => h.q)).size < hits.length
        )
          pass = false;
      }
      if (pass) options.push({ token: i, to: v - g.die });
    } else {
      for (const q of active(g)) {
        if (ally(g, p, q)) continue;
        q.pieces.forEach((x, j) => {
          if (
            x < 0 ||
            x > limit ||
            q.shield.includes(j) ||
            q.protection === j ||
            safe(r, cell(q.color, x, r))
          )
            return;
          const step =
            (cell(q.color, x, r) - cell(p.color, v, r) + circuit(r)) %
            circuit(r);
          if (step < 1 || step > 6 || v + step > limit) return;
          if (
            p.ability === "Freeze" &&
            q.frozen === undefined &&
            to !== v + step
          )
            options.push({ token: i, to, target: q.color, other: j });
          if (
            p.ability === "Swap" &&
            x >= step &&
            !safe(r, cell(p.color, v, r)) &&
            legalMoves(g, step).includes(i) &&
            [x, v].every(
              (_, idx) =>
                g.players
                  .filter((t) => !t.out)
                  .reduce(
                    (acc, t) =>
                      acc +
                      t.pieces.filter(
                        (y) =>
                          y >= 0 &&
                          y <= limit &&
                          cell(t.color, y, r) ===
                            cell(p.color, idx ? v : v + step, r),
                      ).length,
                    0,
                  ) === 1,
            )
          )
            options.push({ token: i, to: v + step, target: q.color, other: j });
        });
      }
    }
  }
  return options;
}
export function move(
  g: Game,
  i: number,
  now: number,
  draw = 0,
  option?: number,
) {
  check(g, "move", now);
  if (!g.legal.includes(i)) throw Error("Choose a highlighted token");
  const p = current(g),
    r = g.rules,
    choice = option === undefined ? undefined : g.options?.[option];
  if (
    option !== undefined &&
    (!choice ||
      choice.token !== i ||
      !p.ability ||
      r.mode !== "Chaos" ||
      !r.powers)
  )
    throw Error("Power unavailable");
  const use = choice ? p.ability : undefined;
  const from = p.pieces[i],
    to = choice ? choice.to : landing(from, g.die, r),
    c = cell(p.color, to, g.rules);
  if (choice) {
    const rival = g.players.find((q) => q.color === choice.target);
    if (use === "Swap" && rival) rival.pieces[choice.other!] -= to - from;
    if (use === "Freeze" && rival) rival.frozen = choice.other;
    delete p.ability;
  }
  g.version++;
  p.pieces[i] = to;
  let captured = 0,
    shield = false;
  if (to <= circuit(g.rules) - 2 && !safe(r, c)) {
    for (const { q, i: j } of enemies(g, p, c)) {
      if (q.protection === j) {
        shield = true;
        continue;
      }
      if (q.shield.includes(j)) {
        q.shield = q.shield.filter((k) => k !== j);
        shield = true;
      } else {
        q.pieces[j] = -1;
        if (q.frozen === j) delete q.frozen;
        captured++;
      }
    }
  }
  p.captures += captured;
  let power = use ? use + " used" : "";
  if (to <= circuit(g.rules) - 2 && magic(r, c) && !use) {
    if (c % 13 === 3) {
      if (!p.shield.includes(i)) p.shield.push(i);
      power = "Shield gained";
    } else if (c % 13 === 6) {
      p.ability ??= powers[draw % powers.length];
      power = p.ability + " ready";
    } else {
      p.reroll = true;
      power = "Reroll gained";
    }
  }
  g.last = { player: p.color, token: i, from, to, captured, shield };
  const finished = done(p) === r.tokens;
  if (finished) g.order.push(p.id);
  if (
    r.mode === "Team"
      ? g.players.some(
          (q) => q !== p && ally(g, p, q) && done(q) === r.tokens,
        ) && finished
      : finished && (!r.all || active(g).length <= 1)
  ) {
    finish(g, now);
    return;
  }
  const extra =
    !finished &&
    (use === "Bonus" ||
      (g.die === 6 && r.six) ||
      (captured > 0 && r.capture) ||
      (to === goal(g.rules) && r.home));
  g.note =
    (power ||
      (shield
        ? "Shield saved a token"
        : captured
          ? "Captured " + captured
          : to === goal(g.rules)
            ? "Home!"
            : from === -1
              ? "On the board"
              : p.name + " moved")) + (extra ? " · Roll again" : "");
  advance(
    g,
    now,
    extra,
    (r.mode === "Quick" ? 70 : 106) * Math.max(Math.abs(to - from), 2) + 130,
  );
  if (use === "Protection") p.protection = i;
}
export function surrender(g: Game, id: string, now: number) {
  const p = active(g).find((x) => x.id === id);
  if (!p || g.phase === "done") throw Error("No active player");
  p.out = true;
  if (g.phase === "move" && current(g) !== p) {
    g.legal = legalMoves(g, g.die);
    g.options = abilityOptions(g);
  }
  g.version++;
  g.note = p.name + " surrendered";
  delete g.last;
  if (g.rules.mode === "Team" || active(g).length <= 1) finish(g, now);
  else if (current(g) === p) advance(g, now, false, 0);
}
export function botChoice(g: Game, level: Level, randomIndex: number) {
  const p = current(g);
  if (level === "Easy") return g.legal[randomIndex];
  function danger(v: number) {
    if (
      v < 0 ||
      v > circuit(g.rules) - 2 ||
      safe(g.rules, cell(p.color, v, g.rules))
    )
      return 0;
    return g.players
      .filter((q) => !q.out && !ally(g, p, q))
      .reduce(
        (a, q) =>
          a +
          q.pieces.reduce((b, x) => {
            const dist =
              (cell(p.color, v, g.rules) -
                cell(q.color, x, g.rules) +
                circuit(g.rules)) %
              circuit(g.rules);
            return (
              b +
              (x >= 0 &&
              dist > 0 &&
              dist <= 6 &&
              x + dist <= circuit(g.rules) - 2
                ? 1 / 6
                : 0)
            );
          }, 0),
        0,
      );
  }
  function value(i: number) {
    const x = p.pieces[i],
      v = landing(x, g.die, g.rules),
      c = cell(p.color, v, g.rules);
    const bonus =
      v === goal(g.rules)
        ? 80
        : v > circuit(g.rules) - 2
          ? 12
          : safe(g.rules, c)
            ? 16
            : enemies(g, p, c).filter(({ q, i }) => !q.shield.includes(i))
                .length * 45;
    return (
      bonus +
      (x < 0 ? 10 : 0) +
      (level === "Hard"
        ? v * 0.22 +
          danger(x) * (x + 20) -
          danger(v) * (v + 35) +
          (v <= circuit(g.rules) - 2 && magic(g.rules, c) ? 10 : 0)
        : 0)
    );
  }
  return [...g.legal].sort((a, b) => value(b) - value(a))[0];
}
