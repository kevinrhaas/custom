import type { Scene, Story } from "../model";
import type { MapId } from "./types";
import "./play.css";

const stops: [MapId, string][] = [
  ["1812", "1812"],
  ["1835", "1835"],
  ["1871", "1871"],
  ["1893_downtown", "1893 City"],
  ["1893", "1893 Fair"],
  ["1904", "1904"],
  ["1933", "1933"],
];

// Use the actual play history, never the manuscript order. Revisiting a map
// rewinds to the last scene played there, with the right decisions intact.
export function Timeline({
  s,
  path,
  rewind,
}: {
  s: Story;
  path: Scene[];
  rewind: (index: number) => void;
}) {
  const locations = new Map(
    s.items
      .filter((p) => p.kind === "Locations" && p.gameMap)
      .map((p) => [p.id, p.gameMap!]),
  );
  const latest = new Map<string, number>();
  path.forEach((c, i) => {
    for (const ref of c.refs) {
      const key = locations.get(ref);
      if (key) latest.set(key, i);
    }
  });
  return (
    <nav className="eraTrack" aria-label="Chicago 4D timeline">
      {stops.map(([key, label]) => {
        const index = latest.get(key);
        const here = index === path.length - 1;
        const hint = here
          ? "Current scene"
          : index === undefined
            ? "Unvisited"
            : "Rewind to " + path[index].title;
        return (
          <button
            key={key}
            type="button"
            disabled={index === undefined || here}
            aria-current={here ? "step" : undefined}
            aria-label={label + " · " + hint}
            title={hint}
            onClick={() => index !== undefined && rewind(index)}
          >
            {label.split(" ").map((part) => (
              <span key={part}>{part}</span>
            ))}
          </button>
        );
      })}
    </nav>
  );
}
