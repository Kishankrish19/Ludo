import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { paint } from "../game/engine";
import { outline, ink, rim } from "./tabletop";
import { extent, type XY } from "../game/geometry";
const gold = "#ffbc27";
function enamel(color: string, gloss = 65, specular = 0x444444) {
  return new T.MeshPhongMaterial({ color, shininess: gloss, specular });
}
function mesh(
  parent: T.Object3D,
  shape: T.BufferGeometry,
  mat: T.Material,
  y = 0,
) {
  const m = new T.Mesh(shape, mat);
  m.position.y = y;
  parent.add(m);
  return m;
}
export function lighting(scene: T.Scene) {
  scene.add(new T.HemisphereLight(0xfff9f2, 0x9cabff, 1.8));
  for (const [x, y, z, i] of [
    [-6, 12, 3, 1.96],
    [6, 6, -9, 1.86],
    [-5, 4, -9, 1.2],
    [5, 1, 5, 0.4],
  ]) {
    const lamp = new T.DirectionalLight(0xfffdf2, i);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }
}
function shape(n: number, pad: number, r = 0.53) {
  const pts = outline(n, pad),
    path = new T.Shape();
  const v = ([x, z]: XY) => new T.Vector2(x, -z);
  const a = v(pts[0]).lerp(v(pts.at(-1)!), 0.5);
  path.moveTo(a.x, a.y);
  pts.forEach((p, i) => {
    const point = v(p);
    const edge = (j: number) =>
      v(pts[(i + j + n) % n])
        .sub(point)
        .normalize()
        .multiplyScalar(r)
        .add(point);
    const q = edge(-1),
      t = edge(1);
    path.lineTo(q.x, q.y);
    path.quadraticCurveTo(point.x, point.y, t.x, t.y);
  });
  path.closePath();
  return path;
}
export function boardModel(
  n: number,
  skin: string,
  texture: HTMLCanvasElement,
) {
  const root = new T.Group();
  const layers: [number, number, number, string][] = [
    [0.16, -0.92, 0.3, "#102559"],
    [0.34, -0.74, 0.2, "#cd6b0d"],
    [0.4, -0.62, 0.085, gold],
    [0.42, -0.52, 0.32, rim(skin)],
    [0.43, -0.19, 0.08, gold],
    [0.32, -0.086, 0.067, "#fff6b5"],
    [0.11, -0.057, 0.04, "#343269"],
  ];
  for (const [pad, y, depth, color] of layers) {
    const bevel = Math.min(0.076, depth * 0.55);
    const geo = new T.ExtrudeGeometry(shape(n, pad), {
      depth,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3,
      curveSegments: 8,
    });
    geo.rotateX(-Math.PI / 2);
    mesh(root, geo, enamel(color, 64), y);
  }
  const board = new T.ShapeGeometry(shape(n, 0)),
    uv = board.attributes.uv,
    size = extent(n) * 2;
  for (let j = 0; j < uv.count; j++)
    uv.setXY(j, 0.5 + uv.getX(j) / size, 0.5 + uv.getY(j) / size);
  board.rotateX(-Math.PI / 2);
  const map = new T.CanvasTexture(texture);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  mesh(root, board, new T.MeshBasicMaterial({ map }), 0.025);
  return root;
}
function lathe(pts: XY[]) {
  return new T.LatheGeometry(
    pts.map((p) => new T.Vector2(...p)),
    36,
  );
}
export function pawnModel(index: number, pearl: boolean) {
  const root = new T.Group(),
    color = paint[index],
    shell = enamel(color, 44, 0x838383);
  const base = lathe([
    [0, 0],
    [0.39, 0],
    [0.446, 0.027],
    [0.46, 0.07],
    [0.45, 0.12],
    [0.415, 0.175],
    [0.36, 0.23],
    [0.28, 0.36],
    [0.213, 0.53],
    [0.185, 0.65],
    [0.19, 0.745],
    [0.22, 0.83],
    [0, 0.88],
  ]);
  mesh(root, base, shell);
  const cap = mesh(
    root,
    new T.SphereGeometry(0.363, 36, 24),
    pearl ? enamel("#fff9f3", 32, 0xaaaaaa) : shell,
    1.04,
  );
  cap.scale.y = 0.98;
  const band = enamel(pearl ? color : gold, 48, 0x999999);
  for (const [radius, height, width] of [
    [0.427, 0.165, 0.023],
    [0.206, 0.715, 0.034],
  ]) {
    const ring = new T.TorusGeometry(radius, width, 8, 36);
    ring.rotateX(-Math.PI / 2);
    mesh(root, ring, band, height);
  }
  mesh(
    root,
    new T.CylinderGeometry(0.444, 0.417, 0.065, 32),
    enamel(ink[index]),
    0.042,
  );
  const glint = mesh(
    root,
    new T.SphereGeometry(0.06, 12, 10),
    new T.MeshBasicMaterial({ color: "#fffdf0" }),
    1.3,
  );
  glint.scale.set(1.32, 0.38, 0.86);
  glint.position.x = -0.165;
  glint.position.z = 0.18;
  glint.rotation.z = 0.58;
  return root;
}
const dots = [
  [4],
  [0, 8],
  [0, 4, 8],
  [0, 2, 6, 8],
  [0, 2, 4, 6, 8],
  [0, 2, 3, 5, 6, 8],
];
export function dieModel(gilded = false) {
  const root = new T.Group();
  mesh(
    root,
    new RoundedBoxGeometry(1, 1, 1, 5, 0.16),
    enamel(gilded ? gold : "#fff9ed", 40, 0x858585),
  );
  const dark = enamel("#091943", 24, 0x101010);
  const pip = new T.SphereGeometry(0.087, 18, 12);
  dots.forEach((face, i) => {
    const side = new T.Group();
    if (i === 1 || i === 4)
      side.rotation.x = i === 1 ? -Math.PI / 2 : Math.PI / 2;
    else side.rotation.y = [0, 0, Math.PI / 2, -Math.PI / 2, 0, Math.PI][i];
    for (const d of face) {
      const p = mesh(side, pip, i === 0 ? enamel("#eb1534") : dark);
      p.scale.setScalar(i ? 1 : 1.46);
      p.scale.z = 0.12;
      p.position.set(
        ((d % 3) - 1) * 0.254,
        (Math.floor(d / 3) - 1) * 0.254,
        0.497,
      );
    }
    root.add(side);
  });
  return root;
}
export function shadowMap() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!,
    gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(6,10,38,.82)");
  gradient.addColorStop(0.45, "rgba(7,14,47,.45)");
  gradient.addColorStop(1, "rgba(0,0,40,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
export function dispose(root: T.Object3D) {
  const seen = new Set<unknown>();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    if (!seen.has(o.geometry)) {
      o.geometry.dispose();
      seen.add(o.geometry);
    }
    const m = o.material;
    if (!seen.has(m)) {
      m.map?.dispose();
      m.dispose();
      seen.add(m);
    }
  });
}
