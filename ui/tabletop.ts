import { arms, paint, safe, magic, type Rules } from "../game/engine";
import { angle, extent, inner, turn, yard, type XY } from "../game/geometry";
type Pen = CanvasRenderingContext2D;
export const ink = [
  "#b20b39",
  "#00874b",
  "#d07400",
  "#0c3dcb",
  "#5f10af",
  "#ca3d00",
  "#0077a2",
];
export const emblems = ["♦", "♣", "★", "♥", "✦", "▲", "●"];
export const rim = (theme: string) =>
  ({ Sky: "#1754a5", Ocean: "#0093a2", Royal: "#832965", Midnight: "#2b197a" })[
    theme
  ] || "#1754a5";
export function outline(n: number, pad = 0): XY[] {
  const s = extent(n) + pad;
  if (n === 4)
    return [
      [-s, -s],
      [s, -s],
      [s, s],
      [-s, s],
    ];
  return Array.from({ length: n }, (_, i) => turn([0, -s], angle(n, i)));
}
function rounded(c: Pen, xy: XY[], r: number) {
  c.beginPath();
  const [a, b] = xy[0],
    [x, y] = xy.at(-1)!;
  c.moveTo((a + x) / 2, (b + y) / 2);
  xy.forEach(([x, y], i) => {
    const [tx, ty] = xy[(i + 1) % xy.length];
    c.arcTo(x, y, tx, ty, r);
  });
  c.closePath();
}
function grad(c: Pen, y: number, h: number, colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
function stamp(
  c: Pen,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  c.fillStyle = color;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "bold " + Math.round(size * 100) + 'px "Segoe UI Symbol",sans-serif';
  c.save();
  c.translate(x, y);
  c.scale(0.01, 0.01);
  c.fillText(text, 0, 0);
  c.restore();
}
function circle(
  c: Pen,
  x: number,
  y: number,
  r: number,
  fill: string | CanvasGradient,
) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}
function well(c: Pen, x: number, y: number, i: number, r: number) {
  circle(c, x, y + 0.035, r + 0.075, "#ffffffbd");
  circle(c, x, y, r + 0.05, ink[i]);
  circle(c, x, y, r, grad(c, y - r, r * 2, [ink[i], paint[i], "#ffffff88"]));
}
function tile(c: Pen, x: number, y: number, i: number, icon = "") {
  const colored = i >= 0;
  c.beginPath();
  c.roundRect(x - 0.478, y - 0.475, 0.956, 0.958, 0.116);
  c.fillStyle = colored ? ink[i] : "#a5b5d4";
  c.fill();
  c.beginPath();
  c.roundRect(x - 0.478, y - 0.486, 0.956, 0.896, 0.112);
  c.fillStyle = grad(
    c,
    y - 0.45,
    0.95,
    colored ? [paint[i], paint[i], ink[i]] : ["#fff", "#fffcf6", "#e2ebfb"],
  );
  c.fill();
  c.lineWidth = 0.024;
  c.strokeStyle = "#ffffff93";
  c.stroke();
  if (icon)
    stamp(
      c,
      icon,
      x,
      y - 0.02,
      icon === "★" ? 0.76 : 0.64,
      colored ? "#fff" : "#587bb2",
    );
}
export function cloth(r: Rules, marks: boolean) {
  const n = arms(r),
    outer = extent(n),
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2048;
  const c = canvas.getContext("2d")!,
    scale = canvas.width / (outer * 2);
  c.translate(1024, 1024);
  c.scale(scale, scale);
  rounded(c, outline(n), 0.48);
  c.fillStyle = grad(c, -outer, outer * 2, ["#d8edff", "#a7bfde", "#789fcc"]);
  c.fill();
  c.clip();
  const core = inner(n),
    R = core + 5;
  for (let i = 0; i < n; i++) {
    c.save();
    if (n === 4) {
      c.rotate((i * Math.PI) / 2);
      c.beginPath();
      c.roundRect(-7.48, -7.48, 5.94, 5.94, 0.4);
    } else {
      c.rotate(angle(n, i + 0.5));
      const edge = R + 0.54,
        half = (edge * Math.sin(Math.PI / n) - 1.6) / Math.cos(Math.PI / n);
      rounded(
        c,
        [
          [-half, -edge],
          [half, -edge],
          [0, -1.57 / Math.sin(Math.PI / n)],
        ],
        0.24,
      );
    }
    const cy = n === 4 ? -4.5 : -R + 1.2,
      cx = n === 4 ? -4.5 : 0;
    c.fillStyle = grad(c, cy - 3, 6, [paint[i], paint[i], ink[i]]);
    c.fill();
    c.lineWidth = 0.06;
    c.strokeStyle = "#ffffff99";
    c.stroke();
    c.save();
    c.clip();
    c.translate(cx, cy);
    for (let j = 0; j < 20; j++) {
      c.rotate(Math.PI / 10);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, 6);
      c.lineTo(0.89, 6);
      c.fillStyle = "#ffffff0f";
      c.fill();
    }
    c.restore();
    if (n === 4) {
      c.beginPath();
      c.roundRect(-6.77, -6.77, 4.54, 4.54, 0.96);
      c.fillStyle = ink[i];
      c.fill();
      c.beginPath();
      c.roundRect(-6.77, -6.84, 4.54, 4.5, 0.98);
      c.fillStyle = grad(c, -6.84, 4.5, ["#fffef3", "#f7faff", "#cad8ef"]);
      c.fill();
      for (let j = 0; j < 4; j++)
        well(
          c,
          cx + (j % 2 ? 1.17 : -1.17),
          cy + (j < 2 ? -1.17 : 1.17),
          i,
          0.85,
        );
    } else {
      for (let j = 0; j < 4; j++) {
        const [x, y] = yard(n, j);
        well(c, x, y, i, n === 7 ? 0.52 : 0.6);
      }
    }
    if (marks) stamp(c, emblems[i], cx, cy, n === 4 ? 0.7 : 0.43, ink[i]);
    c.restore();
  }
  for (let i = 0; i < n; i++) {
    c.save();
    c.rotate(angle(n, i));
    for (let j = 0; j < 6; j++)
      for (let x = -1; x <= 1; x++) {
        const idx =
          i * 13 + (x === 1 ? (j === 0 ? 12 : j - 1) : x === -1 ? 10 - j : 11);
        const lane = x === 0 && j > 0,
          start = x === 1 && j === 1;
        tile(
          c,
          x,
          -R + j,
          lane || start ? i : -1,
          start
            ? "▼"
            : lane
              ? j % 2
                ? "⌄"
                : ""
              : safe(r, idx)
                ? "★"
                : magic(r, idx)
                  ? idx % 13 === 3
                    ? "⛨"
                    : idx % 13 === 6
                      ? "?"
                      : "↻"
                  : "",
        );
      }
    const a = core - 0.51,
      b = a * Math.tan(Math.PI / n);
    c.beginPath();
    c.moveTo(-b, -a);
    c.lineTo(b, -a);
    c.lineTo(0, 0);
    c.closePath();
    c.fillStyle = grad(c, -a, a, [paint[i], ink[i]]);
    c.fill();
    c.strokeStyle = "#ffffffcc";
    c.lineWidth = 0.04;
    c.stroke();
    c.restore();
  }
  const dot = n === 4 ? 0.72 : core * 0.43;
  circle(c, 0, 0.07, dot + 0.11, "#22345c66");
  circle(
    c,
    0,
    0,
    dot + 0.07,
    grad(c, -dot, 2 * dot, ["#fff7b4", "#ffaf09", "#ffe98a"]),
  );
  circle(c, 0, 0, dot - 0.065, grad(c, -dot, dot * 2, ["#1373b2", "#063167"]));
  stamp(c, "★", 0, 0.018, dot * 1.42, "#ffdf57");
  return canvas;
}
