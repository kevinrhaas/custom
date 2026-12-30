import { useState, useRef } from "react";
import { editions } from "./edition";
import { choiceLabel } from "./decisions";
import type { Story } from "./model";
export function Reader({
  s,
  start,
  flow,
  open,
  reveal,
}: {
  s: Story;
  start: string;
  flow: (id: string) => void;
  open: (type: string, id: string) => void;
  reveal: (id: string) => void;
}) {
  const [index, set] = useState(() =>
      Math.max(
        0,
        s.scenes.findIndex((c) => c.id === start),
      ),
    ),
    [group, filter] = useState(() =>
      s.scenes.find((v) => v.id === start)?.alternative ? "What if" : "",
    ),
    box = useRef<HTMLDivElement>(null);
  const meta = editions.get(s.edition || "")!;
  const groups = new Map<string, number[]>();
  s.scenes.forEach((v, j) => {
    for (const k of [
      ...(v.alternative ? ["What if"] : ["", v.source?.kind || "Scene"]),
      ...(v.choices?.length && !v.alternative ? ["Decisions"] : []),
    ]) {
      const list = groups.get(k) || [];
      list.push(j);
      groups.set(k, list);
    }
  });
  const byKind = [...groups.entries()];
  const cast = s.items.filter((p) => p.kind === "Characters");
  for (const person of cast) {
    const appearances: number[] = [],
      mentions: number[] = [];
    s.scenes.forEach((v, j) => {
      if (v.alternative) return;
      if (v.refs.includes(person.id)) appearances.push(j);
      else if (v.source?.mentions.includes(person.id)) mentions.push(j);
    });
    if (appearances.length) groups.set("actor-" + person.id, appearances);
    if (mentions.length) groups.set("mention-" + person.id, mentions);
  }
  const list =
    groups.get(group) ?? groups.get("") ?? groups.get("What if") ?? [];
  const i = list.includes(index) ? index : list[0],
    at = list.indexOf(i),
    c = s.scenes[i];
  const source =
    meta.slug === "lets-learn-english"
      ? [
          meta.url,
          "https://learningenglish.voanews.com/a/lets-learn-english-lesson-2-hello/3113733.html",
          "https://learningenglish.voanews.com/a/lets-learn-english-lesson-3-i-am-here/3126527.html",
        ][c?.source?.unit ?? i] || meta.url
      : meta.url;
  function go(j: number) {
    set(j);
    box.current?.scrollTo(0, 0);
  }
  if (!c)
    return (
      <div className="doc">
        <p>No scenes left in this copy.</p>
      </div>
    );
  const mentions = s.items.filter(
    (p) => c.source?.mentions.includes(p.id) && !c.refs.includes(p.id),
  );
  const nav = (
    <div className="row">
      <button disabled={!at} onClick={() => go(list[at - 1])}>
        ← Previous
      </button>
      <div className="grow" />
      {at + 1} / {list.length}
      <div className="grow" />
      <button
        disabled={at === list.length - 1}
        onClick={() => go(list[at + 1])}
      >
        Next →
      </button>
    </div>
  );
  return (
    <div ref={box} className="doc reader">
      <div className="homebody">
        <small>
          EDITABLE COPY ·{" "}
          <a href={source} target="_blank" rel="noreferrer">
            Source edition ↗
          </a>
        </small>
        <h1>{s.title}</h1>
        <p>
          {meta.author} · {meta.extent}
        </p>
        <small>
          {c.alternative
            ? c.alternative.step < 0
              ? "End of published route."
              : "Editorial what-if outline · Separate from the source text."
            : c.source
              ? "Cast includes speakers and silent participants. Other mentions are indexed separately."
              : "This copy uses the earlier passage index. Open a new copy from Templates for the scene map."}{" "}
          {meta.slug === "the-intercept" &&
            "Ink source. Links show possible jumps. Play does not evaluate Ink conditions."}
        </small>
        {groups.has("What if") && (
          <button className="whatIf" onClick={() => open("scenarios", c.id)}>
            What if · Compare decisions
          </button>
        )}
        <div className="editionNav">
          <select
            aria-label="Filter passages"
            value={groups.has(group) ? group : ""}
            onChange={(e) => {
              const value = e.target.value,
                next = groups.get(value)!;
              filter(value);
              go(next.includes(i) ? i : next[0]);
            }}
          >
            {byKind.map(([k, entries]) => (
              <option key={k} value={k}>
                {k || "Published passages"} · {entries.length}
              </option>
            ))}
            {["actor-", "mention-"].map((prefix) => (
              <optgroup
                key={prefix}
                label={
                  prefix === "actor-"
                    ? "Character appearances"
                    : "Other mentions"
                }
              >
                {cast.map((person) => {
                  const key = prefix + person.id,
                    entries = groups.get(key);
                  return entries ? (
                    <option key={key} value={key}>
                      {prefix === "mention-" ? "↗ " : ""}
                      {person.name} · {entries.length}
                    </option>
                  ) : null;
                })}
              </optgroup>
            ))}
          </select>
          <select
            aria-label="Go to passage"
            value={i}
            onChange={(e) => go(+e.target.value)}
          >
            {list.map((j) => (
              <option key={s.scenes[j].id} value={j}>
                {j + 1}. {s.scenes[j].title}
                {s.scenes[j].source &&
                s.scenes[j].source?.heading !== s.scenes[j].title
                  ? " — " + s.scenes[j].source?.heading
                  : ""}
              </option>
            ))}
          </select>
        </div>
        {nav}
        {c.alternative && (
          <div>
            <small>{c.beat}</small>
            <h2>{c.title}</h2>
          </div>
        )}
        {c.source && (
          <div>
            <small>
              {c.source.heading} · {c.sceneType || c.source.kind}
            </small>
            <h2>{c.title}</h2>
          </div>
        )}
        <div className="row wrap">
          <button onClick={() => flow(c.id)}>Show in Flow</button>
          <button onClick={() => reveal(c.id)}>Show in Freeform</button>
          <button onClick={() => open("scene", c.id)}>Edit passage</button>
        </div>
        <div className="tags">
          {s.items
            .filter((p) => c.refs.includes(p.id))
            .map((p) => (
              <button
                key={p.id}
                title={p.kind}
                onClick={() => open("item", p.id)}
              >
                {p.name}
              </button>
            ))}
        </div>
        {mentions.length > 0 && (
          <details key={c.id}>
            <summary>
              {c.source?.kind === "Front matter"
                ? "Names in this section"
                : "Other mentions"}{" "}
              · {mentions.length}
            </summary>
            <div className="tags">
              {mentions.map((p) => (
                <button key={p.id} onClick={() => open("item", p.id)}>
                  {p.name}
                </button>
              ))}
            </div>
          </details>
        )}
        {c.choices?.length ? (
          <div className="tags">
            {c.choices.map((d) => (
              <button
                key={d.next}
                onClick={() => {
                  const j = s.scenes.findIndex((v) => v.id === d.next);
                  if (s.scenes[j]?.alternative?.step === 0)
                    return open("scenarios", d.next);
                  if (j >= 0) {
                    filter(s.scenes[j].alternative ? "What if" : "");
                    go(j);
                  }
                }}
              >
                {choiceLabel(s, d)} →
              </button>
            ))}
          </div>
        ) : null}
        <section className={meta.slug === "the-intercept" ? "ink" : ""}>
          {c.text}
        </section>
        {nav}
      </div>
    </div>
  );
}
