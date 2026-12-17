import { get, save, type User } from "./store";
import { notify } from "./rewards";
import { lobby, online } from "./matches";
import { z } from "zod";
import { id } from "./schemas";
function member(id: string) {
  const a = get("Account", id);
  if (!a || a.ban) throw Error("Party member unavailable");
  return a;
}
export function partyView(u: User) {
  const describe = (key: string) => {
    const a = get("Account", key);
    if (!a || a.ban || a.blocked.includes(u.id) || u.blocked.includes(key))
      return [];
    return [{ id: key, name: a.name, avatar: a.avatar, online: online(key) }];
  };
  const leader = u.leader && get("Account", u.leader);
  return {
    leader: leader ? leader.id : "",
    members: leader
      ? [leader.id, ...(leader.group || [])].flatMap(describe)
      : [],
    invites: (u.invites || [])
      .filter((k) => u.friends.includes(k))
      .flatMap(describe),
  };
}
function disband(u: User) {
  for (const id of u.friends) {
    const a = get("Account", id);
    if (a?.invites?.includes(u.id)) {
      a.invites = a.invites.filter((x) => x !== u.id);
      save("Account", id, a);
    }
  }
  for (const k of u.group || []) {
    const a = get("Account", k);
    if (a?.leader === u.id) {
      delete a.leader;
      save("Account", k, a);
    }
  }
  delete u.group;
  delete u.leader;
}
export function leaveParty(u: User) {
  if (u.leader === u.id) disband(u);
  else if (u.leader) {
    const host = get("Account", u.leader);
    if (host) {
      host.group = host.group?.filter((k) => k !== u.id);
      save("Account", host.id, host);
    }
    delete u.leader;
  }
  save("Account", u.id, u);
}
export function partyAction(u: User, body: unknown) {
  const { op, target } = z
    .object({
      op: z.enum(["invite", "accept", "decline", "leave", "summon", "remove"]),
      target: id.optional(),
    })
    .parse(body);
  if (op === "leave") leaveParty(u);
  else if (op === "summon") {
    const r = lobby(u.id);
    if (
      u.leader !== u.id ||
      !r ||
      r.game ||
      !r.seats.some((p) => p.id === u.id)
    )
      throw Error("Open a waiting room first");
    for (const k of u.group || []) {
      const a = member(k);
      if (a.leader === u.id && a.friends.includes(u.id))
        notify(a, u.name + " invited the party to " + r.name, r.code);
    }
  } else {
    const a = member(id.parse(target));
    if (
      !u.friends.includes(a.id) ||
      a.blocked.includes(u.id) ||
      u.blocked.includes(a.id)
    )
      throw Error("Choose a friend");
    if (op === "invite") {
      if (
        (u.leader && u.leader !== u.id) ||
        a.leader ||
        a.invites?.includes(u.id) ||
        (u.group?.length || 0) >= 6
      )
        throw Error("Party or invitation already active");
      u.leader = u.id;
      u.group ??= [];
      a.invites = [u.id, ...(a.invites || [])].slice(0, 20);
      notify(a, u.name + " sent a party invite. Open Friends to respond.");
    } else if (op === "remove") {
      if (u.leader !== u.id || a.leader !== u.id) throw Error("Leader only");
      u.group = u.group?.filter((k) => k !== a.id);
      delete a.leader;
    } else {
      if (!u.invites?.includes(a.id)) throw Error("Invitation expired");
      u.invites = u.invites.filter((k) => k !== a.id);
      if (op === "accept") {
        if (
          u.leader ||
          a.leader !== a.id ||
          !a.group ||
          a.group.length >= 6 ||
          a.group.some(
            (k) => u.blocked.includes(k) || member(k).blocked.includes(u.id),
          )
        )
          throw Error("Unable to join this party");
        a.group.push(u.id);
        u.leader = a.id;
        notify(a, u.name + " joined your party");
      }
    }
    save("Account", a.id, a);
  }
  save("Account", u.id, u);
  return partyView(u);
}
