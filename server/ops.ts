import { createHmac } from "node:crypto";
import { randomUUID } from "node:crypto";
import { save } from "./store";
export function voiceServers(id: string) {
  const urls = process.env.TURN_URLS?.split(",").filter((v) =>
      /^turns?:/.test(v),
    ),
    secret = process.env.TURN_SECRET;
  const username = Math.floor(Date.now() / 1000 + 7200) + ":" + id;
  const stun = process.env.STUN_URL ? [{ urls: process.env.STUN_URL }] : [];
  if (!urls?.length || !secret) return stun;
  return [
    ...stun,
    {
      urls,
      username,
      credential: createHmac("sha1", secret).update(username).digest("base64"),
    },
  ];
}
const recent: { at: number; event: string }[] = [];
export function fault(event: string) {
  recent.unshift({ at: Date.now(), event });
  recent.splice(100);
  console.error(JSON.stringify({ level: "error", event, at: Date.now() }));
}
export function incident(actor: string, event: string) {
  save("Audit", randomUUID(), {
    actor,
    op: "security",
    value: event,
    now: Date.now(),
  });
}
export const faults = () => recent;
