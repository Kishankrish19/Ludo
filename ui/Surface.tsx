import {
  useState,
  useLayoutEffect,
  useRef,
  useMemo,
  type CSSProperties,
} from "react";
import {
  arms,
  circuit,
  cell,
  safe,
  current,
  paint,
  colors,
  type Game,
} from "../game/engine";
import { locate, extent, type XY } from "../game/geometry";
import {
  createStage,
  framing,
  projected,
  type View,
  type PawnState,
} from "./scene";
import { cloth, emblems } from "./tabletop";
type Token = PawnState & {
  pos: number;
  i: number;
  shield: boolean;
  block: boolean;
};
function arrangement(g: Game, hero: boolean) {
  const n = arms(g.rules);
  const places: Token[] = [];
  for (const q of g.players) {
    if (q.out) continue;
    q.pieces.forEach((pos, i) => {
      const [x, y] = locate(g.rules, q.color, pos, i);
      places.push({
        key: q.id + "-" + i,
        i,
        color: q.color,
        pos,
        x,
        y,
        shield: q.shield.includes(i) || q.protection === i,
        block: false,
        size: pos < 0 ? (n === 4 ? 1.57 : n === 7 ? 1.07 : 1.21) : 0.89,
        height: 0,
      });
    });
  }
  const groups = new Map<string, Token[]>();
  for (const p of places) {
    const k = p.x.toFixed(2) + "," + p.y.toFixed(2);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(p);
  }
  for (const group of groups.values()) {
    const size = group.length;
    if (size < 2) continue;
    group.forEach((p, j) => {
      const stack = group.filter((t) => t.color === p.color);
      if (
        g.rules.block &&
        stack.length > 1 &&
        p.pos >= 0 &&
        p.pos < circuit(g.rules) - 1 &&
        !safe(g.rules, cell(p.color, p.pos, g.rules))
      )
        p.block = true;
      const w = Math.ceil(Math.sqrt(size)),
        h = Math.ceil(size / w);
      p.x += (((j % w) - (w - 1) / 2) * 1.11) / w;
      p.y += ((Math.floor(j / w) - (h - 1) / 2) * 1.11) / h;
      p.size = Math.min(0.61, 1.16 / w);
    });
  }
  return places;
}
type Props = {
  game: Game;
  enabled: boolean;
  choose: (n: number) => void;
  symbols: boolean;
  reduce: boolean;
  skin?: string;
  trail?: string;
  view?: View;
};
export function Board({
  game: g,
  enabled,
  choose,
  symbols,
  reduce,
  skin,
  trail,
  view = "table",
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<ReturnType<typeof createStage>>(null);
  const [fallback, flat] = useState<string>();
  const [hover, preview] = useState<number>();
  const r = g.rules,
    n = arms(r),
    hero = view === "lobby",
    p = current(g);
  const places = useMemo(() => arrangement(g, hero), [g.id, g.version, hero]);
  const last = useRef<{ g: Game; places: Token[] }>({ g, places });
  const { ratio, span } = framing(n, view);
  useLayoutEffect(() => {
    const texture = cloth(r, symbols);
    try {
      stage.current = createStage(
        canvas.current!,
        r,
        texture,
        view,
        skin === "Pearl",
      );
    } catch {
      stage.current = null;
    }
    if (!stage.current) flat(texture.toDataURL("image/webp", 0.93));
    else flat(undefined);
    const lost = (e: Event) => {
      e.preventDefault();
      flat(texture.toDataURL("image/webp", 0.93));
    };
    const el = canvas.current!;
    el.addEventListener("webglcontextlost", lost);
    return () => {
      el.removeEventListener("webglcontextlost", lost);
      stage.current?.destroy();
      stage.current = null;
    };
  }, [n, r.theme, r.stars, r.powers, view, skin, symbols]);
  useLayoutEffect(() => {
    const s = stage.current,
      old = last.current,
      l = g.last;
    last.current = { g, places };
    if (!s) return;
    if (
      !l ||
      reduce ||
      old.g.id !== g.id ||
      old.g.version + 1 !== g.version ||
      matchMedia("(prefers-reduced-motion:reduce)").matches
    ) {
      s.draw(places);
      return;
    }
    const start = performance.now(),
      speed = r.mode === "Quick" ? 70 : 106;
    const steps = Math.max(l.to - l.from, 2),
      duration = steps * speed;
    let id = 0;
    const frame = (t: number) => {
      const progress = Math.min(1, (t - start) / duration);
      if (progress >= 1) {
        s.draw(places);
        return;
      }
      s.draw(
        places.map((q) => {
          const prev = old.places.find((a) => a.key === q.key);
          if (!prev) return q;
          const returning = q.pos < 0 && prev.pos >= 0;
          const moving = q.color === l.player && q.i === l.token;
          let k = returning ? Math.max(0, progress * 2 - 1) : progress;
          let a: XY = [prev.x, prev.y],
            b: XY = [q.x, q.y];
          if (moving && l.from >= 0 && l.to - l.from > 1) {
            const step = progress * (l.to - l.from),
              pos = l.from + Math.floor(step);
            k = step % 1;
            if (pos > l.from) a = locate(r, q.color, pos);
            if (pos + 1 < l.to) b = locate(r, q.color, pos + 1);
          }
          return {
            ...q,
            x: a[0] + (b[0] - a[0]) * k,
            y: a[1] + (b[1] - a[1]) * k,
            height: Math.sin(k * Math.PI) * (moving ? 0.58 : returning ? 2 : 0),
            size: prev.size + (q.size - prev.size) * progress,
          };
        }),
      );
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [places, view, skin, symbols, reduce]);
  const at = (q: PawnState) =>
    fallback
      ? [50 + (q.x * 100) / span, 50 + (q.y * 100 * ratio) / span]
      : projected(q, n, view);
  const marker = (xy: XY) => {
    const [x, y] = at({
      x: xy[0],
      y: xy[1],
      height: 0,
      key: "",
      color: 0,
      size: 0,
    });
    return { left: x + "%", top: y + "%", width: 100 / span + "%" };
  };
  const path =
    enabled && hover !== undefined && g.legal.includes(hover)
      ? Array.from({ length: p.pieces[hover] < 0 ? 1 : g.die }, (_, j) =>
          locate(r, p.color, Math.min(p.goal ?? 56, p.pieces[hover] + 1 + j)),
        )
      : [];
  return (
    <div
      className={
        "surface3 " +
        (view === "table" ? "angled" : view) +
        (fallback ? " software" : "")
      }
      style={{ aspectRatio: ratio }}
      onPointerMove={
        hero && !reduce
          ? (ev) => {
              if (ev.pointerType !== "mouse") return;
              const box = ev.currentTarget.getBoundingClientRect();
              stage.current?.draw(
                places,
                (ev.clientX - box.left) / box.width - 0.5,
                (ev.clientY - box.top) / box.height - 0.5,
              );
            }
          : undefined
      }
      onPointerLeave={() => {
        preview(undefined);
        if (hero) stage.current?.draw(places);
      }}
    >
      <canvas
        key={view}
        aria-label={n + "-sided Ludo board"}
        role="img"
        ref={canvas}
      />
      {fallback && (
        <img
          className="fallback"
          src={fallback}
          alt=""
          style={{ width: (extent(n) * 200) / span + "%" }}
        />
      )}
      {path.map((xy, i) => (
        <span
          key={i}
          className="trace"
          style={{ ...marker(xy), color: paint[p.color] }}
        />
      ))}
      {trail && !hero && g.last && (
        <span
          key={g.version}
          className="comet"
          style={marker(locate(r, g.last.player, g.last.to))}
        >
          ✦
        </span>
      )}
      {places.map((q) => {
        const [x, y] = at(q),
          can = q.color === p.color && enabled && g.legal.includes(q.i);
        const badge =
          g.players.find((x) => x.color === q.color)?.frozen === q.i
            ? "❄"
            : q.shield
              ? "⛨"
              : q.block
                ? "Ⅱ"
                : symbols
                  ? emblems[q.color]
                  : "";
        return (
          <button
            key={q.key}
            tabIndex={can ? 0 : -1}
            disabled={!can}
            className={"pawnHit " + (can ? "selectable" : "")}
            style={
              {
                "--c": paint[q.color],
                left: x + "%",
                top: y + "%",
                width: (100 * q.size) / span + "%",
              } as CSSProperties
            }
            onClick={() => choose(q.i)}
            onPointerEnter={() => {
              if (can) preview(q.i);
            }}
            onFocus={() => preview(q.i)}
            onBlur={() => preview(undefined)}
            onPointerLeave={() => preview(undefined)}
            aria-label={
              colors[q.color] +
              " token " +
              (q.i + 1) +
              (q.shield ? " shielded" : "") +
              (q.block ? " blockade" : "")
            }
          >
            {fallback && <span className="flatPawn" />}
            {badge && <b>{badge}</b>}
            {can && <small>{q.i + 1}</small>}
          </button>
        );
      })}
    </div>
  );
}
