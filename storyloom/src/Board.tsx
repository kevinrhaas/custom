import {
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
  type MutableRefObject,
} from "react";
import {
  MousePointer2,
  Hand,
  Link2,
  Box,
  SquareDashedMousePointer,
  RotateCcw,
  Network,
  Layers3,
  FilePlus2,
  X,
  Maximize,
  Combine,
  CircleHelp,
} from "lucide-react";
import { edge, type Story } from "./model";
import type { Layout, Point, PathOrbit } from "./pathLayout";
import type { FlowNode, Graph } from "./flowGraph";

export type BoardProps = {
  selected: string[];
  select: (ids: string[]) => void;
  hidden: string[];
  focus: string;
  clearFocus: () => void;
  showAll: () => void;
  go?: { id: string; fit: boolean };
  handled: () => void;
  journey: (id: string, sceneId?: string) => void;
  add: (point: Point, section: string) => void;
};
type Pointer = PointerEvent<HTMLDivElement>;
const modes = [
  ["Select", MousePointer2, "Select"],
  ["Pan", Hand, "Pan"],
  ["Connect", Link2, "Connect"],
  ["Box", SquareDashedMousePointer, "Box select"],
  ["Orbit", Box, "Orbit in 3D · drag to rotate"],
] as const;
type Mode = (typeof modes)[number][0];
type Input = Pick<BoardProps, "select" | "selected" | "add"> & {
  s: Story;
  g: Graph;
  layout: Layout;
  z: number;
  pane: RefObject<HTMLDivElement | null>;
  freeze: (z: number) => void;
  suppress: MutableRefObject<boolean>;
  turn: (o?: PathOrbit) => void;
  orbit?: PathOrbit;
  pick: (id: string) => void;
  fit: (list: FlowNode[]) => void;
  change: (fn: (s: Story) => void) => void;
  open: (name: string, id?: string) => void;
  toast: (message: string) => void;
};
export function useBoard({
  s,
  g,
  layout: l,
  z,
  pane,
  freeze,
  suppress,
  orbit,
  turn,
  selected,
  select,
  pick,
  change,
  fit,
  add,
  open,
  toast,
}: Input) {
  const [mode, setMode] = useState<Mode>("Select");
  const [source, from] = useState("");
  const [line, draw] = useState<Point>();
  const [rect, box] = useState<{ a: Point; b: Point }>();
  const gesture = useRef<
    | {
        kind: Mode;
        pointer: number;
        a: Point;
        orbit?: PathOrbit;
        from: string;
        shift: boolean;
      }
    | undefined
  >(undefined);
  const chosen = useMemo(() => new Set(selected), [selected]);
  const edges = useMemo(
    () => new Map(s.edges.map((e, i) => [e.from + "\0" + e.to, i])),
    [s.edges],
  );
  const colors = useMemo(
    () => new Map(s.arcs.map((a) => [a.id, a.color])),
    [s.arcs],
  );
  const center = () => ({
    x: (pane.current?.scrollLeft ?? 0) / z - l.orbitOffsetX,
    y: (pane.current?.scrollTop ?? 0) / z - l.orbitOffsetY,
  });
  function cancel() {
    gesture.current = undefined;
    from("");
    draw(undefined);
    box(undefined);
  }
  function tool(value: Mode) {
    cancel();
    setMode(value);
    if (value === "Orbit") {
      freeze(z);
      if (!orbit) turn({ ...center(), yaw: -0.32, pitch: 0.3 });
    } else if (orbit) turn();
  }
  function connect(a: string, b: string) {
    if (!a || !b || a === b) return;
    const existing = edges.get(a + "\0" + b);
    if (existing !== undefined) open("edge", String(existing));
    else {
      const dest = g.byId.get(b);
      if (!dest) return;
      change((d) => {
        d.edges.push(edge(a, b, dest.c.arc));
      });
      pick(a);
      toast("Scenes connected · Click the line to edit");
    }
    tool("Select");
  }
  function local(e: Pointer) {
    const el = e.currentTarget,
      bounds = el.getBoundingClientRect();
    return {
      x: (e.clientX - bounds.left + el.scrollLeft - el.clientWidth / 2) / z,
      y: (e.clientY - bounds.top + el.scrollTop - el.clientHeight / 2) / z,
    };
  }
  function down(e: Pointer, v?: FlowNode) {
    const target = e.target as Element;
    const id = v?.c.id ?? "";
    const action =
      e.button === 2
        ? "Orbit"
        : target.closest(".linkPort") || source
          ? "Connect"
          : e.shiftKey && !v
            ? "Box"
            : mode;
    if (action === "Select" || action === "Pan") return false;
    if (action === "Connect" && !id) return false;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    suppress.current = true;
    const a = local(e);
    const start = source || id;
    gesture.current = {
      kind: action,
      pointer: e.pointerId,
      a,
      from: start,
      shift: e.shiftKey,
    };
    if (action === "Box") box({ a, b: a });
    if (action === "Connect") {
      from(start);
      draw(a);
      setMode("Connect");
    }
    if (action === "Orbit") {
      freeze(z);
      gesture.current.a = { x: e.clientX, y: e.clientY };
      gesture.current.orbit = orbit ?? { ...center(), yaw: 0, pitch: 0 };
    }
    return true;
  }
  function move(e: Pointer) {
    const t = gesture.current;
    if (!t || t.pointer !== e.pointerId) {
      if (source && !e.buttons) draw(local(e));
      return false;
    }
    if (t.kind === "Box") box({ a: t.a, b: local(e) });
    if (t.kind === "Connect") draw(local(e));
    if (t.orbit) {
      const o = t.orbit;
      turn({
        ...o,
        yaw: Math.min(1.18, Math.max(-1.18, o.yaw + (e.clientX - t.a.x) / 280)),
        pitch: Math.min(1, Math.max(-1, o.pitch - (e.clientY - t.a.y) / 280)),
      });
    }
    return true;
  }
  function end(e: Pointer, ok: boolean) {
    const t = gesture.current;
    if (!t || t.pointer !== e.pointerId) return;
    gesture.current = undefined;
    if (!ok) {
      cancel();
      return;
    }
    if (t.kind === "Box") {
      const b = local(e),
        a = t.a;
      const ids = g.nodes
        .filter((v) => {
          const x = l.x(v) + l.width / 2,
            y = l.y(v) + l.first / 2;
          return (x - a.x) * (x - b.x) <= 0 && (y - a.y) * (y - b.y) <= 0;
        })
        .map((v) => v.c.id);
      select(t.shift ? [...new Set([...selected, ...ids])] : ids);
      if (ids.length) pick(ids[0]);
      tool("Select");
    }
    if (t.kind === "Connect") {
      const id = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<HTMLElement>(".flowNode")?.dataset.scene;
      if (!id) tool("Select");
      else if (id !== t.from) connect(t.from, id);
    }
  }
  function toggle(id: string) {
    const ids = chosen.has(id)
      ? selected.filter((k) => k !== id)
      : [...selected, id];
    select(ids);
    pick(ids.includes(id) ? id : ids[0] || id);
  }
  function fitGroup() {
    fit(g.nodes.filter((v) => chosen.has(v.c.id)));
  }
  function freeScene() {
    const p = center();
    p.x -= l.width / 2;
    p.y -= l.first / 2;
    const nearest = l.nearest(
      p.x + l.orbitOffsetX + l.width / 2,
      p.y + l.orbitOffsetY + 56,
    );
    // Avoid placing a standalone card on top of its closest neighbour.
    while (
      g.nodes.some(
        (v) =>
          Math.abs(l.px(v) - p.x) < l.width + 24 &&
          Math.abs(l.py(v) - p.y) < l.row - 20,
      )
    )
      p.y += l.row;
    add(l.saved(p), nearest?.c.act || s.acts[0].id);
  }
  const a = g.byId.get(source);
  const overlay = (
    <>
      {line && a && (
        <path
          className="boardWire"
          d={`M${l.x(a) + (line.x > l.x(a) + l.width / 2 ? l.width : 0)},${l.y(a) + 18} L${line.x},${line.y}`}
        />
      )}
      {rect && (
        <rect
          className="boardBox"
          rx={5}
          x={Math.min(rect.a.x, rect.b.x)}
          y={Math.min(rect.a.y, rect.b.y)}
          width={Math.abs(rect.a.x - rect.b.x)}
          height={Math.abs(rect.a.y - rect.b.y)}
        />
      )}
    </>
  );
  const bar = (
    <div className="boardTools" role="group" aria-label="Flow tools">
      {modes.map(([m, Icon, title]) => (
        <button
          key={m}
          aria-pressed={mode === m}
          title={title}
          onClick={() => tool(m === mode ? "Select" : m)}
        >
          <Icon />
          {m === "Orbit" && "3D"}
        </button>
      ))}
      <i />
      <button title="Add unconnected scene" onClick={freeScene}>
        <FilePlus2 />
      </button>
      <button title="Add blank scenes" onClick={() => open("blanks")}>
        <Layers3 />
      </button>
      <button title="Auto layout" onClick={() => open("layout")}>
        <Network />
        <span>Organize</span>
      </button>
      <button title="Flow controls" onClick={() => open("help")}>
        <CircleHelp />
      </button>
    </div>
  );
  const hint = orbit ? (
    <button onClick={() => tool("Select")}>
      <RotateCcw />
      Reset 3D view
    </button>
  ) : mode === "Connect" || mode === "Box" ? (
    <button onClick={() => tool("Select")}>
      {mode === "Box"
        ? "Drag around scenes"
        : source
          ? "Choose a destination scene"
          : "Choose a starting scene"}
      <X />
    </button>
  ) : selected.length > 0 ? (
    <>
      <button onClick={() => open("batch")}>
        <Combine />
        {selected.length} selected · Edit group
      </button>
      <button title="Fit selection" onClick={fitGroup}>
        <Maximize />
      </button>
      <button title="Clear selection" onClick={() => select([])}>
        <X />
      </button>
    </>
  ) : null;
  return {
    mode,
    tool,
    down,
    move,
    end,
    cancel,
    gesture,
    toggle,
    chosen,
    overlay,
    bar,
    hint,
    source,
    edges,
    colors,
    fitGroup,
    connect,
    from,
    freeScene,
  };
}
