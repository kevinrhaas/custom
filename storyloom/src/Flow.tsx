import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Focus,
  GitBranch,
  Maximize,
  Minus,
  Plus,
  Users,
  X,
  PenLine,
  MessageSquare,
  Route,
} from "lucide-react";
import {
  graph,
  continuity,
  viaScene,
  interactionPairs,
  exchanges,
  type RouteMap,
  type Person,
  type FlowNode,
} from "./flowGraph";
import type { Story, Scene } from "./model";

type Props = {
  s: Story;
  open: (type: string, id?: string) => void;
  reveal: (id: string) => void;
  initial?: string;
};
const code = (n: number) => String(n).padStart(2, "0");
function Dot({ p }: { p: Person }) {
  return <i style={{ background: p.color }} />;
}
function routeName(c: Scene, d: Scene) {
  return c.choices?.find((v) => v.next === d.id)?.label || d.title;
}
const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
export function Flow({ s, open, reveal, initial }: Props) {
  const [paths, choose] = useState<RouteMap>({}),
    [mainOnly, only] = useState(false),
    [compact, condense] = useState(false);
  const g = useMemo(() => graph(s, paths, mainOnly), [s, paths, mainOnly]);
  const [picked, pick] = useState(""),
    [filter, setFilter] = useState<string[]>(initial ? [initial] : []),
    [pairsMode, pairsTab] = useState(false),
    [q, search] = useState(""),
    [drawer, toggle] = useState(false);
  const [zoom, setZoom] = useState(0),
    [box, measure] = useState({ w: 0, h: 0, x: 0, y: 0 });
  const pane = useRef<HTMLDivElement>(null),
    drag = useRef<{ x: number; y: number; left: number; top: number } | null>(
      null,
    );
  const pairs = useMemo(
    () => (pairsMode ? interactionPairs(g) : []),
    [g, pairsMode],
  );
  const focus = filter.flatMap((id) => {
    const p = g.person.get(id);
    return p ? [p] : [];
  });
  const active = focus.map((p) => p.id);
  const match = (v: FlowNode) => active.every((id) => v.c.refs.includes(id));
  const matches = g.nodes
    .filter(match)
    .sort((a, b) => a.col - b.col || a.lane - b.lane);
  const n = g.byId.get(picked) ?? matches[0] ?? g.nodes[0],
    c = n?.c;
  const cast = g.casts.get(c?.id) ?? [];
  const clips = useMemo(() => (c ? exchanges(c, cast) : []), [c, cast]);
  const filteredClips = clips.filter(({ turn, reply }) =>
    active.every((id) => turn.p.id === id || reply.p.id === id),
  );
  const [exchangeIndex, showExchange] = useState(0);
  const clip = filteredClips[exchangeIndex] ?? filteredClips[0];
  const detail = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    showExchange(0);
    if (detail.current) detail.current.scrollTop = 0;
  }, [c, filter]);
  const hasFork = g.nodes.some((n) => n.links.length > 1);
  const width = compact ? 125 : 162,
    step = width + (compact ? 58 : 78),
    pad = 30;
  const slot = compact ? 9 : 21,
    first = compact ? 58 : 79;
  const prefix = useMemo(
    () => (n && !n.main ? viaScene(g, n.c.id) : {}),
    [g, n],
  );
  const visible = useMemo(() => {
    const traces = filter.flatMap((id) => {
      const p = g.person.get(id);
      return p ? [{ p, sceneIds: continuity(g, id) }] : [];
    });
    return new Map(
      g.nodes.map((v) => {
        const list = g.casts.get(v.c.id)!;
        return [
          v.c.id,
          traces.length
            ? traces.filter((t) => t.sceneIds.has(v.c.id)).map((t) => t.p)
            : list.slice(0, 6),
        ];
      }),
    );
  }, [g, filter]);
  const slots = Math.max(1, ...[...visible.values()].map((v) => v.length));
  const row = first + slot * slots + (compact ? 55 : 60);
  const hasLoop = g.links.some((e) => e.back);
  const top = hasLoop ? 64 : 29;
  const worldW = pad * 2 + step * g.columns - (step - width),
    worldH = top + g.lanes * row - 8;
  const fit = Math.max(0.001, Math.min(1.24, box.w / worldW, box.h / worldH));
  const z = zoom || clamp(fit, 0.84, 1.03);
  const ox = Math.max(0, (box.w - worldW * z) / 2),
    oy = Math.max(0, (box.h - worldH * z) / 2);
  const x = (v: FlowNode) => pad + v.col * step,
    y = (v: FlowNode) => top + v.lane * row;
  function read() {
    const el = pane.current;
    if (el)
      measure({
        w: el.clientWidth,
        h: el.clientHeight,
        x: el.scrollLeft,
        y: el.scrollTop,
      });
  }
  useLayoutEffect(() => {
    const el = pane.current;
    if (!el) return;
    const obs = new ResizeObserver(read);
    obs.observe(el);
    read();
    return () => obs.disconnect();
  }, [!!s.scenes.length]);
  function center(v: FlowNode, scale = z) {
    const el = pane.current;
    if (!el) return;
    el.scrollTo(
      (x(v) + width / 2) * scale - el.clientWidth / 2,
      (y(v) + row / 2) * scale - el.clientHeight / 2,
    );
  }
  const pending = useRef(initial ? (matches[0]?.c.id ?? "") : "");
  useLayoutEffect(() => {
    if (!pending.current) return;
    const target = g.byId.get(pending.current) ?? matches[0] ?? g.nodes[0];
    pending.current = "";
    if (target) center(target);
  });
  function visit(v: FlowNode, move = true) {
    pick(v.c.id);
    if (z < 0.54) {
      setZoom(0.92);
      pending.current = v.c.id;
    } else if (move) center(v);
  }
  function zoomTo(value: number) {
    setZoom(clamp(value, Math.min(0.5, fit), 1.7));
    pending.current = n?.c.id || "";
  }
  function highlight(ids: string[]) {
    setFilter(ids);
    toggle(false);
    const firstMatch = g.nodes.find((v) =>
      ids.every((id) => v.c.refs.includes(id)),
    );
    if (firstMatch && ids.length) {
      if (z < 0.12) setZoom(0.92);
      pick(firstMatch.c.id);
      pending.current = firstMatch.c.id;
    }
  }
  function trace(id: string) {
    highlight(
      active.includes(id)
        ? active.filter((k) => k !== id)
        : active.length < 2
          ? [...active, id]
          : [id],
    );
  }
  function setPath(dest: Scene) {
    choose({ ...paths, ...prefix, [c.id]: dest.id });
    pending.current = dest.id;
    pick(dest.id);
  }
  function move(dir: number) {
    const k = matches.indexOf(n);
    if (matches.length)
      visit(matches[(k < 0 ? 0 : k + dir + matches.length) % matches.length]);
  }
  const left = (box.x - ox) / z - 300,
    right = (box.x + box.w - ox) / z + 300,
    upper = (box.y - oy) / z - row,
    lower = (box.y + box.h - oy) / z + row;
  const onScreen = (v: FlowNode) =>
    x(v) > left && x(v) < right && y(v) > upper && y(v) < lower;
  const hits = (name: string) =>
    name.toLowerCase().includes(q.toLowerCase().trim());
  if (!c)
    return (
      <div className="flowEmpty">
        <Route />
        <h2>Character flow</h2>
        <p>
          Add scenes and assign characters in Elements to trace their paths.
        </p>
        <button className="primary" onClick={() => open("blanks")}>
          Plan blank scenes
        </button>
      </div>
    );
  const list = pairs.filter(({ a, b }) => hits(a.name + " " + b.name));
  const index = matches.indexOf(n);
  const narrow = z < 0.48;
  return (
    <div className="flowPage">
      <div className="flowBar">
        <h2>
          <Route /> Character flow
        </h2>
        <button className="flowDrawer" onClick={() => toggle(!drawer)}>
          <Users />
          Cast
        </button>
        <div className="flowSwitch">
          <button
            aria-pressed={!mainOnly}
            onClick={() => {
              only(false);
              pending.current = c.id;
            }}
          >
            All branches
          </button>
          <button
            aria-pressed={mainOnly}
            onClick={() => {
              only(true);
              pending.current = c.id;
            }}
          >
            Main route
          </button>
        </div>
        <div className="grow" />
        <button
          aria-pressed={compact}
          onClick={() => {
            condense(!compact);
            pending.current = c.id;
          }}
        >
          Compact
        </button>
        <button title="Zoom out" onClick={() => zoomTo(z * 0.8)}>
          <Minus />
        </button>
        <button
          className="flowScale"
          title="Reset zoom"
          onClick={() => zoomTo(1)}
        >
          {Math.round(z * 100)}%
        </button>
        <button title="Zoom in" onClick={() => zoomTo(z * 1.25)}>
          <Plus />
        </button>
        <button title="Fit flow" onClick={() => zoomTo(fit)}>
          <Maximize /> <span>Fit</span>
        </button>
      </div>
      {drawer && <div className="flowShade" onClick={() => toggle(false)} />}
      <section className={"flowSide" + (drawer ? " open" : "")}>
        <div className="flowSwitch">
          <button
            aria-pressed={!pairsMode}
            onClick={() => {
              pairsTab(false);
              search("");
            }}
          >
            Characters
          </button>
          <button
            aria-pressed={pairsMode}
            onClick={() => {
              pairsTab(true);
              search("");
            }}
          >
            Pairs
          </button>
        </div>
        <input
          type="search"
          aria-label="Search cast"
          placeholder="Find a character…"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <p>
          {pairsMode
            ? "Scenes together · choose a pair"
            : "Select one or two characters"}
        </p>
        <div className="flowRoster">
          {pairsMode
            ? list.map(({ a, b, count }) => (
                <button
                  key={a.id + b.id}
                  aria-pressed={active.includes(a.id) && active.includes(b.id)}
                  onClick={() => highlight([a.id, b.id])}
                >
                  <span>
                    <span>
                      <Dot p={a} />
                      {a.name}
                    </span>
                    <span>
                      <Dot p={b} />
                      {b.name}
                    </span>
                  </span>
                  <small>{count}</small>
                </button>
              ))
            : g.people
                .filter((p) => hits(p.name))
                .map((p) => (
                  <button
                    key={p.id}
                    title={p.name}
                    aria-pressed={active.includes(p.id)}
                    onClick={() => trace(p.id)}
                  >
                    <span>
                      <Dot p={p} />
                      {p.name}
                    </span>
                    <small>{p.count}</small>
                  </button>
                ))}
          {!g.people.length && (
            <button onClick={() => open("Characters")}>Add characters</button>
          )}
          {pairsMode && !list.length && (
            <p>No pairs share a scene in this view.</p>
          )}
        </div>
        <div className="flowNote">
          {s.edition
            ? "Links include indexed mentions."
            : "Counts reflect scene assignments."}{" "}
          {pairsMode
            ? "Shared scenes can include silent roles."
            : "Pick a name to follow its line."}
          {active.length > 0
            ? " Dotted color traces a gap between appearances."
            : " Up to six names per card."}
        </div>
      </section>
      <div className="flowBody">
        <div className="flowGuide">
          {focus.length ? (
            <>
              {focus.map((p) => (
                <button key={p.id} onClick={() => trace(p.id)}>
                  <Dot p={p} />
                  {p.name}
                  <X />
                </button>
              ))}
              <span>
                {matches.length} {active.length === 2 ? "shared " : ""}scene
                {matches.length === 1 ? "" : "s"}
              </span>
              <button onClick={() => highlight([])}>Clear</button>
            </>
          ) : (
            <>
              <span>
                <i />
                {g.outline ? "Outline order" : "Main route"}
              </span>
              {!mainOnly && !g.outline && (
                <span>
                  <i className="dashed" />
                  Other links
                </span>
              )}
              <span>{g.nodes.length} scenes</span>
              {hasFork && (
                <span className="flowExplain">
                  Choose a fork to preview a different route.
                </span>
              )}
            </>
          )}
          <div className="grow" />
          {Object.keys(paths).length > 0 && (
            <button
              onClick={() => {
                choose({});
                pending.current = c.id;
              }}
            >
              Reset route
            </button>
          )}
          <select
            aria-label="Jump to scene"
            value={c.id}
            onChange={(e) => visit(g.byId.get(e.target.value)!)}
          >
            {g.nodes.map((v) => (
              <option value={v.c.id} key={v.c.id}>
                {code(v.number)} · {v.c.title}
              </option>
            ))}
          </select>
        </div>
        <div
          className="flowPane"
          ref={pane}
          onScroll={read}
          onPointerDown={(e) => {
            if (
              e.pointerType === "touch" ||
              e.button !== 0 ||
              (e.target as Element).closest("button")
            )
              return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = {
              x: e.clientX,
              y: e.clientY,
              left: e.currentTarget.scrollLeft,
              top: e.currentTarget.scrollTop,
            };
          }}
          onPointerMove={(e) => {
            const a = drag.current;
            if (a)
              e.currentTarget.scrollTo(
                a.left + a.x - e.clientX,
                a.top + a.y - e.clientY,
              );
          }}
          onLostPointerCapture={() => (drag.current = null)}
        >
          <div
            style={{
              position: "relative",
              width: Math.ceil(worldW * z),
              height: Math.ceil(worldH * z),
              margin: "auto",
            }}
          >
            <div
              className="flowWorld"
              style={{
                transform: "scale(" + z + ")",
                width: worldW,
                height: worldH,
                left: 0,
                top: 0,
              }}
            >
              <svg
                className="flowEdges"
                width={worldW}
                height={worldH}
                aria-hidden="true"
              >
                {g.links.map(({ a, b, primary, back }) => {
                  if (
                    Math.max(x(a), x(b)) < left ||
                    Math.min(x(a), x(b)) > right
                  )
                    return null;
                  const start = x(a) + width,
                    end = x(b),
                    gap = step - width;
                  function path(p: number, q: number, strand = 0) {
                    const sy = y(a) + p,
                      ty = y(b) + q;
                    if (back)
                      return `M${start},${sy} Q${start + 20},${sy} ${start + 20},${sy - 20} V${16 + strand} H${end - 20} V${ty - 20} Q${end - 20},${ty} ${end},${ty}`;
                    if (b.col - a.col > 1) {
                      const via = y(a) + row - 25 + strand;
                      return `M${start},${sy} C${start + gap * 0.6},${sy} ${start + gap * 0.25},${via} ${start + gap},${via} H${end - gap} C${end - gap * 0.25},${via} ${end - gap * 0.6},${ty} ${end},${ty}`;
                    }
                    return `M${start},${sy} C${start + gap * 0.54},${sy} ${end - gap * 0.54},${ty} ${end},${ty}`;
                  }
                  const members = visible.get(a.c.id)!,
                    dest = visible.get(b.c.id)!;
                  return (
                    <g key={a.c.id + b.c.id}>
                      <path
                        d={path(18, 18)}
                        stroke={primary ? "#c4a7ff" : "#8892b6"}
                        strokeWidth={primary ? 3 : 2}
                        strokeDasharray={primary ? undefined : "6 5"}
                      />
                      <path
                        d={`M${end - 8} ${y(b) + 13} l8 5 -8 5z`}
                        fill={primary ? "#c4a7ff" : "#9aa3be"}
                      />
                      {members.map((p, i) => {
                        const j = dest.indexOf(p);
                        if (j < 0) return null;
                        return (
                          <path
                            className="flowLink"
                            data-person={p.id}
                            strokeDasharray={
                              !a.c.refs.includes(p.id) ||
                              !b.c.refs.includes(p.id)
                                ? "2 6"
                                : undefined
                            }
                            strokeLinecap="round"
                            key={p.id}
                            d={path(
                              first + i * slot,
                              first + j * slot,
                              4 + i * 3,
                            )}
                            stroke={p.color}
                            strokeWidth={active.length ? 4 : 2.6}
                            opacity={primary || active.length ? 1 : 0.78}
                          />
                        );
                      })}
                    </g>
                  );
                })}
              </svg>
              {g.nodes.filter(onScreen).map((v) => {
                const people = visible.get(v.c.id)!,
                  all = g.casts.get(v.c.id)!;
                const count = all.length - people.length;
                return (
                  <button
                    key={v.c.id}
                    type="button"
                    className={[
                      "flowNode",
                      v.main ? "primaryRoute" : "",
                      v === n ? "chosen" : "",
                      match(v) ? "" : "muted",
                      compact ? "condensed" : "",
                      narrow ? "mini" : "",
                    ].join(" ")}
                    aria-label={code(v.number) + " " + v.c.title}
                    title={
                      v.c.title + " · " + all.map((p) => p.name).join(", ")
                    }
                    style={{
                      left: x(v),
                      top: y(v),
                      width,
                      height:
                        first +
                        Math.max(1, people.length) * slot +
                        (compact ? 7 : 6),
                    }}
                    onClick={() => visit(v, false)}
                    onDoubleClick={() => open("scene", v.c.id)}
                  >
                    <span className="flowNumber">
                      {code(v.number)}{" "}
                      <span>{s.acts.find((a) => a.id === v.c.act)?.name}</span>
                      {v.links.length > 1 ? (
                        <GitBranch />
                      ) : !v.links.length ? (
                        <span>End</span>
                      ) : null}
                    </span>
                    <strong>{v.c.title}</strong>
                    {people.map((p, i) => (
                      <span
                        className={
                          "flowThread" +
                          (v.c.refs.includes(p.id) ? "" : " offstage")
                        }
                        key={p.id}
                        style={{ top: first + slot * i, color: p.color }}
                      >
                        {v.c.refs.includes(p.id) && <b>{!compact && p.name}</b>}
                      </span>
                    ))}
                    {!people.length && (
                      <span className="flowNone">
                        {all.length ? "Offstage" : "No cast"}
                      </span>
                    )}
                    {!!count && !active.length && (
                      <span className="flowMore">+{count}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <div
          className="flowMini"
          title="Jump along the storyline"
          onClick={(e) => {
            const bounds = e.currentTarget.getBoundingClientRect();
            const px = ((e.clientX - bounds.left) / bounds.width) * worldW;
            const py = ((e.clientY - bounds.top) / bounds.height) * worldH;
            const col = clamp(
              Math.round((px - pad - width / 2) / step),
              0,
              g.columns - 1,
            );
            const lane = clamp(
              Math.round((py - top - 50) / row),
              0,
              g.lanes - 1,
            );
            const v =
              g.nodes.find((v) => v.col === col && v.lane === lane) ??
              g.nodes.find((v) => v.col === col && v.main) ??
              g.nodes.find((v) => v.col === col);
            if (v) visit(v);
          }}
        >
          <svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${worldW} ${worldH}`}
            preserveAspectRatio="none"
          >
            {g.links.map(({ a, b, primary }) => (
              <line
                key={a.c.id + b.c.id}
                x1={x(a) + width / 2}
                y1={y(a) + 50}
                x2={x(b) + width / 2}
                y2={y(b) + 50}
                stroke={primary ? "#ab8fff" : "#727899"}
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {g.nodes.map((v) => (
              <rect
                key={v.c.id}
                x={x(v) + 16}
                y={y(v) + 14}
                width={width - 32}
                height={85}
                rx="14"
                fill={
                  v === n
                    ? "white"
                    : !match(v)
                      ? "#33364c"
                      : (focus[0]?.color ?? (v.main ? "#a688ed" : "#737e9b"))
                }
              />
            ))}
          </svg>
          <span
            style={{
              left: (box.x / (worldW * z)) * 100 + "%",
              width: Math.min(100, (box.w / (worldW * z)) * 100) + "%",
            }}
          />
        </div>
        <div className="flowDetail" ref={detail}>
          <div className="flowInfo">
            <div className="flowTitle">
              <button
                title="Previous matching scene"
                disabled={!matches.length}
                onClick={() => move(-1)}
              >
                <ChevronLeft />
              </button>
              <button
                title="Next matching scene"
                disabled={!matches.length}
                onClick={() => move(1)}
              >
                <ChevronRight />
              </button>
              <small>
                {index < 0 ? "–" : index + 1} / {matches.length}
              </small>
              <b>
                {code(n.number)} · {c.title}
              </b>
              <div className="grow" />
              <button title="Edit scene" onClick={() => open("scene", c.id)}>
                <PenLine />
                <span>Edit</span>
              </button>
              <button title="Show on canvas" onClick={() => reveal(c.id)}>
                <Focus />
              </button>
            </div>
            <p>
              {c.summary ||
                c.beat ||
                "Add a synopsis or assign characters in the scene editor."}
            </p>
            <div className="flowChips">
              {cast.map((p) => (
                <button
                  key={p.id}
                  aria-pressed={active.includes(p.id)}
                  onClick={() => trace(p.id)}
                >
                  <Dot p={p} />
                  {p.name}
                </button>
              ))}
            </div>
          </div>
          <div className="flowConnections">
            {!n.main && prefix && (
              <button
                onClick={() => {
                  choose({ ...paths, ...prefix });
                  pending.current = c.id;
                }}
              >
                <Route />
                Follow this branch
              </button>
            )}
            {n.links.length > 1 && prefix && (
              <>
                <small>
                  <GitBranch /> Route preview
                </small>
                {n.links.map((d) => (
                  <button
                    key={d.id}
                    aria-pressed={g.next.get(c.id) === d.id}
                    onClick={() => setPath(d)}
                  >
                    <ArrowRight />
                    {routeName(c, d)}
                  </button>
                ))}
              </>
            )}
            {clip ? (
              <>
                <small>
                  <MessageSquare /> Dialogue
                  {filteredClips.length > 1 && (
                    <button
                      className="flowMoreLines"
                      title="Next exchange"
                      onClick={() =>
                        showExchange((i) => (i + 1) % filteredClips.length)
                      }
                    >
                      {exchangeIndex + 1} / {filteredClips.length}
                      <ChevronRight />
                    </button>
                  )}
                </small>
                {[clip.turn, clip.reply].map(({ p, text }) => (
                  <p key={p.id}>
                    <b style={{ color: p.color }}>{p.name}</b> {text}
                  </p>
                ))}
              </>
            ) : !cast.length ? (
              <p>Assign characters in Elements to see them here.</p>
            ) : (
              <p>
                {active.length === 2
                  ? "No consecutive speaker cues for this pair."
                  : "Choose two cast members to find the scenes they share."}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
