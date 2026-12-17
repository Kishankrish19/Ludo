"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import { io, type Socket } from "socket.io-client";
import {
  Bell,
  Settings,
  House,
  UsersRound,
  ChartNoAxesColumn,
  ShoppingBag,
  Plus,
  KeyRound,
  ChevronRight,
  Play,
  Globe2,
  Radio,
  BookOpen,
  UserRoundPlus,
  Timer,
  Check,
  WifiOff,
  Flag,
  Medal,
  ChevronDown,
  CloudLightning,
  CalendarDays,
  Target,
  Star,
} from "lucide-react";
import { motion, MotionConfig } from "framer-motion";
import { type Room, initial, level, rank, type Send } from "../game/shared";
import { Avatar, Popup, time } from "../ui/common";
import { Context, useGame, type Account } from "../ui/context";
import { localStep } from "../ui/local";
import { music, play } from "../ui/audio";
import dynamic from "next/dynamic";
const Dashboard = dynamic(() => import("../ui/Home"), { ssr: false });
const Arena = dynamic(() => import("../ui/Arena"));
const Rooms = dynamic(() => import("../ui/Rooms"));
const Community = dynamic(() => import("../ui/Community"));
const panels = [
  "Play with Friends",
  "Create Room",
  "Edit Room",
  "Join Room",
  "Public Rooms",
  "Vs Computer",
  "Local Play",
  "Ranked Play",
  "Chaos Ludo",
  "Team Play",
  "Matchmaking",
  "Play Online",
];
const nav = [
  ["Home", House],
  ["Friends", UsersRound],
  ["Leaderboard", ChartNoAxesColumn],
  ["Shop", ShoppingBag],
] as const;
const modes = [
  ["Ranked Play", "Climb the ranks"],
  ["Play with Friends", "Private rooms"],
  ["Vs Computer", "Practice with bots"],
  ["Local Play", "Pass & play"],
];
export default function App() {
  const [user, setUser] = useState<Account | null>(null),
    [online, setOnline] = useState(false),
    [socket, setSocket] = useState<Socket | null>(null),
    [room, setRoom] = useState<Room | null>(null),
    [practiceRoom, practice] = useState<Room | null>(null);
  const [queue, setQueue] = useState<any>(),
    [panel, open] = useState(""),
    [message, toast] = useState(""),
    [settings, update] = useState(initial),
    [now, setNow] = useState(0),
    [ping, setPing] = useState(0),
    [loaded, setLoaded] = useState(false),
    [replaced, setReplaced] = useState(false),
    [invite, join] = useState("");
  const lastKey = useRef(""),
    offset = useRef(0),
    sock = useRef<Socket | null>(null),
    starting = useRef(false);
  const api = useCallback(async (path: string, data?: unknown) => {
    try {
      const t = Date.now();
      const res = await fetch(
        "/api/v1/" + path,
        data === undefined
          ? { cache: "no-store" }
          : {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(data),
            },
      );
      const result = await res.json();
      if (!res.ok) {
        toast(result.error || "Try again");
        return null;
      }
      if (path === "me") {
        setPing(Date.now() - t);
        offset.current = result.serverTime - (Date.now() + t) / 2;
      }
      return result;
    } catch {
      if (path !== "me") toast("Connect to the game server to continue");
      return null;
    }
  }, []);
  const refresh = useCallback(async () => {
    const u = await api("me");
    if (u) setUser(u);
  }, [api]);
  const connect = useCallback(async () => {
    if (starting.current) return;
    starting.current = true;
    setReplaced(false);
    sock.current?.disconnect();
    setOnline(false);
    const guest = await api("auth/guest", {});
    if (!guest) {
      starting.current = false;
      setLoaded(true);
      return;
    }
    await refresh();
    const s = io({
      auth: { patches: true },
      transports: ["websocket"],
      forceNew: true,
    });
    s.on("connect_error", () => setOnline(false));
    sock.current = s;
    setSocket(s);
    s.on("connect", () => {
      setOnline(true);
      void refresh();
    });
    s.on("disconnect", () => setOnline(false));
    s.on("replaced", () => setReplaced(true));
    let snapshot: Room | null = null;
    const receive = (v: { room: Room | null; now: number; queue: unknown }) => {
      snapshot = v.room;
      offset.current = v.now - Date.now();
      setRoom(v.room);
      const key = v.room?.code + (v.room?.game?.id || "");
      if (v.room && key !== lastKey.current) open("");
      lastKey.current = key;
      setQueue(v.queue);
      if (v.room?.game?.phase === "done") void refresh();
    };
    s.on("game:state", receive);
    s.on("room:refresh", () =>
      s.timeout(6000).emit("game:request-state", {}, () => {}),
    );
    s.on("game:delta", (v) => {
      if (
        !snapshot?.game ||
        snapshot.code !== v.code ||
        snapshot.version !== v.base
      ) {
        s.timeout(6000).emit("game:request-state", {}, (err: unknown) => {
          if (err) s.disconnect().connect();
        });
        return;
      }
      const game = { ...snapshot.game, ...v.game };
      for (const key of v.unset) delete game[key];
      receive({ ...v, room: { ...snapshot, ...v.room, game } });
    });
    starting.current = false;
    setLoaded(true);
  }, [api, refresh]);
  useEffect(() => {
    const prefs = localStorage.getItem("settings"),
      saved = localStorage.getItem("practice");
    if (prefs) update({ ...initial, ...JSON.parse(prefs) });
    if (saved) practice(JSON.parse(saved));
    const code = new URLSearchParams(location.search).get("room");
    if (code) {
      join(code);
      open("Join Room");
      history.replaceState(null, "", "/");
    }
    void connect();
    const retry = () => {
      if (!sock.current?.active) void connect();
    };
    window.addEventListener("online", retry);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      void navigator.serviceWorker.register("/sw.js");
    return () => {
      window.removeEventListener("online", retry);
      sock.current?.disconnect();
    };
  }, [connect]);
  useEffect(() => {
    if (loaded) {
      localStorage.setItem("settings", JSON.stringify(settings));
      music(settings, !!user?.equip.Music);
    }
  }, [settings, loaded, user?.equip.Music]);
  useEffect(() => {
    if (!online) return;
    const id = setInterval(refresh, 15000);
    return () => clearInterval(id);
  }, [refresh, online]);
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => toast(""), 3500);
    return () => clearTimeout(id);
  }, [message]);
  useEffect(() => {
    const tick = () => {
      setNow(Date.now() + (practiceRoom ? 0 : offset.current));
      if (practiceRoom) practice((p) => (p ? localStep(p, "tick") : null));
    };
    tick();
    const id = setInterval(tick, practiceRoom || room || queue ? 125 : 1000);
    return () => clearInterval(id);
  }, [!!practiceRoom, !!room, !!queue]);
  useEffect(() => {
    if (!loaded) return;
    if (practiceRoom)
      localStorage.setItem("practice", JSON.stringify(practiceRoom));
    else localStorage.removeItem("practice");
  }, [practiceRoom, loaded]);
  const active = practiceRoom || room;
  const send: Send = (event, data = {}) => {
    if (practiceRoom) {
      if (event === "room:leave") {
        practice(null);
        open("");
      } else
        practice((v) =>
          v
            ? localStep(v, event, data.token as number, data.option as number)
            : null,
        );
      return;
    }
    if (!socket?.connected) {
      toast("Connect to the game server first");
      return;
    }
    socket.timeout(6000).emit(
      event,
      {
        ...data,
        requestId:
          crypto.randomUUID?.() ||
          crypto.getRandomValues(new Uint32Array(4)).join("-"),
        version: room?.game?.version ?? 0,
        game: room?.game?.id,
      },
      (err: unknown, res: any) => {
        if (err) toast("Connection interrupted");
        else if (res?.error) toast(res.error);
        else if (event === "room:invite") toast("Invitation sent");
        else if (
          [
            "room:update-settings",
            "room:leave",
            "game:surrender",
            "matchmaking:join",
          ].includes(event)
        )
          open("");
      },
    );
  };
  const joinRoom = (code: string) => {
    join(code);
    open("Join Room");
  };
  const [count, players] = useState(2);
  const state = {
    count,
    players,
    message,
    user,
    room: active,
    online,
    ping,
    now,
    local: !!practiceRoom,
    settings,
    update,
    open,
    toast,
    send,
    api,
    practice,
    socket,
    refresh,
    connect,
    join: joinRoom,
  };
  return (
    <Context.Provider value={state}>
      <MotionConfig reducedMotion={settings.motion ? "always" : "user"}>
        <div
          className={
            "world " +
            (settings.light ? "light " : "") +
            (settings.motion ? "reduce" : "")
          }
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("button"))
              play("click", settings, !!user?.equip.Sound);
          }}
        >
          {!loaded ? (
            <div className="splash">
              <Logo />
              <div className="loader" />
            </div>
          ) : (
            <>
              {!online && !practiceRoom && (
                <button className="offline" onClick={connect}>
                  <WifiOff size={17} />
                  {replaced
                    ? "Another tab is playing · Take control"
                    : "Offline · Reconnect"}
                </button>
              )}
              {active?.game ? (
                <Arena />
              ) : (
                <>
                  {(active || queue) && (
                    <header>
                      <div className="wrap row between">
                        <Logo />
                        <nav>
                          {nav.map(([label, Icon]) => (
                            <button
                              key={label}
                              className={
                                (label === "Home" && !panel) || panel === label
                                  ? "selected"
                                  : ""
                              }
                              onClick={() =>
                                open(label === "Home" ? "" : label)
                              }
                            >
                              <Icon size={20} />
                              {label}
                            </button>
                          ))}
                        </nav>
                        <div className="row tools">
                          <button
                            className="coinbar"
                            aria-label="Coin balance"
                            onClick={() => open("Wallet")}
                          >
                            <Coin />
                            {user?.coins || 0}
                            <Plus size={16} />
                          </button>
                          <button
                            className="icon"
                            aria-label="Notifications"
                            onClick={() => open("Notifications")}
                          >
                            <Bell />
                            {!!user?.notices.length && <i />}
                          </button>
                          <button
                            className="icon"
                            aria-label="Settings"
                            onClick={() => open("Settings")}
                          >
                            <Settings />
                          </button>
                          <button
                            className="profile"
                            aria-label="Profile"
                            onClick={() => open("Profile")}
                          >
                            <Avatar
                              n={user?.equip.Avatar ? 13 : user?.avatar}
                              online={online}
                              frame={!!user?.equip.Frame}
                            />
                            <ChevronDown size={17} />
                          </button>
                        </div>
                      </div>
                    </header>
                  )}
                  {active ? (
                    <Rooms panel="Lobby" invite={invite} />
                  ) : queue ? (
                    <main className="wrap search">
                      <div className="radar">
                        <Radio size={62} />
                      </div>
                      <h1>Finding players</h1>
                      <p>
                        {queue.mode} · {queue.count} players ·{" "}
                        {time(now - queue.at)}
                      </p>
                      <button
                        className="btn"
                        onClick={() => send("matchmaking:cancel")}
                      >
                        Cancel search
                      </button>
                      <small>
                        Searching for human opponents. For solo practice, cancel
                        and choose Vs Computer.
                      </small>
                    </main>
                  ) : (
                    <Dashboard />
                  )}
                </>
              )}
              {panel && (
                <Popup
                  key={panel}
                  title={panel}
                  close={() => open("")}
                  wide={[
                    "Shop",
                    "Inventory",
                    "Tournaments",
                    "Administration",
                  ].includes(panel)}
                >
                  {panels.includes(panel) ? (
                    <Rooms panel={panel} invite={invite} />
                  ) : (
                    <Community panel={panel} />
                  )}
                </Popup>
              )}
            </>
          )}
          {message && (
            <div className="toast" role="status">
              {message}
            </div>
          )}
        </div>
      </MotionConfig>
    </Context.Provider>
  );
}
function Logo() {
  return (
    <div className="brand">
      <img src="/logo.svg" alt="" width="47" height="47" />
      <span>
        Ludo <b>Skies</b>
      </span>
    </div>
  );
}
function Coin() {
  return (
    <span className="coin" aria-label="coins">
      ★
    </span>
  );
}
