import { test, expect } from "vitest";
import {
  start,
  roll,
  move,
  defaults,
  seats,
  track,
  point,
  current,
  botChoice,
  legalMoves,
  surrender,
  done,
  type Mode,
} from "../game/engine";
function setup(n = 2, mode: Mode = "Classic") {
  const r = defaults(mode, n);
  return start(
    "game",
    "code",
    r,
    seats(r.count).map((color) => ({
      color,
      id: "" + color,
      name: "" + color,
      rating: 1000,
      avatar: 0,
    })),
    0,
    0,
  );
}
test("52 unique positions and matching home routes", () => {
  expect(new Set(track.map(String)).size).toBe(52);
  for (let c = 0; c < 4; c++) {
    expect(point(c, 0)).toEqual(track[13 * c]);
    for (let x = 51; x <= 56; x++)
      expect(track).not.toContainEqual(point(c, x));
  }
});
for (let d = 1; d <= 6; d++)
  test("die " + d, () => {
    const g = setup();
    expect(legalMoves(g, d)).toHaveLength(d === 6 ? 4 : 0);
    current(g).pieces[0] = 12;
    roll(g, d, 0);
    move(g, 0, g.unlock);
    expect(g.players[0].pieces[0]).toBe(12 + d);
    expect(g.current).toBe(d === 6 ? 0 : 1);
  });
test("invalid inputs, automatic pass, turn locks", () => {
  const g = setup();
  for (const d of [0, 7, 1.5]) expect(() => roll(g, d, 0)).toThrow();
  roll(g, 3, 1);
  expect(g.current).toBe(1);
  expect(() => roll(g, 6, 2)).toThrow();
  roll(g, 6, g.unlock);
  expect(() => roll(g, 2, g.unlock)).toThrow();
  expect(() => move(g, 4, g.unlock)).toThrow();
  move(g, 2, g.unlock);
  expect(current(g).pieces[2]).toBe(0);
  expect(() => move(g, 2, g.unlock)).toThrow();
});
test("third six forfeits last roll only", () => {
  const g = setup();
  for (let i = 0; i < 2; i++) {
    roll(g, 6, g.unlock);
    move(g, 0, g.unlock);
  }
  roll(g, 6, g.unlock);
  expect(g.current).toBe(1);
  expect(g.players[0].pieces[0]).toBe(6);
});
test("custom release, home lane and exact finish", () => {
  const g = setup();
  g.rules.release = "One or six";
  expect(legalMoves(g, 1)).toHaveLength(4);
  current(g).pieces = [50, 55, 56, 56];
  roll(g, 2, 0);
  expect(g.legal).toEqual([0]);
  move(g, 0, g.unlock);
  expect(g.players[0].pieces[0]).toBe(52);
  g.rules.exact = false;
  g.current = 0;
  roll(g, 4, g.unlock);
  move(g, 1, g.unlock);
  expect(g.current).toBe(0);
  expect(done(current(g))).toBe(3);
});
for (const [target, block, captured] of [
  [8, 0, 0],
  [13, 0, 0],
  [7, 0, 2],
  [7, 1, 0],
])
  test("occupancy " + target + " blockade " + block, () => {
    const g = setup();
    g.rules.block = !!block;
    g.players[0].pieces[0] = target - 1;
    g.players[1].pieces = [26 + target, 26 + target, -1, -1];
    if (block) expect(legalMoves(g, 2)).toEqual([]);
    roll(g, 1, 0);
    if (!block) move(g, 0, g.unlock);
    expect(g.players[0].captures).toBe(captured);
    expect(g.current).toBe(captured ? 0 : 1);
  });
test("teammates share squares and need both finishes", () => {
  const g = setup(4, "Team");
  g.players[0].pieces = [1, 56, 56, 56];
  g.players[2].pieces = [28, 56, 56, 56];
  roll(g, 1, 0);
  move(g, 0, g.unlock);
  expect(g.players[2].pieces[0]).toBe(28);
  for (const c of [0, 2]) {
    g.current = c;
    current(g).pieces[0] = 55;
    roll(g, 1, g.unlock);
    move(g, 0, g.unlock);
  }
  expect(g.phase).toBe("done");
  expect(g.order.slice(0, 2)).toEqual(["0", "2"]);
});
test("shield prevents one capture and reroll is spent", () => {
  const g = setup(2, "Chaos");
  g.players[0].pieces[0] = 2;
  g.players[1].pieces[0] = 28;
  roll(g, 1, 0);
  move(g, 0, g.unlock);
  expect(g.players[0].shield).toEqual([0]);
  roll(g, 1, g.unlock);
  move(g, 0, g.unlock);
  expect(g.players[0].pieces[0]).toBe(3);
  expect(g.players[0].shield).toEqual([]);
  current(g).pieces[0] = 9;
  roll(g, 1, g.unlock);
  move(g, 0, g.unlock);
  g.current = 0;
  roll(g, 1, g.unlock);
  roll(g, 2, g.unlock, true);
  expect(g.die).toBe(2);
  expect(() => roll(g, 2, g.unlock, true)).toThrow();
});
test("surrender skips inactive seats", () => {
  const g = setup(3);
  surrender(g, "0", 0);
  expect(g.current).toBe(1);
  surrender(g, "1", 0);
  expect(g.order[0]).toBe("2");
});
for (const n of [2, 3, 4])
  for (const mode of ["Classic", "Ranked", "Quick", "Chaos", "Team"] as const)
    test("full " + mode + " " + n, () => {
      const g = setup(n, mode);
      let seed = 83;
      for (let k = 0; k < 5000 && g.phase !== "done"; k++) {
        expect(g.order).not.toContain(current(g).id);
        seed = (seed * 16807) % 2147483647;
        if (g.phase === "roll") roll(g, (seed % 6) + 1, g.unlock);
        else
          move(
            g,
            botChoice(
              g,
              ["Easy", "Medium", "Hard"][k % 3] as "Easy",
              seed % g.legal.length,
            ),
            g.unlock,
          );
      }
      expect(g.phase).toBe("done");
      expect(new Set(g.order).size).toBe(g.players.length);
      expect(done(g.players.find((p) => p.id === g.order[0])!)).toBe(
        g.rules.tokens,
      );
    });
