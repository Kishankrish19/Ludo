import Playfield from "./Playfield";
import { useState, useEffect, useRef, type CSSProperties } from "react";
import {
  LogOut,
  Settings,
  MessageCircle,
  Info,
  Wifi,
  WifiOff,
  RotateCw,
  Trophy,
  House,
} from "lucide-react";
import { useGame } from "./context";
import { Avatar, Popup, time, Summary } from "./common";
import { Board, Die } from "./Board";
import { colors, current, paint, done, start } from "../game/engine";
import { rank } from "../game/shared";
import { play } from "./audio";
import Chat from "./Chat";
import { pick } from "./local";
export default function Arena() {
  const {
    room,
    user: u,
    settings: s,
    online,
    local,
    open,
    now,
    send,
    practice,
    ping,
    api,
    toast,
  } = useGame();
  const r = room!,
    g = r.game!,
    p = current(g),
    me = r.seats.find((q) => q.id === u?.id),
    ended = g.phase === "done";
  const [voice, live] = useState(false);
  const [panel, set] = useState(""),
    [view, details] = useState(false),
    [spin, animate] = useState(false),
    [event, show] = useState("");
  const prev = useRef(g.version);
  const mine = local ? !p.bot : online && me?.id === p.id;
  const can = mine && !ended && !spin && g.unlock <= now && now < g.deadline;
  const history = u?.history.find((h) => h.id === g.id);
  const e = u?.equip || {};
  useEffect(() => {
    if (g.version === prev.current) return;
    prev.current = g.version;
    if (!g.last && g.die && !ended) {
      play("roll", s, !!e.Sound);
      animate(true);
      const id = setTimeout(
        () => {
          animate(false);
          if (g.die === 6) {
            show("Six!");
            play("six", s);
          }
        },
        s.motion ? 0 : g.rules.mode === "Quick" ? 370 : 560,
      );
      return () => {
        clearTimeout(id);
        animate(false);
      };
    }
    if (g.last) {
      play(
        g.last.captured ? "hit" : g.last.to === (p.goal ?? 56) ? "six" : "step",
        s,
        !!e.Sound,
      );
      if (g.last.captured || g.last.to === (p.goal ?? 56) || g.last.shield)
        show(g.note);
    }
  }, [g.version]);
  useEffect(() => {
    if (!ended) {
      details(false);
      return;
    }
    set("");
    play("win", s);
    if (!s.motion && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      void import("canvas-confetti").then(({ default: burst }) =>
        burst({
          particleCount: e.Victory ? 240 : 110,
          spread: 90,
          origin: { y: 0.56 },
          zIndex: 9999,
        }),
      );
  }, [ended]);
  useEffect(() => {
    if (event) {
      const id = setTimeout(() => show(""), 1200);
      return () => clearTimeout(id);
    }
  }, [event]);
  const last = r.chat.at(-1);
  useEffect(() => {
    if (last?.reaction && !s.quiet && Date.now() - last.at < 4000)
      show(last.name + " " + last.text);
  }, [last?.id]);
  const leave = () => send("room:leave");
  return (
    <>
      <Playfield
        voice={voice}
        set={set}
        event={event}
        can={!!can}
        spin={spin}
        results={() => details(false)}
      />
      {!local && !ended && online && (r.rules.chat || r.rules.voice) && (
        <Popup
          key={r.code}
          title="Room chat"
          visible={panel === "chat"}
          close={() => set("")}
        >
          <Chat visible={panel === "chat"} onLive={live} />
        </Popup>
      )}
      {panel && panel !== "chat" && (
        <Popup
          title={
            panel === "leave"
              ? "Leave game?"
              : panel === "info"
                ? "Match rules"
                : "Room chat"
          }
          close={() => set("")}
        >
          {panel === "leave" ? (
            <>
              <p>
                {local
                  ? "This local match will end."
                  : !me || ended
                    ? "Return to the lobby."
                    : "Leaving now surrenders your seat. Ranked games apply an 18 point penalty."}
              </p>
              <button className="btn danger" onClick={leave}>
                Leave Game
              </button>
            </>
          ) : (
            <>
              <Summary r={g.rules} />
              <button
                className="btn"
                onClick={() => {
                  set("");
                  open("How to Play");
                }}
              >
                How to Play
              </button>
            </>
          )}
        </Popup>
      )}
      {ended && !view && (
        <Popup title="Match results" close={() => details(true)}>
          <div className="winnerBanner">
            <span className="winnerMedal">
              <Trophy color="#ffe773" size={45} />
            </span>
            <h2>
              {g.order
                .slice(0, r.rules.mode === "Team" ? 2 : 1)
                .map((id) => g.players.find((t) => t.id === id)?.name)
                .join(" & ")}{" "}
              won!
            </h2>
            <p>
              {time(g.end - g.start)} · {r.rules.mode}
            </p>
          </div>
          {g.order.map((id, i) => {
            const q = g.players.find((t) => t.id === id)!;
            return (
              <div className="line between" key={id}>
                <span className="row">
                  #{r.rules.mode === "Team" ? Math.floor(i / 2) + 1 : i + 1}{" "}
                  <Avatar n={q.avatar} />
                  {q.name}
                </span>
                <small>
                  {done(q)} home · {q.captures} captures · {q.sixes} sixes
                </small>
                {!local &&
                  !q.bot &&
                  q.id !== u?.id &&
                  !u?.friends.includes(q.id) && (
                    <button
                      onClick={async () => {
                        if (await api("friends", { id, op: "request" }))
                          toast("Request sent");
                      }}
                    >
                      Add friend
                    </button>
                  )}
              </div>
            );
          })}
          {history && (
            <div className="box">
              +{history.xp} XP · +{history.coins} coins ·{" "}
              {history.rating >= 0 ? "+" : ""}
              {history.rating} rating
              <br />
              {history.unlocks.join(" · ")}
            </div>
          )}
          {local ? (
            <button
              className="btn gold"
              onClick={() =>
                practice({
                  ...r,
                  game: start(
                    "local" + Date.now(),
                    r.code,
                    r.rules,
                    r.seats,
                    pick(r.seats.length),
                    Date.now(),
                  ),
                })
              }
            >
              Play Again
            </button>
          ) : (
            !r.cup &&
            me &&
            r.rules.mode !== "Ranked" &&
            r.seats.length === r.rules.count && (
              <button
                className="btn gold"
                disabled={r.votes.includes(me.id)}
                onClick={() => send("game:rematch-request")}
              >
                Rematch · {r.votes.length} ready
              </button>
            )
          )}
          <button className="btn" onClick={leave}>
            <House size={19} />
            Return Home
          </button>
        </Popup>
      )}
    </>
  );
}
