import { useEffect, useRef, useState } from "react";
import { records } from "./link";

// Sentence cues in the five local recordings, relative to the first spoken word.
const cuts = [
  [0, 1.47, 3.82, 6.1, 8.42, 11.5],
  [0, 2.5, 5.02, 7.44, 9.93],
  [0, 2.48, 7.1],
  [0, 2.05, 3.02, 4.2, 7.88],
  [0, 3.39, 5.6, 9.33],
];
const leadIn = 1.75;
export function caption(i: number, elapsed: number) {
  const t = elapsed - (i === 0 ? leadIn : 0);
  if (t < 0) return "[Two short rings]";
  const lines = records[i][1].split(/(?<=\.) |(?<=private line,) /);
  const next = cuts[i].findIndex((at) => at > t);
  return lines[next < 0 ? lines.length - 1 : next - 1];
}

export function useReel() {
  const [playing, set] = useState<number>();
  const [missing, fail] = useState(false);
  const [line, subtitle] = useState("");
  const active = useRef<HTMLAudioElement | null>(null);
  function stop() {
    active.current?.pause();
    active.current = null;
    set(undefined);
    subtitle("");
  }
  useEffect(
    () => () => {
      active.current?.pause();
      active.current = null;
    },
    [],
  );
  function start(index: number) {
    stop();
    fail(false);
    const a = new Audio("./bell/" + index + ".mp3");
    active.current = a;
    set(index);
    subtitle(caption(index, 0));
    a.ontimeupdate = () => {
      if (active.current === a) subtitle(caption(index, a.currentTime));
    };
    a.onended = () => {
      if (active.current === a) stop();
    };
    a.play().catch(() => {
      if (active.current === a) {
        stop();
        fail(true);
      }
    });
  }
  return { playing, missing, line, start, stop };
}
