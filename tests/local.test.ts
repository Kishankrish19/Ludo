import { expect, test, vi } from "vitest";
import { practice, localStep } from "../ui/local";
import { defaults, current } from "../game/engine";
test("hotseat and bots finish even when a player idles", () => {
  vi.useFakeTimers();
  try {
    for (const cpu of [true, false]) {
      let room = practice(defaults("Quick", 3), cpu);
      for (let i = 0; i < 4000 && room.game!.phase !== "done"; i++) {
        const g = room.game!;
        vi.setSystemTime(g.deadline + 1);
        room = localStep(room, "tick");
        expect(room.game!.version).toBe(g.version + 1);
        expect(current(g).out).toBeFalsy();
      }
      expect(room.game!.phase).toBe("done");
    }
  } finally {
    vi.useRealTimers();
  }
});
