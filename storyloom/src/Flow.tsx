import { useBoard, type BoardProps } from "./Board";
import { arcLayout, assignArc } from "./arcLayout";
import { duration, isBook } from "./model";
import { Avatar } from "./Avatar";
import {
  pathLayout,
  connection,
  type PathOrbit,
  type PathMove,
} from "./pathLayout";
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
  Eye,
  EyeOff,
  Footprints,
  Gamepad2,
  Layers,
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

type Props = BoardProps & {
  remember: (id: string) => void;
  guide?: () => void;
  resume?: () => void;
  savePlan: (s: Story) => void;
  generate: (id: string, paths: RouteMap) => void;
  change: (fn: (d: Story) => void) => void;
  toast: (message: string) => void;
  s: Story;
  open: (type: string, id?: string) => void;
  follow: (id: string) => void;
  track: (route: RouteMap) => void;
  route: RouteMap;
  toggleArc: (id: string) => void;
  light: (id: string) => void;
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
  follow,
  track,
  route,
  selected,
  select,
  hidden,
  focus: spotlight,
  clearFocus,
  showAll,
  go,
  handled,
  journey,
  add,
  toggleArc,
  light,
  start: startScene,
  readPassage,
  change,
  toast,
  generate,
}: Props) {
  const [palette, types] = useState(false),
    [preset, preselect] = useState(""),
    [tile, dragType] = useState(""),
    [arcTile, dragArc] = useState("");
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
      if (!branch || branch.step < 0) return route;
      const prefix = viaScene(graph(s, {}, false), branch.from);
      return { ...prefix, [branch.from]: branch.root };
    }),
    [mainOnly, only] = useState(false),
    [compact, condense] = useState(false);
  useLayoutEffect(() => track(paths), [paths]);
  const [planning, preview] = useState(!!s.simulation?.picks.length);
  const options = useMemo(() => optionsFor(s), [s]);
  const result = useMemo(
    () => (planning ? simulate(s, options) : undefined),
    [s, options, planning],
  );
  const g = useMemo(
    () =>
      arcLayout(
        result?.graph ?? s,
        result
          ? graph(result.graph, Object.fromEntries(result.route), false)
          : graph(s, paths, mainOnly),
        hidden,
      ),
    [s, paths, mainOnly, result, hidden],
  );
  const strands = s.arcs;
  const arcs = useMemo(
    () =>
      new Map(
        strands.map((a, i) => [
          a.id,
          { ...a, code: i < 26 ? String.fromCharCode(65 + i) : String(i + 1) },
        ]),
      ),
    [strands],
  );
  const initial = g.person.has(spotlight) ? spotlight : "";
  const marked = initial ? "" : spotlight;
  const litName =
    s.items.find((p) => p.id === marked)?.name ??
    [...s.arcs, ...s.acts].find((a) => a.id === marked)?.name;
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
  const match = (v: FlowNode) =>
    (!marked ||
      v.c.arc === marked ||
      v.c.act === marked ||
      v.c.refs.includes(marked)) &&
    active.every((id) => v.c.refs.includes(id));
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
  const [orbit, turn] = useState<PathOrbit>();
  const layout = useMemo(
    () => pathLayout(g, compact, slots, motion, orbit),
    [g, compact, slots, motion, orbit],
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
              : (focus[0]?.color ?? arcs.get(v.c.arc)?.color ?? "#737e9b");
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
  }, [layout, g, n, result, filter, marked, arcs]);
  const fit = Math.max(0.001, Math.min(1.24, box.w / worldW, box.h / worldH));
  const z = zoom || clamp(fit, 0.84, 1.03);
  const ox = box.w / 2,
    oy = box.h / 2;
  const cardDrag = usePathDrag(
    layout,
    z,
    setZoom,
    (id) => {
      pick(id);
      if (!selected.includes(id)) select([]);
    },
    change,
    position,
    selected,
  );
  const board = useBoard({
    s,
    g,
    layout,
    z,
    pane,
    freeze: setZoom,
    suppress: cardDrag.suppress,
    turn,
    orbit,
    selected,
    select,
    pick,
    fit: fitList,
    add,
    open,
    change,
    toast,
  });
  const sections = useMemo(() => {
    const map = new Map(
      s.acts.map((a) => [a.id, { ...a, nodes: [] as FlowNode[] }]),
    );
    for (const v of g.nodes) map.get(v.c.act)?.nodes.push(v);
    return [...map.values()].filter((a) => a.nodes.length);
  }, [g, s.acts]);
  const bands = useMemo(() => {
    if (strands.length < 2 || orbit || strands.length > 6) return [];
    const byLane = new Map<number, string>();
    for (const v of g.nodes)
      if (!layout.manual(v)) {
        const id = byLane.get(v.lane);
        byLane.set(v.lane, id === undefined || id === v.c.arc ? v.c.arc : "");
      }
    return [...byLane].filter(([, arc]) => arc);
  }, [layout, g, orbit, strands]);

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
  }, [!!c]);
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
    select([]);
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
  function fitList(nodes: FlowNode[]) {
    if (!nodes.length) return;
    const left = Math.min(...nodes.map(x)),
      top = Math.min(...nodes.map(y));
    const w = Math.max(...nodes.map(x)) + width - left,
      h = Math.max(...nodes.map(y)) + row - 32 - top;
    const scale = clamp(
      Math.min(box.w / (w + 80), box.h / (h + 58)),
      0.001,
      1.25,
    );
    anchor.current = { x: left + w / 2, y: top + h / 2, px: ox, py: oy, scale };
    pending.current = "";
    setZoom(scale);
    if (scale === z) {
      anchor.current = null;
      pane.current?.scrollTo((left + w / 2) * scale, (top + h / 2) * scale);
    }
  }
  const request = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    if (!go) return;
    board.tool("Select");
    only(false);
    setFilter(g.person.has(go.id) ? [go.id] : []);
    if (go.id && s.scenes.some((v) => v.id === go.id) && !g.byId.has(go.id))
      preview(false);
    if (go.fit) request.current = go.id;
    handled();
  }, [go]);
  useLayoutEffect(() => {
    if (go || request.current === undefined || !box.w || !c) return;
    // A request from the reader or search supersedes initial centering.
    sized.current = box.w;
    const id = request.current;
    request.current = undefined;
    if (!id) {
      fitAll();
      return;
    }
    const node = g.byId.get(id);
    if (node) {
      pick(id);
      const scale = clamp(z, 0.82, 1.25);
      if (scale === z) center(node);
      else {
        pending.current = id;
        setZoom(scale);
      }
    } else if (matches.length) {
      pick(matches[0].c.id);
      fitList(matches);
    } else toast("No scenes match this selection");
  });
  useLayoutEffect(() => {
    if (selected.some((id) => !g.byId.has(id)))
      select(selected.filter((id) => g.byId.has(id)));
    if (board.source && !g.byId.has(board.source)) board.tool("Select");
  }, [g]);
  function fitAll() {
    anchor.current = null;
    pending.current = "";
    // Wait for scroll bounds at the new scale. Update the virtualized
    // viewport synchronously even if the browser coalesces scroll events.
    if (fit === z) {
      pane.current?.scrollTo((worldW * fit) / 2, (worldH * fit) / 2);
      read();
    } else
      anchor.current = {
        x: worldW / 2,
        y: worldH / 2,
        px: ox,
        py: oy,
        scale: fit,
      };
    setZoom(fit);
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
      if (cardDrag.gesture.current || board.gesture.current) return;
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
      if (e.key === "Escape") {
        board.tool("Select");
        clearFocus();
        setFilter([]);
        toggle(false);
      }
      if (e.key.toLowerCase() === "f")
        selected.length ? board.fitGroup() : fitAll();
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
    clearFocus();
    setFilter(ids);
    if (ids.length === 1) follow(ids[0]);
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
    if (hidden.includes(dest.arc)) toggleArc(dest.arc);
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
    dragArc("");
    carry(undefined);
    over("");
  }
  function drop(e: DragEvent, id: string) {
    if (arcTile && id) {
      e.preventDefault();
      e.stopPropagation();
      finish();
      const ids = selected.includes(id) ? selected : [id];
      if (hidden.includes(arcTile)) toggleArc(arcTile);
      clearFocus();
      change((d) => assignArc(d, ids, arcTile));
      pick(id);
      pending.current = id;
      toast(
        (ids.length > 1 ? ids.length + " scenes" : "Scene") +
          " assigned to " +
          arcs.get(arcTile)?.name,
      );
      return;
    }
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
  function arcFocus(id: string) {
    setFilter([]);
    light(marked === id ? "" : id);
    if (marked !== id) {
      if (hidden.includes(id)) toggleArc(id);
      const first = g.nodes.find((v) => v.c.arc === id);
      if (first) visit(first);
    }
    toggle(false);
  }
  const tools = tool && (
    <FlowTools
      {...{ g, s, n, tool, commit, preset }}
      close={() => edit(undefined)}
    />
  );
  if (!c && hidden.length)
    return (
      <div className="flowEmpty">
        <Layers />
        <h2>No visible scenes</h2>
        <button onClick={showAll}>Show all arcs</button>
      </div>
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
              Story flow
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
            onClick={() => generate(selected.length ? "" : c.id, paths)}
            title="Draft this scene or a sequence"
          >
            <Sparkles />
            Generate{selected.length ? " · " + selected.length : ""}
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
            <div className="flowArcs">
              <div>
                <button
                  className="arcHeading"
                  onClick={() => open("arcs")}
                  title="Manage story arcs"
                >
                  Story arcs
                </button>
                <button title="Create story arc" onClick={() => open("arc")}>
                  <Plus />
                </button>
              </div>
              {strands.map((a) => (
                <div
                  key={a.id}
                  style={{ "--tone": a.color } as React.CSSProperties}
                >
                  <button
                    title="Highlight arc"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "copy";
                      e.dataTransfer.setData("text/plain", a.name);
                      dragArc(a.id);
                    }}
                    aria-pressed={marked === a.id}
                    onClick={() => arcFocus(a.id)}
                  >
                    <b>{arcs.get(a.id)?.code}</b>
                    <span>{a.name}</span>
                  </button>
                  <button
                    title={hidden.includes(a.id) ? "Show arc" : "Hide arc"}
                    onClick={() => {
                      if (marked === a.id) clearFocus();
                      toggleArc(a.id);
                    }}
                  >
                    {hidden.includes(a.id) ? <EyeOff /> : <Eye />}
                  </button>
                </div>
              ))}
            </div>
            <div className="flowNote">
              {s.edition && s.scenes[0]?.source
                ? "Counts exclude What if outlines. See Read for other mentions."
                : s.edition
                  ? "Links include indexed mentions."
                  : "Counts reflect scene assignments."}{" "}
              {pairsMode
                ? "Shared scenes can include silent roles."
                : "Drag an arc onto a scene to change its storyline. Drag a name between scenes to connect appearances."}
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
          {hidden.length > 0 && (
            <button onClick={showAll}>{hidden.length} hidden · Show all</button>
          )}
          {litName ? (
            <button onClick={clearFocus}>
              {litName} · {matches.length} <X />
            </button>
          ) : planning ? (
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
              {focus.length === 1 && (
                <button onClick={() => journey(focus[0].id, c.id)}>
                  <Footprints /> Journey
                </button>
              )}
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
              {hasFork && !hidden.length && (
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
          className={"flowPane " + board.mode + (motion ? " positioning" : "")}
          onContextMenu={(e) => e.preventDefault()}
          ref={pane}
          onScroll={read}
          onDrop={(e) => {
            if (tile) drop(e, "");
          }}
          onDragOver={(e) => {
            if (tile) e.preventDefault();
            if (
              (moving || tile || arcTile) &&
              !(e.target as Element).closest(".flowNode")
            )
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
                board.cancel();
                for (const id of fingers.current.keys())
                  el.setPointerCapture(id);
                return;
              }
            }
            if (
              !space.current &&
              (e.button === 0 || e.button === 2) &&
              board.down(e, node || undefined)
            )
              return;
            if (
              e.button === 0 &&
              board.mode === "Select" &&
              card &&
              node &&
              !space.current &&
              !target.closest("[draggable=true],.flowFork")
            ) {
              cardDrag.down(e, node, card);
              return;
            }
            if (e.pointerType === "touch") return;
            if (
              e.button !== 1 &&
              (e.button !== 0 ||
                (!space.current &&
                  board.mode !== "Pan" &&
                  target.closest("button,[draggable=true],.edgeHit")))
            )
              return;
            e.preventDefault();
            if (
              !card &&
              !space.current &&
              e.button === 0 &&
              board.mode === "Select" &&
              selected.length
            )
              select([]);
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
            if (board.move(e)) return;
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
            board.end(e, true);
            cardDrag.end(e, true);
            release(e.pointerId);
          }}
          onPointerCancel={(e) => {
            board.end(e, false);
            cardDrag.end(e, false);
            release(e.pointerId);
          }}
          onLostPointerCapture={(e) => {
            if (e.target === e.currentTarget) {
              board.end(e, false);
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
              {bands.map(([lane, id]) => (
                <div
                  key={lane}
                  className="arcBand"
                  style={
                    {
                      top:
                        (g.links.some((e) => e.back) ? 64 : 29) +
                        lane * row -
                        originY -
                        23,
                      height: row - 8,
                      "--tone": arcs.get(id)?.color,
                    } as React.CSSProperties
                  }
                />
              ))}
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
                  const edgeIndex = board.edges.get(a.c.id + "\0" + b.c.id);
                  const link =
                    edgeIndex === undefined ? undefined : s.edges[edgeIndex];
                  const ink =
                    board.colors.get(link?.arc ?? b.c.arc) ?? "#c4a7ff";
                  const members = visible.get(a.c.id)!,
                    dest = visible.get(b.c.id)!;
                  const owner = a.c.choices?.find(
                    (v) => v.next === b.c.id,
                  )?.characterId;
                  const marker = owner ? g.person.get(owner)?.color : undefined;
                  return (
                    <g
                      key={a.c.id + b.c.id}
                      opacity={
                        marked && !match(a) && !match(b) && marked !== link?.arc
                          ? 0.14
                          : 1
                      }
                    >
                      <path
                        d={path(18, 18)}
                        stroke={ink}
                        strokeWidth={primary ? 3 : 2}
                        strokeDasharray={primary ? undefined : "6 5"}
                      />
                      <path d={arrow} fill={marker ?? ink} />
                      {link && (
                        <path
                          className="edgeHit"
                          d={path(18, 18)}
                          onClick={() => open("edge", String(edgeIndex))}
                        >
                          <title>{link.note || "Edit connection"}</title>
                        </path>
                      )}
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
              {g.nodes
                .filter(onScreen)
                .sort((a, b) => layout.depth(a) - layout.depth(b))
                .map((v) => {
                  const people = visible.get(v.c.id)!,
                    all = g.casts.get(v.c.id)!,
                    place = setting(s, v.c),
                    mark = result?.impacts.get(v.c.id),
                    description = mark?.change
                      ? mark.proposal
                      : describe(v.c, s);
                  const count = all.length - people.length;
                  const arc = arcs.get(v.c.arc);
                  const length = duration(
                    v.c.minutes + (s.format === "Game" ? v.c.play : 0),
                    isBook(s),
                  );
                  return (
                    <button
                      key={v.c.id}
                      type="button"
                      className={[
                        "flowNode",
                        motion?.id === v.c.id || motion?.group?.has(v.c.id)
                          ? "repositioning"
                          : "",
                        board.chosen.has(v.c.id) ? "grouped" : "",
                        board.source === v.c.id ? "wireStart" : "",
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
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && board.mode === "Select") {
                          e.preventDefault();
                          if (e.shiftKey) board.toggle(v.c.id);
                          else open("scene", v.c.id);
                        } else cardDrag.nudge(e, v);
                      }}
                      data-impact={mark?.status}
                      aria-label={code(v.number) + " " + v.c.title}
                      title={[
                        v.c.title,
                        "Drag to move · Double-click to edit",
                        arc?.name,
                        length,
                        v.c.sceneType,
                        place,
                        description,
                        all.map((p) => p.name).join(", "),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      style={
                        {
                          "--tone": arc?.color,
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
                        } as React.CSSProperties
                      }
                      onDragOver={(e) => {
                        if (
                          !tile &&
                          !arcTile &&
                          (!moving || moving.from === v.c.id)
                        )
                          return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = e.shiftKey
                          ? "move"
                          : "copy";
                        over(v.c.id);
                      }}
                      onDrop={(e) => drop(e, v.c.id)}
                      onClick={(e) => {
                        if (e.shiftKey) {
                          board.toggle(v.c.id);
                          return;
                        }
                        if (board.mode === "Connect") {
                          if (board.source) board.connect(board.source, v.c.id);
                          else board.from(v.c.id);
                          return;
                        }
                        if ((e.target as Element).closest(".flowFork")) {
                          if (
                            (v.c.source &&
                              v.links.some((node) => node.alternative)) ||
                            v.c.alternative
                          )
                            open("scenarios", v.c.id);
                          else if (
                            v.c.choices?.length ||
                            v.c.result ||
                            v.c.ripple
                          )
                            open("decision", v.c.id);
                          else {
                            pick(v.c.id);
                            edit("branch");
                          }
                          return;
                        }
                        if (v.c.alternative?.step === 0)
                          open("scenarios", v.c.id);
                        else visit(v, false);
                      }}
                      onDoubleClick={() => open("scene", v.c.id)}
                    >
                      <span
                        className="linkPort left"
                        title="Drag to connect scenes"
                      />
                      <span
                        className="linkPort right"
                        title="Drag to connect scenes"
                      />
                      <span className="flowNumber">
                        {strands.length > 1 && (
                          <b className="arcBadge" title={arc?.name}>
                            {arc?.code}
                          </b>
                        )}
                        {code(v.number)}{" "}
                        <span
                          style={
                            mark ? { color: impactColors[mark.status] } : {}
                          }
                        >
                          {mark?.status ||
                            (v.c.alternative ? v.c.beat : v.c.sceneType) ||
                            s.acts.find((a) => a.id === v.c.act)?.name}
                        </span>
                        {!compact && !narrow && (
                          <small className="beatLength">{length}</small>
                        )}
                        {(result || v.links.length <= 1) &&
                        (v.c.choices?.length || v.c.result || v.c.ripple) ? (
                          <em className="flowFork">
                            <GitBranch />
                            {v.c.ripple ? v.c.ripple + "%" : ""}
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
                          {v.c.refs.includes(p.id) && (
                            <b>{!compact && p.name}</b>
                          )}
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
              {sections.map((a) => {
                const v = a.nodes[0];
                if (!onScreen(v) || orbit || narrow) return null;
                return (
                  <button
                    key={a.id}
                    className="sectionFlag"
                    style={{ left: x(v), top: y(v) - 26, maxWidth: width }}
                    onClick={() => open("act", a.id)}
                  >
                    {a.name}
                  </button>
                );
              })}
              {(board.gesture.current || board.source) && (
                <svg
                  className="flowEdges boardOverlay"
                  width={worldW}
                  height={worldH}
                >
                  {board.overlay}
                </svg>
              )}
            </div>
          </div>
        </div>
        <div className="boardStrip">
          {board.bar}
          <div className="boardHint">{board.hint}</div>
          {sections.length > 0 && (
            <select
              aria-label="Jump to section"
              value={c.act}
              onChange={(e) => {
                const a = sections.find((v) => v.id === e.target.value);
                if (a) {
                  pick(a.nodes[0].c.id);
                  select([]);
                  fitList(a.nodes);
                }
              }}
            >
              {sections.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          )}
          <button title="Edit section" onClick={() => open("act", c.act)}>
            <Layers />
          </button>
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
              top: ((box.y - oy) / (worldH * z)) * 100 + "%",
              height: (box.h / (worldH * z)) * 100 + "%",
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
              {s.investigation && (
                <button title="Play campaign" onClick={() => open("explore")}>
                  <Gamepad2 />
                  <span>Explore</span>
                </button>
              )}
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
              <button title="Focus on scene" onClick={() => fitList([n])}>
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
                  <Avatar p={p} />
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
                  <button
                    onClick={() => {
                      const dest = g.byId.get(n.links[0].id);
                      if (dest) visit(dest);
                      else setPath(n.links[0]);
                    }}
                  >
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
