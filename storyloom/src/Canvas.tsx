import { SceneArt } from "./SceneArt";
import {
  useState,
  useRef,
  useLayoutEffect,
  useMemo,
  useEffect,
  type PointerEvent as PE,
} from "react";
import {
  Palette,
  Plus,
  Minus,
  Maximize,
  MousePointer2,
  Hand,
  Link2,
  Box,
  Search,
  Clock3,
  Ellipsis,
  Network,
  Layers3,
  PanelLeft,
  RotateCcw,
  SquareDashedMousePointer,
  Combine,
  Play,
  GitFork,
} from "lucide-react";
import {
  type Story,
  type Scene,
  type Item,
  type Edge,
  W,
  H,
  edge,
  duration,
  isBook,
} from "./model";
export function Avatar({ p }: { p: Item }) {
  return (
    <span
      className="avatar"
      title={p.name}
      style={
        p.pic < 0
          ? {}
          : {
              backgroundImage: "url(./art/cast.webp)",
              backgroundSize: "400% 400%",
              backgroundPosition:
                ((p.pic % 4) * 100) / 3 +
                "% " +
                (p.pic < 4 ? 0 : 100 / 3) +
                "%",
            }
      }
    >
      {p.pic < 0 ? p.name.slice(0, 1) : ""}
    </span>
  );
}
type Props = {
  s: Story;
  change: (fn: (draft: Story) => void) => void;
  open: (kind: string, id?: string) => void;
  hidden: string[];
  focus: string;
  setFocus: (id: string) => void;
  selected: string[];
  select: (ids: string[]) => void;
  go: { id: string };
  add: (x: number, y: number, a: string) => void;
  toggle: () => void;
  compact: boolean;
  firstLook: boolean;
  dismissTip: () => void;
};
type Pt = { x: number; y: number };
type Camera = Pt & { zoom: number; yaw: number; pitch: number };
type Pos = Pt & { id: string; scale: number; z: number };
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const initial = { x: 0, y: 0, zoom: 1, yaw: 0, pitch: 0 };
function project(c: Scene, cam: Camera) {
  const x = c.x - cam.x,
    y = c.y - cam.y,
    z = cam.yaw || cam.pitch ? c.z : 0;
  const co = Math.cos(cam.yaw),
    si = Math.sin(cam.yaw),
    cp = Math.cos(cam.pitch),
    sp = Math.sin(cam.pitch);
  const z1 = z * co - x * si,
    depth = z1 * cp + y * sp;
  const scale = cam.zoom * clamp(2200 / (2200 - depth * cam.zoom), 0.38, 2.4);
  return {
    id: c.id,
    x: (x * co + z * si) * scale,
    y: (y * cp - z1 * sp) * scale,
    z: depth,
    scale,
  };
}
export function Canvas({
  s,
  change,
  open,
  hidden,
  focus,
  setFocus,
  selected,
  select,
  go,
  add,
  toggle,
  compact,
  firstLook,
  dismissTip,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, resize] = useState({ w: 0, h: 0 }),
    [cam, setCam] = useState(initial),
    [tool, toolSet] = useState("Select"),
    [start, connect] = useState(""),
    [pointer, point] = useState<Pt>(),
    [offset, move] = useState<Pt>(),
    [rect, box] = useState<Pt>();
  const drag = useRef<{
    pt: Pt;
    id: string;
    cam: Camera;
    action: string;
    moved: boolean;
    ids: string[];
  } | null>(null);
  const touches = useRef(new Map<number, Pt>()),
    pinch = useRef(0),
    space = useRef(false);
  const toolPick = (t: string) => {
    if (t !== "Orbit" && tool === "Orbit")
      setCam((c) => ({ ...c, pitch: 0, yaw: 0 }));
    toolSet(t);
    connect("");
    box(undefined);
  };
  useLayoutEffect(() => {
    const ob = new ResizeObserver(([e]) =>
      resize({ w: e.contentRect.width, h: e.contentRect.height }),
    );
    ob.observe(ref.current!);
    return () => ob.disconnect();
  }, []);
  const scenes = useMemo(
    () => s.scenes.filter((c) => !hidden.includes(c.arc)),
    [s, hidden],
  );
  const items = useMemo(
    () => new Map(s.items.map((p) => [p.id, p])),
    [s.items],
  );
  const indices = useMemo(
    () => new Map(s.scenes.map((c, i) => [c.id, i + 1])),
    [s.scenes],
  );
  const match = (c: Scene) =>
    !focus ||
    c.id === focus ||
    c.act === focus ||
    c.arc === focus ||
    c.refs.includes(focus);
  const bounds = (cs: Scene[]) => {
    let x = Infinity,
      y = Infinity,
      r = -Infinity,
      b = -Infinity;
    for (const c of cs) {
      x = Math.min(x, c.x);
      y = Math.min(y, c.y);
      r = Math.max(r, c.x);
      b = Math.max(b, c.y);
    }
    return cs.length
      ? { x: (x + r) / 2, y: (y + b) / 2, w: r - x + W, h: b - y + H }
      : { x: 0, y: 0, w: W, h: H };
  };
  const all = bounds(scenes);
  function fit(cs = scenes, readable = false) {
    const b = bounds(cs),
      z = clamp(
        Math.min((size.w - 62) / b.w, (size.h - 213) / b.h),
        0.018,
        1.32,
      );
    if (readable && z < 0.5 && cs.length) {
      const zoom = size.w < 540 ? 0.63 : 0.85;
      setCam({
        ...initial,
        x:
          cs[0].x +
          Math.max(0, (size.w / 2 - (size.w < 540 ? 88 : 170)) / zoom),
        y:
          cs[0].y +
          (size.w < 540 ? 40 : Math.max(0, (size.h / 2 - 218) / zoom)),
        zoom,
      });
      return;
    }
    setCam({ ...initial, x: b.x, y: b.y - 12 / z, zoom: z });
  }
  useLayoutEffect(() => {
    if (size.w) {
      const cs = scenes.filter(
        (c) => [c.id, c.act, c.arc].includes(go.id) || c.refs.includes(go.id),
      );
      fit(cs.length ? cs : scenes, !go.id || go.id === "open");
    }
  }, [size.w, size.h, go]);
  function zoom(factor: number, x = 0, y = 0) {
    setCam((c) => {
      const z = clamp(c.zoom * factor, 0.018, 3);
      return {
        ...c,
        zoom: z,
        x: c.x + x * (1 / c.zoom - 1 / z),
        y: c.y + y * (1 / c.zoom - 1 / z),
      };
    });
  }
  useEffect(() => {
    const el = ref.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const b = el.getBoundingClientRect();
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY))
        setCam((c) => ({
          ...c,
          x: c.x + (e.deltaX || e.deltaY) / c.zoom,
          y: c.y + (e.deltaX ? e.deltaY : 0) / c.zoom,
        }));
      else
        zoom(
          Math.exp(-clamp(e.deltaY, -180, 180) * (e.ctrlKey ? 0.012 : 0.002)),
          e.clientX - b.left - b.width / 2,
          e.clientY - b.top - b.height / 2,
        );
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.target as HTMLElement).closest(
          "input,textarea,select,[contenteditable],dialog,.overlay",
        )
      )
        return;
      if (document.querySelector("dialog")) return;
      if (e.code === "Space") {
        space.current = true;
        e.preventDefault();
      }
      if (e.key === "Escape") {
        select([]);
        toolPick("Select");
        setFocus("");
      }
      if (e.key === "f" && !e.metaKey && !e.ctrlKey)
        fit(
          selected.length
            ? scenes.filter((c) => selected.includes(c.id))
            : scenes,
        );
      if (e.key === "+" || e.key === "=") zoom(1.2);
      if (e.key === "-") zoom(1 / 1.2);
    }
    const up = () => (space.current = false);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", up);
    };
  });
  const pos = new Map<string, Pos>(),
    lit = new Set<string>();
  for (const c of scenes) {
    if (match(c)) lit.add(c.id);
    pos.set(
      c.id,
      project(
        offset && selected.includes(c.id)
          ? { ...c, x: c.x + offset.x, y: c.y + offset.y }
          : c,
        cam,
      ),
    );
  }
  const { w, h } = size,
    half = w / 2,
    mid = h / 2;
  const local = (e: PE) => {
    const b = ref.current!.getBoundingClientRect();
    return { x: e.clientX - b.left - half, y: e.clientY - b.top - mid };
  };
  function link(a: string, b: string) {
    if (a !== b && !s.edges.some((e) => e.from === a && e.to === b))
      change((d) =>
        d.edges.push(edge(a, b, d.scenes.find((c) => c.id === b)!.arc)),
      );
    connect("");
    toolSet("Select");
  }
  function down(e: PE) {
    if (e.button === 2) e.preventDefault();
    const t = e.target as HTMLElement;
    if (t.closest(".ui, .connection")) return;
    if (t.closest(".decision")) {
      open("decision", t.closest<HTMLElement>("[data-node]")!.dataset.node);
      return;
    }
    const pt = local(e);
    touches.current.set(e.pointerId, pt);
    ref.current!.setPointerCapture(e.pointerId);
    if (touches.current.size === 2) {
      drag.current = null;
      move(undefined);
      pinch.current = distance();
      return;
    }
    const id = t.closest<HTMLElement>("[data-node]")?.dataset.node || "";
    const action =
      e.button === 1 || space.current
        ? "Pan"
        : e.button === 2
          ? "Orbit"
          : t.closest(".port") || start
            ? "Connect"
            : tool;
    const ids = selected.includes(id)
      ? selected
      : e.shiftKey
        ? [...selected, id]
        : [id];
    drag.current = { pt, id, action, cam, moved: false, ids };
    if (action === "Connect" && id && !start) {
      connect(id);
      point(pt);
    }
    if (action === "Box" || (action === "Select" && e.shiftKey && !id)) {
      drag.current.action = "Box";
      box(pt);
      point(pt);
    }
  }
  function distance() {
    const [a, b] = [...touches.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  }
  function motion(e: PE) {
    const p = local(e);
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, p);
    if (touches.current.size === 2) {
      const d = distance();
      zoom(d / pinch.current);
      pinch.current = d;
      return;
    }
    if (start || rect) point(p);
    const g = drag.current;
    if (!g) return;
    const dx = p.x - g.pt.x,
      dy = p.y - g.pt.y,
      c = g.cam;
    if (!g.moved && Math.hypot(dx, dy) < 4) return;
    g.moved = true;
    if (g.action === "Connect" || g.action === "Box") return;
    if (g.action === "Orbit") {
      setCam({
        ...c,
        yaw: clamp(c.yaw + dx / 280, -1.18, 1.18),
        pitch: clamp(c.pitch - dy / 280, -1, 1),
      });
      return;
    }
    if (g.action === "Select" && g.id) {
      if (selected !== g.ids) select(g.ids);
      move({
        x: dx / c.zoom / Math.cos(c.yaw),
        y: dy / c.zoom / Math.cos(c.pitch),
      });
    } else
      setCam({
        ...c,
        x: c.x - dx / c.zoom / Math.cos(c.yaw),
        y: c.y - dy / c.zoom / Math.cos(c.pitch),
      });
  }
  function release(e: PE) {
    touches.current.delete(e.pointerId);
    const g = drag.current;
    drag.current = null;
    if (!g) return;
    const p = local(e);
    if (g.action === "Box") {
      const a = g.pt;
      select(
        [...pos.values()]
          .filter(
            (q) =>
              (q.x - a.x) * (q.x - p.x) <= 0 && (q.y - a.y) * (q.y - p.y) <= 0,
          )
          .map((q) => q.id),
      );
      box(undefined);
      toolSet("Select");
    } else if (g.action === "Connect") {
      const id = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<HTMLElement>("[data-node]")?.dataset.node;
      if (start && id && start !== id) link(start, id);
      else if (!id) connect("");
    } else if (g.moved && offset) {
      change((d) => {
        for (const c of d.scenes)
          if (g.ids.includes(c.id)) {
            c.x += offset.x;
            c.y += offset.y;
          }
      });
    } else if (!g.moved && g.action === "Select") {
      if (g.id) {
        if (e.shiftKey || selected.length > 1)
          select(
            selected.includes(g.id)
              ? selected.filter((v) => v !== g.id)
              : g.ids,
          );
        else if (cam.zoom < 0.32) {
          fit(
            scenes.filter(
              (c) => c.act === scenes.find((v) => v.id === g.id)?.act,
            ),
          );
        } else {
          select([g.id]);
          open("scene", g.id);
        }
      } else {
        select([]);
        setFocus("");
      }
    }
    move(undefined);
  }
  const arcColor = new Map(s.arcs.map((r) => [r.id, r.color]));
  const path = (a: Pos, b: Pos) => {
    if (Math.abs(b.x - a.x) < W * a.scale * 0.7) {
      const y = a.y + (Math.sign(b.y - a.y) * H * a.scale) / 2,
        ty = b.y - (Math.sign(b.y - a.y) * H * b.scale) / 2;
      if (Math.abs(b.y - a.y) < H * 1.95 * a.scale)
        return "M" + a.x + " " + y + " L" + b.x + " " + ty;
      const shift = Math.max(a.scale, b.scale) * W * 0.82;
      return (
        "M" +
        (a.x + (W * a.scale) / 2) +
        " " +
        a.y +
        " C" +
        (a.x + shift) +
        " " +
        a.y +
        "," +
        (b.x + shift) +
        " " +
        b.y +
        "," +
        (b.x + (W * b.scale) / 2) +
        " " +
        b.y
      );
    }
    const x = a.x + (W * a.scale) / 2,
      y = b.x - (W * b.scale) / 2,
      d = Math.max(48 * cam.zoom, Math.abs(y - x) * 0.49);
    return (
      "M" +
      x +
      " " +
      a.y +
      " C" +
      (x + d) +
      " " +
      a.y +
      "," +
      (y - d) +
      " " +
      b.y +
      "," +
      y +
      " " +
      b.y
    );
  };
  const visible = (a: Pos, b = a) =>
    !(
      Math.min(a.x, b.x) > half + W * cam.zoom ||
      Math.max(a.x, b.x) < -half - W * cam.zoom ||
      Math.min(a.y, b.y) > mid + H * cam.zoom ||
      Math.max(a.y, b.y) < -mid - H * cam.zoom
    );
  const mini = Math.min(138 / all.w, 72 / all.h);
  const focusName =
    items.get(focus)?.name ||
    [...s.arcs, ...s.acts].find((a) => a.id === focus)?.name;
  const orbit = cam.pitch || cam.yaw;
  const sections = s.acts
    .map((a) => {
      const list = scenes.filter((c) => c.act === a.id);
      return { ...a, b: bounds(list), list };
    })
    .filter((a) => a.list.length);
  const labels = new Set<string>();
  let lastLabel = -Infinity;
  for (const a of sections) {
    const x = (a.b.x - cam.x) * cam.zoom + half;
    if (x > 68 && x < w - 68 && x - lastLabel > 154) {
      labels.add(a.id);
      lastLabel = x;
    }
  }
  const activeSection = sections.reduce(
    (a, b) => (Math.abs(a.b.x - cam.x) < Math.abs(b.b.x - cam.x) ? a : b),
    sections[0],
  );
  return (
    <div
      className={"canvas " + tool}
      ref={ref}
      style={
        {
          "--dx": -cam.x * cam.zoom + "px",
          "--dy": -cam.y * cam.zoom + "px",
        } as React.CSSProperties
      }
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={down}
      onPointerMove={motion}
      onPointerUp={release}
      onPointerCancel={(e) => {
        touches.current.delete(e.pointerId);
        drag.current = null;
        box(undefined);
        move(undefined);
      }}
    >
      <div className="stars" />
      <div className="canvas-top ui">
        {compact && (
          <button title="Show sidebar" onClick={toggle}>
            <PanelLeft />
          </button>
        )}
        <button
          className="primary"
          onClick={() => add(cam.x, cam.y, activeSection?.id || s.acts[0].id)}
        >
          <Plus />
          Add scene
        </button>
        <button title="Add blank scenes" onClick={() => open("blanks")}>
          <Layers3 />
          <span className="wide">Blanks</span>
        </button>
        <button
          title="Find scenes and characters (⌘K)"
          onClick={() => open("search")}
        >
          <Search />
        </button>
        <button title="Auto layout" onClick={() => open("layout")}>
          <Network />
          <span className="wide">Organize</span>
        </button>
        <button
          title="Scene icons"
          onClick={() => open("icons", selected[0] || focus)}
        >
          <Palette />
          <span className="wide">Icons</span>
        </button>
        {sections.length > 5 && (
          <select
            className="jumpto"
            aria-label="Jump to section"
            value={activeSection?.id}
            onChange={(e) => {
              const a = sections.find((v) => v.id === e.target.value);
              if (a) fit(a.list);
            }}
          >
            {sections.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        )}
        <div className="grow" />
        {firstLook && (
          <div className="startHint">
            <button
              onClick={() => {
                dismissTip();
                open("guide");
              }}
            >
              New here? Try the sample
            </button>
            <button title="Dismiss tip" onClick={dismissTip}>
              ×
            </button>
          </div>
        )}
        <button
          title="Play through the story"
          disabled={!s.scenes.length}
          onClick={() => open("play")}
        >
          <Play />
          <span className="wide">Play</span>
        </button>
        <button
          className="magic"
          title="Generate from canvas"
          disabled={!s.scenes.length}
          onClick={() => open("generate")}
        >
          <span className="spark">✦</span> Generate
        </button>
      </div>
      {!orbit &&
        sections.map((a, i) => {
          const x = (a.b.x - cam.x) * cam.zoom + half,
            prev = sections[i - 1],
            left = prev
              ? ((prev.b.x + prev.b.w / 2 + a.b.x - a.b.w / 2) / 2 - cam.x) *
                  cam.zoom +
                half
              : 0;
          return (
            <div key={a.id}>
              {i > 0 && cam.zoom > 0.15 && (
                <div className="divider" style={{ left }} />
              )}
              {labels.has(a.id) && (
                <button
                  className="act ui"
                  style={{
                    left: x,
                    maxWidth: Math.max(
                      145,
                      Math.min(a.b.w * cam.zoom + 40, 240),
                    ),
                  }}
                  onClick={() => open("act", a.id)}
                >
                  {!s.edition && s.acts.length <= 5 && (
                    <>
                      <b>
                        ACT{" "}
                        {["I", "II", "III", "IV", "V"][
                          s.acts.findIndex((t) => t.id === a.id)
                        ] || s.acts.findIndex((t) => t.id === a.id) + 1}
                      </b>
                      <i />
                    </>
                  )}
                  <span>{a.name}</span>
                </button>
              )}
            </div>
          );
        })}
      <svg className="links" width={w} height={h}>
        <g transform={"translate(" + half + " " + mid + ")"}>
          {s.edges.map((e: Edge, i) => {
            const a = pos.get(e.from),
              b = pos.get(e.to);
            if (!a || !b || !visible(a, b) || hidden.includes(e.arc))
              return null;
            const d = path(a, b),
              color = arcColor.get(e.arc),
              fade =
                focus && !lit.has(e.from) && !lit.has(e.to) && focus !== e.arc;
            return (
              <g
                key={i}
                opacity={fade ? 0.09 : 0.9}
                className="connection"
                onClick={() => open("edge", String(i))}
              >
                <title>{e.note || "Edit connection"}</title>
                <path
                  d={d}
                  stroke={color}
                  strokeWidth={clamp(2.3 * cam.zoom, 0.6, 3)}
                />
                <path d={d} stroke="transparent" strokeWidth={16} />
              </g>
            );
          })}
          {start && pointer && pos.has(start) && (
            <path
              d={path(pos.get(start)!, { ...pointer, id: "", scale: 0, z: 0 })}
              stroke="#c9b6ff"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
          )}
        </g>
      </svg>
      {scenes.map((c) => {
        const p = pos.get(c.id)!;
        if (!visible(p)) return null;
        const cast = c.refs
          .map((id) => items.get(id)!)
          .filter((v) => v?.kind === "Characters");
        const color = arcColor.get(c.arc);
        return (
          <div
            role="button"
            key={c.id}
            tabIndex={0}
            aria-label={c.title}
            onKeyDown={(e) => {
              if (e.key === "Enter") open("scene", c.id);
            }}
            data-node={c.id}
            className={
              "node " +
              (selected.includes(c.id) || start === c.id ? "chosen " : "") +
              (!lit.has(c.id) ? "dim " : "") +
              (p.scale < 0.32 ? "tiny" : "")
            }
            style={
              {
                "--accent": color,
                transform:
                  "translate3d(" +
                  (half + p.x - W / 2) +
                  "px," +
                  (mid + p.y - H / 2) +
                  "px,0) scale(" +
                  p.scale +
                  ")",
                zIndex: Math.max(1, Math.round(10 + p.z / 100)),
              } as React.CSSProperties
            }
          >
            {p.scale < 0.32 ? (
              <SceneArt s={s} c={c} small />
            ) : (
              <>
                <div className="frame">
                  <SceneArt s={s} c={c} />
                  <b>{String(indices.get(c.id)).padStart(2, "0")}</b>
                  <Ellipsis />
                </div>
                {c.choices?.length || c.result || c.ripple ? (
                  <span className="decision">
                    <GitFork />
                    {c.ripple
                      ? c.ripple + "%"
                      : c.result ||
                        c.choices?.length +
                          (c.choices?.length === 1 ? " choice" : " choices")}
                  </span>
                ) : null}
                <strong>{c.title || "Untitled scene"}</strong>
                <footer>
                  <div className="avatars">
                    {cast.slice(0, 4).map((p) => (
                      <Avatar key={p.id} p={p} />
                    ))}
                    {cast.length > 4 && <small>+{cast.length - 4}</small>}
                  </div>
                  <Clock3 size={14} />
                  {duration(
                    c.minutes + (s.format === "Game" ? c.play : 0),
                    isBook(s),
                  )}
                </footer>
                <div className="port left" />
                <div className="port right" />
              </>
            )}
          </div>
        );
      })}
      {rect && pointer && (
        <div
          className="box"
          style={{
            left: half + Math.min(rect.x, pointer.x),
            top: mid + Math.min(rect.y, pointer.y),
            width: Math.abs(rect.x - pointer.x),
            height: Math.abs(rect.y - pointer.y),
          }}
        />
      )}
      {!scenes.length && (
        <div className="empty ui">
          {s.scenes.length ? (
            "All arcs hidden"
          ) : (
            <div className="starter">
              <Layers3 />
              <h2>Give your story a beginning</h2>
              <p>
                Start with a single scene or lay out a sequence. Drag between
                the circles to connect scenes.
              </p>
              <div className="row wrap">
                <button onClick={() => add(cam.x, cam.y, s.acts[0].id)}>
                  <Plus />
                  First scene
                </button>
                <button className="primary" onClick={() => open("blanks")}>
                  Plan blank scenes
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {(start || selected.length > 1 || focusName || !!orbit) && (
        <div className="hint ui">
          {start ? (
            "Choose a destination scene"
          ) : selected.length > 1 ? (
            <button onClick={() => open("batch")}>
              <Combine />
              {selected.length} selected · Edit group
            </button>
          ) : focusName ? (
            <button onClick={() => setFocus("")}>
              {focusName} · Clear highlight ×
            </button>
          ) : (
            <button
              onClick={() => {
                toolPick("Select");
                fit();
              }}
            >
              <RotateCcw />
              Reset 3D view
            </button>
          )}
        </div>
      )}
      <div className="ui dock zoom">
        <button title="Zoom out" onClick={() => zoom(0.82)}>
          <Minus />
        </button>
        <button title="Actual size" onClick={() => setCam({ ...cam, zoom: 1 })}>
          {Math.round(cam.zoom * 100)}%
        </button>
        <button title="Zoom in" onClick={() => zoom(1.22)}>
          <Plus />
        </button>
        <i />
        <button
          title="Fit all scenes (F)"
          onClick={() => {
            toolPick("Select");
            fit();
          }}
        >
          <Maximize />
        </button>
      </div>
      <div className="ui dock tools">
        {(
          [
            ["Select", MousePointer2],
            ["Pan", Hand],
            ["Connect", Link2],
            ["Box", SquareDashedMousePointer],
            ["Orbit", Box],
          ] as const
        ).map(([t, Icon]) => (
          <button
            key={t}
            className={tool === t ? "active" : ""}
            title={
              t === "Orbit"
                ? "Orbit in 3D · drag to rotate"
                : t === "Box"
                  ? "Box select"
                  : t
            }
            onClick={() => {
              toolPick(t);
              if (t === "Orbit" && !orbit)
                setCam({ ...cam, yaw: -0.32, pitch: 0.3 });
            }}
          >
            <Icon />
            {t === "Orbit" && "3D"}
          </button>
        ))}
      </div>
      <svg
        className="ui map"
        viewBox="-80 -46 160 92"
        onPointerDown={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          setCam({
            ...cam,
            x: all.x + (((e.clientX - b.left) / b.width - 0.5) * 160) / mini,
            y: all.y + (((e.clientY - b.top) / b.height - 0.5) * 92) / mini,
          });
        }}
      >
        {s.edges.map((e, i) => {
          const a = pos.get(e.from),
            b = pos.get(e.to);
          if (!a || !b) return null;
          const ca = s.scenes[indices.get(e.from)! - 1],
            cb = s.scenes[indices.get(e.to)! - 1];
          return (
            <line
              key={i}
              x1={(ca.x - all.x) * mini}
              y1={(ca.y - all.y) * mini}
              x2={(cb.x - all.x) * mini}
              y2={(cb.y - all.y) * mini}
              stroke={arcColor.get(e.arc)}
              opacity=".48"
            />
          );
        })}
        {scenes.map((c) => (
          <rect
            key={c.id}
            x={(c.x - all.x - W * 0.36) * mini}
            y={(c.y - all.y - H * 0.32) * mini}
            width={W * 0.72 * mini}
            height={H * 0.64 * mini}
            rx={1.6}
            fill={arcColor.get(c.arc)}
            opacity={lit.has(c.id) ? 0.85 : 0.16}
          />
        ))}
        <rect
          x={(cam.x - all.x - half / cam.zoom) * mini}
          y={(cam.y - all.y - mid / cam.zoom) * mini}
          width={(w * mini) / cam.zoom}
          height={(h * mini) / cam.zoom}
          stroke="#ad96ff"
          fill="#a883ff0e"
          rx="4"
        />
      </svg>
    </div>
  );
}
