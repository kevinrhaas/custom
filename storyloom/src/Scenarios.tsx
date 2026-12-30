import { useMemo, useState } from "react";
import {
  ArrowRight,
  GitBranch,
  ChevronLeft,
  ChevronRight,
  BookOpen,
} from "lucide-react";
import { alternatives, phases, scenarioDraft } from "./alternatives";
import type { Story } from "./model";

export function ScenarioBrowser({
  s,
  start,
  visit,
  save,
}: {
  s: Story;
  start: string;
  visit: (id: string, read?: boolean) => void;
  save: (draft: Story, root: string, label: string) => void;
}) {
  const paths = useMemo(() => alternatives(s), [s]);
  const origin = s.scenes.find((c) => c.id === start);
  const initial =
    paths.find(
      (p) => p.root === origin?.alternative?.root || p.from.id === start,
    ) ??
    paths.find((p) => s.scenes.indexOf(p.from) >= s.scenes.indexOf(origin!)) ??
    paths[0];
  const [picked, pick] = useState(initial?.root),
    [query, search] = useState(""),
    [who, filter] = useState("");
  const actors = [...new Map(paths.map((v) => [v.actor?.id, v.actor])).values()]
    .filter((p) => p !== undefined)
    .sort((a, b) => a.name.localeCompare(b.name));
  const results = paths.filter(
    (p) =>
      (!who || p.actor?.id === who) &&
      [
        p.actor?.name,
        p.original,
        p.label,
        p.from.title,
        p.from.source?.heading,
        p.target?.title,
        ...p.beats.map((c) => c.text),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const path = results.find((v) => v.root === picked) ?? results[0];
  const index = results.indexOf(path);
  // Only decisions reachable by following source links belong in this list.
  const later = useMemo(() => {
    if (!path) return [];
    const links = new Map<string, string[]>();
    const source = new Set(
      s.scenes.filter((c) => !c.alternative).map((c) => c.id),
    );
    for (const e of s.edges) {
      if (!source.has(e.to)) continue;
      const out = links.get(e.from) || [];
      out.push(e.to);
      links.set(e.from, out);
    }
    const reached = new Set([path.from.id]);
    for (const id of reached)
      for (const next of links.get(id) || []) reached.add(next);
    const cast = new Set(path.beats.flatMap((c) => c.refs));
    return paths.filter(
      (p) =>
        p.from !== path.from &&
        reached.has(p.from.id) &&
        p.beats.some((c) => c.refs.some((id) => cast.has(id))),
    );
  }, [path, s, paths]);

  const name = (p: typeof path) =>
    (p.actor?.name || "Choice") + " · " + p.label;
  return (
    <div className="scenarios">
      <small>
        {s.title} · {paths.length} alternate paths
      </small>
      <div className="pathFilters">
        <select
          aria-label="Decision maker"
          value={who}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All decision makers</option>
          {actors.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {paths.filter((v) => v.actor === p).length}
            </option>
          ))}
        </select>
        <input
          aria-label="Search decisions"
          value={query}
          placeholder="Find a choice or consequence…"
          onChange={(e) => search(e.target.value)}
        />
      </div>
      {!path ? (
        <p>
          No matching branches.{" "}
          <button
            onClick={() => {
              filter("");
              search("");
            }}
          >
            Clear filters
          </button>
        </p>
      ) : (
        <>
          <div className="row">
            <button
              aria-label="Previous decision"
              onClick={() =>
                pick(
                  results[(index + results.length - 1) % results.length].root,
                )
              }
            >
              <ChevronLeft />
            </button>
            <select
              aria-label="Compare a decision"
              value={path.root}
              onChange={(e) => pick(e.target.value)}
            >
              {results.map((p, i) => (
                <option value={p.root} key={p.root}>
                  {i + 1} / {results.length} · {name(p)}
                </option>
              ))}
            </select>
            <button
              aria-label="Next decision"
              onClick={() => pick(results[(index + 1) % results.length].root)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="pathSource">
            <button
              title="Read original passage"
              onClick={() => visit(path.from.id, true)}
            >
              <BookOpen /> {s.scenes.indexOf(path.from) + 1} · {path.from.title}
            </button>
            <span>{path.actor?.name}</span>
          </div>
          <div className="pathSplit">
            <div>
              <small>
                {s.edition === "The Intercept"
                  ? "Source situation"
                  : "Published choice"}
              </small>
              <h3>{path.original}</h3>
            </div>
            <div>
              <small>What if</small>
              <h3>{path.label}</h3>
            </div>
          </div>
          <div className="pathSteps">
            {path.beats.map((c, i) => (
              <div key={c.id}>
                <small>{phases[i]}</small>
                <p>{c.text || c.summary}</p>
                {i === 1 && path.target && (
                  <button
                    title="Compare with the source"
                    onClick={() => visit(path.target!.id, true)}
                  >
                    Reimagines #{s.scenes.indexOf(path.target) + 1} ·{" "}
                    {path.target.title} <ArrowRight />
                  </button>
                )}
              </div>
            ))}
          </div>
          {later.length > 0 && (
            <details className="revisit" key={path.root}>
              <summary>
                {later.length} related{" "}
                {later.length === 1 ? "decision" : "decisions"} to revisit
              </summary>
              <small>
                These choices share characters and are reachable in the source.
                Choose one to compare its own alternative.
              </small>
              <div>
                {later.map((p) => (
                  <button
                    key={p.root}
                    onClick={() => {
                      filter("");
                      search("");
                      pick(p.root);
                    }}
                  >
                    #{s.scenes.indexOf(p.from) + 1} · {p.actor?.name} ·{" "}
                    {p.original} <ArrowRight />
                  </button>
                ))}
              </div>
            </details>
          )}
          <small>
            These three beats are an alternate outline. A new draft keeps the
            lead-in, replaces the decision passage and follows this ending.
          </small>
          <div className="row wrap">
            <button onClick={() => visit(path.from.id)}>Show decision</button>
            <button onClick={() => visit(path.root)}>
              <GitBranch />
              Preview in Flow
            </button>
            <div className="grow" />
            <button
              className="primary"
              onClick={() =>
                save(scenarioDraft(s, path), path.root, path.label)
              }
            >
              Save alternate draft
            </button>
          </div>
        </>
      )}
    </div>
  );
}
