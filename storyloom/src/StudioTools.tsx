import { useState, useRef, useEffect, useMemo } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Search,
  BookOpen,
  PenLine,
  Route,
  Target,
  Clock3,
  Feather,
  Focus,
  Command,
  Check,
  ChevronRight,
  Play,
  GitBranch,
  Plus,
  Layers,
  MapPin,
  Users,
  SquarePen,
  Compass,
  FileText,
  PanelRight,
  Minus,
} from "lucide-react";
import {
  type Story,
  type Scene,
  words,
  isBook,
  totals,
  duration,
} from "./model";
import { setting } from "./places";
type Tools = {
  s: Story;
  open: (type: string, id?: string) => void;
  visit: (view: string, id?: string) => void;
};
export function deskScenes(s: Story) {
  return s.scenes.filter((c) => !c.alternative);
}
const num = (i: number) => String(i + 1).padStart(2, "0");
const blank = (c: Scene) => !c.text.trim();
function writingStart(s: Story) {
  const rows = deskScenes(s);
  const last = localStorage.getItem("loom-pen-" + s.id);
  return (rows.find((c) => c.id === last) || rows.find(blank) || rows[0])?.id;
}
export function QuickFind({ s, open, visit }: Tools) {
  const [q, search] = useState(""),
    [i, choose] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const entries = useMemo(() => {
    const actions = [
      ["Story desk", "Progress, pacing and scene checks", "desk"],
      ["Writing room", "Focus on one scene", "writing"],
      ["Open character flow", "Branches, choices and cast", "Flow"],
      ["Story canvas", "Visual scene map", "Canvas"],
      ["Story outline", "Sections and order", "Outline"],
      ["Add blank scenes", "Plan a sequence", "blanks"],
      ["Generate text", "Draft empty scenes", "generate"],
      ["Play through", "Follow a route", "play"],
      ["New story", "Start from a premise", "create"],
      ["Templates", "Explore the library", "templates"],
      ["Combine stories", "Mix projects and templates", "mixer"],
      ["My stories", "Return to your library", "Home"],
      ["Drafts & versions", "Explore earlier work", "versions"],
      ["Writer settings", "Models, usage and pricing", "settings"],
      ["Story overview", "Title, goal and theme", "overview"],
      ["Length & pacing", "Planned and written length", "length"],
      ["Export story", "Save a file", "export"],
    ].filter(
      ([, , v]) =>
        s.scenes.length || !["writing", "play", "generate"].includes(v),
    );
    return [
      ...actions.map(([title, detail, v]) => ({
        title,
        detail,
        kind: "Action",
        text: "",
        run: () =>
          ["Home", "Outline", "Flow", "Canvas"].includes(v)
            ? visit(v)
            : open(v, v === "writing" ? writingStart(s) : ""),
      })),
      ...s.scenes.map((c, j) => ({
        title: c.title,
        kind: "#" + num(j),
        detail: [c.beat, c.summary].filter(Boolean).join(" · ") || "Open scene",
        text: [
          c.summary,
          c.text,
          ...(c.choices || []).map((v) => v.label),
        ].join(" "),
        run: () => visit("locate", c.id),
      })),
      ...[...s.items, ...s.acts, ...s.arcs].map((v) => ({
        title: v.name,
        kind: "kind" in v ? String(v.kind) : "color" in v ? "Arc" : "Section",
        detail: "Highlight on canvas",
        text: "notes" in v ? String(v.notes) : "",
        run: () => visit("Canvas", v.id),
      })),
    ];
  }, [s, open, visit]);
  const needle = q.trim().toLowerCase();
  const results = entries
    .map((e) => {
      const name = e.title.toLowerCase(),
        id = e.kind.replace(/^#0*/, ""),
        query = needle.replace(/^#?0*/, "");
      const score = !needle
        ? e.kind === "Action"
          ? 1
          : 0
        : name === needle || (/^\d+$/.test(query) && id === query)
          ? 5
          : name.startsWith(needle)
            ? 4
            : name.includes(needle)
              ? 3
              : (e.detail + " " + e.kind).toLowerCase().includes(needle)
                ? 2
                : e.text.toLowerCase().includes(needle)
                  ? 1
                  : 0;
      return { e, score };
    })
    .filter((r) => r.score)
    .sort((a, b) => b.score - a.score);
  useEffect(() => {
    list.current?.children[i]?.scrollIntoView({ block: "nearest" });
  }, [i, q]);
  const count = Math.min(results.length, 80);
  return (
    <div className="quick">
      <label className="finder">
        <Search />
        <input
          autoFocus
          aria-label="Find a command or scene"
          aria-controls="quick-results"
          aria-activedescendant={count ? "result-" + i : undefined}
          role="combobox"
          aria-expanded
          value={q}
          placeholder="Action, scene number, character or line…"
          onChange={(e) => {
            search(e.target.value);
            choose(0);
          }}
          onKeyDown={(e) => {
            if (!count || e.nativeEvent.isComposing) return;
            if (e.key === "Enter") {
              e.preventDefault();
              results[i]?.e.run();
            }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              choose((i + (e.key === "ArrowDown" ? 1 : -1) + count) % count);
            }
          }}
        />
      </label>
      <small>
        {!needle
          ? "Quick actions"
          : results.length > 80
            ? "Showing 80 of " + results.length
            : results.length + " matches"}
      </small>
      <div ref={list} role="listbox" id="quick-results">
        {results.slice(0, count).map(({ e }, j) => (
          <button
            key={j}
            role="option"
            aria-selected={i === j}
            id={"result-" + j}
            className="entry"
            onClick={e.run}
            onFocus={() => choose(j)}
          >
            {e.kind === "Action" ? <Command /> : <Focus />}
            <span>
              <b>{e.title}</b>
              <small>{e.detail}</small>
            </span>
            <em>{e.kind}</em>
          </button>
        ))}
        {!count && <p>Try a shorter phrase, a name or a scene number.</p>}
      </div>
      <small>↑ ↓ Navigate　 ↵ Open　 Esc Close</small>
    </div>
  );
}

export function Desk({ s, open, visit }: Tools) {
  const rows = deskScenes(s),
    cast = new Set(
      s.items.filter((p) => p.kind === "Characters").map((p) => p.id),
    );
  const connected = new Set(s.edges.flatMap((e) => [e.from, e.to]));
  const stats = totals(s, rows),
    left = rows.filter(blank).length;
  const [filter, setFilter] = useState("All"),
    [q, search] = useState(""),
    [limit, more] = useState(24);
  const filters: Record<string, (c: Scene) => boolean> = {
    All: () => true,
    Unwritten: blank,
    Decisions: (c) => !!c.choices?.length,
    "No cast": (c) => !c.refs.some((id) => cast.has(id)),
    "No links": (c) => !connected.has(c.id),
  };
  const visible = rows
    .map((c, i) => ({ c, i }))
    .filter(
      ({ c, i }) =>
        filters[filter](c) &&
        (!q ||
          String(i + 1) === q ||
          [c.title, c.summary, c.beat]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase())),
    );
  const slices = s.acts
    .map((a) => ({ ...a, scenes: rows.filter((c) => c.act === a.id) }))
    .filter((a) => a.scenes.length);
  const next = writingStart(s);
  return (
    <div className="desk">
      <div className="deskLead">
        <small>
          {s.format}　 /　 {s.structure}
        </small>
        <h2>{s.title}</h2>
        <p>
          {s.theme ||
            s.prompt ||
            "Start with a moment that forces your character to make a choice."}
        </p>
        <div className="row wrap">
          <button
            className="primary"
            onClick={() => (next ? open("writing", next) : open("blanks"))}
          >
            <PenLine />
            {!next
              ? "Plan your first scenes"
              : left === rows.length
                ? "Start writing"
                : "Open writing room"}
          </button>
          <button onClick={() => open("search")}>
            <Search />
            Find anything
          </button>
        </div>
      </div>
      <div className="deskMetrics">
        {[
          {
            name: "Scenes drafted",
            value: rows.length - left + " / " + rows.length,
            icon: FileText,
            go: () => setFilter("Unwritten"),
          },
          {
            name: "Words",
            value: stats.count.toLocaleString(),
            icon: Feather,
            go: () => (next ? open("writing", next) : open("blanks")),
          },
          {
            name: "Cast",
            value: cast.size,
            icon: Users,
            go: () => open("Characters"),
          },
          {
            name: stats.over ? "Over target" : "Planned",
            value: duration(stats.plan, isBook(s)),
            icon: Clock3,
            go: () => open("length"),
          },
        ].map((o) => (
          <button key={o.name} className="entry" onClick={o.go}>
            <o.icon />
            <span>
              <small>{o.name}</small>
              <b>{o.value}</b>
            </span>
          </button>
        ))}
      </div>
      {!!slices.length && (
        <div className="pace">
          <div className="row">
            <b>Section progress</b>
            <div className="grow" />
            <small>
              {s.edition ? "Main text · " : ""}
              {rows.length} scenes
            </small>
          </div>
          {slices.length > 7 ? (
            <select
              aria-label="Open a section in the writing room"
              value=""
              onChange={(e) => {
                const a = slices.find((a) => a.id === e.target.value);
                if (a)
                  open("writing", (a.scenes.find(blank) || a.scenes[0]).id);
              }}
            >
              <option disabled value="">
                Jump to one of {slices.length} sections…
              </option>
              {slices.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} · {a.scenes.filter((c) => !blank(c)).length}/
                  {a.scenes.length} drafted
                </option>
              ))}
            </select>
          ) : (
            <div className="sectionStrip">
              {slices.map((a, i) => (
                <button
                  key={a.id}
                  style={{
                    flexGrow: a.scenes.length,
                    background:
                      s.arcs.find((v) => v.id === a.scenes[0].arc)?.color ||
                      "#a78bfa",
                  }}
                  title={
                    a.name +
                    " · " +
                    a.scenes.filter((c) => !blank(c)).length +
                    " of " +
                    a.scenes.length +
                    " drafted"
                  }
                  aria-label={"Write in " + a.name}
                  onClick={() =>
                    open("writing", (a.scenes.find(blank) || a.scenes[0]).id)
                  }
                >
                  <span
                    style={{
                      width:
                        (100 * a.scenes.filter((c) => !blank(c)).length) /
                          a.scenes.length +
                        "%",
                    }}
                  />
                  <b>{i + 1}</b>
                </button>
              ))}
            </div>
          )}
          <small>
            Open the first unwritten scene in a section, or its first scene if
            complete.
          </small>
        </div>
      )}
      <div className="deskActions">
        {[
          {
            icon: Target,
            title: "Define the story",
            sub: "Premise, theme & goal",
            run: () => open("overview"),
          },
          {
            icon: Layers,
            title: "Plan scenes",
            sub: "Build a linked sequence",
            run: () => open("blanks"),
          },
          {
            icon: Route,
            title: "Trace a character",
            sub: "Explore choices in Flow",
            run: () => visit("Flow"),
          },
          {
            icon: rows.length ? Play : Compass,
            title: rows.length ? "Play the story" : "Explore templates",
            sub: rows.length ? "Test a path through it" : "Learn from examples",
            run: () => open(rows.length ? "play" : "templates"),
          },
        ].map((o) => (
          <button className="entry" key={o.title} onClick={o.run}>
            <o.icon />
            <span>
              {o.title}
              <small>{o.sub}</small>
            </span>
            <ChevronRight />
          </button>
        ))}
      </div>
      {rows.length > 0 && (
        <>
          <div className="row">
            <h3>Scene navigator</h3>
            <div className="grow" />
            <input
              type="search"
              placeholder="Title or number"
              value={q}
              onChange={(e) => {
                search(e.target.value);
                more(24);
              }}
            />
          </div>
          <div className="row wrap tags">
            {Object.keys(filters).map((f) => (
              <button
                key={f}
                className={f === filter ? "on" : ""}
                aria-pressed={filter === f}
                onClick={() => {
                  setFilter(f);
                  more(24);
                }}
              >
                {f} · {rows.filter(filters[f]).length}
              </button>
            ))}
          </div>
          <div className="deskRows">
            {visible.slice(0, limit).map(({ c, i }) => (
              <div key={c.id}>
                <small>{num(i)}</small>
                <button className="entry" onClick={() => open("scene", c.id)}>
                  <span>
                    {c.title}
                    <small>
                      {c.beat || setting(s, c) || "Scene"} ·{" "}
                      {blank(c)
                        ? "Unwritten"
                        : words(c.text).toLocaleString() + " words"}
                    </small>
                  </span>
                </button>
                {c.choices?.length ? (
                  <GitBranch />
                ) : !blank(c) ? (
                  <Check />
                ) : null}
                <button
                  title="Write scene"
                  onClick={() => open("writing", c.id)}
                >
                  <SquarePen />
                </button>
                <button
                  title="Show in Flow"
                  onClick={() => visit("Flow", c.id)}
                >
                  <Route />
                </button>
              </div>
            ))}
            {!visible.length && <p>No matching scenes. Try another filter.</p>}
            {visible.length > limit && (
              <button onClick={() => more(limit + 48)}>
                Show more <ArrowRight />
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function WritingRoom({
  s,
  id,
  open,
  change,
  status,
}: Omit<Tools, "visit"> & {
  id: string;
  change: (fn: (d: Story) => void, typing?: boolean) => void;
  status: string;
}) {
  const rows = deskScenes(s);
  const [scene, pick] = useState(id || writingStart(s));
  const [notes, toggle] = useState(false);
  const [size, scale] = useState(19);
  const [serif, font] = useState(isBook(s));
  const index = Math.max(
    0,
    rows.findIndex((c) => c.id === scene),
  );
  const c = rows[index];
  const paper = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (c) {
      localStorage.setItem("loom-pen-" + s.id, c.id);
      paper.current?.focus({ preventScroll: true });
    }
  }, [c?.id, s.id]);
  if (!c)
    return <button onClick={() => open("blanks")}>Plan blank scenes</button>;
  const names = s.items.filter(
    (p) => p.kind === "Characters" && c.refs.includes(p.id),
  );
  const move = (i: number) => {
    if (rows[i]) pick(rows[i].id);
  };
  return (
    <div className="room">
      <div className="row roomJump">
        <button
          title="Previous scene"
          disabled={!index}
          onClick={() => move(index - 1)}
        >
          <ArrowLeft />
        </button>
        <select
          aria-label="Writing scene"
          value={c.id}
          onChange={(e) => pick(e.target.value)}
        >
          {rows.map((v, i) => (
            <option key={v.id} value={v.id}>
              {num(i)} · {v.title}
            </option>
          ))}
        </select>
        <button
          title="Next scene"
          disabled={index === rows.length - 1}
          onClick={() => move(index + 1)}
        >
          <ArrowRight />
        </button>
        <button
          aria-pressed={notes}
          title="Scene context"
          onClick={() => toggle(!notes)}
        >
          <PanelRight />
        </button>
      </div>
      {notes && (
        <div className="contextPanel">
          <b>
            <MapPin /> {setting(s, c) || "No setting"}
          </b>
          <p>{c.summary || s.prompt}</p>
          <div className="row wrap">
            {names.map((p) => (
              <span key={p.id}>{p.name}</span>
            ))}
            <button onClick={() => open("scene", c.id)}>Edit details</button>
          </div>
        </div>
      )}
      <textarea
        key={c.id}
        ref={paper}
        aria-label="Scene draft"
        className={serif ? "paper serif" : "paper"}
        style={{ fontSize: size }}
        value={c.text}
        placeholder={c.summary || "What happens next?"}
        onChange={(e) => {
          const text = e.target.value;
          change((d) => {
            const v = d.scenes.find((x) => x.id === c.id)!;
            v.text = text;
          }, true);
        }}
        onKeyDown={(e) => {
          if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
            e.preventDefault();
            move(index + (e.key === "ArrowUp" ? -1 : 1));
          }
        }}
      />
      <div className="row roomBar wrap">
        <small>
          {words(c.text).toLocaleString()} words · {status}
        </small>
        <div className="grow" />
        <button title="Change writing font" onClick={() => font(!serif)}>
          {serif ? <BookOpen /> : <FileText />}
          {serif ? "Serif" : "Mono"}
        </button>
        <button
          title="Smaller type"
          disabled={size <= 14}
          onClick={() => scale(size - 1)}
        >
          <Minus />
        </button>
        <button
          title="Larger type"
          disabled={size >= 28}
          onClick={() => scale(size + 1)}
        >
          <Plus />
        </button>
      </div>
    </div>
  );
}
