import { useMemo, useState } from "react";
import {
  ChevronRight,
  BookOpen,
  Flag,
  KeyRound,
  CloudLightning,
  Globe2,
  Timer,
  Star,
  UserRoundPlus,
  Plus,
  History,
  UsersRound,
  Gamepad2,
  Trophy,
  ShoppingBag,
  Medal,
  LayoutGrid,
  Bot,
  Target,
  ChartNoAxesColumn,
  LifeBuoy,
  CircleHelp,
  Volume2,
  VolumeX,
  Bell,
  Settings,
  Wifi,
  WifiOff,
  ContactRound,
} from "lucide-react";
import { useGame } from "./context";
import { Avatar, Row, Popup } from "./common";
import { defaults, start } from "../game/engine";
import { level } from "../game/shared";
import { Board } from "./Surface";
export function Title() {
  return (
    <div className="wordmark" aria-label="Ludo Skies" role="img">
      <svg viewBox="0 0 450 181" aria-hidden="true">
        <defs>
          {["#ff2e42", "#ffb408", "#26cd51", "#1796ff"].map((c, i) => (
            <linearGradient key={i} id={"letter" + i} x2="0" y2="1">
              <stop stopColor="#fff5ab" />
              <stop offset=".17" stopColor={c} />
              <stop
                offset="1"
                stopColor={["#d80931", "#ff8900", "#009445", "#224cda"][i]}
              />
            </linearGradient>
          ))}
        </defs>
        {[20, 13, 8, 0].map((w, j) => (
          <g
            key={j}
            transform={"translate(0 " + (j < 2 ? 7 : 0) + ")"}
            strokeLinejoin="round"
            strokeWidth={w}
            stroke={["#08295c", "#0c467d", "#fffdee", "transparent"][j]}
          >
            {[..."LUDO"].map((letter, i) => (
              <text
                key={i}
                transform={
                  "translate(" +
                  (71 + i * 99) +
                  " " +
                  [117, 108, 107, 117][i] +
                  ") rotate(" +
                  [-12, -4, 5, 11][i] +
                  ")"
                }
                textAnchor="middle"
                fontWeight="700"
                fontFamily="Fredoka"
                fontSize="142"
                fill={j === 3 ? "url(#letter" + i + ")" : "#103571"}
              >
                {letter}
              </text>
            ))}
          </g>
        ))}
        <path
          d="M94 119l70 6h131l65-5-19 21 11 21-60-5H163l-61 5 12-21z"
          fill="#ee8604"
          stroke="#0c3564"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <rect
          x="131"
          y="112"
          width="191"
          height="57"
          rx="18"
          fill="#ffc523"
          stroke="#09356b"
          strokeWidth="6"
        />
        <rect
          x="136"
          y="116"
          width="181"
          height="44"
          rx="13"
          fill="#ffdc41"
          stroke="#fff592"
          strokeWidth="3"
        />
        <text
          x="230"
          y="153"
          fontFamily="Fredoka"
          fontWeight="700"
          fontSize="41"
          letterSpacing="5"
          fill="#102e65"
          textAnchor="middle"
        >
          SKIES
        </text>
      </svg>
    </div>
  );
}
export default function Home() {
  const {
    user: u,
    open,
    online,
    send,
    ping,
    settings: s,
    update,
    count,
    players,
  } = useGame();
  const [more, menu] = useState(false);
  const scene = useMemo(() => {
    const size = Math.max(4, count);
    const r = { ...defaults("Classic", size), theme: u?.equip.Board || "Sky" };
    const g = start(
      "cover" + size,
      "",
      r,
      Array.from({ length: size }, (_, color) => ({
        color,
        id: "" + color,
        name: "",
        avatar: 0,
        rating: 0,
      })),
      0,
      0,
    );
    return g;
  }, [count, u?.equip.Board]);
  const tools = [
    ["Friends", UsersRound, "#78f6ff"],
    ["Ranked Play", Trophy, "#ffdd60"],
    ["Tournaments", Medal, "#ffac54"],
    ["Leaderboard", ChartNoAxesColumn, "#8bf693"],
    ["Shop", ShoppingBag, "#ff99c2"],
    ["More", LayoutGrid, "#d7c1ff"],
  ] as const;
  return (
    <main className="island">
      <div className="skyTools">
        <button
          className="identity"
          onClick={() => open("Profile")}
          aria-label="Profile"
        >
          <Avatar
            n={u?.equip.Avatar ? 13 : u?.avatar}
            frame={!!u?.equip.Frame}
            online={online}
          />
          <span>
            <strong>{u?.name || "Offline player"}</strong>
            <small>
              {u?.temporary ? (
                "Temporary guest"
              ) : (
                <>
                  Lv. {level(u?.xp || 0)}{" "}
                  <progress value={(u?.xp || 0) % 250} max={250} />
                </>
              )}
            </small>
          </span>
        </button>
        <div className="tools">
          <button
            className="coinbar"
            aria-label="Coin balance"
            onClick={() => open("Wallet")}
          >
            <span className="coin">★</span>
            {u?.coins || 0}
            <Plus size={17} />
          </button>
          <button
            className="icon"
            onClick={() => open("Notifications")}
            aria-label="Notifications"
          >
            <Bell />
            {!!u?.notices.length && <i />}
          </button>
          <button
            className="icon mute"
            aria-label={s.volume ? "Mute" : "Unmute"}
            onClick={() => update({ ...s, volume: s.volume ? 0 : 65 })}
          >
            {s.volume ? <Volume2 /> : <VolumeX />}
          </button>
          <button
            className="icon"
            aria-label="Settings"
            onClick={() => open("Settings")}
          >
            <Settings />
          </button>
        </div>
      </div>
      {u?.settings.announcement && (
        <div className="bulletin">{u.settings.announcement}</div>
      )}
      <div className="launch">
        <div className="launchpad">
          <Title />
          <div className="crew">
            <span>
              <UsersRound size={18} />
              Players
            </span>
            {[2, 3, 4, 5, 6, 7].map((n) => (
              <button
                key={n}
                aria-label={n + " players"}
                aria-pressed={count === n}
                onClick={() => players(n)}
              >
                {n}
              </button>
            ))}
          </div>
          <button
            className="action grass"
            onClick={() =>
              online
                ? send("matchmaking:join", { mode: "Classic", count, ping })
                : open("Vs Computer")
            }
          >
            <Globe2 />
            {online ? "Play Online" : "Play Offline"}
            <ChevronRight />
          </button>
          <button
            className="action sea"
            onClick={() => open("Play with Friends")}
          >
            <UsersRound />
            Play with Friends
            <ChevronRight />
          </button>
          <div className="quickModes">
            <button
              className="action mango"
              onClick={() => open("Vs Computer")}
            >
              <Bot />
              Vs Computer
            </button>
            <button className="action berry" onClick={() => open("Local Play")}>
              <Gamepad2 />
              Local Play
            </button>
          </div>
        </div>
        <div className="showcase">
          <div className="floatBoard">
            <Board
              key={scene.id}
              game={scene}
              enabled={false}
              choose={() => {}}
              symbols={s.symbols}
              reduce={s.motion}
              view="lobby"
              skin={u?.equip.Tokens}
            />
          </div>
          <div className="roomShortcuts">
            <button onClick={() => open("Create Room")}>
              <Plus />
              Create Room
            </button>
            <button onClick={() => open("Join Room")}>
              <KeyRound />
              Join Room
            </button>
          </div>
        </div>
      </div>
      <div className="bottomRail">
        <button
          className="roundHelp"
          onClick={() => open("How to Play")}
          aria-label="How to Play"
        >
          <CircleHelp />
        </button>
        <div className="dock">
          {tools.map(([name, Icon, tint]) => (
            <button
              key={name}
              onClick={() => (name === "More" ? menu(true) : open(name))}
            >
              <Icon color={tint} />
              <span>{name === "Ranked Play" ? "Ranked" : name}</span>
            </button>
          ))}
        </div>
        <button
          className="roundHelp"
          aria-label="Challenges"
          onClick={() => open("Challenges")}
        >
          <Target />
        </button>
      </div>
      {more && (
        <Popup title="More to explore" close={() => menu(false)}>
          {(
            [
              ["Public Rooms", Globe2],
              ["Quick Ludo", Timer],
              ["Team Play", Flag],
              ["Chaos Ludo", CloudLightning],
              ["Challenges", Target],
              ["Inventory", ShoppingBag],
              ["Match History", History],
              ["How to Play", BookOpen],
              ["Help", LifeBuoy],
            ] as const
          ).map(([title, Icon]) => (
            <Row
              key={title}
              label={title}
              click={() => {
                menu(false);
                open(title === "Quick Ludo" ? "Play Online" : title);
              }}
            >
              <Icon size={19} />
            </Row>
          ))}
        </Popup>
      )}
    </main>
  );
}
