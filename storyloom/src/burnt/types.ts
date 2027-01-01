// Local aliases keep the script readable. Opening a copy gives every entity a fresh ID.
export type MapId =
  "1812" | "1835" | "1871" | "1893" | "1893_downtown" | "1904" | "1933";
export interface Beat {
  id: string;
  chapter: string;
  year: MapId;
  anchor?: string;
  together?: string[];
  symbol: string;
  staging: `${"INT." | "EXT."} ${"DAY" | "NIGHT" | "DAWN" | "DUSK"}`;
  location: string;
  title: string;
  type: string; // sceneTypes.tsx
  arc: 0 | 1 | 2;
  cast: string[];
  objects: string[];
  goal: string; // playable objective, imperative sentence
  action: string;
  lines: [speaker: string, line: string][];
  play: number; // minutes
  turn: [actor: string, shift: string, value: -2 | -1 | 0 | 1 | 2];
  // Without choices or next, advance to the following beat. Explicit null ends a run.
  next?: string | null;
  choices?: [
    actor: string,
    label: string,
    consequence: string,
    target: string,
  ][];
}
export interface Campaign {
  title: string; // Burnt Records · ...
  genre: string;
  art: number;
  hook: string;
  theme: string;
  setting: string; // mixer, e.g. "a steam tunnel beneath Chicago"
  prop: string; // "a brass dial"
  goal: string; // "save ..."
  problem: string; // "the Trust ..."
  change: string; // "choose ..."
  cast: Record<string, [name: string, role: string, notes: string]>;
  objects: Record<string, string>; // alias -> name
  arcs: [string, string, string];
  scenes: Beat[];
}
