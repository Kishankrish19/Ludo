import { leaveParty } from "./party";
import { randomUUID, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { parse, serialize } from "cookie";
import { z } from "zod";
import { createTransport } from "nodemailer";
import { save, get, all, type User } from "./store";
import { name, signin } from "./schemas";
import { digest, occupied, inCup } from "./matches";
import type { Response } from "express";
const token = () => randomBytes(32).toString("hex");
const derive = promisify(scrypt);
export async function hash(password: string, salt = token()) {
  return (
    salt + "." + ((await derive(password, salt, 64)) as Buffer).toString("hex")
  );
}
export async function verify(password: string, stored: string) {
  return timingSafeEqual(
    Buffer.from(await hash(password, stored.split(".")[0])),
    Buffer.from(stored),
  );
}
export function guest(): User {
  return {
    id: randomUUID(),
    name: "Guest " + randomBytes(3).toString("hex").toUpperCase(),
    avatar: 0,
    region: "",
    private: false,
    rating: 1000,
    highest: 1000,
    xp: 0,
    created: Date.now(),
    stats: {
      matches: 0,
      wins: 0,
      seconds: 0,
      thirds: 0,
      fourths: 0,
      captures: 0,
      homes: 0,
      sixes: 0,
      streak: 0,
      best: 0,
      playtime: 0,
      ranked: 0,
      cups: 0,
      team: 0,
      modes: {},
    },
    history: [],
    equip: {},
    email: "",
    verified: false,
    coins: 0,
    inventory: [],
    badges: [],
    friends: [],
    requests: [],
    blocked: [],
    notices: [],
    ledger: [],
    missions: {},
  };
}
export const sessionKey = (cookie?: string) =>
  digest(parse(cookie || "").skies || "");
export function identity(key: string) {
  const s = get("Session", key);
  if (!s || s.expires <= Date.now()) return;
  const u = get("Account", s.owner);
  if (u && !u.ban) return u;
}
export const admin = (u: User) =>
  !!(u.verified && u.email && u.email === process.env.ADMIN_EMAIL);
export function self(u: User) {
  const { hash, secret, ...view } = u;
  return { ...view, admin: admin(u) };
}
function issue(u: User, key: string, res: Response) {
  const value = token(),
    maxAge = u.email ? 2592000 : 604800;
  save("Session", key);
  save("Session", digest(value), {
    owner: u.id,
    expires: Date.now() + maxAge * 1000,
  });
  save("Account", u.id, u);
  res.setHeader(
    "Set-Cookie",
    serialize("skies", value, {
      maxAge,
      httpOnly: true,
      secure:
        process.env.RENDER === "true" || process.env.SECURE_COOKIE === "true",
      sameSite: "strict",
      path: "/",
    }),
  );
  return self(u);
}
function challenge(u: User, purpose: string) {
  const value = token();
  u.secret = { purpose, digest: digest(value), end: Date.now() + 1800000 };
  save("Account", u.id, u);
  if (process.env.SMTP_URL) {
    void createTransport(process.env.SMTP_URL)
      .sendMail({
        from: process.env.MAIL_FROM,
        to: u.email,
        subject: "Ludo Skies • " + purpose,
        text: "Your single-use code (30 minutes)\n" + value,
      })
      .catch(() => console.error("Email delivery failed"));
  } else if (
    process.env.NODE_ENV !== "production" &&
    process.env.RENDER !== "true"
  )
    console.log("Local email", purpose, u.email, value);
}
export async function auth(
  path: string,
  data: any,
  key: string,
  res: Response,
) {
  const u = identity(key);
  if (path === "guest") {
    if (u) return self(u);
    return issue(guest(), key, res);
  }
  if (path === "logout") {
    save("Session", key);
    return {};
  }
  if (path === "register" && u && !u.email) {
    const d = signin.parse(data);
    if (all("Account").some((a) => a.email === d.email))
      throw Error("Email unavailable");
    u.name = name.parse(data.name);
    u.email = d.email;
    u.hash = await hash(d.password);
    challenge(u, "verify");
    return issue(u, key, res);
  }
  if (path === "login") {
    const d = signin.parse(data);
    const a = all("Account").find((a) => a.email === d.email);
    if (!a?.hash || !(await verify(d.password, a.hash)) || a.ban)
      throw Error("Invalid credentials");
    return issue(a, key, res);
  }
  if (path === "forgot") {
    const email = z.email().toLowerCase().parse(data.email);
    const a = all("Account").find((a) => a.email === email);
    if (a) challenge(a, "reset");
    return {};
  }
  if (path === "resend" && u?.email && !u.verified) {
    challenge(u, "verify");
    return {};
  }
  if (path === "verify" || path === "reset") {
    const code = digest(z.string().length(64).parse(data.code));
    const a = all("Account").find(
      (a) =>
        a.secret?.digest === code &&
        a.secret.purpose === path &&
        a.secret.end > Date.now(),
    );
    if (!a || a.ban || (path === "verify" && a.id !== u?.id))
      throw Error("Invalid or expired code");
    delete a.secret;
    a.verified = true;
    if (path === "reset") {
      a.hash = await hash(z.string().min(10).max(128).parse(data.password));
      revoke(a.id);
    }
    return issue(a, key, res);
  }
  if (path === "delete" && u) {
    if (occupied(u.id) || inCup(u.id)) throw Error("Leave your match first");
    if (
      u.hash &&
      !(await verify(z.string().max(128).parse(data.password), u.hash))
    )
      throw Error("Incorrect password");
    revoke(u.id);
    leaveParty(u);
    save("Account", u.id);
    for (const other of all("Account")) {
      other.invites = other.invites?.filter((i) => i !== u.id);
      for (const k of ["friends", "blocked", "requests"] as const)
        other[k] = other[k].filter((i) => i !== u.id);
      save("Account", other.id, other);
    }
    return {};
  }
  throw Error("Invalid account action");
}
export function revoke(id: string) {
  for (const [key, s] of sessions()) if (s.owner === id) save("Session", key);
}
import { sessions } from "./store";
