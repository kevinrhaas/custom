import { pathLayout, connection, type PathMove } from "./pathLayout";
import { usePathDrag } from "./usePathDrag";
import { PlanBar, ImpactDetail } from "./Impact";
import {
  selectOption,
  emptyPlan,
  optionsFor,
  simulate,
  palette as impactColors,
  type Simulation,
} from "./simulation";
import { setting, describe } from "./places";
import { sceneTypes } from "./sceneTypes";
import { SceneArt } from "./SceneArt";
import "./pathIcon.css";
import { FlowTools, type Tool } from "./FlowTools";
import { assign, connect, insert } from "./flowEdit";
import type { DragEvent } from "react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  RotateCcw,
  ArrowRight,
  Sparkles,
  UserPlus,
  UserMinus,
  GripVertical,
  ChevronLeft,
  ChevronRight,
  Focus,
  GitBranch,
  Maximize,
  Minus,
  Plus,
  Users,
  X,
  Play,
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
  remember: (id: string) => void;
  guide?: () => void;
  resume?: () => void;
  savePlan: (s: Story) => void;
  generate: (id: string, paths: RouteMap) => void;
  change: (fn: (d: Story) => void) => void;
  toast: (message: string) => void;
  s: Story;
  open: (type: string, id?: string) => void;
  reveal: (id: string) => void;
  initial?: string;
  start?: string;
  readPassage: (id: string) => void;
};
const code = (n: number) => String(n).padStart(2, "0");
function Dot({ p }: { p: Person }) {
  return <i style={{ background: p.color }} />;
}
const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
export function Flow({
  remember,
  guide,
  resume,
  savePlan,
  s,
  open,
  reveal,
  initial,
  start: startScene,
  readPassage,
  change,
  toast,
  generate,
}: Props) {
  const [palette, types] = useState(false),
    [preset, preselect] = useState(""),
    [tile, dragType] = useState("");
  function addType(name = "") {
    preselect(name);
    toggle(false);
    edit("scene");
  }
  const [tool, edit] = useState<Tool>();
  const [moving, carry] = useState<{ p: Person; from: string }>();
  const [hover, over] = useState("");
  const [paths, choose] = useState<RouteMap>(() => {
      const branch = s.scenes.find((c) => c.id === startScene)?.alternative;
      if (!branch || branch.step < 0) return {};
      const prefix = viaScene(graph(s, {}, false), branch.from);
      return { ...prefix, [branch.from]: branch.root };
    }),
    [mainOnly, only] = useState(false),
    [compact, condense] = useState(false);
  const [planning, preview] = useState(!!s.simulation?.picks.length);
  const options = useMemo(() => optionsFor(s), [s]);
  const result = useMemo(
    () => (planning ? simulate(s, options) : undefined),
    [s, options, planning],
  );
  const g = useMemo(
    () =>
      result
        ? graph(result.graph, Object.fromEntries(result.route), false)
        : graph(s, paths, mainOnly),
    [s, paths, mainOnly, result],
  );
  function updatePlan(plan: Simulation) {
    change((d) => {
      if (plan.picks.length) d.simulation = plan;
      else delete d.simulation;
    });
  }
  const [picked, pick] = useState(initial ? "" : startScene || ""),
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
  useLayoutEffect(() => {
    if (c && picked) remember(c.id);
  }, [c?.id, picked]);
  const impact = result?.impacts.get(c?.id);
  function goTo(id: string) {
    if (!id) return;
    pick(id);
    pending.current = id;
    if (z < 0.54) setZoom(0.92);
    setFilter([]);
  }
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
  const branchCount = useMemo(
    () => s.scenes.filter((v) => v.alternative?.step === 0).length,
    [s],
  );
  const hasFork = g.nodes.some((n) => n.links.length > 1);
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
  // Don't reconstruct thousands of options while a pointer is moving.
  const sceneOptions = useMemo(
    () =>
      (s.edition
        ? [...g.nodes].sort((a, b) => a.number - b.number)
        : g.nodes
      ).map((v) => (
        <option value={v.c.id} key={v.c.id}>
          {code(v.number)} · {v.c.title}
        </option>
      )),
    [s.edition, g.nodes],
  );
  const [motion, position] = useState<PathMove>();
  const layout = useMemo(
    () => pathLayout(g, compact, slots, motion),
    [g, compact, slots, motion],
  );
  const { x, y, width, first, slot, row, worldW, worldH, originX, originY } =
    layout;
  // Group the overview by color so even a novel needs only a handful
  // of SVG updates when a scene and its attached lines move.
  const overview = useMemo(() => {
    const lines = ["", ""];
    for (const { a, b, primary } of g.links)
      lines[+primary] +=
        `M${x(a) + width / 2} ${y(a) + 50}L${x(b) + width / 2} ${y(b) + 50}`;
    const markers = new Map<string, string>();
    for (const v of g.nodes) {
      const ink =
        v === n
          ? "white"
          : result?.impacts.has(v.c.id)
            ? impactColors[result.impacts.get(v.c.id)!.status]
            : !match(v)
              ? "#33364c"
              : (focus[0]?.color ?? (v.main ? "#a688ed" : "#737e9b"));
      const marker = `M${x(v) + 16} ${y(v) + 14}h${width - 32}v85h${32 - width}z`;
      markers.set(ink, (markers.get(ink) ?? "") + marker);
    }
    return (
      <>
        {lines.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={i ? "#ab8fff" : "#727899"}
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {[...markers].map(([fill, d]) => (
          <path key={fill} d={d} fill={fill} />
        ))}
      </>
    );
  }, [layout, g, n, result, filter]);
  const fit = Math.max(0.001, Math.min(1.24, box.w / worldW, box.h / worldH));
  const z = zoom || clamp(fit, 0.84, 1.03);
  const ox = box.w / 2,
    oy = box.h / 2;
  const cardDrag = usePathDrag(layout, z, setZoom, pick, change, position);
  const pins = useMemo(
    () => s.scenes.filter((v) => v.pathPosition).length,
    [s],
  );
  function resetPositions(all: boolean) {
    change((d) => {
      for (const scene of d.scenes)
        if (all || scene.id === c.id) delete scene.pathPosition;
    });
    pending.current = c.id;
  }
  // A card crossing the left or top boundary grows the scrollable area.
  // Compensate in screen pixels to keep the rest of the graph stationary.
  const pending = useRef(initial ? (matches[0]?.c.id ?? "") : startScene || "");
  const sized = useRef(0);
  const origin = useRef({ x: originX, y: originY });
  useLayoutEffect(() => {
    const prev = origin.current;
    origin.current = { x: originX, y: originY };
    if (!pane.current || pending.current || !sized.current) return;
    const dx = Math.round(prev.x * z) - Math.round(originX * z),
      dy = Math.round(prev.y * z) - Math.round(originY * z);
    if (dx || dy) {
      pane.current.scrollTo(box.x + dx, box.y + dy);
      read();
    }
  }, [originX, originY]);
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
    el.scrollTo((x(v) + width / 2) * scale, (y(v) + row / 2) * scale);
    read();
  }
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
  // Keep the same story coordinate under the pointer as scale changes.
  const anchor = useRef<{
    x: number;
    y: number;
    px: number;
    py: number;
    scale: number;
  } | null>(null);
  const space = useRef(false);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  function zoomTo(
    value: number,
    px = box.w / 2,
    py = box.h / 2,
    dx = 0,
    dy = 0,
  ) {
    const el = pane.current;
    if (!el) return;
    const scale = clamp(value, Math.min(0.5, fit), 3);
    const x = (el.scrollLeft + px - ox) / z,
      y = (el.scrollTop + py - oy) / z;
    pending.current = "";
    if (scale === z) {
      el.scrollBy(-dx, -dy);
      return;
    }
    anchor.current = { x, y, px: px + dx, py: py + dy, scale };
    setZoom(scale);
  }
  function fitAll() {
    anchor.current = null;
    pending.current = "";
    setZoom(fit);
    pane.current?.scrollTo((worldW * fit) / 2, (worldH * fit) / 2);
  }
  useLayoutEffect(() => {
    const a = anchor.current,
      el = pane.current;
    if (!el) {
      sized.current = 0;
      return;
    }
    if (!box.w || !box.h) return;
    if (a && a.scale === z) {
      anchor.current = null;
      el.scrollTo(ox + a.x * z - a.px, oy + a.y * z - a.py);
      read();
    } else if (!sized.current) {
      sized.current = box.w;
      if (n && (startScene || box.w < 540)) center(n);
      else {
        el.scrollTo(
          Math.min(ox, (worldW * z) / 2),
          Math.min(oy, (worldH * z) / 2),
        );
        read();
      }
    } else if (sized.current !== box.w) {
      sized.current = box.w;
      if (n) center(n);
    }
  });
  useLayoutEffect(() => {
    const el = pane.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (cardDrag.gesture.current) return;
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        el.scrollBy(e.deltaX || e.deltaY, e.deltaX ? e.deltaY : 0);
        return;
      }
      const rect = el.getBoundingClientRect();
      const delta =
        e.deltaY *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1);
      zoomTo(
        (anchor.current?.scale ?? z) *
          Math.exp(-clamp(delta, -180, 180) * (e.ctrlKey ? 0.012 : 0.002)),
        e.clientX - rect.left,
        e.clientY - rect.top,
      );
    };
    const key = (e: KeyboardEvent) => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector("dialog,.pathLayout aside") ||
        cardDrag.gesture.current ||
        tool ||
        (e.target as HTMLElement).closest(
          "input,select,textarea,[contenteditable]",
        )
      )
        return;
      if (
        e.code === "Space" &&
        !(e.target as HTMLElement).closest("button:not(.flowNode)")
      ) {
        space.current = true;
        el.classList.add("canPan");
        e.preventDefault();
      }
      if (e.key.toLowerCase() === "f") fitAll();
      if (e.key === "+" || e.key === "=") zoomTo(z * 1.2);
      if (e.key === "-") zoomTo(z / 1.2);
    };
    const up = (e: Event) => {
      if (e.type === "blur" || (e as KeyboardEvent).code === "Space") {
        space.current = false;
        el.classList.remove("canPan");
      }
    };
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", up);
    return () => {
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", up);
    };
  });
  function release(id: number) {
    fingers.current.delete(id);
    drag.current = null;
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
    if (dest.alternative?.step === 0) return open("scenarios", dest.id);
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
  function commit(fn: (d: Story) => string, message: string, person?: string) {
    let id = "",
      hasChoices = false;
    change((d) => {
      id = fn(d);
      hasChoices =
        tool === "scene" && d.edges.filter((e) => e.from === id).length > 1;
    });
    if (tool === "branch" || hasChoices || !c) only(false);
    if (
      c &&
      (tool === "scene" || tile) &&
      !s.scenes.some((v) => v.id === id) &&
      (mainOnly || paths[c.id])
    ) {
      choose({ ...paths, [c.id]: id });
    }
    if (person && !active.includes(person)) setFilter([person]);
    if (z < 0.48) setZoom(0.92);
    pending.current = id;
    pick(id);
    edit(undefined);
    toggle(false);
    toast(message);
  }
  function start(e: DragEvent, p: Person, from = "") {
    e.dataTransfer.effectAllowed = "copyMove";
    e.dataTransfer.setData("text/plain", p.name);
    carry({ p, from });
  }
  function finish() {
    dragType("");
    carry(undefined);
    over("");
  }
  function drop(e: DragEvent, id: string) {
    if (tile) {
      e.preventDefault();
      e.stopPropagation();
      finish();
      if (!id && tile === "Decision") {
        addType(tile);
        return;
      }
      commit(
        (d) => {
          if (id) {
            d.scenes.find((v) => v.id === id)!.sceneType = tile;
            return id;
          }
          return insert(
            d,
            c.id,
            g.next.get(c.id) ?? n.links[0]?.id ?? "",
            tile,
            false,
            tile,
          );
        },
        id ? "Scene type updated" : tile + " scene added",
      );
      return;
    }
    if (!moving) return;
    e.preventDefault();
    finish();
    const { from, p } = moving;
    if (from === id) return;
    const move = !!from && e.shiftKey;
    const to = id || from;
    commit(
      (d) => {
        if (!id || move) assign(d, from, p.id, false);
        if (id) {
          if (from && !move) connect(d, { person: p.id, from, to: id });
          else assign(d, id, p.id, true);
        }
        return to;
      },
      p.name +
        (!id
          ? " removed from scene"
          : move
            ? " moved"
            : from
              ? " connected"
              : " added to scene"),
      id &&
        ((active.length && !active.includes(p.id)) ||
          (g.casts.get(id)?.length ?? 0) >= 6)
        ? p.id
        : undefined,
    );
  }
  const tools = tool && (
    <FlowTools
      {...{ g, s, n, tool, commit, preset }}
      close={() => edit(undefined)}
    />
  );
  if (!c)
    return (
      <div className="flowEmpty">
        <Route />
        <h2>Start your story</h2>
        <p>
          Start with a scene, then drag characters onto it to trace their paths.
        </p>
        {tools}
        <button className="primary" onClick={() => addType()}>
          <Plus />
          Add scene
        </button>
        <button onClick={() => open("blanks")}>Plan blank scenes</button>
      </div>
    );
  const list = pairs.filter(({ a, b }) => hits(a.name + " " + b.name));
  const index = matches.indexOf(n);
  const narrow = z < 0.48;
  return (
    <div
      className={"flowPage" + (moving ? " isDragging" : "")}
      onDragEnd={finish}
    >
      {tools}
      <div className="flowBar">
        <h2>
          {guide ? (
            <button className="introFlow" onClick={guide}>
              <Sparkles /> Explore the sample
            </button>
          ) : (
            <>
              <Route />
              Character paths
            </>
          )}
        </h2>
        <button className="flowDrawer" onClick={() => toggle(!drawer)}>
          <Users />
          Cast
        </button>
        <div className="flowSwitch">
          <button
            aria-pressed={!planning && !mainOnly}
            onClick={() => {
              preview(false);
              only(false);
              pending.current = c.id;
            }}
          >
            All branches
          </button>
          <button
            aria-pressed={!planning && mainOnly}
            onClick={() => {
              preview(false);
              only(true);
              pending.current = c.id;
            }}
          >
            Main route
          </button>
        </div>
        <div className="grow" />
        <button
          className="pathsNew"
          onClick={() => open("create", "quick")}
          title="Start a new story"
        >
          <Plus />
          New story
        </button>
        <div className="flowActions">
          <button
            onClick={() => edit("cast")}
            title="Assign characters and connect lines"
          >
            <UserPlus />
            Scene cast
          </button>
          <button
            onClick={() => addType()}
            title="Add a scene after the selected scene"
          >
            <Plus />
            Scene
          </button>
          <button
            onClick={() => edit("branch")}
            title="Create a branching decision"
          >
            <GitBranch />
            Branch
          </button>
          <button
            className="flowGenerate"
            onClick={() => generate(c.id, paths)}
            title="Draft this scene or a sequence"
          >
            <Sparkles />
            Generate
          </button>
        </div>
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
        <button title="Fit flow" onClick={fitAll}>
          <Maximize /> <span>Fit</span>
        </button>
      </div>
      {drawer && <div className="flowShade" onClick={() => toggle(false)} />}
      <section
        className={"flowSide" + (drawer ? " open" : "")}
        onDragOver={(e) => {
          if (moving?.from) {
            e.preventDefault();
            over("remove");
          }
        }}
        onDrop={(e) => drop(e, "")}
      >
        <div className="flowSwitch">
          <button
            aria-pressed={!palette && !pairsMode}
            onClick={() => {
              types(false);
              pairsTab(false);
              search("");
            }}
          >
            Characters
          </button>
          <button
            aria-pressed={!palette && pairsMode}
            onClick={() => {
              types(false);
              pairsTab(true);
              search("");
            }}
          >
            Pairs
          </button>
          <button aria-pressed={palette} onClick={() => types(true)}>
            Scenes
          </button>
        </div>
        {palette ? (
          <>
            <p>
              Drag onto a card to set its type. Drop on empty space to insert
              after the selected scene, or tap a type to add it.
            </p>
            <div className="flowRoster flowTypes">
              {sceneTypes.map(([type, Icon]) => (
                <button
                  key={type}
                  draggable
                  onClick={() => addType(type)}
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "copy";
                    e.dataTransfer.setData("text/plain", type);
                    dragType(type);
                  }}
                >
                  <Icon />
                  {type}
                  <GripVertical />
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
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
                      aria-pressed={
                        active.includes(a.id) && active.includes(b.id)
                      }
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
                        draggable
                        onDragStart={(e) => start(e, p)}
                        title={p.name}
                        aria-pressed={active.includes(p.id)}
                        onClick={() => trace(p.id)}
                      >
                        <span>
                          <GripVertical className="flowGrip" />
                          <Dot p={p} />
                          {p.name}
                        </span>
                        <small>{p.count}</small>
                      </button>
                    ))}
              {!g.people.length && (
                <button onClick={() => open("Characters")}>
                  Add characters
                </button>
              )}
              {pairsMode && !list.length && (
                <p>No pairs share a scene in this view.</p>
              )}
            </div>
            {!pairsMode && (
              <button
                className="flowNew"
                onClick={() => {
                  toggle(false);
                  open("item", "Characters");
                }}
              >
                <UserPlus />
                New character
              </button>
            )}
            <div className="flowNote">
              {s.edition && s.scenes[0]?.source
                ? "Counts exclude What if outlines. See Read for other mentions."
                : s.edition
                  ? "Links include indexed mentions."
                  : "Counts reflect scene assignments."}{" "}
              {pairsMode
                ? "Shared scenes can include silent roles."
                : "Drag a scene to move it. Drag a name between scenes to connect, or hold Shift to move the character."}
              {active.length > 0
                ? " Dotted color traces a gap between appearances."
                : " Up to six names per card."}
            </div>
          </>
        )}
      </section>
      <div className="flowBody">
        <div className="flowGuide">
          {resume && <button onClick={resume}>Resume plan</button>}
          {!!branchCount && (
            <button className="whatIf" onClick={() => open("scenarios", c.id)}>
              <GitBranch />
              What if · {branchCount}
            </button>
          )}
          {(options.length > 0 || s.simulation || planning) && (
            <button
              aria-pressed={planning}
              onClick={() => {
                preview(!planning);
                only(false);
                choose({});
                goTo(c.alternative?.from ?? c.id);
              }}
            >
              Multi-reflow
              {s.simulation?.picks.length
                ? " · " + s.simulation.picks.length
                : ""}
            </button>
          )}
          {planning ? (
            <small>Source map · Offline preview</small>
          ) : focus.length ? (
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
          {!planning && Object.keys(paths).length > 0 && (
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
            {sceneOptions}
          </select>
          {result && (
            <PlanBar
              s={s}
              options={options}
              r={result}
              update={updatePlan}
              visit={goTo}
              repair={() => open("repair", c.id)}
              save={savePlan}
            />
          )}
        </div>
        <div
          className={"flowPane" + (motion ? " positioning" : "")}
          ref={pane}
          onScroll={read}
          onDrop={(e) => {
            if (tile) drop(e, "");
          }}
          onDragOver={(e) => {
            if (tile) e.preventDefault();
            if ((moving || tile) && !(e.target as Element).closest(".flowNode"))
              over("");
          }}
          aria-label="Story paths. Drag to pan, scroll or pinch to zoom, F to fit."
          onPointerDown={(e) => {
            const el = e.currentTarget;
            cardDrag.suppress.current = false;
            const target = e.target as Element;
            const card = target.closest<HTMLElement>(".flowNode");
            const node = card && g.byId.get(card.dataset.scene!);
            if (e.pointerType === "touch") {
              fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              if (fingers.current.size > 1) {
                cardDrag.cancel();
                for (const id of fingers.current.keys())
                  el.setPointerCapture(id);
                return;
              }
            }
            if (
              e.button === 0 &&
              card &&
              node &&
              !space.current &&
              !target.closest("[draggable=true]")
            ) {
              cardDrag.down(e, node, card);
              return;
            }
            if (e.pointerType === "touch") return;
            if (
              e.button !== 1 &&
              (e.button !== 0 ||
                (!space.current &&
                  (e.target as Element).closest("button,[draggable=true]")))
            )
              return;
            e.preventDefault();
            el.setPointerCapture(e.pointerId);
            drag.current = {
              x: e.clientX,
              y: e.clientY,
              left: el.scrollLeft,
              top: el.scrollTop,
            };
          }}
          onPointerMove={(e) => {
            const el = e.currentTarget,
              points = fingers.current,
              prev = points.get(e.pointerId);
            if (cardDrag.move(e)) {
              if (prev) points.set(e.pointerId, { x: e.clientX, y: e.clientY });
              return;
            }
            if (prev) {
              const dx = e.clientX - prev.x,
                dy = e.clientY - prev.y;
              const other = [...points.entries()].find(
                ([id]) => id !== e.pointerId,
              )?.[1];
              if (other) {
                const d = Math.hypot(prev.x - other.x, prev.y - other.y);
                const next = Math.hypot(
                  e.clientX - other.x,
                  e.clientY - other.y,
                );
                const r = el.getBoundingClientRect();
                if (d > 1 && next > 1)
                  zoomTo(
                    ((anchor.current?.scale ?? z) * next) / d,
                    (prev.x + other.x) / 2 - r.left,
                    (prev.y + other.y) / 2 - r.top,
                    dx / 2,
                    dy / 2,
                  );
              } else {
                if (!el.hasPointerCapture(e.pointerId)) {
                  if (Math.hypot(dx, dy) < 5) return;
                  el.setPointerCapture(e.pointerId);
                }
                el.scrollBy(-dx, -dy);
              }
              points.set(e.pointerId, { x: e.clientX, y: e.clientY });
              return;
            }
            const a = drag.current;
            if (a)
              el.scrollTo(a.left + a.x - e.clientX, a.top + a.y - e.clientY);
          }}
          onPointerUp={(e) => {
            cardDrag.end(e, true);
            release(e.pointerId);
          }}
          onPointerCancel={(e) => {
            cardDrag.end(e, false);
            release(e.pointerId);
          }}
          onLostPointerCapture={(e) => {
            if (e.target === e.currentTarget) {
              cardDrag.end(e, false);
              release(e.pointerId);
            }
          }}
          onClickCapture={(e) => {
            if (e.detail && cardDrag.suppress.current) {
              e.stopPropagation();
              e.preventDefault();
            }
          }}
        >
          <div
            style={{
              position: "relative",
              width: Math.ceil(worldW * z + box.w),
              height: Math.ceil(worldH * z + box.h),
              margin: "auto",
            }}
          >
            <div
              className="flowWorld"
              style={{
                transform: "scale(" + z + ")",
                width: worldW,
                height: worldH,
                left: ox,
                top: oy,
              }}
            >
              <svg
                className="flowEdges"
                width={worldW}
                height={worldH}
                aria-hidden="true"
              >
                {g.links.map(({ a, b, primary }) => {
                  if (
                    Math.max(x(a), x(b)) < left ||
                    Math.min(x(a), x(b)) > right
                  )
                    return null;
                  const { path, arrow } = connection(layout, a, b);
                  const members = visible.get(a.c.id)!,
                    dest = visible.get(b.c.id)!;
                  const owner = a.c.choices?.find(
                    (v) => v.next === b.c.id,
                  )?.characterId;
                  const marker = owner ? g.person.get(owner)?.color : undefined;
                  return (
                    <g key={a.c.id + b.c.id}>
                      <path
                        d={path(18, 18)}
                        stroke={primary ? "#c4a7ff" : "#8892b6"}
                        strokeWidth={primary ? 3 : 2}
                        strokeDasharray={primary ? undefined : "6 5"}
                      />
                      <path
                        d={arrow}
                        fill={marker ?? (primary ? "#c4a7ff" : "#9aa3be")}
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
                {s.threads?.map((t, i) => {
                  let a = g.byId.get(t.from),
                    b = g.byId.get(t.to);
                  const p = g.person.get(t.person);
                  if (
                    !p ||
                    !a ||
                    !b ||
                    a.links.includes(b.c) ||
                    b.links.includes(a.c)
                  )
                    return null;
                  if (a.col > b.col) [a, b] = [b, a];
                  const j = visible.get(a.c.id)!.indexOf(p),
                    k = visible.get(b.c.id)!.indexOf(p);
                  if (j < 0 || k < 0) return null;
                  const d = connection(layout, a, b, true).path(
                    first + j * slot,
                    first + k * slot,
                    (i % 5) * 4,
                  );
                  return (
                    <path
                      key={i}
                      className="flowBridge"
                      d={d}
                      stroke={p.color}
                      strokeWidth={active.length ? 4 : 3}
                      strokeDasharray="9 4"
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>
              {g.nodes.filter(onScreen).map((v) => {
                const people = visible.get(v.c.id)!,
                  all = g.casts.get(v.c.id)!,
                  place = setting(s, v.c),
                  mark = result?.impacts.get(v.c.id),
                  description = mark?.change ? mark.proposal : describe(v.c, s);
                const count = all.length - people.length;
                return (
                  <button
                    key={v.c.id}
                    type="button"
                    className={[
                      "flowNode",
                      motion?.id === v.c.id ? "repositioning" : "",
                      v.c.pathPosition ? "placed" : "",
                      hover === v.c.id ? "dropHere" : "",
                      v.main ? "primaryRoute" : "",
                      v === n ? "chosen" : "",
                      match(v) ? "" : "muted",
                      compact ? "condensed" : "",
                      narrow ? "mini" : "",
                    ].join(" ")}
                    data-scene={v.c.id}
                    aria-description="Drag this scene to move it or use Alt and the arrow keys. Double-click to edit."
                    onKeyDown={(e) => cardDrag.nudge(e, v)}
                    data-impact={mark?.status}
                    aria-label={code(v.number) + " " + v.c.title}
                    title={[
                      v.c.title,
                      "Drag to move · Double-click to edit",
                      v.c.sceneType,
                      place,
                      description,
                      all.map((p) => p.name).join(", "),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    style={{
                      ...(mark
                        ? {
                            borderColor: impactColors[mark.status],
                            boxShadow:
                              "inset 0 4px " + impactColors[mark.status],
                          }
                        : {}),
                      left: x(v),
                      top: y(v),
                      width,
                      height:
                        first +
                        Math.max(1, people.length) * slot +
                        (compact ? 7 : 6),
                    }}
                    onDragOver={(e) => {
                      if (!tile && (!moving || moving.from === v.c.id)) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = e.shiftKey ? "move" : "copy";
                      over(v.c.id);
                    }}
                    onDrop={(e) => drop(e, v.c.id)}
                    onClick={() =>
                      v.c.alternative?.step === 0
                        ? open("scenarios", v.c.id)
                        : visit(v, false)
                    }
                    onDoubleClick={() => open("scene", v.c.id)}
                  >
                    <span className="flowNumber">
                      {code(v.number)}{" "}
                      <span
                        style={mark ? { color: impactColors[mark.status] } : {}}
                      >
                        {mark?.status ||
                          (v.c.alternative ? v.c.beat : v.c.sceneType) ||
                          s.acts.find((a) => a.id === v.c.act)?.name}
                      </span>
                      {result && v.c.choices?.length ? (
                        <em className="flowFork">
                          <GitBranch />
                        </em>
                      ) : v.links.length > 1 ? (
                        <em className="flowFork">
                          <GitBranch />
                          {v.links.length}
                        </em>
                      ) : !v.links.length ? (
                        <span>End</span>
                      ) : null}
                    </span>
                    <div className="pathArt" aria-hidden="true">
                      <SceneArt s={s} c={v.c} />
                    </div>
                    <strong>{mark?.change ? mark.title : v.c.title}</strong>
                    {!narrow && (
                      <span className="flowCopy">
                        <span>
                          {v.c.ripple ? "Revised · " : ""}
                          {place || "Setting open"}
                        </span>
                        <span>
                          {description === v.c.title ||
                          description === v.c.title + "."
                            ? v.c.beat
                            : description}
                        </span>
                      </span>
                    )}
                    {people.map((p, i) => (
                      <span
                        className={
                          "flowThread" +
                          (v.c.refs.includes(p.id) ? "" : " offstage")
                        }
                        key={p.id}
                        draggable={v.c.refs.includes(p.id)}
                        onDragStart={(e) => start(e, p, v.c.id)}
                        title={
                          v.c.refs.includes(p.id)
                            ? "Drag to connect " + p.name + " · Shift to move"
                            : undefined
                        }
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
          className={
            "flowMini" +
            (moving ? " flowDropping" : "") +
            (hover === "remove" ? " dropHere" : "")
          }
          onDragOver={(e) => {
            if (moving?.from) {
              e.preventDefault();
              over("remove");
            }
          }}
          onDrop={(e) => drop(e, "")}
          title="Jump along the storyline"
          onClick={(e) => {
            const bounds = e.currentTarget.getBoundingClientRect();
            const px = ((e.clientX - bounds.left) / bounds.width) * worldW;
            const py = ((e.clientY - bounds.top) / bounds.height) * worldH;
            const v = layout.nearest(px, py);
            if (v) visit(v);
          }}
        >
          {moving && (
            <div className="flowDropNote">
              {moving.from ? (
                <>
                  <UserMinus />
                  Drop here to remove {moving.p.name} from this scene
                </>
              ) : (
                <>Drop {moving.p.name} onto a scene</>
              )}
            </div>
          )}
          <svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${worldW} ${worldH}`}
            preserveAspectRatio="none"
          >
            {overview}
          </svg>
          <span
            style={{
              left: ((box.x - ox) / (worldW * z)) * 100 + "%",
              width: (box.w / (worldW * z)) * 100 + "%",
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
              <button
                className="pathIconPicker"
                title="Scene icons"
                aria-label="Scene icons"
                onClick={() => open("icons", c.id)}
              >
                <SceneArt s={s} c={c} />
              </button>
              <b>
                {code(n.number)} · {c.title}
              </b>
              <div className="grow" />
              <button
                title="Play from this scene"
                onClick={() => open("play", c.id)}
              >
                <Play />
                <span>Play</span>
              </button>
              {s.edition && (
                <button
                  title="Read this passage"
                  onClick={() => readPassage(c.id)}
                >
                  Read
                </button>
              )}
              <button title="Edit scene" onClick={() => open("scene", c.id)}>
                <PenLine />
                <span>Edit</span>
              </button>
              <button title="Show in Freeform" onClick={() => reveal(c.id)}>
                <Focus />
              </button>
            </div>
            <p>
              {c.source && c.source.heading !== c.title && (
                <b>{c.source.heading} · </b>
              )}
              {setting(s, c) && <b>{setting(s, c)} · </b>}
              {c.sceneType && <b className="flowKind">{c.sceneType} · </b>}
              {c.summary ||
                c.beat ||
                c.text.slice(0, 185) ||
                "Add a synopsis or assign characters in the scene editor."}
            </p>
            {c.alternative && cast.length > 0 && (
              <small>Affected characters</small>
            )}
            <div className="flowChips">
              {c.pathPosition && (
                <button
                  className="returnPath"
                  title="Reset position"
                  onClick={() => resetPositions(false)}
                >
                  <RotateCcw /> Reset position
                </button>
              )}
              {pins > (c.pathPosition ? 1 : 0) && (
                <button
                  className="returnPath"
                  title="Reset all positions"
                  onClick={() => resetPositions(true)}
                >
                  Reset all positions · {pins}
                </button>
              )}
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
            {impact && (
              <ImpactDetail
                key={c.id + JSON.stringify(s.simulation?.picks)}
                impact={impact}
                options={options}
                s={s}
                update={updatePlan}
                visit={goTo}
              />
            )}
            {result &&
              !impact &&
              options
                .filter((o) => o.t.from === c)
                .map((o) => (
                  <button
                    key={o.key}
                    onClick={() =>
                      updatePlan(
                        selectOption(s.simulation ?? emptyPlan(), options, o),
                      )
                    }
                  >
                    Choose · {o.label}
                  </button>
                ))}
            {branchCount > 0 &&
              (c.alternative ||
                n.links.some((d) => d.alternative) ||
                (planning &&
                  options.some((o) => o.t.from === c && o.t.root))) && (
                <button
                  className="whatIf"
                  onClick={() => open("scenarios", c.id)}
                >
                  <GitBranch />
                  Compare outcomes
                </button>
              )}
            {!s.edition && c.choices?.length ? (
              <button className="whatIf" onClick={() => open("decision", c.id)}>
                <GitBranch />
                Reflow a choice
              </button>
            ) : null}
            {!planning && !n.main && prefix && (
              <button
                onClick={() => {
                  if (c.alternative && c.alternative.step >= 0)
                    return open("scenarios", c.id);
                  choose({ ...paths, ...prefix });
                  pending.current = c.id;
                }}
              >
                <Route />
                Follow this branch
              </button>
            )}
            {!planning &&
              c.source &&
              n.links.length === 1 &&
              c.choices?.[0] && (
                <>
                  <small>
                    <GitBranch /> Story decision
                  </small>
                  <button onClick={() => visit(g.byId.get(n.links[0].id)!)}>
                    {g.person.get(c.choices[0].characterId || "")?.name} ·{" "}
                    {c.choices[0].label} <ArrowRight />
                  </button>
                </>
              )}
            {!planning && n.links.length > 1 && prefix && (
              <>
                <small>
                  <GitBranch /> Route preview
                </small>
                {n.links.map((d) => {
                  const choice = c.choices?.find((v) => v.next === d.id);
                  const actor = choice?.characterId
                    ? g.person.get(choice.characterId)
                    : undefined;
                  return (
                    <button
                      key={d.id}
                      aria-pressed={g.next.get(c.id) === d.id}
                      onClick={() => setPath(d)}
                    >
                      <ArrowRight />
                      {actor && (
                        <b style={{ color: actor.color }}>{actor.name}</b>
                      )}
                      {choice?.label || d.title}
                    </button>
                  );
                })}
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
