import { test, expect, vi } from "vitest";
import { auth, sessionKey, identity, admin } from "../server/auth";
import { open, serial, close, get } from "../server/store";
import type { Response } from "express";
test("guest conversion, verification, protected identity, reset, revocation, deletion", async () => {
  process.env.LOCAL_DB = ":memory:";
  process.env.DATABASE_URL = "";
  process.env.REDIS_URL = "";
  process.env.SMTP_URL = "";
  const email = "admin@example.org",
    password = "correct horse battery";
  process.env.ADMIN_EMAIL = email;
  await open();
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  let cookie = "";
  const res = {
    setHeader: (k: string, v: string) => {
      if (k === "Set-Cookie") cookie = v.split(";")[0];
    },
  } as Response;
  const call = (path: string, d = {}) =>
    serial(() => auth(path, d, sessionKey(cookie), res));
  try {
    const u = (await call("guest")) as any;
    const old = sessionKey(cookie);
    const account = (await call("register", {
      name: "Cloud",
      email,
      password,
    })) as any;
    expect(account.id).toBe(u.id);
    expect(account.hash).toBeUndefined();
    expect(account.secret).toBeUndefined();
    expect(identity(old)).toBeUndefined();
    expect(admin(identity(sessionKey(cookie))!)).toBe(false);
    const code = log.mock.calls.at(-1)![3];
    await call("verify", { code });
    expect(admin(identity(sessionKey(cookie))!)).toBe(true);
    await expect(call("verify", { code })).rejects.toThrow();
    const key = sessionKey(cookie);
    await call("forgot", { email });
    await call("reset", {
      code: log.mock.calls.at(-1)![3],
      password: password + "new",
    });
    expect(identity(key)).toBeUndefined();
    await call("logout");
    await expect(call("login", { email, password })).rejects.toThrow();
    await call("login", { email, password: password + "new" });
    await call("delete", { password: password + "new" });
    expect(get("Account", u.id)).toBeUndefined();
  } finally {
    log.mockRestore();
    await close();
  }
}, 20000);
