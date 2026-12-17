import { type Seat, type Game, type Rules } from "./engine";
export type Message = {
  id: string;
  author: string;
  name: string;
  text: string;
  at: number;
  reaction?: boolean;
};
export type Room = {
  code: string;
  name: string;
  host: string;
  rules: Rules;
  seats: Seat[];
  public: boolean;
  locked: boolean;
  created: number;
  chat: Message[];
  game?: Game;
  votes: string[];
  cup?: string;
  version: number;
  spectators: string[];
};
export type Stats = {
  matches: number;
  wins: number;
  seconds: number;
  thirds: number;
  fourths: number;
  captures: number;
  homes: number;
  sixes: number;
  streak: number;
  best: number;
  playtime: number;
  ranked: number;
  team: number;
  cups: number;
  modes: Record<string, number>;
};
export type History = {
  id: string;
  mode: string;
  at: number;
  place: number;
  players: string[];
  xp: number;
  coins: number;
  rating: number;
  captures: number;
  homes: number;
  unlocks: string[];
  duration: number;
};
export type Person = {
  id: string;
  name: string;
  avatar: number;
  region: string;
  private: boolean;
  rating: number;
  highest: number;
  xp: number;
  created: number;
  stats: Stats;
  history: History[];
  equip: Record<string, string>;
  online?: boolean;
  playing?: boolean;
};
export type Profile = Person & {
  email: string;
  verified: boolean;
  admin: boolean;
  coins: number;
  inventory: string[];
  badges: string[];
  friends: string[];
  requests: string[];
  blocked: string[];
  notices: { text: string; code?: string }[];
  ledger: { reason: string; at: number; amount: number }[];
  missions: Record<string, number>;
};
export type Cup = {
  id: string;
  name: string;
  time: number;
  size: number;
  ids: string[];
  ready: string[];
  rounds: { ids: string[]; code: string; winner?: string }[][];
  winner?: string;
  closed?: string;
  host: string;
  visibility: string;
  format: string;
  points: Record<string, number>;
};
export const rank = (r: number) =>
  [
    "Bronze",
    "Silver",
    "Gold",
    "Platinum",
    "Diamond",
    "Master",
    "Grandmaster",
    "Legend",
  ][Math.min(7, Math.max(0, Math.floor((r - 1000) / 100)))];
export const level = (xp: number) => 1 + Math.floor(xp / 250);
export const catalog = [
  ["Ocean", "Board", 80, "🌊"],
  ["Royal", "Board", 150, "👑"],
  ["Midnight", "Board", 200, "🌌"],
  ["Pearl", "Tokens", 60, "💎"],
  ["Gold", "Dice", 80, "🎲"],
  ["Supernova", "Capture", 80, "💥"],
  ["Spark", "Roll", 70, "✨"],
  ["Lagoon", "Emoji", 45, "🐬"],
  ["Aurora", "Frame", 50, "🌈"],
  ["Sunset", "Banner", 60, "🌇"],
  ["Trailblazer", "Title", 100, "⚡"],
  ["Comet", "Trail", 70, "☄️"],
  ["Starlight", "Victory", 100, "🎆"],
  ["Dragon", "Avatar", 85, "🐉"],
  ["Party", "Stickers", 70, "🥳"],
  ["Chimes", "Sound", 60, "🔔"],
  ["Moonrise", "Music", 100, "🎵"],
] as const;
export const badges: [string, keyof Stats | "rating", number][] = [
  ["First Victory", "wins", 1],
  ["Capture King", "captures", 100],
  ["Lucky Six", "sixes", 100],
  ["Unstoppable", "best", 5],
  ["Home Sweet Home", "homes", 100],
  ["Team Player", "team", 10],
  ["Tournament Champion", "cups", 1],
  ["Veteran", "matches", 500],
  ["Grandmaster", "rating", 1600],
];
export type Settings = {
  light: boolean;
  quiet: boolean;
  motion: boolean;
  symbols: boolean;
  haptic: boolean;
  music: boolean;
  volume: number;
};
export const initial: Settings = {
  light: false,
  quiet: false,
  motion: false,
  symbols: false,
  haptic: false,
  music: false,
  volume: 65,
};
export type Send = (event: string, data?: Record<string, unknown>) => void;
