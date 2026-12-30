import { DecisionMaker } from "./DecisionMaker";
import { SceneType } from "./sceneTypes";
import { useLayoutEffect, useRef, useState } from "react";
import { Check, GitBranch, Plus, Unlink, X } from "lucide-react";
import {
  assign,
  saveBranches,
  connect,
  insert,
  type RouteInput,
} from "./flowEdit";
import { item, type Story } from "./model";
import type { Graph, FlowNode } from "./flowGraph";

export type Tool = "scene" | "branch" | "cast";
type Props = {
  s: Story;
  g: Graph;
  n?: FlowNode;
  tool: Tool;
  preset: string;
  close: () => void;
  commit: (
    edit: (draft: Story) => string,
    message: string,
    person?: string,
  ) => void;
};
export function FlowTools({ s, g, n, tool, close, commit, preset }: Props) {
  const el = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = el.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const c = n?.c,
    from = c?.id ?? "",
    links = n?.links ?? [];
  const [next, target] = useState(g.next.get(from) || links[0]?.id || "");
  const [kind, classify] = useState(preset);
  const [decision, decide] = useState(preset === "Decision");
  const branching = tool === "branch" || (tool === "scene" && decision);
  const [title, name] = useState(""),
    [keep, carry] = useState(false);
  const options = (exclude: string[]) =>
    s.scenes.map((scene, i) =>
      exclude.includes(scene.id) ? null : (
        <option key={scene.id} value={scene.id}>
          {i + 1} · {scene.title}
        </option>
      ),
    );
  const route = (id: string): RouteInput => {
    const d =
      tool === "branch" && id
        ? c?.choices?.find((v) => v.next === id)
        : undefined;
    return {
      next: id,
      characterId: d?.characterId,
      title: "",
      label: d?.label || s.scenes.find((v) => v.id === id)?.title || "",
      outcome: d?.outcome || "",
    };
  };
  const [routes, setRoutes] = useState(() => {
    const initial =
      tool === "branch"
        ? links.map((v) => route(v.id))
        : next
          ? [route(next)]
          : [];
    while (initial.length < 2) initial.push(route(""));
    return initial;
  });
  const removed =
    tool === "branch"
      ? links.filter((v) => !routes.some((r) => r.next === v.id))
      : [];
  const linear = removed.length > 0 && routes.length === 1;
  const addedRoutes = routes.some((r) => !links.some((v) => v.id === r.next));
  const validRoutes =
    routes.every(
      (v) => (linear || v.label.trim()) && (v.next || v.title.trim()),
    ) &&
    new Set(routes.filter((v) => v.next).map((v) => v.next)).size ===
      routes.filter((v) => v.next).length;
  function setNext(id: string) {
    target(id);
    setRoutes((rs) =>
      rs.map((r, i) =>
        i
          ? r
          : {
              ...r,
              next: id,
              label: r.label === route(next).label ? route(id).label : r.label,
            },
      ),
    );
  }
  const [query, search] = useState(""),
    [cast, select] = useState(
      () => new Set(g.casts.get(from)?.map((p) => p.id)),
    );
  const [added, add] = useState<Story["items"]>([]);
  const [who, actor] = useState(""),
    [to, dest] = useState("");
  const [remove, unlink] = useState<number[]>([]);
  const candidates = [...added, ...g.people].filter((p) =>
    p.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const enabled =
    tool === "scene"
      ? !!(title.trim() || kind) && (!branching || validRoutes)
      : tool === "cast"
        ? !!who === !!to
        : validRoutes;
  const text =
    tool === "scene"
      ? "Add scene"
      : tool === "branch"
        ? linear
          ? "Keep one route"
          : addedRoutes
            ? "Create branch"
            : "Save choices"
        : "Save cast";
  return (
    <dialog
      ref={el}
      className="flowTools"
      aria-label={text}
      onCancel={close}
      onClick={(e) => {
        if (e.target === el.current) close();
      }}
    >
      <div className="modalhead">
        <h2>
          {tool === "cast"
            ? "Scene cast"
            : tool === "branch"
              ? "Branching decision"
              : "New scene"}
        </h2>
        <button onClick={close} aria-label="Close">
          <X />
        </button>
      </div>
      <form
        className="body"
        onSubmit={(e) => {
          e.preventDefault();
          if (!enabled) return;
          if (tool === "scene")
            commit(
              (d) => {
                const id = insert(
                  d,
                  from,
                  next,
                  title.trim() || kind,
                  keep,
                  kind,
                );
                if (branching) saveBranches(d, id, routes, keep, []);
                return id;
              },
              branching ? "Scene and choices saved" : "Scene added",
            );
          else if (tool === "branch")
            commit(
              (d) => {
                saveBranches(
                  d,
                  from,
                  routes,
                  keep,
                  removed.map((v) => v.id),
                );
                return from;
              },
              linear
                ? "One route kept · Scenes preserved"
                : "Choices saved · Select a route to preview",
            );
          else
            commit(
              (d) => {
                d.items.push(...added);
                if (d.threads)
                  d.threads = d.threads.filter((_, i) => !remove.includes(i));
                const current = new Set(g.casts.get(from)?.map((p) => p.id));
                for (const id of current)
                  if (!cast.has(id)) assign(d, from, id, false);
                for (const id of cast)
                  if (!current.has(id)) assign(d, from, id, true);
                if (who && to) connect(d, { person: who, from, to });
                return from;
              },
              "Scene cast saved",
              who,
            );
        }}
      >
        {c && (
          <small>
            {tool === "scene" ? "After " : "Scene "}
            {n?.number} · {c.title}
          </small>
        )}
        {tool === "scene" && (
          <>
            <label>
              Scene title
              <input
                autoFocus
                value={title}
                onChange={(e) => name(e.target.value)}
                placeholder={kind || "What happens next?"}
              />
            </label>
            <SceneType
              value={kind}
              set={(value) => {
                classify(value);
                if (value === "Decision") decide(true);
              }}
            />
            {!!links.length && (
              <label>
                Insert before
                <select value={next} onChange={(e) => setNext(e.target.value)}>
                  {links.map((v) => (
                    <option
                      key={v.id}
                      value={v.id}
                      disabled={
                        decision && routes.slice(1).some((r) => r.next === v.id)
                      }
                    >
                      {v.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="flowCarry flowDecision">
              <input
                type="checkbox"
                checked={decision}
                onChange={(e) => decide(e.target.checked)}
              />
              <GitBranch />
              Include a decision
            </label>
          </>
        )}
        {branching && (
          <>
            <p>
              Each choice opens a separate path. Choosing a character adds them
              to the scene.
            </p>
            {removed.length > 0 && (
              <p className="flowWarning">
                Saving will disconnect {removed.map((v) => v.title).join(", ")}.
                The scenes and their text will stay in the story.{" "}
                {linear &&
                  "The remaining path will continue without a decision."}
              </p>
            )}
            {routes.map((r, i) => {
              const fixed =
                tool === "scene"
                  ? i === 0 && !!next
                  : links.some((v) => v.id === r.next);
              const canRemove =
                routes.length > 2 ||
                (tool === "branch" &&
                  links.length > 1 &&
                  routes.length === 2 &&
                  routes.every((v) => links.some((l) => l.id === v.next)));
              function patch(v: Partial<RouteInput>) {
                setRoutes(routes.map((d, j) => (i === j ? { ...d, ...v } : d)));
              }
              return (
                <fieldset key={i}>
                  <legend>
                    <GitBranch />
                    Choice {i + 1}
                    {fixed
                      ? " · " + links.find((v) => v.id === r.next)?.title
                      : ""}
                  </legend>
                  {canRemove && !(tool === "scene" && fixed) && (
                    <button
                      className="flowRemove"
                      type="button"
                      aria-label={"Remove choice " + (i + 1)}
                      onClick={() => setRoutes(routes.filter((v) => v !== r))}
                    >
                      <X />
                      Remove
                    </button>
                  )}
                  {!linear && (
                    <>
                      <DecisionMaker
                        s={s}
                        c={tool === "branch" || keep ? c : undefined}
                        index={i + 1}
                        value={r.characterId}
                        set={(characterId) => patch({ characterId })}
                      />
                      <label>
                        Choice label
                        <input
                          autoFocus={tool === "branch" && i === links.length}
                          aria-label={"Choice " + (i + 1)}
                          placeholder="Take the back road"
                          value={r.label}
                          onChange={(e) => patch({ label: e.target.value })}
                        />
                      </label>
                    </>
                  )}
                  {!fixed && (
                    <label>
                      Leads to
                      <select
                        aria-label={"Destination " + (i + 1)}
                        value={r.next}
                        onChange={(e) => patch({ next: e.target.value })}
                      >
                        <option value="">＋ New scene</option>
                        {options([
                          from,
                          ...routes.filter((v) => v !== r).map((v) => v.next),
                        ])}
                      </select>
                    </label>
                  )}
                  {!r.next && (
                    <label>
                      Scene title
                      <input
                        aria-label={"Scene title " + (i + 1)}
                        value={r.title}
                        placeholder="A hidden turn"
                        onChange={(e) => patch({ title: e.target.value })}
                      />
                    </label>
                  )}
                  {!r.next && (
                    <SceneType
                      value={r.sceneType}
                      set={(sceneType) => patch({ sceneType })}
                    />
                  )}
                  {!r.next && r.characterId && !keep && (
                    <label className="flowCarry">
                      <input
                        type="checkbox"
                        checked={r.follow !== false}
                        onChange={(e) => patch({ follow: e.target.checked })}
                      />
                      Include {g.person.get(r.characterId)?.name} in the new
                      scene
                    </label>
                  )}
                  {!linear && (
                    <label>
                      Consequence (optional)
                      <input
                        aria-label={"Consequence " + (i + 1)}
                        value={r.outcome}
                        onChange={(e) => patch({ outcome: e.target.value })}
                      />
                    </label>
                  )}
                </fieldset>
              );
            })}
            <button
              type="button"
              className="flowAddChoice"
              onClick={() => {
                setRoutes([...routes, route("")]);
                const previousFocus = document.activeElement;
                requestAnimationFrame(
                  () =>
                    previousFocus === document.activeElement &&
                    el.current
                      ?.querySelector<HTMLInputElement>(
                        '[aria-label="Choice ' + (routes.length + 1) + '"]',
                      )
                      ?.focus(),
                );
              }}
            >
              <Plus />
              Add choice
            </button>
          </>
        )}
        {tool !== "cast" && !!g.casts.get(from)?.length && (
          <label className="flowCarry">
            <input
              type="checkbox"
              checked={keep}
              onChange={(e) => carry(e.target.checked)}
            />
            Include this cast in new scenes
          </label>
        )}
        {tool === "cast" && (
          <>
            <div className="row">
              <input
                type="search"
                aria-label="Find or add character"
                placeholder="Find or add a character…"
                value={query}
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
              />
              <button
                type="button"
                disabled={
                  !query.trim() ||
                  candidates.some(
                    (p) => p.name.toLowerCase() === query.trim().toLowerCase(),
                  )
                }
                onClick={() => {
                  const p = item("Characters", query.trim());
                  add([...added, p]);
                  select(new Set([...cast, p.id]));
                  search("");
                }}
              >
                <Plus />
                New
              </button>
            </div>
            <div className="flowGrid">
              {candidates.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={cast.has(p.id)}
                  onClick={() => {
                    const ids = new Set(cast);
                    if (ids.has(p.id)) {
                      ids.delete(p.id);
                      if (who === p.id) {
                        actor("");
                        dest("");
                      }
                    } else ids.add(p.id);
                    select(ids);
                  }}
                >
                  <i
                    style={{
                      background: g.person.get(p.id)?.color ?? "#aca5c2",
                    }}
                  />
                  {p.name}
                  {cast.has(p.id) && <Check />}
                </button>
              ))}
            </div>
            {s.scenes.length > 1 && cast.size > 0 && (
              <fieldset>
                <legend>Connect a character line</legend>
                <select
                  aria-label="Line character"
                  value={who}
                  onChange={(e) => {
                    actor(e.target.value);
                    dest("");
                  }}
                >
                  <option value="">Choose a character…</option>
                  {[...added, ...g.people]
                    .filter((p) => cast.has(p.id))
                    .map((p) => (
                      <option value={p.id} key={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
                {who && (
                  <select
                    aria-label="Connect to scene"
                    value={to}
                    onChange={(e) => dest(e.target.value)}
                  >
                    <option value="">Choose another scene…</option>
                    {options([from])}
                  </select>
                )}
                <p>
                  Connecting adds the character to both scenes and leaves plot
                  choices unchanged.
                </p>
                {s.threads?.map((t, i) => {
                  if (
                    !cast.has(t.person) ||
                    remove.includes(i) ||
                    ![t.from, t.to].includes(from)
                  )
                    return null;
                  return (
                    <button
                      key={i}
                      type="button"
                      title="Disconnect line"
                      onClick={() => unlink([...remove, i])}
                    >
                      <Unlink />
                      {g.person.get(t.person)?.name} ·{" "}
                      {
                        s.scenes.find(
                          (v) => v.id === (from === t.from ? t.to : t.from),
                        )?.title
                      }
                    </button>
                  );
                })}
              </fieldset>
            )}
          </>
        )}
        <div className="row flowSave">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <div className="grow" />
          <button type="submit" className="primary" disabled={!enabled}>
            {text}
          </button>
        </div>
      </form>
    </dialog>
  );
}
