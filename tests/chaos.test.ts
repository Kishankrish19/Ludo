import { test, expect } from "vitest";
import {
  start,
  defaults,
  powers,
  roll,
  move,
  current,
  legalMoves,
} from "../game/engine";
const setup = () =>
  start(
    "test",
    "room",
    defaults("Chaos"),
    [0, 2].map((color) => ({
      id: "" + color,
      color,
      name: "" + color,
      rating: 1000,
      avatar: 0,
    })),
    0,
    0,
  );
for (const [i, power] of powers.entries())
  test("Chaos · " + power, () => {
    const g = setup(),
      [a, b] = g.players;
    a.pieces[0] = 5;
    roll(g, 1, 0);
    move(g, 0, g.unlock, i);
    expect(a.ability).toBe(power);
    g.current = 0;
    b.pieces[0] = 35;
    roll(g, 1, g.unlock);
    expect(g.options?.length).toBeGreaterThan(0);
    expect(() => move(g, 0, g.unlock, 0, 125)).toThrow();
    move(g, 0, g.unlock, 0, 0);
    expect(a.ability).toBeUndefined();
    if (power === "Double" || power === "Teleport") expect(a.pieces[0]).toBe(8);
    if (power === "Freeze") expect(legalMoves(g, 2)).not.toContain(0);
    if (power === "Swap") expect([a.pieces[0], b.pieces[0]]).toEqual([9, 32]);
    if (power === "Reverse") expect(a.pieces[0]).toBe(5);
    if (power === "Protection") expect(a.protection).toBe(0);
    if (power === "Bonus") expect(current(g)).toBe(a);
  });
test("no power through a blockade and no injection in standard modes", () => {
  const g = setup(),
    [a, b] = g.players;
  g.rules.block = true;
  a.ability = "Double";
  a.pieces[0] = 2;
  b.pieces = [31, 31, -1, -1];
  roll(g, 2, 0);
  expect(g.options).toHaveLength(0);
  expect(() => move(g, 0, g.unlock, 0, 0)).toThrow();
  g.rules.mode = "Classic";
  expect(() => move(g, 0, g.unlock, 0, 0)).toThrow();
});
