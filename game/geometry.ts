import { arms, cell, circuit, goal, type Rules } from "./engine";
export type XY = [number, number];
export const turn = ([x, y]: XY, a: number): XY => [
  x * Math.cos(a) - y * Math.sin(a),
  x * Math.sin(a) + y * Math.cos(a),
];
export const angle = (n: number, k: number) =>
  (k * 2 * Math.PI) / n - Math.PI / 2;
// The two innermost cells of adjacent spokes stay one tile apart.
export const inner = (n: number) =>
  n === 4 ? 2 : (Math.cos(Math.PI / n) + 0.6) / Math.sin(Math.PI / n);
export const extent = (n: number) =>
  n === 4 ? 7.56 : (inner(n) + 5.65) / Math.cos(Math.PI / n);
export function yard(n: number, i: number): XY {
  if (n === 4)
    return [
      (i % 2 ? 1 : -1) * 1.39,
      -(Math.SQRT2 * 4.5) + (i < 2 ? -1.25 : 1.25),
    ];
  return [
    (i % 2 ? 1 : -1) * (n === 7 ? 0.67 : 0.78),
    -(inner(n) + 5) + (i < 2 ? 0.34 : 1.92),
  ];
}
export function route(n: number, c: number): XY {
  const k = Math.floor(c / 13),
    step = c % 13,
    r = inner(n) + 5;
  if (step < 5) return turn([1, 1 - r + step], angle(n, k));
  return turn(
    step <= 10 ? [-1, 5 - r - (step - 5)] : [step - 11, -r],
    angle(n, k + 1),
  );
}
export function locate(r: Rules, color: number, v: number, i = 0): XY {
  const n = arms(r);
  if (v < 0) {
    if (n === 4)
      return turn(
        [-4.5 + (i % 2 ? 1.17 : -1.17), -4.5 + (i < 2 ? -1.17 : 1.17)],
        (color * Math.PI) / 2,
      );
    return turn(yard(n, i), angle(n, color + 0.5));
  }
  if (v < circuit(r) - 1) return route(n, cell(color, v, r));
  return turn([0, -inner(n) + 1 - (goal(r) - v)], angle(n, color));
}
