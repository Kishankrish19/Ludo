import { test, expect } from "vitest";
import {
  start,
  defaults,
  roll,
  move,
  done,
  current,
  botChoice,
  cell,
  circuit,
  goal,
} from "../game/engine";
import { locate, route } from "../game/geometry";
for (const n of [4, 5, 6, 7]) {
  const r = { ...defaults("Ranked", n), all: true };
  const match = () =>
    start(
      "test",
      "room",
      r,
      Array.from({ length: n }, (_, color) => ({
        id: "" + color,
        name: "test" + color,
        rating: 1000,
        color,
        avatar: 0,
      })),
      0,
      0,
    );
  test(n + " seats · distinct shared cells and private lanes", () => {
    const coords: string[] = [];
    const key = (v: number[]) => v.map((x) => Math.round(x * 100)).join();
    for (let c = 0; c < circuit(r); c++) coords.push(key(route(n, c)));
    for (let i = 0; i < n; i++) {
      for (let v = 0; v < circuit(r) - 1; v++)
        expect(key(locate(r, i, v))).toBe(coords[cell(i, v, r)]);
      for (let v = circuit(r) - 1; v <= goal(r); v++)
        coords.push(key(locate(r, i, v)));
      for (let j = 0; j < 4; j++) coords.push(key(locate(r, i, -1, j)));
    }
    expect(new Set(coords).size).toBe(coords.length);
  });
  test(n + " seats · across-boundary capture, overshoot and last place", () => {
    const g = match();
    g.current = n - 1;
    current(g).pieces[0] = 14;
    g.players[0].pieces[0] = 2;
    roll(g, 1, 0);
    move(g, 0, g.unlock);
    expect(g.players[0].pieces[0]).toBe(-1);
    current(g).pieces = [goal(r) - 1, goal(r), goal(r), goal(r)];
    roll(g, 2, g.unlock);
    expect(g.current).toBe(0);
    let seed = 212;
    for (let t = 0; t < 15000 && g.phase !== "done"; t++) {
      seed = (seed * 16807) % 2147483647;
      if (g.phase === "roll") roll(g, (seed % 6) + 1, g.unlock);
      else move(g, botChoice(g, "Hard", 0), g.unlock);
    }
    expect(g.phase).toBe("done");
    expect(new Set(g.order).size).toBe(n);
    expect(g.players.filter((p) => done(p) === 4).length).toBe(n - 1);
  });
}
