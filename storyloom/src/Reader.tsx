import { useState, useRef } from "react";
import { editions } from "./edition";
import type { Story } from "./model";
export function Reader({
  s,
  open,
  reveal,
}: {
  s: Story;
  open: (type: string, id: string) => void;
  reveal: (id: string) => void;
}) {
  const [index, set] = useState(0),
    box = useRef<HTMLDivElement>(null);
  const meta = editions.get(s.edition || "")!,
    i = Math.max(0, Math.min(index, s.scenes.length - 1)),
    c = s.scenes[i];
  const source =
    meta.slug === "lets-learn-english"
      ? [
          meta.url,
          "https://learningenglish.voanews.com/a/lets-learn-english-lesson-2-hello/3113733.html",
          "https://learningenglish.voanews.com/a/lets-learn-english-lesson-3-i-am-here/3126527.html",
        ][i] || meta.url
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
  const nav = (
    <div className="row">
      <button disabled={!i} onClick={() => go(i - 1)}>
        ← Previous
      </button>
      <div className="grow" />
      {i + 1} / {s.scenes.length}
      <div className="grow" />
      <button disabled={i === s.scenes.length - 1} onClick={() => go(i + 1)}>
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
        <p>
          Cast links use names and aliases. Mentions can include people offstage
          or miss unnamed roles.{" "}
          {meta.slug === "the-intercept" &&
            "Ink source. Canvas links show possible jumps. Play does not evaluate Ink conditions."}
        </p>
        <select
          aria-label="Go to passage"
          value={i}
          onChange={(e) => go(+e.target.value)}
        >
          {s.scenes.map((v, j) => (
            <option key={v.id} value={j}>
              {j + 1}. {v.title}
            </option>
          ))}
        </select>
        {nav}
        <div className="row wrap">
          <button onClick={() => reveal(c.id)}>Show on canvas</button>
          <button onClick={() => open("scene", c.id)}>Edit passage</button>
        </div>
        <div className="tags">
          {s.items
            .filter((p) => c.refs.includes(p.id))
            .map((p) => (
              <button key={p.id} onClick={() => open("item", p.id)}>
                {p.name}
              </button>
            ))}
        </div>
        <section className={meta.slug === "the-intercept" ? "ink" : ""}>
          {c.text}
        </section>
        {nav}
      </div>
    </div>
  );
}
