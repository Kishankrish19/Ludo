import { useState, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Bot,
  Copy,
  Globe2,
  Plus,
  KeyRound,
  Play,
  UsersRound,
  LockKeyhole,
  Settings,
  UserPlus,
  Check,
} from "lucide-react";
import { colors, paint, defaults, type Mode, type Rules } from "../game/engine";
import { useGame } from "./context";
import { practice } from "./local";
import { Choice, Toggle, Summary, Row, Avatar, time } from "./common";
import Chat from "./Chat";
const flags = {
  six: "Bonus roll on six",
  capture: "Bonus after capture",
  home: "Bonus on reaching home",
  triple: "Forfeit third six",
  exact: "Exact finish",
  stars: "Safe stars",
  block: "Block opposing pairs",
  auto: "Auto-play single moves",
  all: "Play for all places",
  bots: "Allow computers",
  spectate: "Allow spectators",
  voice: "Voice chat",
  chat: "Text chat",
  powers: "Chaos powers",
};
export default function Rooms({
  panel,
  invite,
}: {
  panel: string;
  invite: string;
}) {
  const {
    count: preferred,
    user: u,
    room: r,
    open,
    send,
    api,
    toast,
    practice: launch,
    ping,
    now,
  } = useGame();
  const [code, setCode] = useState(invite),
    [password, setPassword] = useState(""),
    [rooms, list] = useState<any[]>([]),
    [watch, setWatch] = useState(false);
  const isEdit = panel === "Edit Room",
    local = panel === "Local Play",
    cpu = panel === "Vs Computer",
    custom = panel === "Create Room" || isEdit;
  const mode: Mode =
    panel === "Ranked Play"
      ? "Ranked"
      : panel === "Team Play"
        ? "Team"
        : panel === "Chaos Ludo"
          ? "Chaos"
          : panel === "Play Online"
            ? "Quick"
            : "Classic";
  const [rules, set] = useState<Rules>(() =>
    isEdit
      ? r!.rules
      : { ...defaults(mode, preferred), theme: u?.equip.Board || "Sky" },
  );
  const [name, rename] = useState(isEdit ? r!.name : "Sky Lounge"),
    [visibility, show] = useState(isEdit && !!r?.public),
    [names, players] = useState<string[]>([]),
    [color, pick] = useState(0);
  function change(p: Partial<Rules>) {
    set({ ...rules, ...p });
  }
  useEffect(() => {
    if (panel !== "Public Rooms") return;
    const load = () => api("rooms").then((v) => list(v || []));
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [panel, api]);
  if (panel === "Lobby" && r && u) {
    const me = r.seats.find((p) => p.id === u.id),
      host = u.id === r.host,
      url = location.origin + "/?room=" + r.code;
    return (
      <main className="wrap lobby">
        <section className="panel stack">
          <div className="row between">
            <h2>{r.name}</h2>
            <button className="btn" onClick={() => send("room:leave")}>
              Leave
            </button>
          </div>
          <div className="line between">
            <div>
              <small>Room code</small>
              <h2>{r.code}</h2>
            </div>
            <button
              className="icon"
              aria-label="Copy link"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  toast("Invite link copied");
                } catch {
                  toast(url);
                }
              }}
            >
              <Copy />
            </button>
            <QRCodeSVG value={url} size={80} marginSize={2} />
          </div>
          {r.seats.map((p) => (
            <div className="line between" key={p.id}>
              <span className="row">
                <Avatar n={p.avatar} online={!p.away} />
                <span>
                  <strong>{p.name}</strong>
                  <small>
                    <b style={{ color: paint[p.color] }}>●</b> {colors[p.color]}{" "}
                    ·{" "}
                    {p.away
                      ? "Offline " + time(p.away + r.rules.grace * 1000 - now)
                      : p.id === r.host
                        ? "Host"
                        : p.ready
                          ? "Ready"
                          : "Waiting"}
                  </small>
                </span>
              </span>
              {host && p !== me && (
                <div className="row">
                  {!p.bot && (
                    <button onClick={() => send("room:transfer", { id: p.id })}>
                      Make host
                    </button>
                  )}
                  <button onClick={() => send("room:remove", { id: p.id })}>
                    Remove
                  </button>
                </div>
              )}
            </div>
          ))}
          {me && (
            <div className="row">
              Color{" "}
              {paint.slice(0, Math.max(4, r.rules.count)).map((c, i) => (
                <button
                  aria-label={colors[i]}
                  className="swatch"
                  style={{ background: c }}
                  key={c}
                  disabled={
                    r.seats.some((p) => p.color === i) ||
                    (r.rules.count === 2 && r.seats.length > 1)
                  }
                  onClick={() => send("room:select-color", { color: i })}
                >
                  {me.color === i && <Check />}
                </button>
              ))}
            </div>
          )}
          <div className="row flex-wrap">
            {host && r.rules.bots && r.seats.length < r.rules.count && (
              <button className="btn" onClick={() => send("room:add-bot")}>
                <Bot />
                Add bot
              </button>
            )}
            {host && (
              <button className="btn" onClick={() => open("Edit Room")}>
                <Settings size={18} />
                Rules
              </button>
            )}
            {me && (
              <button className="btn" onClick={() => open("Friends")}>
                <UserPlus size={18} />
                Invite
              </button>
            )}
          </div>
          {host ? (
            <button
              className="btn gold"
              disabled={
                r.seats.length !== r.rules.count ||
                r.seats.some((p) => (p !== me && !p.bot && !p.ready) || p.away)
              }
              onClick={() => send("room:start")}
            >
              Start Match · {r.seats.length}/{r.rules.count}
            </button>
          ) : me ? (
            <button
              className="btn gold"
              onClick={() => send("room:set-ready", { ready: !me.ready })}
            >
              {me.ready ? "Cancel ready" : "Ready"}
            </button>
          ) : (
            <p>Watching lobby</p>
          )}
        </section>
        <section className="panel stack">
          <Summary r={r.rules} />
          <Chat />
        </section>
      </main>
    );
  }
  if (panel === "Play with Friends")
    return (
      <>
        <Row label="Create Room" click={() => open("Create Room")}>
          <Plus />
        </Row>
        <Row label="Join Room" click={() => open("Join Room")}>
          <KeyRound />
        </Row>
        <Row label="Public Rooms" click={() => open("Public Rooms")}>
          <Globe2 />
        </Row>
        <Row label="Friends" click={() => open("Friends")}>
          <UsersRound />
        </Row>
      </>
    );
  if (panel === "Public Rooms")
    return (
      <>
        {!rooms.length && (
          <p>
            No open rooms right now. Start one and turn on public visibility.
          </p>
        )}
        {rooms.map((a) => (
          <Row
            key={a.code}
            label={
              a.name +
              " · " +
              a.mode +
              " · " +
              a.players +
              "/" +
              a.count +
              (a.started ? " · Watch" : "")
            }
            click={() => {
              setWatch(a.started);
              setCode(a.code);
            }}
          >
            {a.locked && <LockKeyhole size={18} />}
          </Row>
        ))}
        {code ? (
          <>
            <input
              aria-label="Room password"
              placeholder="Password if needed"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              className="btn gold"
              onClick={() => send("room:join", { code, password, watch })}
            >
              {watch ? "Watch" : "Join"} {code}
            </button>
          </>
        ) : (
          <button className="btn gold" onClick={() => open("Create Room")}>
            Create Room
          </button>
        )}
      </>
    );
  if (panel === "Join Room")
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          send("room:join", { code, password, watch });
        }}
      >
        <label>
          Room code
          <input
            value={code}
            required
            maxLength={6}
            minLength={6}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="6 characters"
          />
        </label>
        <label>
          Password
          <input
            type="password"
            placeholder="Optional"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <Toggle label="Join as spectator" value={watch} set={setWatch} />
        <button className="btn gold">Join Room</button>
        <button type="button" onClick={() => open("Public Rooms")}>
          Browse public rooms
        </button>
      </form>
    );
  if (mode === "Ranked" && u?.temporary)
    return (
      <p>
        Ranked matches require saved accounts. This server is in guest mode. Try
        Classic or create a room to play with friends.
      </p>
    );
  if (mode === "Ranked" && !u?.verified)
    return (
      <>
        <p>
          Ranked matches use verified accounts and fixed rules. Your first five
          matches determine your placement.
        </p>
        <button
          className="btn gold"
          onClick={() => open(u?.email ? "Verify Email" : "Account")}
        >
          {u?.email
            ? "Verify Email"
            : u?.emailEnabled
              ? "Sign in or register"
              : "Sign in"}
        </button>
      </>
    );
  const locked = !custom && !local && !cpu;
  return (
    <>
      {custom && (
        <>
          <label>
            Room name
            <input
              value={name}
              maxLength={24}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          <Toggle value={visibility} set={show} label="Public room" />
          <input
            type="password"
            aria-label="Optional password"
            placeholder={
              isEdit
                ? "New password · blank keeps current"
                : "Optional password"
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </>
      )}
      {!locked && (
        <Choice
          options={["Classic", "Quick", "Team", "Chaos", "Custom"]}
          value={rules.mode}
          set={(m) => {
            set({ ...defaults(m, rules.count), theme: rules.theme });
            pick(0);
          }}
        />
      )}
      {rules.mode !== "Team" && (
        <>
          <strong>Players</strong>
          <Choice
            options={[2, 3, 4, 5, 6, 7]}
            value={rules.count}
            set={(n) => {
              change({ count: n });
              pick(0);
            }}
          />
        </>
      )}
      {rules.count > 4 && (
        <small>
          {rules.count} independent yards · {rules.count * 13} track spaces ·{" "}
          {rules.count} home lanes
        </small>
      )}
      {local &&
        Array.from({ length: rules.count }, (_, i) => (
          <label key={i} className="nameRow">
            <Avatar
              n={((u?.avatar ?? 0) <= 6 ? (u?.avatar ?? 0) + i : i) % 7}
            />
            <span
              style={{ background: paint[rules.count === 2 ? i * 2 : i] }}
            />
            <input
              maxLength={18}
              aria-label={"Player " + (i + 1)}
              placeholder={"Player " + (i + 1)}
              value={names[i] || ""}
              onChange={(e) => {
                const a = names.slice();
                a[i] = e.target.value;
                players(a);
              }}
            />
          </label>
        ))}
      {cpu && rules.count === 2 && (
        <Choice
          value={colors[color]}
          options={colors.slice(0, 4)}
          set={(c) => pick(colors.indexOf(c))}
        />
      )}
      {(cpu || (custom && rules.bots)) && (
        <>
          <strong>Computer difficulty</strong>
          <Choice
            options={["Easy", "Medium", "Hard"]}
            value={rules.level}
            set={(level) => change({ level })}
          />
        </>
      )}
      {!locked && (
        <details open={rules.mode === "Custom"}>
          <summary>Customize rules</summary>
          <div className="stack pt-3">
            {rules.mode !== "Team" && (
              <>
                <span>Tokens per player</span>
                <Choice
                  value={rules.tokens}
                  options={[1, 2, 3, 4]}
                  set={(tokens) => change({ tokens })}
                />
              </>
            )}
            <span>Release on</span>
            <Choice
              value={rules.release}
              options={["Six", "One or six", "Any"]}
              set={(release) => change({ release })}
            />
            {(["turn", "roll", "select", "grace"] as const)
              .filter((k) => custom || k !== "grace")
              .map((k) => (
                <label key={k}>
                  {
                    {
                      turn: "Turn",
                      roll: "Dice",
                      select: "Selection",
                      grace: "Reconnect",
                    }[k]
                  }{" "}
                  · {rules[k]}s
                  <input
                    type="range"
                    min={k === "grace" ? 10 : 5}
                    max={k === "grace" ? 300 : 120}
                    step="5"
                    value={rules[k]}
                    onChange={(e) => change({ [k]: +e.target.value })}
                  />
                </label>
              ))}
            {Object.entries(flags)
              .filter(
                ([k]) =>
                  (custom ||
                    !["bots", "spectate", "voice", "chat"].includes(k)) &&
                  (rules.mode === "Chaos" || k !== "powers") &&
                  (rules.mode !== "Team" || k !== "all"),
              )
              .map(([k, label]) => (
                <Toggle
                  key={k}
                  label={label}
                  value={!!rules[k as keyof Rules]}
                  set={(v) => change({ [k]: v })}
                />
              ))}
            <Choice
              options={[
                "Sky",
                ...(u?.inventory || []).filter((a) =>
                  ["Royal", "Ocean", "Midnight"].includes(a),
                ),
              ]}
              value={rules.theme}
              set={(theme) => change({ theme })}
            />
          </div>
        </details>
      )}
      <Summary r={locked ? defaults(mode, rules.count) : rules} />
      {rules.mode === "Chaos" && (
        <p>
          Land on ⛨ for one capture shield or ↻ for one reroll. Each holds one
          charge. Question marks grant a random ability. Select the purple
          button after rolling to use it.
        </p>
      )}
      <button
        className="btn gold"
        onClick={() => {
          if (cpu || local) {
            launch(practice(rules, cpu, color, names, u?.avatar));
            open("");
          } else if (custom)
            send(isEdit ? "room:update-settings" : "room:create", {
              name,
              public: visibility,
              rules,
              password: isEdit && !password ? undefined : password,
            });
          else send("matchmaking:join", { mode, count: rules.count, ping });
        }}
      >
        <Play size={19} fill="currentColor" />
        {custom
          ? isEdit
            ? "Save Rules"
            : "Create Room"
          : locked
            ? "Find Match"
            : "Start Game"}
      </button>
    </>
  );
}
