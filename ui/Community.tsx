import { useState, useEffect } from "react";
import {
  ChevronRight,
  Medal,
  Lock,
  UserPlus,
  ShoppingBag,
  Settings,
  Shield,
  LogOut,
} from "lucide-react";
import { useGame } from "./context";
import { Avatar, Toggle, Choice, Row, time } from "./common";
import { avatars, defaults, start } from "../game/engine";
import {
  catalog,
  badges,
  rank,
  level,
  type Cup,
  type Person,
  type Settings as Prefs,
} from "../game/shared";
import { play } from "./audio";
import { Board, Die } from "./Board";
export default function Community({ panel }: { panel: string }) {
  const {
    user: u,
    settings,
    update,
    open,
    api,
    refresh,
    connect,
    toast,
    join,
    now,
  } = useGame();
  const [name, rename] = useState(u?.name || ""),
    [avatar, choose] = useState(u?.avatar || 0),
    [region, regionSet] = useState(u?.region || ""),
    [privacy, hide] = useState(!!u?.private);
  const [email, mail] = useState(u?.email || ""),
    [password, pass] = useState(""),
    [code, key] = useState(""),
    [auth, mode] = useState(panel === "Verify Email" ? "verify" : "login");
  const [item, pick] = useState(""),
    [goal, setGoal] = useState("Challenges");
  async function account() {
    const res = await api("auth/" + auth, { email, password, name, code });
    if (!res) return;
    if (auth === "forgot") {
      mode("reset");
      toast("If registered, check your email for a code");
      return;
    }
    connect();
    open(auth === "register" ? "Verify Email" : "");
  }
  if (panel === "Settings")
    return (
      <>
        <label>
          Sound · {settings.volume}%
          <input
            type="range"
            min={0}
            max={100}
            value={settings.volume}
            onChange={(e) => update({ ...settings, volume: +e.target.value })}
          />
        </label>
        {Object.entries({
          music: "Background music",
          haptic: "Haptics",
          motion: "Reduce motion",
          symbols: "Color-blind symbols",
          light: "Light theme",
          quiet: "Disable communication",
        }).map(([k, v]) => (
          <Toggle
            key={k}
            label={v}
            value={!!settings[k as keyof Prefs]}
            set={(x) => update({ ...settings, [k]: x })}
          />
        ))}
        <Row label="Account & privacy" click={() => open("Profile")} />
        <Row label="How to Play" click={() => open("How to Play")} />
        <Row label="Help" click={() => open("Help")} />
        {u?.admin && (
          <Row label="Administration" click={() => open("Administration")} />
        )}
      </>
    );
  if (panel === "How to Play" || panel === "Help")
    return (
      <>
        {panel === "Help" && (
          <>
            <h3>Getting connected</h3>
            <p>
              Use the same server as your friends. Create a room and share its
              code. Online games need a live connection. Play locally against a
              friend or the computer after the game has been cached.
            </p>
            <p>
              Reload to recover a match. After 15 seconds away the computer can
              play for you. Deadlines still apply. Exceed the reconnect window
              and you surrender. Use Friends to block or report another player.
            </p>
          </>
        )}
        <h3>1 · Roll a six</h3>
        <p>
          Release a pawn or move one already on the track. Select a glowing pawn
          to move clockwise. A six earns another roll. A third consecutive six
          loses that roll.
        </p>
        <h3>2 · Chase and capture</h3>
        <p>
          Land on rivals to send them back. Stars and colored starting arrows
          protect everyone. With blockades enabled you cannot land on or pass
          two opponents of one color together on an unsafe square.
        </p>
        <h3>3 · Race home</h3>
        <p>
          Enter your own lane and roll the exact number to finish. Captures and
          reaching home grant another roll by default. In teams, opposite colors
          share spaces and both must finish. You never control your partner’s
          pawns.
        </p>
        <p>
          Chaos adds shields on ⛨ and rerolls on ↻. Each shield blocks one
          capture. Each player can hold one reroll and use it during selection,
          before a move. Charges last until spent. Collect again on a later
          move. A replacement six counts toward the three-six limit.
        </p>
        <p>
          Question marks grant one random ability if your slot is empty. Powers
          apply to a legal pawn during selection, replace that move and cannot
          collect another power. Double and Reverse change the distance.
          Teleport goes to the next protected space. Freeze and Swap target
          exposed rivals up to six spaces ahead. Freeze lasts through the next
          turn, and Swap needs two unstacked pawns. Protection lasts through
          your next turn. Bonus grants an extra roll. Blockades and exact
          finishes still apply.
        </p>
        <small>
          Press Space to roll and 1–4 to select a pawn, or use Tab and Enter.
          Timers automatically roll or choose a legal move. Local games and
          bot-only practice earn no coins or rating.
        </small>
      </>
    );
  if (panel === "Account" || panel === "Verify Email")
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void account();
        }}
      >
        {u?.emailEnabled === false && (
          <p>New accounts and password recovery are currently unavailable.</p>
        )}
        {u?.emailEnabled !== false && ["login", "register"].includes(auth) && (
          <Choice
            options={["Sign in", "Register"]}
            value={auth === "login" ? "Sign in" : "Register"}
            set={(v) => mode(v === "Sign in" ? "login" : "register")}
          />
        )}
        {auth === "register" && (
          <label>
            Player name
            <input
              required
              maxLength={24}
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
        )}
        {!["verify", "reset"].includes(auth) ? (
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => mail(e.target.value)}
            />
          </label>
        ) : (
          <label>
            Code sent by email
            <input
              required
              value={code}
              onChange={(e) => key(e.target.value)}
            />
            <small>
              Local development prints the code in the server terminal.
            </small>
          </label>
        )}
        {!["forgot", "verify"].includes(auth) && (
          <label>
            Password
            <input
              type="password"
              required
              placeholder="At least 10 characters"
              minLength={10}
              autoComplete={
                auth === "login" ? "current-password" : "new-password"
              }
              value={password}
              onChange={(e) => pass(e.target.value)}
            />
          </label>
        )}
        <button className="btn gold">
          {
            (
              {
                login: "Sign in",
                register: "Create account",
                verify: "Verify email",
                reset: "Reset password",
                forgot: "Send recovery code",
              } as any
            )[auth]
          }
        </button>
        {auth === "login" && u?.emailEnabled !== false && (
          <button type="button" onClick={() => mode("forgot")}>
            Forgot password?
          </button>
        )}
        {auth === "verify" && u?.emailEnabled !== false && (
          <button
            type="button"
            onClick={async () => {
              if (await api("auth/resend", {})) toast("New code sent");
            }}
          >
            Resend code
          </button>
        )}
      </form>
    );
  if (!u) return <p>Connect to the game server to access this feature.</p>;
  if (panel === "Profile")
    return (
      <>
        <Stats p={u} />
        {u.temporary ? (
          <p>
            This server is in guest mode. Online progress, rooms and coins reset
            when it restarts.
          </p>
        ) : !u.email ? (
          <button className="btn gold" onClick={() => open("Account")}>
            {u.emailEnabled ? "Sign in or register" : "Sign in"}
          </button>
        ) : !u.verified ? (
          <button className="btn" onClick={() => open("Verify Email")}>
            Verify Email
          </button>
        ) : (
          <small>{u.email} · Verified</small>
        )}
        <details>
          <summary>Edit profile & privacy</summary>
          <div className="stack pt-3">
            <label>
              Player name
              <input
                value={name}
                onChange={(e) => rename(e.target.value)}
                maxLength={24}
              />
            </label>
            <div className="avatars">
              {avatars.slice(0, 12).map((a, i) => (
                <button
                  key={a}
                  aria-pressed={i === avatar}
                  onClick={() => choose(i)}
                >
                  {a}
                </button>
              ))}
            </div>
            <label>
              Region
              <input
                value={region}
                placeholder="Optional"
                onChange={(e) => regionSet(e.target.value)}
                maxLength={32}
              />
            </label>
            <Toggle label="Friends-only profile" value={privacy} set={hide} />
            <button
              className="btn"
              onClick={async () => {
                if (
                  await api("profile", {
                    name,
                    region,
                    avatar,
                    private: privacy,
                  })
                ) {
                  await refresh();
                  toast("Profile saved");
                }
              }}
            >
              Save profile
            </button>
            {u.blocked.map((id) => (
              <button
                key={id}
                onClick={async () => {
                  await api("friends", { id, op: "unblock" });
                  await refresh();
                }}
              >
                Unblock {id.slice(0, 8)}
              </button>
            ))}
            <button onClick={() => open("Delete account")}>
              Delete account
            </button>
          </div>
        </details>
        {["Challenges", "Match History", "Inventory", "Wallet", "Settings"].map(
          (s) => (
            <Row key={s} label={s} click={() => open(s)} />
          ),
        )}
        {u.email && (
          <button
            className="btn"
            onClick={async () => {
              if (await api("auth/logout", {})) {
                open("");
                connect();
              }
            }}
          >
            <LogOut size={18} />
            Sign out
          </button>
        )}
      </>
    );
  if (panel === "Delete account")
    return (
      <>
        <p>
          This permanently removes your profile, login, wallet and inventory.
          Historical match records remain.
        </p>
        {u.email && (
          <input
            aria-label="Confirm password"
            type="password"
            value={password}
            onChange={(e) => pass(e.target.value)}
          />
        )}
        <button
          className="btn danger"
          onClick={async () => {
            if (await api("auth/delete", { password })) {
              open("");
              connect();
            }
          }}
        >
          Permanently delete
        </button>
      </>
    );
  if (panel === "Wallet")
    return (
      <>
        <h3>🪙 {u.coins} coins</h3>
        <p>
          Earn coins in multiplayer matches. They unlock cosmetics and have no
          cash value.
        </p>
        <button className="btn" onClick={() => open("Shop")}>
          Shop
        </button>
        {u.ledger.map((l, i) => (
          <div key={i} className="line between">
            {l.reason}
            <small>{new Date(l.at).toLocaleDateString()}</small>
            {l.amount}
          </div>
        ))}
      </>
    );
  if (panel === "Notifications")
    return (
      <>
        {!u.notices.length && <p>No notifications yet.</p>}
        {u.notices.map((n, i) => (
          <Row
            key={i}
            label={n.text}
            click={() =>
              n.code
                ? join(n.code)
                : open(n.text.includes("friend") ? "Friends" : "Challenges")
            }
          />
        ))}
        {!!u.notices.length && (
          <button
            onClick={async () => {
              await api("notifications", {});
              await refresh();
            }}
          >
            Clear all
          </button>
        )}
      </>
    );
  if (panel === "Match History")
    return (
      <>
        {!u.history.length && <p>Completed online matches will appear here.</p>}
        {u.history.map((h) => (
          <div className="box" key={h.id}>
            <strong>
              #{h.place} · {h.mode} · {time(h.duration)}
            </strong>
            <small>{new Date(h.at).toLocaleString()}</small>
            {h.captures} captures · {h.homes} home · {h.coins} coins · {h.xp} XP
            · {h.rating} rating
          </div>
        ))}
      </>
    );
  if (panel === "Challenges") {
    const day = Math.floor(now / 86400000);
    return (
      <>
        <Choice
          options={["Challenges", "Achievements"]}
          value={goal}
          set={setGoal}
        />
        {goal === "Challenges"
          ? (
              [
                ["Daily · Play one game", "d" + day, 1],
                [
                  "Weekly · Capture 10 tokens",
                  "w" + Math.floor((day + 3) / 7),
                  10,
                ],
                ["Season · Win 20 games", "s" + u.settings.season, 20],
              ] as const
            ).map(([label, k, total]) => (
              <div className="box" key={k}>
                {label}
                <progress max={total} value={u.missions[k] || 0} />
                <small>
                  {Math.min(total, u.missions[k] || 0)}/{total} ·{" "}
                  {u.settings.bonus} coins
                </small>
              </div>
            ))
          : badges
              .filter(([t]) => !u.settings.hiddenBadges?.includes(t))
              .map(([title, k, total]) => (
                <div key={title} className="line between">
                  <div>
                    {title}
                    <small>
                      {k} · {Number(k === "rating" ? u.rating : u.stats[k])}/
                      {total}
                    </small>
                  </div>
                  {u.badges.includes(title) ? (
                    <Medal color="gold" />
                  ) : (
                    <Lock size={17} />
                  )}
                </div>
              ))}
        <small>
          Rewards apply automatically for online matches of at least 30 seconds
          and 12 actions with two or more humans and at least two tokens per
          side.
        </small>
      </>
    );
  }
  if (panel === "Shop" || panel === "Inventory") {
    const view = catalog.find((a) => a[0] === item);
    return (
      <>
        <div className="row between">
          <strong>🪙 {u.coins}</strong>
          <button
            className="btn"
            onClick={() => open(panel === "Shop" ? "Inventory" : "Shop")}
          >
            {panel === "Shop" ? "Inventory" : "Shop"}
          </button>
        </div>
        {view ? (
          <>
            <button onClick={() => pick("")}>← All items</button>
            <div className="preview">
              {["Board", "Tokens"].includes(view[1]) ? (
                <Board
                  game={start(
                    "preview",
                    "preview",
                    {
                      ...defaults(),
                      theme: view[1] === "Board" ? item : "Sky",
                    },
                    [0, 2].map((color) => ({
                      color,
                      avatar: 0,
                      id: String(color),
                      name: "",
                      rating: 0,
                    })),
                    0,
                    0,
                  )}
                  enabled={false}
                  choose={() => {}}
                  symbols={false}
                  reduce
                  skin={item}
                />
              ) : view[1] === "Capture" ? (
                <span className="nova">✦ Capture! ✦</span>
              ) : view[1] === "Roll" ? (
                <div className="twinkle">
                  <Die value={6} spin={!settings.motion} />
                </div>
              ) : ["Avatar", "Frame", "Title", "Banner"].includes(view[1]) ? (
                <div
                  className={
                    "profileLook " + (view[1] === "Banner" ? "sunset" : "")
                  }
                >
                  <Avatar
                    n={view[1] === "Avatar" ? 13 : u.avatar}
                    frame={view[1] === "Frame"}
                  />
                  {u.name}
                  {view[1] === "Title" && <small>{item}</small>}
                </div>
              ) : view[1] === "Emoji" ? (
                <span style={{ fontSize: 38 }}>🐬🦀🏝️🌊</span>
              ) : view[1] === "Stickers" ? (
                <span
                  className={settings.motion ? "" : "partyEmoji"}
                  style={{ fontSize: 38 }}
                >
                  🥳🪩🎊
                </span>
              ) : view[1] === "Sound" ? (
                <button
                  className="btn"
                  onClick={() => play("six", settings, true)}
                >
                  Play chimes
                </button>
              ) : view[1] === "Dice" ? (
                <div className="goldDie">
                  <Die value={6} spin={false} />
                </div>
              ) : (
                <span>{view[3]}</span>
              )}
            </div>
            <h3>
              {item} · {view[1]}
            </h3>
            <button
              className="btn gold"
              disabled={!u.inventory.includes(item) && u.coins < view[2]}
              onClick={async () => {
                if (
                  await api("store", {
                    item,
                    remove: u.equip[view[1]] === item,
                  })
                ) {
                  await refresh();
                  pick("");
                }
              }}
            >
              {u.equip[view[1]] === item
                ? "Unequip"
                : u.inventory.includes(item)
                  ? "Equip"
                  : "Unlock • " + view[2] + " coins"}
            </button>
          </>
        ) : (
          <div className="store">
            {catalog
              .filter(([name]) =>
                panel === "Inventory"
                  ? u.inventory.includes(name)
                  : !u.settings.retired.includes(name),
              )
              .map(([name, kind, cost, icon]) => (
                <button key={name} className="box" onClick={() => pick(name)}>
                  <span>{icon}</span>
                  <strong>{name}</strong>
                  <small>
                    {kind} ·{" "}
                    {u.equip[kind] === name
                      ? "Equipped"
                      : u.inventory.includes(name)
                        ? "Owned"
                        : "🪙 " + cost}
                  </small>
                </button>
              ))}
          </div>
        )}
        {panel === "Inventory" && !u.inventory.length && (
          <p>Unlock your first cosmetic in the shop.</p>
        )}
      </>
    );
  }
  if (panel === "Friends" || panel === "Leaderboard")
    return <Social ranked={panel === "Leaderboard"} />;
  if (panel === "Tournaments") return <Tournaments />;
  if (panel === "Administration" && u.admin) return <Admin />;
  return null;
}
function Stats({ p }: { p: Person }) {
  const s = p.stats;
  return (
    <>
      <div className={"line " + (p.equip.Banner ? "sunset" : "")}>
        <Avatar
          n={p.equip.Avatar ? 13 : p.avatar}
          frame={!!p.equip.Frame}
          online={p.online}
        />
        <div>
          <h3>{p.name}</h3>
          <small>
            {p.equip.Title} Level {level(p.xp)} · {p.xp} XP · {rank(p.rating)}{" "}
            {p.rating}
          </small>
        </div>
      </div>
      <div className="stats">
        {[
          [s.matches, "Games"],
          [s.wins, "Wins"],
          [
            (s.matches ? Math.round((s.wins * 100) / s.matches) : 0) + "%",
            "Win rate",
          ],
          [s.captures, "Captures"],
          [s.homes, "Home"],
          [s.sixes, "Sixes"],
        ].map(([n, label]) => (
          <div key={label} className="box">
            <strong>{n}</strong>
            <small>{label}</small>
          </div>
        ))}
      </div>
      <details>
        <summary>More stats</summary>
        <p>
          Best rating {p.highest} · Streak {s.streak} · Best streak {s.best}
          <br />
          2nd {s.seconds} · 3rd {s.thirds} · 4th {s.fourths}
          <br />
          {Math.floor(s.playtime / 60000)} minutes · Favorite{" "}
          {Object.keys(s.modes).sort((a, b) => s.modes[b] - s.modes[a])[0] ||
            "—"}
          <br />
          Joined {new Date(p.created).toLocaleDateString()}
        </p>
      </details>
    </>
  );
}
import Party from "./Party";
function Social({ ranked }: { ranked: boolean }) {
  const { user, api, refresh, toast, room, send } = useGame(),
    u = user!;
  const [list, load] = useState<(Person & { weekly: number })[]>([]),
    [scope, filter] = useState(ranked ? "Global" : "Friends"),
    [q, set] = useState(""),
    [id, pick] = useState(""),
    [report, write] = useState("");
  const query =
    (ranked ? "leaderboard" : "players") +
    "?scope=" +
    encodeURIComponent(scope) +
    "&q=" +
    encodeURIComponent(q);
  useEffect(() => {
    const t = setTimeout(() => api(query).then((a) => load(a || [])), 250);
    return () => clearTimeout(t);
  }, [query, api, u]);
  const chosen = list.find((a) => a.id === id);
  async function act(op: string) {
    if (
      await api(op === "report" ? "reports" : "friends", {
        op,
        id,
        text: report,
      })
    ) {
      toast(
        op === "report"
          ? "Report received"
          : op === "request"
            ? "Request sent"
            : "Updated",
      );
      await refresh();
      pick("");
    }
  }
  if (chosen)
    return (
      <>
        <button onClick={() => pick("")}>← Back</button>
        <Stats p={chosen} />
        {u.friends.includes(id) && (
          <button
            className="btn"
            onClick={async () => {
              if (await api("party", { op: "invite", target: id })) {
                toast("Party invitation sent");
                pick("");
                refresh();
              }
            }}
          >
            Invite to party
          </button>
        )}
        {id !== u.id && (
          <>
            {u.requests.includes(id) ? (
              <div className="row">
                <button className="btn gold" onClick={() => act("accept")}>
                  Accept
                </button>
                <button onClick={() => act("reject")}>Reject</button>
              </div>
            ) : u.friends.includes(id) ? (
              <>
                {room && (
                  <button
                    className="btn gold"
                    onClick={() => send("room:invite", { id })}
                  >
                    Invite to room
                  </button>
                )}
                <button onClick={() => act("remove")}>Remove friend</button>
              </>
            ) : (
              <button className="btn" onClick={() => act("request")}>
                <UserPlus />
                Add friend
              </button>
            )}
            <details>
              <summary>Safety</summary>
              <div className="stack">
                <input
                  value={report}
                  placeholder="Reason for report"
                  aria-label="Reason"
                  onChange={(e) => write(e.target.value)}
                />
                <button disabled={!report} onClick={() => act("report")}>
                  Report
                </button>
                <button onClick={() => act("block")}>Block player</button>
              </div>
            </details>
          </>
        )}
      </>
    );
  const items = list.filter(
    (a) =>
      ranked ||
      (a.id !== u.id &&
        (scope === "Search" ||
          (scope === "Requests" && u.requests.includes(a.id)) ||
          (scope === "Friends" && u.friends.includes(a.id)) ||
          (scope === "Recent" &&
            u.history.some((h) => h.players.includes(a.id))))),
  );
  return (
    <>
      <Choice
        options={
          ranked
            ? ["Global", "Friends", "Regional", "Weekly"]
            : ["Friends", "Requests", "Search", "Recent"]
        }
        value={scope}
        set={(v) => {
          filter(v);
          set("");
        }}
      />
      {!ranked && scope === "Friends" && <Party />}
      {!ranked && (
        <input
          value={q}
          onChange={(e) => {
            filter("Search");
            set(e.target.value);
          }}
          placeholder="Find a player by name"
          aria-label="Player search"
        />
      )}
      {ranked && (
        <small>
          {u.settings.season} ·{" "}
          {scope === "Weekly"
            ? "Ranked wins in the past seven days"
            : "Ranked rating"}{" "}
          · {Math.min(5, u.stats.ranked)}/5 placements
        </small>
      )}
      {!items.length && (
        <p>
          {ranked
            ? "No ranked players here yet."
            : "No players in this list yet."}
        </p>
      )}
      {items.map((a, i) => (
        <button className="line between" key={a.id} onClick={() => pick(a.id)}>
          <span className="row">
            {ranked && "#" + (i + 1)}
            <Avatar n={a.avatar} online={a.online} />
            <span>
              {a.name}
              <small>
                {a.playing ? "In game" : a.online ? "Online" : "Offline"}
              </small>
            </span>
          </span>
          {scope === "Weekly"
            ? a.weekly + " wins"
            : rank(a.rating) + " " + a.rating}
          <ChevronRight size={16} />
        </button>
      ))}
    </>
  );
}
function Tournaments() {
  const { user: u, api, toast } = useGame();
  const [cups, list] = useState<Cup[]>([]),
    [names, people] = useState<Record<string, string>>({}),
    [name, set] = useState("Sky Cup"),
    [size, count] = useState(4),
    [format, style] = useState("Elimination"),
    [visibility, access] = useState("Public"),
    [time, date] = useState(""),
    [code, lookup] = useState("");
  const load = () =>
    api("tournaments?code=" + encodeURIComponent(code)).then((c) =>
      list(c || []),
    );
  useEffect(() => {
    load();
    const id = setInterval(load, 5000);
    api("players").then((a) =>
      people(Object.fromEntries((a || []).map((p: Person) => [p.id, p.name]))),
    );
    return () => clearInterval(id);
  }, [code]);
  async function act(op: string, id?: string) {
    if (
      await api("tournaments", {
        op,
        id,
        name,
        size,
        format,
        visibility,
        time: new Date(time).getTime(),
      })
    ) {
      toast("Tournament updated");
      load();
    }
  }
  const label = (id: string) => names[id] || id.slice(0, 6);
  return (
    <>
      <details>
        <summary>Schedule a tournament</summary>
        <div className="stack pt-3">
          <input
            aria-label="Tournament name"
            value={name}
            onChange={(e) => set(e.target.value)}
          />
          <input
            type="datetime-local"
            aria-label="Start time"
            value={time}
            onChange={(e) => date(e.target.value)}
          />
          <Choice value={size} options={[4, 8, 16, 32, 64]} set={count} />
          <Choice
            value={format}
            options={["Elimination", "Qualification", "Points"]}
            set={style}
          />
          <Choice
            value={visibility}
            options={["Public", "Private", "Friends"]}
            set={access}
          />
          <button
            className="btn gold"
            disabled={!time}
            onClick={() => act("create")}
          >
            Create tournament
          </button>
        </div>
      </details>
      <input
        placeholder="Private tournament code"
        aria-label="Tournament code"
        value={code}
        onChange={(e) => lookup(e.target.value)}
      />
      <small>
        Join and mark ready. Stay connected at the start time. Qualification
        uses four-player heats where possible. Elimination uses pairs. Winners
        advance. Points awards three per win with ties settled by signup order.
        The champion earns 150 coins.
      </small>
      {!cups.length && <p>No tournaments scheduled. Create one above.</p>}
      {cups.map((c) => (
        <div className="box stack" key={c.id}>
          <h3>
            {c.name} · {c.id}
          </h3>
          <small>
            {c.format} · {new Date(c.time).toLocaleString()} · {c.ids.length}/
            {c.size} joined · {c.ready.length} ready
          </small>
          {c.closed ||
            (c.winner && "Champion · " + label(c.winner)) ||
            (!c.rounds.length && (
              <div className="row">
                {!c.ready.includes(u!.id) && (
                  <button
                    className="btn gold"
                    onClick={() => act("join", c.id)}
                  >
                    {c.ids.includes(u!.id) ? "Ready" : "Join"}
                  </button>
                )}
                {c.ids.includes(u!.id) && (
                  <button onClick={() => act("leave", c.id)}>Withdraw</button>
                )}
              </div>
            ))}
          {c.rounds.map((round, i) => (
            <div key={i}>
              <strong>Round {i + 1}</strong>
              {round.map((m) => (
                <small key={m.code}>
                  {m.ids.map(label).join(" vs ")} ·{" "}
                  {m.winner ? label(m.winner) + " won" : "Playing"}
                </small>
              ))}
            </div>
          ))}
          {c.rounds.length > 0 && (
            <small>
              {[...c.ids]
                .sort((a, b) => (c.points[b] || 0) - (c.points[a] || 0))
                .map((i) => label(i) + " " + (c.points[i] || 0))
                .join(" · ")}
            </small>
          )}
        </div>
      ))}
    </>
  );
}
function Admin() {
  const { api, refresh, open } = useGame(),
    [data, set] = useState<any>(),
    [v, edit] = useState("");
  const load = () => api("admin").then(set);
  useEffect(() => {
    void load();
  }, []);
  async function run(op: string, value: string) {
    if (await api("admin", { op, value })) {
      load();
      refresh();
    }
  }
  if (!data) return <p>Loading…</p>;
  return (
    <>
      <p>
        {data.accounts.length} users ·{" "}
        {data.accounts.filter((a: any) => a.registered).length} registered ·{" "}
        {data.queue} queued · {data.memory} MB · {Math.round(data.uptime)}s
        uptime
      </p>
      <button className="btn" onClick={() => open("Tournaments")}>
        Manage tournaments
      </button>
      <details>
        <summary>Match activity</summary>
        <p>
          {data.rooms.filter((r: any) => r.phase && r.phase !== "done").length}{" "}
          active games · {data.reports.length} reports
        </p>
        <small>
          Based on the latest {data.completed.length} completed matches
        </small>
        {Array.from(
          new Set<string>(data.completed.map((m: any) => m.mode)),
        ).map((mode) => {
          const games = data.completed.filter((m: any) => m.mode === mode);
          return (
            <div className="line between" key={mode}>
              <span>
                {mode} · {games.length}
              </span>
              <small>
                Average{" "}
                {time(
                  (1000 *
                    games.reduce((n: number, m: any) => n + m.seconds, 0)) /
                    games.length,
                )}
              </small>
            </div>
          );
        })}
        <button className="btn" onClick={load}>
          Refresh
        </button>
      </details>
      <input
        aria-label="Admin value"
        value={v}
        onChange={(e) => edit(e.target.value)}
        placeholder="Message, new season, mode, item or mission bonus"
      />
      <div className="row flex-wrap">
        {["announcement", "season", "mode", "item", "bonus"].map((op) => (
          <button
            key={op}
            disabled={!v}
            className="btn"
            onClick={() => {
              if (confirm("Apply " + op + " change?")) run(op, v);
            }}
          >
            {op}
          </button>
        ))}
      </div>
      <p>
        Disabled modes · {data.settings.disabled.join(", ")}
        <br />
        Hidden items · {data.settings.retired.join(", ")}
      </p>
      <details>
        <summary>Achievement availability</summary>
        {badges.map(([name]) => (
          <button key={name} className="btn" onClick={() => run("badge", name)}>
            {data.settings.hiddenBadges?.includes(name) ? "Enable" : "Pause"}{" "}
            {name}
          </button>
        ))}
      </details>
      <details>
        <summary>Completed matches · latest {data.completed.length}</summary>
        {data.completed.map((m: any) => (
          <p key={m.id}>
            {new Date(m.end).toLocaleString()} · {m.mode} · {m.count} players ·{" "}
            {m.seconds}s
          </p>
        ))}
      </details>
      <details>
        <summary>Audit and safety</summary>
        {data.audit.map((a: any, i: number) => (
          <p key={i}>
            {new Date(a.now).toLocaleString()} · {a.actor} · {a.op} · {a.value}
          </p>
        ))}
      </details>
      <details>
        <summary>Recent service errors · {data.errors.length}</summary>
        {data.errors.map((a: any, i: number) => (
          <p key={i}>
            {new Date(a.at).toLocaleString()} · {a.event}
          </p>
        ))}
      </details>
      <h3>Reports</h3>
      {data.reports.map((r: any, i: number) => (
        <p key={i}>
          {r.to} · {r.text}
        </p>
      ))}
      <h3>Rooms</h3>
      {data.rooms.map((r: any) => (
        <details key={r.code}>
          <summary>
            {r.name} · {r.phase || "Lobby"}
          </summary>
          {r.chat.map((m: any) => (
            <p key={m.id}>
              {m.name} · {m.text}
            </p>
          ))}
          <button onClick={() => run("clear", r.code)}>Clear chat</button>
        </details>
      ))}
      <h3>Accounts</h3>
      {data.accounts.map((a: any) => (
        <div key={a.id} className="box">
          <p>
            {a.name} · {a.id} · {a.matches} matches
          </p>
          <button onClick={() => run("mute", a.id)}>
            {a.muted ? "Unmute" : "Mute"}
          </button>
          <button onClick={() => run("ban", a.id)}>
            {a.ban ? "Restore" : "Ban"}
          </button>
        </div>
      ))}
    </>
  );
}
