import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Footprints,
  GitBranch,
  MessageSquare,
  PenLine,
  Plus,
  Route,
  Search,
  UserPlus,
  X,
  ChartSpline,
} from "lucide-react";
import { graph, viaScene, type RouteMap } from "./flowGraph";
import { journey, type JourneyBeat } from "./journey";
import { assign } from "./flowEdit";
import { FlowTools, type Tool } from "./FlowTools";
import { Avatar } from "./Avatar";
import { SceneArt } from "./SceneArt";
import { setting, describe } from "./places";
import type { Scene, Story } from "./model";

type Props = {
  s: Story;
  actor: string;
  follow: (id: string) => void;
  open: (name: string, id?: string) => void;
  change: (fn: (d: Story) => void) => void;
  editBeat: (c: Scene, beat: NonNullable<Scene["journey"]>[number]) => void;
  toast: (msg: string) => void;
  start: string;
  remember: (id: string) => void;
  locate: (id: string) => void;
  route: RouteMap;
  track: (p: RouteMap) => void;
};
const number = (i: number) => String(i).padStart(2, "0");
const balance = ["Lowest point", "Setback", "Steady", "Gain", "High point"];
const nameOf = (v: JourneyBeat) => number(v.number) + " · " + v.c.title;
const noteFor = (v: JourneyBeat, id: string) =>
  v.c.journey?.find((j) => j.person === id);

