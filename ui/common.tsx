import { avatars, colors, type Rules } from "../game/engine";
import { useGame } from "./context";
import { X, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";
export function Avatar({
  n = 0,
  online,
  frame,
}: {
  n?: number;
  online?: boolean;
  frame?: boolean;
}) {
  return (
    <span className={"avatar " + (frame ? "aurora" : "")}>
      {n <= 6 || n === 9 || n === 12 ? (
        <span
          className="face"
          aria-hidden="true"
          style={{
            backgroundPosition:
              ((n === 12 ? 8 : n === 9 ? 7 : n) % 3) * 50 +
              "% " +
              Math.floor((n === 12 ? 8 : n === 9 ? 7 : n) / 3) * 50 +
              "%",
          }}
        />
      ) : n === 13 ? (
        "🐉"
      ) : (
        avatars[n]
      )}
      {online && <i />}
    </span>
  );
}
export function Popup({
  close,
  title,
  children,
  wide = false,
  visible = true,
}: {
  close: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
  visible?: boolean;
}) {
  const { message } = useGame();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (visible) el.showModal();
    return () => el.close();
  }, [visible]);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      className={wide ? "wide" : ""}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface"
      >
        <div className="row between modalhead">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        <div className="stack">
          {children}
          {message && (
            <div role="status" className="modalnotice">
              {message}
            </div>
          )}
        </div>
      </motion.div>
    </dialog>
  );
}
export function Row({
  label,
  click,
  children,
}: {
  label: string;
  click: () => void;
  children?: ReactNode;
}) {
  return (
    <button className="line between" onClick={click}>
      <span className="row">
        {children}
        {label}
      </span>
      <ChevronRight size={18} />
    </button>
  );
}
export function Choice({
  options,
  value,
  set,
}: {
  options: (string | number)[];
  value: string | number;
  set: (v: any) => void;
}) {
  return (
    <div className="choice">
      {options.map((o) => (
        <button key={o} aria-pressed={o === value} onClick={() => set(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}
export function Toggle({
  label,
  value,
  set,
}: {
  label: string;
  value: boolean;
  set: (v: boolean) => void;
}) {
  return (
    <label className="row between">
      {label}
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => set(e.target.checked)}
      />
    </label>
  );
}
export function Summary({ r }: { r: Rules }) {
  return (
    <div className="box small">
      <strong>
        {r.mode} · {r.count} players · {r.tokens} tokens · {r.turn}s per turn
      </strong>
      <br />
      Release on {r.release.toLowerCase()} ·{" "}
      {r.exact ? "Exact finish" : "Overshoot allowed"} ·{" "}
      {r.all ? "All places" : "First win"}
      <br />
      Extra roll for{" "}
      {[r.six && "six", r.capture && "capture", r.home && "home"]
        .filter(Boolean)
        .join(", ") || "none"}{" "}
      · {r.triple ? "Third six forfeited" : "Unlimited sixes"}
      <br />
      Safe starts{r.stars ? " and stars" : ""} ·{" "}
      {r.block ? "Pairs block" : "No blockades"} ·{" "}
      {r.auto ? "Auto move" : "Manual moves"}
      <br />
      {r.roll}s roll · {r.select}s move · {r.grace}s reconnect · {r.theme} board
      <br />
      {r.mode === "Team" && "Opposite seats share victory. "}
      {r.powers && "Shield and reroll cells. "}
      {r.chat ? "Chat on" : "Chat off"} · {r.voice ? "Voice on" : "Voice off"} ·{" "}
      {r.spectate ? "Open to spectators" : "Players only"}
      {r.bots ? " · " + r.level + " bots" : ""}
    </div>
  );
}
export const time = (ms: number) =>
  Math.max(0, Math.floor(ms / 60000)) +
  ":" +
  String(Math.max(0, Math.floor(ms / 1000) % 60)).padStart(2, "0");
export const colorName = (n: number) => colors[n];
