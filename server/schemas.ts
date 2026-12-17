import { z } from "zod";
import { config } from "./store";
import type { Rules } from "../game/engine";
export const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
export const name = z
  .string()
  .trim()
  .min(2)
  .max(24)
  .regex(/^[\p{L}\p{N} _.'-]+$/u);
const b = z.boolean(),
  seconds = z.int().min(5).max(120);
export const mode = z.enum(["Quick", "Classic", "Team", "Chaos", "Custom"]);
export const rules = z.object({
  mode,
  count: z.int().min(2).max(7),
  tokens: z.int().min(1).max(4),
  turn: seconds,
  roll: seconds,
  select: seconds,
  release: z.enum(["Six", "One or six", "Any"]),
  six: b,
  capture: b,
  home: b,
  triple: b,
  exact: b,
  stars: b,
  block: b,
  auto: b,
  bots: b,
  level: z.enum(["Easy", "Medium", "Hard"]),
  spectate: b,
  voice: b,
  chat: b,
  grace: z.int().min(10).max(300),
  all: b,
  theme: z.enum(["Sky", "Ocean", "Royal", "Midnight"]),
  powers: b,
});
export const roomInput = z.object({
  name,
  public: b,
  password: z.string().max(64).optional(),
  rules,
});
export function allowed(r: Rules, owned: string[]) {
  if (config().disabled.includes(r.mode)) throw Error("Mode paused");
  if (r.mode === "Team" && (r.count !== 4 || r.tokens !== 4))
    throw Error("Teams require four players with four tokens");
  if (r.theme !== "Sky" && !owned.includes(r.theme))
    throw Error("Unlock that board first");
  if (r.mode !== "Chaos") r.powers = false;
}
export const entry = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6}$/),
  password: z.string().max(64).optional(),
  watch: b.optional(),
});
export const action = z.object({
  requestId: id,
  version: z.int().nonnegative(),
  game: id.optional(),
  token: z.int().min(0).max(3).optional(),
  option: z.int().min(0).max(127).optional(),
});
export const queue = z.object({
  mode: z.enum(["Quick", "Classic", "Ranked", "Chaos", "Team"]),
  count: z.int().min(2).max(7),
  ping: z.int().min(0).max(5000).default(0),
});
export const string = z.string().trim().min(1).max(240);
export const signin = z.object({
  email: z.email().toLowerCase().max(200),
  password: z.string().min(10).max(128),
});
export const edit = z.object({
  name,
  avatar: z.int().min(0).max(11),
  private: b,
  region: z.string().trim().max(32),
});
export const cupInput = z.object({
  name,
  size: z.union([
    z.literal(4),
    z.literal(8),
    z.literal(16),
    z.literal(32),
    z.literal(64),
  ]),
  time: z.int(),
  format: z.enum(["Elimination", "Qualification", "Points"]),
  visibility: z.enum(["Public", "Friends", "Private"]),
});