function ArcChart({
  beats,
  id,
  selected,
  go,
}: {
  beats: JourneyBeat[];
  id: string;
  selected: JourneyBeat;
  go: (v: JourneyBeat) => void;
}) {
  const [hover, over] = useState<number>();
  const dots = beats.map((b, i) => {
    const value = noteFor(b, id)?.value;
    return {
      x: beats.length === 1 ? 500 : 18 + (i * 964) / (beats.length - 1),
      y: 46 - 16 * (value ?? 0),
      value,
    };
  });
  const index = beats.indexOf(selected),
    current = dots[index],
    preview = hover === undefined ? undefined : beats[hover];
  const at = (el: HTMLElement, x: number) => {
    const b = el.getBoundingClientRect();
    return Math.max(
      0,
      Math.min(
        beats.length - 1,
        Math.round(
          ((((x - b.left) * 1000) / b.width - 18) * (beats.length - 1)) / 964,
        ),
      ),
    );
  };
  const pts = dots.map((p) => p.x + "," + p.y).join(" ");
  const step = Math.max(1, Math.ceil(beats.length / 80));
  return (
    <div className="journeyChart">
      <div>
        <span>
          <ChartSpline /> Character arc
        </span>
        <small>
          {preview
            ? nameOf(preview)
            : dots.some((p) => p.value !== undefined)
              ? "Fortunes across appearances"
              : "Rate each scene below to trace the highs and lows"}
        </small>
      </div>
      <div
        className="journeyPlot"
        role="slider"
        tabIndex={0}
        aria-label="Jump along character journey"
        aria-valuemin={1}
        aria-valuemax={beats.length}
        aria-valuenow={index + 1}
        aria-valuetext={nameOf(selected)}
        onKeyDown={(e) => {
          if (["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) {
            e.preventDefault();
            go(
              beats[
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? beats.length - 1
                    : Math.max(
                        0,
                        Math.min(
                          beats.length - 1,
                          index + (e.key === "ArrowRight" ? 1 : -1),
                        ),
                      )
              ],
            );
          }
        }}
        onPointerLeave={() => over(undefined)}
        onPointerMove={(e) => over(at(e.currentTarget, e.clientX))}
        onClick={(e) => go(beats[at(e.currentTarget, e.clientX)])}
      >
        <svg
          viewBox="0 0 1000 92"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="journeyWash" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity=".19" />
              <stop offset="100%" stopColor="currentColor" stopOpacity=".01" />
            </linearGradient>
          </defs>
          <path
            d="M0 14H1000M0 46H1000M0 78H1000"
            stroke="#aaa6ca30"
            strokeDasharray="5 6"
          />
          <polygon
            points={dots[0].x + ",92 " + pts + " " + dots.at(-1)!.x + ",92"}
            fill="url(#journeyWash)"
          />
          <polyline
            points={pts}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={"M" + current.x + " 0V92"}
            stroke="currentColor"
            opacity=".5"
            strokeDasharray="4 5"
          />
        </svg>
        {dots.map(({ x, y, value }, i) =>
          i % step && i !== index && i !== hover ? null : (
            <i
              className={[
                i === index ? "current" : "",
                i === hover ? "over" : "",
                value !== undefined ? "rated" : "",
                beats[i].choices.length ? "fork" : "",
              ].join(" ")}
              style={{ left: x / 10 + "%", top: (y * 100) / 92 + "%" }}
              key={beats[i].c.id}
            />
          ),
        )}
      </div>
      <div>
        <small>{beats.length} appearances</small>
        <small>◇ Choice</small>
        <small>
          {index + 1} / {beats.length}
        </small>
      </div>
    </div>
  );
}

export function Journey({
  s,
  actor,
  follow,
  open,
  change,
  toast,
  start,
  remember,
  locate,
  editBeat,
  route,
  track,
}: Props) {
  const [query, search] = useState(""),
    [partner, pair] = useState(""),
    [routeOnly, scope] = useState(false);
  const [paths, choose] = useState(route);
  const [tool, edit] = useState<Tool>();
  const [target, pick] = useState(start);
  const [adding, attach] = useState<Scene[]>();
  const [match, find] = useState("");
  const [confirm, ask] = useState(false);
  const list = useRef<HTMLDivElement>(null),
    panel = useRef<HTMLDivElement>(null);
  const g = useMemo(() => graph(s, paths, false), [s, paths]);
  const person = g.person.get(actor) ?? g.casts.get(start)?.[0] ?? g.people[0];
  const id = person?.id || "";
  const data = useMemo(
    () => journey(s, g, id, routeOnly),
    [s, g, id, routeOnly],
  );
  const filtered = partner
    ? data.beats.filter((b) => b.cast.some((p) => p.id === partner))
    : data.beats;
  const beats = filtered.length ? filtered : data.beats;
  const current = beats.find((v) => v.c.id === target) ?? beats[0];
  const idx = beats.indexOf(current);
  const c = current?.c;
  const node = c ? g.byId.get(c.id) : g.nodes.at(-1);
  const choices = data.beats.filter((b) => b.choices.length).length;
  const turns = data.beats.reduce((sum, b) => sum + b.lines.length, 0);
  const from = Math.floor(Math.max(0, idx) / 40) * 40;
  function go(b: JourneyBeat) {
    pick(b.c.id);
    attach(undefined);
  }
  function switchPerson(next: string, shared = "") {
    follow(next);
    pick(shared);
    search("");
    pair("");
    attach(undefined);
    ask(false);
  }
  function setRoute(map: RouteMap) {
    choose(map);
    track(map);
    pair("");
    attach(undefined);
  }
  function assignScene(sceneId: string, on: boolean) {
    change((d) => assign(d, sceneId, id, on));
    if (on) pick(sceneId);
    else pick(beats[idx + 1]?.c.id ?? beats[idx - 1]?.c.id ?? "");
    attach(undefined);
    pair("");
    ask(false);
    toast(on ? "Appearance added" : "Appearance removed · Undo to restore");
  }
  function showPicker(scenes: Scene[]) {
    find("");
    attach(scenes);
  }
  useLayoutEffect(() => {
    if (person && actor !== id) follow(id);
    if (!filtered.length && partner) pair("");
    if (c) remember(c.id);
    ask(false);
    panel.current?.scrollTo(0, 0);
    const el = list.current?.querySelector<HTMLElement>("[aria-current=true]");
    if (el && list.current) {
      const r = el.getBoundingClientRect(),
        b = list.current.getBoundingClientRect();
      if (r.bottom > b.bottom || r.top < b.top)
        list.current.scrollTop += r.top - b.top - 32;
      if (r.right > b.right || r.left < b.left)
        list.current.scrollLeft += r.left - b.left - 10;
    }
  }, [id, c?.id, partner, routeOnly]);
  if (!person)
    return (
      <div className="flowEmpty">
        <Footprints />
        <h2>Whose story are we following?</h2>
        <p>Add a character to map their choices and turning points.</p>
        <button className="primary" onClick={() => open("item", "Characters")}>
          <UserPlus />
          New character
        </button>
      </div>
    );
  const note = current && noteFor(current, id);
  const write = (patch: Partial<NonNullable<Scene["journey"]>[number]>) =>
    editBeat(c, {
      goal: "",
      shift: "",
      value: 0,
      ...note,
      person: id,
      ...patch,
    });
  const title = person.name;
  return (
    <div
      className="journeyPage"
      style={{ "--person": person.color } as CSSProperties}
    >
      {tool && (
        <FlowTools
          {...{ s, g, tool }}
          n={node}
          preset=""
          close={() => edit(undefined)}
          commit={(fn, msg) => {
            let next = "";
            change((d) => {
              next = fn(d);
              if (tool === "scene") assign(d, next, id, true);
            });
            if (tool === "scene") {
              scope(false);
              pair("");
              pick(next);
            }
            edit(undefined);
            toast(msg);
          }}
        />
      )}
      <section className="journeyRoster">
        <div className="journeyCaption">
          <Footprints /> Character journey
        </div>
        <label>
          <Search />
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Find a character…"
            aria-label="Find a character"
          />
        </label>
        <div>
          {g.people
            .filter((p) =>
              p.name.toLowerCase().includes(query.trim().toLowerCase()),
            )
            .map((p) => (
              <button
                key={p.id}
                aria-pressed={id === p.id}
                onClick={() => switchPerson(p.id)}
                style={{ "--person": p.color } as CSSProperties}
              >
                <Avatar p={p} />
                <span>{p.name}</span>
                <small>{p.count}</small>
              </button>
            ))}
        </div>
        <button onClick={() => open("item", "Characters")}>
          <UserPlus /> New character
        </button>
      </section>
      <section className="journeyMain">
        <div className="journeyTop">
          <Avatar p={person} />
          <div>
            <h2>{title}</h2>
            <select
              aria-label="Follow character"
              value={id}
              onChange={(e) => switchPerson(e.target.value)}
            >
              {g.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <p>
              {person.role && <>{person.role} · </>}
              {data.beats.length} scenes · {choices} decision scenes ·{" "}
              {turns ? turns + " attributed lines" : "No attributed lines"}
            </p>
          </div>
          <button title="Edit character" onClick={() => open("item", id)}>
            <PenLine />
            <span>Profile</span>
          </button>
          <button
            className="addPerson"
            title="New character"
            onClick={() => open("item", "Characters")}
          >
            <UserPlus />
          </button>
          <div className="flowSwitch">
            <button
              aria-pressed={!routeOnly}
              onClick={() => {
                scope(false);
                pair("");
                attach(undefined);
              }}
            >
              All scenes
            </button>
            <button
              aria-pressed={routeOnly}
              onClick={() => {
                scope(true);
                pair("");
                attach(undefined);
              }}
            >
              Follow route
            </button>
          </div>
          {!!Object.keys(paths).length && (
            <button onClick={() => setRoute({})}>Reset route</button>
          )}
        </div>
        {current && <ArcChart {...{ beats, id, selected: current, go }} />}
        <div className="journeyActions">
          <select
            aria-label="Shared scenes with"
            value={partner}
            onChange={(e) => {
              pair(e.target.value);
              attach(undefined);
            }}
          >
            <option value="">All relationships</option>
            {data.partners.map(({ p, count }) => (
              <option key={p.id} value={p.id}>
                {p.name} · {count} shared
              </option>
            ))}
          </select>
          <button
            disabled={!data.absent.length}
            onClick={() => showPicker(data.absent)}
          >
            <UserPlus />
            Add to scene
          </button>
          <button
            className="primary"
            title={c ? "Insert after " + c.title : "Add a new scene"}
            onClick={() => edit("scene")}
          >
            <Plus />
            New scene
          </button>
        </div>
        {adding && (
          <div className="journeyPicker">
            <div>
              <b>Add {title} to a scene</b>
              <button
                onClick={() => attach(undefined)}
                title="Close scene picker"
              >
                <X />
              </button>
            </div>
            <input
              autoFocus
              type="search"
              aria-label="Find scene"
              placeholder="Find scene by title or setting"
              value={match}
              onChange={(e) => find(e.target.value)}
            />
            <div>
              {adding
                .filter((a) =>
                  (a.title + " " + setting(s, a))
                    .toLowerCase()
                    .includes(match.toLowerCase()),
                )
                .map((a) => (
                  <button key={a.id} onClick={() => assignScene(a.id, true)}>
                    <Plus />
                    {number(g.byId.get(a.id)!.number)} · {a.title}
                  </button>
                ))}
            </div>
          </div>
        )}
        {current ? (
          <div className="journeySplit">
            <div className="journeyTrail" ref={list}>
              {from > 0 && (
                <button onClick={() => go(beats[from - 1])}>
                  Earlier scenes
                </button>
              )}
              {beats.slice(from, from + 40).map((v) => {
                const a = s.arcs.find((a) => a.id === v.c.arc),
                  j = noteFor(v, id);
                return (
                  <div key={v.c.id}>
                    {!!v.gap.length && !partner && (
                      <button
                        className="journeyGap"
                        onClick={() => showPicker(v.gap)}
                      >
                        + {v.gap.length} scene{v.gap.length === 1 ? "" : "s"}{" "}
                        away
                      </button>
                    )}
                    <button
                      className="journeyStop"
                      aria-current={v === current}
                      onClick={() => go(v)}
                    >
                      <div>
                        <SceneArt s={s} c={v.c} />
                      </div>
                      <div>
                        <small style={{ color: a?.color }}>
                          {number(v.number)} · {a?.name}
                          {!v.main ? " · Branch" : ""}
                        </small>
                        <strong>{v.c.title}</strong>
                        <small>
                          {j?.shift ||
                            setting(s, v.c) ||
                            v.c.sceneType ||
                            "Open setting"}
                        </small>
                      </div>
                      {!!v.choices.length && <GitBranch />}
                    </button>
                  </div>
                );
              })}
              {from + 40 < beats.length && (
                <button onClick={() => go(beats[from + 40])}>
                  More scenes
                </button>
              )}
            </div>
            <div className="journeyBeat" ref={panel}>
              <div className="journeyScene">
                <small>
                  Scene {number(current.number)} ·{" "}
                  {s.acts.find((a) => a.id === c.act)?.name}
                </small>
                <button
                  title="Previous appearance"
                  disabled={idx === 0}
                  onClick={() => go(beats[idx - 1])}
                >
                  <ChevronLeft />
                </button>
                <button
                  title="Next appearance"
                  disabled={idx === beats.length - 1}
                  onClick={() => go(beats[idx + 1])}
                >
                  <ChevronRight />
                </button>
                <button onClick={() => locate(c.id)} title="Show in Flow">
                  <Route />
                  Flow
                  <ArrowUpRight />
                </button>
                <button onClick={() => open("scene", c.id)} title="Edit scene">
                  <PenLine />
                  Edit
                </button>
              </div>
              <h2>{c.title}</h2>
              <p>{describe(c, s) || c.beat}</p>
              <div className="journeyFaces">
                {current.cast.map((p) => (
                  <button
                    key={p.id}
                    title={"Follow " + p.name + " from here"}
                    onClick={() => switchPerson(p.id, c.id)}
                  >
                    <Avatar p={p} />
                    {p.name}
                  </button>
                ))}
                <button onClick={() => edit("cast")}>
                  <UserPlus />
                  Scene cast
                </button>
              </div>
              <div className="journeyNotes">
                <label>
                  What does {title} want?
                  <input
                    value={note?.goal || ""}
                    onChange={(e) => write({ goal: e.target.value })}
                    placeholder="Their goal in this scene"
                  />
                </label>
                <label>
                  What changes?
                  <input
                    value={note?.shift || ""}
                    onChange={(e) => write({ shift: e.target.value })}
                    placeholder="A discovery, a loss, a change of heart…"
                  />
                </label>
                <div>
                  <small>Fortunes after this scene</small>
                  <div className="journeyRating">
                    {balance.map((name, i) => (
                      <button
                        key={name}
                        aria-pressed={note?.value === i - 2}
                        onClick={() => write({ value: i - 2 })}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="journeyScene">
                <b>
                  <GitBranch /> Choices
                </b>
                <button onClick={() => edit("branch")}>
                  {node!.links.length > 1 ? "Edit branches" : "Add branch"}
                </button>
              </div>
              {current.choices.map((v) => {
                const dest = g.byId.get(v.next),
                  outline = dest?.c.alternative;
                return (
                  <button
                    key={v.next}
                    className="journeyChoice"
                    aria-pressed={!outline && g.next.get(c.id) === v.next}
                    onClick={() => {
                      if (outline) return open("scenarios", v.next);
                      if (!dest) return open("decision", c.id);
                      setRoute({
                        ...paths,
                        ...viaScene(g, c.id),
                        [c.id]: v.next,
                      });
                      scope(true);
                      pick(c.id);
                    }}
                  >
                    <span>
                      {v.label}
                      <small>{v.outcome || dest?.c.title}</small>
                    </span>
                    <ArrowRight />
                  </button>
                );
              })}
              {!current.choices.length && (
                <p>No choice assigned to {title} here.</p>
              )}
              {!!current.choices.length && (
                <button
                  onClick={() =>
                    open(c.source ? "scenarios" : "decision", c.id)
                  }
                >
                  <GitBranch />
                  Explore consequences
                </button>
              )}
              <div className="journeyScene">
                <b>
                  <MessageSquare /> Attributed dialogue
                </b>
              </div>
              {current.lines.length ? (
                current.lines.map((text, i) => (
                  <blockquote key={i}>{text}</blockquote>
                ))
              ) : (
                <p>No lines attributed to {title} in this scene.</p>
              )}
              {confirm ? (
                <div className="journeyConfirm">
                  <p>
                    Remove {title} and their notes from this scene? The text
                    stays intact.
                  </p>
                  <button onClick={() => ask(false)}>Cancel</button>
                  <button
                    className="danger"
                    onClick={() => assignScene(c.id, false)}
                  >
                    Remove appearance
                  </button>
                </div>
              ) : (
                <button className="danger" onClick={() => ask(true)}>
                  Remove from scene
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flowEmpty">
            <Footprints />
            <h2>
              {routeOnly
                ? "No appearances on this route"
                : "Give " + title + " a first appearance"}
            </h2>
            <p>
              Choose an existing scene or write a new one for this character.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
