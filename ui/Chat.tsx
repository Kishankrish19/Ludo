import { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Send } from "lucide-react";
import { useGame } from "./context";
type VoiceProps = { onLive?: (live: boolean) => void };
function Voice({ onLive }: VoiceProps) {
  const { room: r, user: u, socket, send, toast } = useGame();
  const [stream, set] = useState<MediaStream>(),
    [muted, mute] = useState(false);
  const mounted = useRef(false);
  const [joining, join] = useState(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      onLive?.(false);
    };
  }, [onLive]);
  useEffect(() => {
    onLive?.(!!stream);
  }, [onLive, stream]);
  const peers = useRef(
    new Map<string, { pc: RTCPeerConnection; a: HTMLAudioElement }>(),
  );
  const ids = r!.seats
    .filter((p) => p.id !== u!.id && !p.bot && !u!.blocked.includes(p.id))
    .map((p) => p.id);
  useEffect(() => {
    if (!stream || !socket) return;
    const signal = (to: string, signal: any) =>
      send("voice:signal", { to, signal });
    const connect = (id: string) => {
      const pc = new RTCPeerConnection({ iceServers: u?.iceServers || [] }),
        a = new Audio();
      peers.current.set(id, { pc, a });
      pc.ontrack = (e) => {
        a.srcObject = e.streams[0];
        void a.play().catch(() => toast("Allow audio playback"));
      };
      pc.onicecandidate = (e) => {
        if (e.candidate) signal(id, { candidate: e.candidate.toJSON() });
      };
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      return pc;
    };
    async function receive({ from, signal: s }: any) {
      if (!ids.includes(from)) return;
      try {
        if (s.bye) {
          peers.current.get(from)?.pc.close();
          peers.current.delete(from);
          return;
        }
        if (s.hello && from > u!.id) {
          signal(from, { hello: true });
          return;
        }
        if (s.hello || s.description?.type === "offer") {
          peers.current.get(from)?.pc.close();
          peers.current.delete(from);
        }
        const pc = peers.current.get(from)?.pc || connect(from);
        if (s.hello) {
          await pc.setLocalDescription(await pc.createOffer());
          signal(from, { description: pc.localDescription });
        }
        if (s.description) {
          await pc.setRemoteDescription(s.description);
          if (s.description.type === "offer") {
            await pc.setLocalDescription(await pc.createAnswer());
            signal(from, { description: pc.localDescription });
          }
        }
        if (s.candidate) await pc.addIceCandidate(s.candidate);
      } catch {
        toast("Voice connection failed");
      }
    }
    socket.on("voice:signal", receive);
    ids.forEach((id) => signal(id, { hello: true }));
    return () => {
      socket.off("voice:signal", receive);
      peers.current.forEach(({ pc, a }, id) => {
        pc.close();
        a.pause();
        signal(id, { bye: true });
      });
      peers.current.clear();
    };
  }, [stream, socket, ids.join()]);
  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);
  return (
    <>
      <div className="row">
        <button
          className="btn"
          disabled={joining}
          onClick={async () => {
            if (stream) set(undefined);
            else
              try {
                join(true);
                const audio = await navigator.mediaDevices.getUserMedia({
                  audio: true,
                });
                if (!mounted.current) {
                  audio.getTracks().forEach((t) => t.stop());
                  return;
                }
                set(audio);
                mute(false);
              } catch {
                toast("Microphone unavailable or denied");
              } finally {
                join(false);
              }
          }}
        >
          <Mic size={17} />
          {stream ? "Leave voice" : "Join voice"}
        </button>
        {stream && (
          <button
            onClick={() => {
              stream.getAudioTracks().forEach((t) => (t.enabled = muted));
              mute(!muted);
            }}
          >
            <MicOff />
            {muted ? "Unmute" : "Mute"}
          </button>
        )}
      </div>
      {stream &&
        r!.seats
          .filter((p) => ids.includes(p.id))
          .map((p) => (
            <label key={p.id}>
              {p.name}
              <input
                type="range"
                aria-label={p.name + " volume"}
                defaultValue={100}
                onChange={(e) => {
                  const a = peers.current.get(p.id)?.a;
                  if (a) a.volume = +e.target.value / 100;
                }}
              />
            </label>
          ))}
    </>
  );
}
export default function Chat({
  onLive,
  visible = true,
}: VoiceProps & { visible?: boolean }) {
  const { room: r, user: u, settings, send } = useGame(),
    [text, set] = useState(""),
    [hidden, hide] = useState<string[]>([]);
  const player = r!.seats.some((p) => p.id === u?.id),
    bottom = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (bottom.current) bottom.current.scrollTop = bottom.current.scrollHeight;
  }, [r?.chat.at(-1)?.id, visible]);
  if (settings.quiet) return <p>Communication off in Settings</p>;
  return (
    <>
      {r!.rules.chat && (
        <>
          <div className="messages" ref={bottom}>
            {!r!.chat.length && <small>Say hello to the room</small>}
            {r!.chat
              .filter((m) => !hidden.includes(m.author))
              .map((m) => (
                <p key={m.id}>
                  <b>{m.name}</b> {m.text}
                </p>
              ))}
          </div>
          {player && (
            <>
              <div className="row flex-wrap">
                {[
                  "👋",
                  "😄",
                  "👏",
                  "❤️",
                  "Good luck!",
                  "Nice move!",
                  "Great roll!",
                  "Your turn!",
                  "Well played!",
                  "Good game!",
                  "Rematch?",
                  ...(u?.equip.Emoji ? ["🐬", "🦀", "🏝️", "🌊"] : []),
                  ...(u?.equip.Stickers ? ["🥳", "🪩", "🎊"] : []),
                ].map((t) => (
                  <button
                    key={t}
                    className={
                      !settings.motion && ["🥳", "🪩", "🎊"].includes(t)
                        ? "partyEmoji"
                        : ""
                    }
                    onClick={() => send("reaction:send", { text: t })}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (text.trim()) send("chat:send-message", { text });
                  set("");
                }}
              >
                <input
                  placeholder="Message"
                  aria-label="Message"
                  maxLength={240}
                  value={text}
                  onChange={(e) => set(e.target.value)}
                />
                <button aria-label="Send" className="icon">
                  <Send />
                </button>
              </form>
              {r!.seats
                .filter((p) => p.id !== u?.id && !p.bot)
                .map((p) => (
                  <button
                    key={p.id}
                    onClick={() =>
                      hide(
                        hidden.includes(p.id)
                          ? hidden.filter((i) => i !== p.id)
                          : [...hidden, p.id],
                      )
                    }
                  >
                    {hidden.includes(p.id) ? "Unmute" : "Mute"} {p.name}
                  </button>
                ))}
            </>
          )}
        </>
      )}
      {r!.rules.voice && player && !u?.muted && <Voice onLive={onLive} />}
    </>
  );
}
