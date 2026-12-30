import { draftEstimate } from "./repair";
import { estimateLabel } from "./pricing";
import { Meter } from "./Meter";
import { choiceLabel } from "./decisions";
import { useState, useEffect, useRef } from "react";
import { Num, Field, Choice } from "./Create";
import { modes, words, type Story } from "./model";
import {
  context,
  localDraft,
  putBlanks,
  sequence,
  sceneRequest,
} from "./drafting";
import { writeScene, type Engine } from "./writing";
type Base = {
  s: Story;
  change: (fn: (d: Story) => void) => void;
  open: (type: string, id?: string) => void;
};
export function BlankScenes({
  s,
  change,
  fit,
}: Omit<Base, "open"> & { fit: () => void }) {
  const [count, setCount] = useState(6),
    [section, setSection] = useState(s.scenes.length ? s.acts[0].id : ""),
    [arc, setArc] = useState(s.arcs[0].id),
    [chain, connect] = useState(true),
    [names, cast] = useState(""),
    [titles, label] = useState("");
  const n = Math.max(
    Math.floor(count),
    titles.trim() ? titles.trim().split("\n").length : 0,
  );
  return (
    <>
      <div className="cols">
        <Num label="Number of scenes" value={count} set={setCount} max={500} />
        <label>
          Section
          <select value={section} onChange={(e) => setSection(e.target.value)}>
            <option value="">Across sections</option>
            {s.acts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Arc
          <select value={arc} onChange={(e) => setArc(e.target.value)}>
            {s.arcs.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Field
        label="Cast in these scenes"
        value={names}
        set={cast}
        placeholder="Mara, Kit, Orson"
      />
      <Field
        area
        rows={5}
        label="Optional scene titles · one per line"
        value={titles}
        set={label}
        placeholder={
          "Last train home\nThe stranger’s offer\nCrossing the bridge"
        }
      />
      <label className="check">
        <input
          type="checkbox"
          checked={chain}
          onChange={(e) => connect(e.target.checked)}
        />
        Connect in sequence
      </label>
      <p>
        Drag between ports to add branches. Open a card to assign elements and
        decisions. Generate fills empty drafts after you review them.
      </p>
      <button
        className="primary"
        disabled={n < 1 || n > 500}
        onClick={() => {
          change((d) => {
            putBlanks(d, n, section, arc, chain, names, titles.trim());
          });
          fit();
        }}
      >
        Add {n} blank scenes
      </button>
    </>
  );
}

export function Generate({
  s,
  selected,
  flowPaths,
  open,
  change,
  finish,
  version,
  engine,
  chooseEngine,
  allowHosted,
}: Base & {
  selected: string[];
  flowPaths?: Record<string, string>;
  finish: () => void;
  version: (d: Story, n: string) => void;
  engine: Engine;
  chooseEngine: (name: string) => void;
  allowHosted: boolean;
}) {
  const [scope, choose] = useState(
      selected.length ? "Selection" : "All scenes",
    ),
    [start, begin] = useState(s.scenes[0]?.id),
    [paths, branch] = useState<Record<string, string>>(flowPaths ?? {}),
    [mode, style] = useState(s.mode === "Outline" ? "Mixed" : s.mode),
    [prompt, direct] = useState(""),
    [busy, wait] = useState(false),
    [err, error] = useState(""),
    [results, set] = useState<Record<string, string>>({}),
    [index, inspect] = useState(0),
    [progress, count] = useState(0);
  const cancel = useRef<AbortController | null>(null);
  useEffect(() => () => cancel.current?.abort(), []);
  const route =
    scope === "One route"
      ? flowPaths && !s.edges.length
        ? s.scenes.slice(s.scenes.findIndex((v) => v.id === start))
        : sequence(s, start, paths)
      : undefined;
  const candidates =
    route ??
    sequence(s).filter((v) => scope !== "Selection" || selected.includes(v.id));
  const online = engine.provider !== "Offline";
  const blank = candidates.filter((v) => !v.text.trim());
  const batch = online ? blank.slice(0, 10) : blank;
  const ready = batch.filter((c) => Object.hasOwn(results, c.id)),
    current = ready[index];
  const total = ready.reduce((n, c) => n + words(results[c.id]), 0);
  async function draft() {
    const controller = new AbortController();
    cancel.current = controller;
    wait(true);
    error("");
    count(0);
    inspect(0);
    const copy = structuredClone(s);
    const all = new Map(copy.scenes.map((c) => [c.id, c]));
    const path = route?.map((c) => all.get(c.id)!);
    try {
      for (const [i, source] of batch.entries()) {
        const c = all.get(source.id)!;
        const text = online
          ? await writeScene(
              engine,
              sceneRequest(copy, c, mode, prompt, path),
              controller.signal,
            )
          : localDraft(copy, c, mode, prompt, path);
        if (controller.signal.aborted) break;
        c.text = text;
        if (online) {
          set((old) => ({ ...old, [c.id]: text }));
          count(i + 1);
        }
      }
      if (!online)
        set(Object.fromEntries(batch.map((c) => [c.id, all.get(c.id)!.text])));
    } catch (e) {
      if (!controller.signal.aborted)
        error(e instanceof Error ? e.message : "Could not draft.");
    } finally {
      wait(false);
    }
  }
  function apply(d: Story) {
    d.mode = mode;
    for (const c of d.scenes)
      if (!c.text.trim() && Object.hasOwn(results, c.id))
        c.text = results[c.id];
  }
  return (
    <>
      <Meter provider={engine.provider} model={engine.model} />
      {!busy && !ready.length && (
        <>
          <div className="cols">
            <Choice
              label="Draft scope"
              values={[
                "All scenes",
                "One route",
                ...(selected.length ? ["Selection"] : []),
              ]}
              value={scope}
              set={choose}
            />
            <Choice
              label="Writing style"
              value={mode}
              set={style}
              values={modes}
            />
          </div>
          {flowPaths && scope === "Selection" && (
            <p>
              Selected scene · <b>{candidates[0]?.title}</b>. Choose “One route”
              to follow your Flow preview or “All scenes” to include every
              branch.
            </p>
          )}
          {route && (
            <>
              <label>
                Start at
                <select value={start} onChange={(e) => begin(e.target.value)}>
                  {s.scenes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>
              {route.map((c) => {
                const out = s.edges.filter((e) => e.from === c.id);
                return out.length > 1 ? (
                  <label key={c.id}>
                    After {c.title}
                    <select
                      value={paths[c.id] || out[0].to}
                      onChange={(e) =>
                        branch({ ...paths, [c.id]: e.target.value })
                      }
                    >
                      {out.map((e) => (
                        <option key={e.to} value={e.to}>
                          {[
                            c.choices
                              ?.filter((v) => v.next === e.to)
                              .map((v) => choiceLabel(s, v))
                              .join(" / "),
                            s.scenes.find((v) => v.id === e.to)?.title,
                          ]
                            .filter(Boolean)
                            .join(" → ")}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null;
              })}
              <p>{route.map((c) => c.title).join(" → ")}</p>
            </>
          )}
          <Field
            area
            label={online ? "Writing direction" : "Extra beat for each scene"}
            value={prompt}
            set={direct}
            rows={2}
          />
          <div className="row wrap">
            <Choice
              label="Writing engine"
              values={["Offline", "OpenAI", "Anthropic"]}
              value={engine.provider}
              set={chooseEngine}
            />
            <button onClick={() => open("settings")}>Settings</button>
          </div>
          {online && (
            <p>
              {allowHosted
                ? "Model · " + engine.model
                : "Sign in with the owner’s Google account to draft with hosted keys."}
            </p>
          )}
          <div className="row wrap">
            <button onClick={() => open("writer", selected[0])}>
              Single scene co-writer
            </button>
          </div>
          <p>
            {blank.length} empty · {candidates.length - blank.length} written
            scenes protected.{" "}
            {online
              ? "Sends the premise, scene plans, linked elements, choices and nearby story context to " +
                engine.provider +
                ". One paid request per scene, up to ten at a time."
              : "Offline uses short, rule-based writing exercises. Scene titles, beats, goals, cast and decision outcomes give it more to work with."}
          </p>
          {online && !!batch.length && (
            <small className="costSplit">
              Estimated batch · ≈{" "}
              {estimateLabel(
                engine,
                batch.map((c) => draftEstimate(s, c, mode, prompt, route)),
              )}
            </small>
          )}
          {!!batch.length && (
            <div className="planList">
              {batch.map((c) => (
                <div key={c.id}>
                  <b>{c.title}</b>
                  {c.sceneType && " · " + c.sceneType} ·{" "}
                  {context(s, c, route)
                    .linked.filter((p) => p.kind === "Characters")
                    .map((p) => p.name)
                    .join(", ") || "No cast assigned"}{" "}
                  {c.choices?.length
                    ? " · " +
                      c.choices.length +
                      (c.choices.length === 1 ? " choice" : " choices")
                    : ""}
                </div>
              ))}
            </div>
          )}
          <button
            className="primary"
            disabled={
              !batch.length ||
              (online && (!allowHosted || !engine.model.trim()))
            }
            onClick={draft}
          >
            {!batch.length
              ? "No empty scenes"
              : (online
                  ? "Generate with " + engine.provider + " · "
                  : "Preview ") +
                batch.length +
                (batch.length === 1 ? " scene" : " scenes")}
          </button>
        </>
      )}
      {busy && (
        <button onClick={() => cancel.current?.abort()}>
          Stop drafting · {progress} / {batch.length}
        </button>
      )}
      {err && <p className="warn">{err}</p>}
      {!busy && current && (
        <>
          <small>
            {mode} · {ready.length} scenes · {total.toLocaleString()} words
          </small>
          <select
            aria-label="Preview scene"
            value={index}
            onChange={(e) => inspect(+e.target.value)}
          >
            {ready.map((c, i) => (
              <option key={c.id} value={i}>
                {i + 1}. {c.title}
              </option>
            ))}
          </select>
          <Field
            area
            rows={10}
            label="Edit preview"
            value={results[current.id]}
            set={(text) => set({ ...results, [current.id]: text })}
          />
          <div className="actions">
            <button
              onClick={() => {
                set({});
                error("");
              }}
            >
              Discard
            </button>
            <button
              onClick={() => {
                change(apply);
                finish();
              }}
            >
              Fill empty scenes
            </button>
            <button
              className="primary"
              onClick={() => {
                const d = structuredClone(s);
                apply(d);
                version(d, mode + " draft");
              }}
            >
              Save as new version
            </button>
          </div>
        </>
      )}
    </>
  );
}
