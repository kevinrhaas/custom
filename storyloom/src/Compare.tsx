import { useMemo, useState } from "react";
import { type Scene, type Story, words } from "./model";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { choiceLabel } from "./decisions";

function indexStory(s: Story) {
  const items = new Map(
    [...s.items, ...s.arcs, ...s.acts].map((x) => [x.id, x.name]),
  );
  const titles = new Map(s.scenes.map((c) => [c.id, c.title]));
  const outgoing = new Map<string, string[]>();
  for (const e of s.edges) {
    const edges = outgoing.get(e.from) ?? [];
    edges.push([titles.get(e.to), e.note].filter(Boolean).join(" · "));
    outgoing.set(e.from, edges);
  }
  const describe = (c: Scene) => ({
    Title: c.title,
    Section: items.get(c.act),
    Arc: items.get(c.arc),
    Type: c.sceneType,
    Beat: c.beat,
    Elements: c.refs
      .map((id) => items.get(id))
      .filter(Boolean)
      .sort()
      .join(" · "),
    Synopsis: c.summary,
    Decisions:
      c.choices
        ?.map((v) =>
          [choiceLabel(s, v), v.outcome, titles.get(v.next)]
            .filter(Boolean)
            .join(" → "),
        )
        .join("\n") || "",
    Outcome: c.result,
    Connections: outgoing.get(c.id)?.join("\n"),
    Draft: c.text,
  });
  return new Map(s.scenes.map((c, i) => [c.id, { fields: describe(c), i }]));
}
export function changesBetween(a: Story, b: Story) {
  const old = indexStory(a),
    current = indexStory(b);
  return [...new Set([...current.keys(), ...old.keys()])].flatMap((id) => {
    const from = old.get(id),
      to = current.get(id);
    const data = (from || to)!.fields;
    const fields = Object.keys(data) as (keyof typeof data)[];
    const changed = fields.filter((k) => from?.fields[k] !== to?.fields[k]);
    if (!changed.length) return [];
    return [
      {
        id,
        title: (to ?? from)!.fields.Title,
        from,
        to,
        changed,
        kind: !from ? "Added" : !to ? "Removed" : "Changed",
      },
    ];
  });
}
export function Compare({
  s,
  versions,
  open,
}: {
  s: Story;
  versions: Story[];
  open: (type: string, id?: string) => void;
}) {
  const others = versions.filter((v) => v.id !== s.id);
  const [ref, select] = useState(others[0]?.id);
  const [at, move] = useState(0);
  const previous = others.find((v) => v.id === ref) ?? others[0];
  const rows = useMemo(
    () => (previous ? changesBetween(previous, s) : []),
    [previous, s],
  );
  const row = rows[at];
  if (!previous) return null;
  return (
    <div className="compare">
      <div className="row wrap">
        <button onClick={() => open("versions")}>
          <ArrowLeft />
          Versions
        </button>
        <small>Compare with</small>
        <select
          aria-label="Compare with"
          value={previous.id}
          onChange={(e) => {
            select(e.target.value);
            move(0);
          }}
        >
          {others.map((v) => (
            <option key={v.id} value={v.id}>
              {v.version || "Original"}
            </option>
          ))}
        </select>
      </div>
      <div className="row wrap tags">
        {["Added", "Changed", "Removed"].map((k) => (
          <span key={k}>
            {rows.filter((v) => v.kind === k).length} {k.toLowerCase()}
          </span>
        ))}
      </div>
      {row ? (
        <>
          <div className="row roomJump">
            <button
              disabled={!at}
              title="Previous change"
              onClick={() => move(at - 1)}
            >
              <ArrowLeft />
            </button>
            <select
              value={at}
              aria-label="Scene changes"
              onChange={(e) => move(+e.target.value)}
            >
              {rows.map((r, j) => (
                <option key={r.id} value={j}>
                  {j + 1} · {r.kind} · {r.title}
                </option>
              ))}
            </select>
            <button
              title="Next change"
              disabled={at + 1 >= rows.length}
              onClick={() => move(at + 1)}
            >
              <ArrowRight />
            </button>
          </div>
          <div key={row.id} className="compareGrid">
            {[row.from, row.to].map((v, j) => (
              <section key={j}>
                <small>
                  {j ? "Current draft" : "Comparing with"} ·{" "}
                  {(j ? s : previous).version || "Original"}
                </small>
                {v ? (
                  <>
                    <h3>
                      {v.i + 1} · {v.fields.Title}
                    </h3>
                    <small>
                      {words(v.fields.Draft).toLocaleString()} words
                    </small>
                    {row.changed.map((k) => (
                      <div key={k}>
                        <b>{k}</b>
                        <p>{v.fields[k] || "—"}</p>
                      </div>
                    ))}
                  </>
                ) : (
                  <p>Scene absent in this version.</p>
                )}
              </section>
            ))}
          </div>
          {row.to && (
            <button onClick={() => open("scene", row.id)}>
              Edit current scene
            </button>
          )}
        </>
      ) : (
        <p>The scene content and connections match.</p>
      )}
      <small>
        Compares scene content, assigned elements, sections, choices and
        outgoing links. Layout, timing and changes in position within a section
        are excluded.
      </small>
    </div>
  );
}
