import { Howl } from "howler";
import type { Settings } from "../game/shared";
const bank = new Map<string, Howl>();
const notes = {
  roll: [205, 135, 245, 170, 114, 307, 120],
  step: [440, 530],
  hit: [330, 260, 195, 138],
  win: [392, 494, 587, 784, 988, 1175],
  six: [587, 740, 880],
  music: [
    293, 440, 587, 659, 554, 440, 370, 440, 246, 370, 494, 554, 494, 370, 330,
    370,
  ],
  click: [600],
};
function sound(key: keyof typeof notes, alt = false) {
  const id = key + Number(alt);
  if (!bank.has(id)) {
    const tones = notes[key],
      rate = 16000,
      time =
        key === "music"
          ? 0.45
          : key === "win"
            ? 0.14
            : key === "roll"
              ? 0.07
              : 0.087;
    const length = Math.round(rate * time) * tones.length,
      bytes = new Uint8Array(44 + length * 2),
      view = new DataView(bytes.buffer);
    function str(at: number, s: string) {
      [...s].forEach((c, i) => (bytes[at + i] = c.charCodeAt(0)));
    }
    function n(at: number, v: number, short = false) {
      if (short) view.setUint16(at, v, true);
      else view.setUint32(at, v, true);
    }
    str(0, "RIFF");
    n(4, bytes.length - 8);
    str(8, "WAVEfmt ");
    n(16, 16);
    n(20, 1, true);
    n(22, 1, true);
    n(24, rate);
    n(28, rate * 2);
    n(32, 2, true);
    n(34, 16, true);
    str(36, "data");
    n(40, length * 2);
    for (let i = 0; i < length; i++) {
      const t = (i / rate) % time,
        a =
          2 *
          Math.PI *
          t *
          tones[Math.floor(i / (rate * time))] *
          (alt ? 1.5 : 1);
      const y =
        Math.sin(a) +
        0.24 * Math.sin(2 * a) +
        (key === "roll" ? 0.65 * Math.sin(a * 8.3) : 0);
      view.setInt16(
        44 + i * 2,
        14500 * y * Math.min(1, t * 400) * Math.exp((-6 * t) / time),
        true,
      );
    }
    const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
    bank.set(
      id,
      new Howl({ src: [url], format: ["wav"], loop: key === "music" }),
    );
  }
  return bank.get(id)!;
}
export function play(key: keyof typeof notes, s: Settings, alt = false) {
  if (s.volume) {
    const h = sound(key, alt);
    h.volume(s.volume / 100);
    h.play();
  }
  if (s.haptic && key !== "click") navigator.vibrate?.(30);
}
export function music(s: Settings, alt: boolean) {
  for (const [id, h] of bank) if (id.startsWith("music")) h.stop();
  if (s.music) {
    const h = sound("music", alt);
    h.volume(s.volume / 500);
    h.play();
  }
}
