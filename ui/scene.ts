import * as T from "three";
import {
  boardModel,
  dieModel,
  pawnModel,
  lighting,
  dispose,
  shadowMap,
} from "./models";
import { arms, paint, type Rules } from "../game/engine";
import { extent } from "../game/geometry";
export type PawnState = {
  key: string;
  color: number;
  x: number;
  y: number;
  height: number;
  size: number;
};
export type View = "table" | "top" | "lobby";
export function framing(n: number, view: View) {
  const hero = view === "lobby";
  const pitch = hero ? 0.795 : view === "top" ? 0.07 : 0.41;
  const yaw = hero ? 0.32 : 0;
  const span = hero
    ? n === 4
      ? 21.4
      : 2 * extent(n) + 3.0
    : 2 * (extent(n) + 0.69);
  const ratio = hero ? 1.22 : view === "top" ? 1 : 1.05;
  return { pitch, yaw, span, ratio };
}
export function projected(p: PawnState, n: number, view: View) {
  const { span, pitch, yaw, ratio } = framing(n, view);
  const x = p.x * Math.cos(yaw) + p.y * Math.sin(yaw),
    y = p.y * Math.cos(yaw) - p.x * Math.sin(yaw);
  return [
    50 + (100 * x) / span,
    50 +
      (100 *
        (y * Math.cos(pitch) - (p.height + 0.74 * p.size) * Math.sin(pitch)) *
        ratio) /
        span,
  ];
}
export function createStage(
  canvas: HTMLCanvasElement,
  r: Rules,
  texture: HTMLCanvasElement,
  view: View,
  pearl: boolean,
) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    context: gl,
    antialias: true,
  });
  const n = arms(r),
    hero = view === "lobby";
  const { pitch, yaw, span, ratio } = framing(n, view);
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(
      -span / 2,
      span / 2,
      span / ratio / 2,
      -span / ratio / 2,
      0.1,
      90,
    );
  cam.position.set(0, 35 * Math.cos(pitch), 35 * Math.sin(pitch));
  cam.lookAt(0, 0, 0);
  const board = boardModel(n, r.theme, texture);
  scene.add(board);
  lighting(scene);
  board.rotation.y = yaw;
  const pawns = new Map<string, { model: T.Group; shadow: T.Mesh }>();
  const blob = shadowMap(),
    plane = new T.PlaneGeometry(1.94, 1.8).rotateX(-Math.PI / 2);
  const shadow = new T.MeshBasicMaterial({
    map: blob,
    transparent: true,
    depthWrite: false,
  });
  const dice: T.Group[] = [];
  if (hero)
    for (let i = 0; i < 2; i++) {
      const d = dieModel();
      d.scale.setScalar(span * (i ? 0.102 : 0.131));
      scene.add(d);
      dice.push(d);
    }
  let state: PawnState[] = [];
  function draw(v: PawnState[], dx = 0, dy = 0) {
    state = v;
    const live = new Set(v.map((p) => p.key));
    pawns.forEach(({ model, shadow }, k) => {
      model.visible = shadow.visible = live.has(k);
    });
    for (const p of v) {
      if (!pawns.has(p.key)) {
        const model = pawnModel(p.color, pearl),
          shade = new T.Mesh(plane, shadow);
        board.add(model, shade);
        pawns.set(p.key, { model, shadow: shade });
      }
      const { model, shadow: shade } = pawns.get(p.key)!;
      model.position.set(p.x, 0.046 + p.height, p.y);
      model.scale.setScalar(p.size);
      shade.position.set(p.x + 0.105 * p.size, 0.036, p.y + 0.12 * p.size);
      shade.scale.setScalar(p.size);
    }
    if (hero) {
      board.rotation.y = yaw + dx * 0.07;
      board.rotation.x = dy * 0.04;
      dice.forEach((d, i) => {
        d.position.set(
          span * (i ? -0.37 : 0.362),
          span * (i ? 0.06 : 0.178),
          span * (i ? 0.298 : -0.182),
        );
        d.rotation.set(
          i ? 0.39 + dy * 0.34 : -0.47 + dy * 0.34,
          i ? -0.58 + dx * 0.33 : 2.62 + dx * 0.33,
          i ? 0.3 : -0.38,
        );
      });
    }
    renderer.render(scene, cam);
  }
  const observer = new ResizeObserver(() => {
    const w = Math.max(
      2,
      Math.min(
        1800,
        Math.round(
          canvas.clientWidth * Math.min(2.25, Math.max(1.6, devicePixelRatio)),
        ),
      ),
    );
    renderer.setSize(w, Math.round(w / ratio), false);
    draw(state);
  });
  observer.observe(canvas);
  return {
    draw,
    destroy() {
      observer.disconnect();
      dispose(scene);
      renderer.dispose();
    },
  };
}
