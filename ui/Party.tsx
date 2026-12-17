import { useState, useEffect } from "react";
import { Avatar } from "./common";
import { useGame } from "./context";
import type { partyView } from "../server/party";
export default function Party() {
  const { user: u, api, room, open, toast } = useGame();
  const [party, set] = useState<ReturnType<typeof partyView>>();
  useEffect(() => {
    void api("party").then(set);
  }, [api, u]);
  async function change(op: string, target?: string) {
    const result = await api("party", { op, target });
    if (result) {
      set(result);
      if (op === "summon") toast("Party invitations sent");
    }
  }
  if (!party) return null;
  return (
    <div className="stack">
      {party.invites.map((p) => (
        <div className="line between" key={p.id}>
          <span>{p.name} · Party invite</span>
          <button onClick={() => change("accept", p.id)}>Join</button>
          <button onClick={() => change("decline", p.id)}>Decline</button>
        </div>
      ))}
      {party.leader ? (
        <details open>
          <summary>Your party · {party.members.length}/7</summary>
          {party.members.map((p) => (
            <div className="row py-2" key={p.id}>
              <Avatar n={p.avatar} online={p.online} />
              {p.name}{" "}
              {p.id === party.leader
                ? "• Leader"
                : party.leader === u!.id && (
                    <button onClick={() => change("remove", p.id)}>
                      Remove
                    </button>
                  )}
            </div>
          ))}
          <div className="row flex-wrap">
            {party.leader === u!.id &&
              (room ? (
                <button className="btn gold" onClick={() => change("summon")}>
                  Invite party to room
                </button>
              ) : (
                <button
                  className="btn gold"
                  onClick={() => open("Create Room")}
                >
                  Create Room
                </button>
              ))}
            <button onClick={() => change("leave")}>
              {u!.id === party.leader ? "Disband party" : "Leave party"}
            </button>
          </div>
        </details>
      ) : (
        <small>
          Open a friend’s profile to invite them to a persistent party of up to
          seven.
        </small>
      )}
    </div>
  );
}
