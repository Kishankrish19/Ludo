import { useState, useEffect, type CSSProperties } from "react";
import {
  Mic,
  Settings,
  MessageCircle,
  Info,
  LogOut,
  Box,
  Layers,
  WifiOff,
  Volume2,
  VolumeX,
  UsersRound,
  Timer,
  Flag,
  House,
  Clock3,
  ChevronRight,
} from "lucide-react";
import { useGame } from "./context";
import { current, paint, colors, done, type Player } from "../game/engine";
import { rank } from "../game/shared";
import { Board, Die } from "./Board";
import { Avatar, time, Popup } from "./common";
function TimerBadge({
  end,
  limit,
  now,
}: {
  end: number;
  limit: number;
  now: number;
}) {
  const left = Math.max(0, Math.ceil((end - now) / 1000));
  return (
    <span
      className={"timerBadge " + (left < 5 ? "urgent" : "")}
      style={
        { "--rest": Math.min(100, (left / limit) * 100) + "%" } as CSSProperties
      }
    >
      <span>{left}s</span>
    </span>
  );
}
export default function Playfield({
  set,
  spin,
  can,
  event,
  results,
  voice,
}: {
  voice: boolean;
  set: (p: string) => void;
  spin: boolean;
  can: boolean;
  event: string;
  results: () => void;
}) {
  const {
    room: r,
    user: u,
    local,
    now,
    online,
    send,
    settings: s,
    update,
    open,
    ping,
  } = useGame();
  const g = r!.game!,
    p = current(g),
    ended = g.phase === "done",
    moving = g.phase === "move",
    mine = local ? !p.bot : online && p.id === u?.id;
  const [flat, view] = useState(() => localStorage.getItem("angle") === "flat");
  const [picked, inspect] = useState<Player>();
  const selected = g.players.find((q) => q.id === picked?.id);
  useEffect(() => {
    if (!picked) return;
    const t = setTimeout(() => inspect(undefined), 3200);
    return () => clearTimeout(t);
  }, [picked]);
  const [lastRead, read] = useState<string>();
  const [power, activate] = useState(false);
  useEffect(() => activate(false), [g.turn, g.version]);
  const list = [...g.players],
    n = list.length;
  const [portrait, setPortrait] = useState(false);
  useEffect(() => {
    const m = matchMedia(
      "(max-width:940px) and (orientation:portrait), (max-aspect-ratio:11/10)",
    );
    const update = () => setPortrait(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, []);
  const positions = list.map((q) => ({
    q,
    angle: (2 * Math.PI * (q.color + 0.5)) / Math.max(4, n) - Math.PI,
  }));
  const side = (first: boolean) =>
    positions
      .filter(
        ({ angle }) =>
          first ===
          (portrait ? Math.sin(angle) < -0.001 : Math.cos(angle) < -0.001),
      )
      .sort((a, b) =>
        portrait
          ? Math.cos(a.angle) - Math.cos(b.angle)
          : Math.sin(a.angle) - Math.sin(b.angle),
      )
      .map((v) => v.q);
  const left = side(true),
    right = side(false);
  const human = mine && !ended,
    waiting = now < g.unlock;
  const color = paint[p.color];
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        document.querySelector("dialog[open]") ||
        e.repeat ||
        !can ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey
      )
        return;
      if (e.code === "Space" && !moving) {
        e.preventDefault();
        send("game:roll-dice");
      }
      if (moving && g.legal.includes(Number(e.key) - 1))
        send("game:select-token", { token: Number(e.key) - 1 });
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [can, moving, send, g.version]);
  function seat(q: Player) {
    const active = q === p && !ended,
      away = r!.seats.find((t) => t.id === q.id)?.away;
    const home = done(q);
    return (
      <button
        key={q.id}
        onClick={() => inspect(selected?.id === q.id ? undefined : q)}
        aria-label={q.name + ", " + colors[q.color] + ", " + home + " home"}
        className={
          "playerCard " + (active ? "onTurn " : "") + (q.out ? "retired" : "")
        }
        style={{ "--pc": paint[q.color] } as CSSProperties}
      >
        <Avatar n={q.avatar} online={!q.bot && !q.out && !away} />
        <span className="cardCopy">
          <strong>
            {q.name}
            {!local && q.id === u?.id ? " (you)" : ""}
          </strong>
          <small className="pcInfo">
            {q.out
              ? "Left"
              : away
                ? "Reconnect " + time(away + g.rules.grace * 1000 - now)
                : q.bot
                  ? "CPU · " + g.rules.level
                  : local
                    ? colors[q.color]
                    : rank(q.rating)}
          </small>
          <span className="pawnProgress">
            {q.pieces.map((pos, i) => (
              <i
                key={i}
                className={
                  pos === (q.goal ?? 56) ? "arrived" : pos >= 0 ? "racing" : ""
                }
              />
            ))}
            <span>
              {home}/{q.pieces.length}
            </span>
          </span>
        </span>
        {active && <span className="turnFlag">TURN</span>}
      </button>
    );
  }
  return (
    <main
      className={
        "matchSea " +
        (u?.equip.Roll ? "twinkle " : "") +
        (u?.equip.Dice ? "goldDie " : "") +
        (n >= 5 ? "many " : "") +
        (flat ? "flatView" : "")
      }
      style={{ "--current": color } as CSSProperties}
    >
      <div className="skyTools">
        <div className="tools">
          <button
            className="icon"
            aria-label="Leave"
            onClick={() => set("leave")}
          >
            <LogOut />
          </button>
          <button className="gameTag" onClick={() => set("info")}>
            <strong>{g.rules.mode}</strong>
            <span>
              <UsersRound size={16} /> {n}
            </span>
            <span>
              <Clock3 size={15} /> {time((g.end || now) - g.start)}
            </span>
            <Info size={17} />
          </button>
        </div>
        {!local && (
          <span className="connection">
            {online ? r!.code + " · " + ping + " ms" : "Reconnecting…"}
          </span>
        )}
        <div className="tools">
          <button
            className="icon"
            aria-label={flat ? "3D view" : "Overhead view"}
            title={flat ? "3D view" : "Overhead view"}
            onClick={() => {
              view(!flat);
              localStorage.setItem("angle", flat ? "3D" : "flat");
            }}
          >
            {flat ? <Box /> : <Layers />}
          </button>
          <button
            className="icon mute"
            aria-label={s.volume ? "Mute" : "Unmute"}
            onClick={() => update({ ...s, volume: s.volume ? 0 : 65 })}
          >
            {s.volume ? <Volume2 /> : <VolumeX />}
          </button>
          {!local && !ended && online && (r!.rules.voice || r!.rules.chat) && (
            <button
              className={"icon " + (voice ? "voiceLive" : "")}
              title={voice ? "Voice connected" : "Chat"}
              aria-label={voice ? "Chat, voice connected" : "Chat"}
              onClick={() => {
                set("chat");
                read(r!.chat.at(-1)?.id);
              }}
            >
              {voice ? <Mic /> : <MessageCircle />}
              {r!.chat.at(-1)?.id !== lastRead && <i />}
            </button>
          )}
          <button
            className="icon"
            aria-label="Settings"
            onClick={() => open("Settings")}
          >
            <Settings />
          </button>
        </div>
      </div>
      <div className="playing">
        <aside
          className="teamLeft"
          style={
            portrait && n === 2 && left[0]?.color === 1
              ? { justifyContent: "end" }
              : undefined
          }
        >
          {left.map(seat)}
        </aside>
        <div className="stageWrap">
          <Board
            view={flat ? "top" : "table"}
            game={g}
            enabled={can && moving}
            choose={(token) => send("game:select-token", { token })}
            symbols={s.symbols}
            reduce={s.motion}
            skin={u?.equip.Tokens}
            trail={u?.equip.Trail}
          />
          {event && (
            <strong
              className={
                g.last?.captured && u?.equip.Capture ? "burst nova" : "burst"
              }
            >
              {g.last?.captured && u?.equip.Capture
                ? "✦ " + event + " ✦"
                : event}
            </strong>
          )}
          {selected && (
            <button className="inspect" onClick={() => inspect(undefined)}>
              <Avatar n={selected.avatar} />
              <span>
                <strong>{selected.name}</strong>
                <small>
                  {colors[selected.color]} · {selected.captures} captures ·{" "}
                  {done(selected)} home · {selected.sixes} sixes
                </small>
              </span>{" "}
              ×
            </button>
          )}
        </div>
        <aside
          className="teamRight"
          style={
            portrait && n === 2 && right[0]?.color === 2
              ? { justifyContent: "end" }
              : undefined
          }
        >
          {right.map(seat)}
        </aside>
      </div>
      <div className="rollDock">
        {human && p.ability && (
          <button className="powerButton" onClick={() => activate(true)}>
            ✦ {p.ability} {moving && g.options?.length ? "· Use" : ""}
          </button>
        )}
        {power && p.ability && (
          <Popup title={p.ability} close={() => activate(false)}>
            <p>
              {
                {
                  Double: "Move twice the die value without overshooting.",
                  Teleport: "Jump to the next safe square.",
                  Freeze:
                    "Move normally and block a nearby rival for their next roll.",
                  Swap: "Exchange positions with an exposed rival up to six spaces ahead.",
                  Reverse:
                    "Move backwards by the die value to capture or retreat.",
                  Bonus: "Make a normal move and earn another roll.",
                  Protection: "Stay safe until your next action ends.",
                }[p.ability]
              }
            </p>
            {!moving || !can ? (
              <small>Roll before using this power.</small>
            ) : !g.options?.length ? (
              <small>No eligible targets. Your charge stays with you.</small>
            ) : (
              g.options.map((v, i) => (
                <button
                  key={i}
                  className="btn"
                  onClick={() => {
                    activate(false);
                    send("game:select-token", { token: v.token, option: i });
                  }}
                >
                  Pawn {v.token + 1} →{" "}
                  {v.target !== undefined
                    ? colors[v.target] + " " + (v.other! + 1)
                    : v.to === (p.goal ?? 56)
                      ? "Home"
                      : v.to === 0
                        ? "Start"
                        : "Space " + v.to}
                </button>
              ))
            )}
          </Popup>
        )}
        {ended ? (
          <button className="btn gold" onClick={results}>
            Show results
          </button>
        ) : (
          <>
            <TimerBadge
              end={g.deadline}
              limit={Math.min(
                g.rules.turn,
                moving ? g.rules.select : g.rules.roll,
              )}
              now={now}
            />
            <div className="hint" aria-live="polite">
              <strong>
                {moving && can && portrait
                  ? local
                    ? p.name
                    : "Your move"
                  : mine && !local
                    ? "Your turn"
                    : p.name + "’s turn"}
              </strong>
              <small>
                {spin
                  ? "Rolling…"
                  : human && moving
                    ? "Choose a pawn"
                    : waiting
                      ? g.note
                      : !human
                        ? p.bot
                          ? "Computer is playing"
                          : "Waiting for a move"
                        : g.version
                          ? g.note
                          : g.rules.release === "Six"
                            ? "Roll a six to start"
                            : "Roll to begin"}
              </small>
            </div>
            {moving && can ? (
              <div className="moveTray">
                <span className="trayDie">
                  <Die value={g.die} spin={false} />
                </span>
                {g.legal.map((i) => (
                  <button
                    key={i}
                    aria-label={"Move token " + (i + 1)}
                    onClick={() => send("game:select-token", { token: i })}
                  >
                    {i + 1}
                  </button>
                ))}
                {p.reroll && (
                  <button
                    aria-label="Reroll"
                    onClick={() => send("game:use-power-up")}
                  >
                    ↻
                  </button>
                )}
              </div>
            ) : (
              <button
                className={"castDice " + (can ? "enabled" : "")}
                disabled={!can || moving}
                aria-label="Roll dice"
                onClick={() => send("game:roll-dice")}
              >
                <Die value={g.die || 6} spin={spin} />
                <span>
                  {spin
                    ? "Rolling"
                    : moving
                      ? "Move"
                      : mine
                        ? "Roll dice"
                        : "Waiting"}
                </span>
              </button>
            )}
          </>
        )}
      </div>
    </main>
  );
}
