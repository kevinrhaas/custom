import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Check, Sparkles } from "lucide-react";
import type { Story } from "./model";
import { simulate, type Simulation } from "./simulation";
import {
  applyRepairs,
  batchSize,
  estimateRequest,
  parseRevision,
  repairPlan,
  sourceText,
  type Revision,
} from "./repair";
import type { WriterOptions } from "./ReflowPanel";
import { meterKey, writeScene } from "./writing";
import { ledger, subscribe } from "./usage";
import { Meter } from "./Meter";
import { local } from "./store";

const fmt = (n: number) => n.toLocaleString();
type Scope = "Conflicts" | "Affected scenes" | "Current scene";
export function ContinuityWriter({
  s,
  current,
  engine,
  chooseEngine,
  setModel,
  setToken,
  signedIn,
  apply,
}: WriterOptions & {
  s: Story;
  current: string;
  signedIn: boolean;
  setModel: (m: string) => void;
  setToken: (t: string) => void;
  apply: (plan: Simulation, n: number, id: string) => void;
}) {
  const r = useMemo(() => simulate(s), [s]);
  const plan = useMemo(() => repairPlan(s, r), [s, r]);
  const { targets, decisions } = plan;
  const conflicts = targets.filter((i) => i.status === "Check fit");
  const scopeList = (scope: Scope) =>
    scope === "Current scene"
      ? targets.filter((i) => i.source.id === current)
      : scope === "Conflicts"
        ? conflicts
        : targets;
  const [scope, filter] = useState<Scope>(
    conflicts.length ? "Conflicts" : "Affected scenes",
  );
  const rows = scopeList(scope);
  const initial = (scope: Scope) =>
    scopeList(scope)
      .slice(0, batchSize)
      .map((i) => i.source.id);
  const [selection, select] = useState(() => initial(scope));
  const [notes, instructions] = useState("");
  const [done, report] = useState(new Map<string, Revision>());
  const [ignored, ignore] = useState(new Set<string>());
  const [busy, status] = useState("");
  const [err, error] = useState("");
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const online = engine.provider !== "Offline";
  const ready = online && (local || signedIn) && !!engine.model.trim();
  const key = meterKey(engine);
  const usage = useSyncExternalStore(subscribe, () => ledger(key));
  const estimates = useMemo(() => {
    const prior = new Map<string, Revision>();
    return new Map(
      targets.map((i) => {
        const text = plan.request(i, prior, notes);
        return [
          i.source.id,
          {
            ...estimateRequest(text, sourceText(i.source)),
            oversize: text.length > 80000,
          },
        ] as const;
      }),
    );
  }, [plan, notes, targets]);
  const queue = rows.filter(
    (i) => selection.includes(i.source.id) && !done.has(i.source.id),
  );
  // Allow for linked earlier revisions in a sequential batch when forecasting.
  const batchEstimates = useMemo(() => {
    const prior = new Map<string, Revision>();
    return new Map(
      targets
        .filter((i) => selection.includes(i.source.id))
        .map((i) => {
          const text = plan.request(i, prior, notes);
          prior.set(i.source.id, {
            action: "rewrite",
            scene: i.number,
            reason: "",
            text: "x".repeat(450),
          });
          return [
            i.source.id,
            {
              ...estimateRequest(text, sourceText(i.source)),
              oversize: text.length > 80000,
            },
          ] as const;
        }),
    );
  }, [plan, notes, targets, selection]);
  const cost = queue.reduce(
    (sum, i) => {
      const e = batchEstimates.get(i.source.id)!;
      return {
        input: sum.input + e.input,
        output: sum.output + e.output,
        large: sum.large || e.oversize,
      };
    },
    { input: 0, output: 0, large: false },
  );
  const overall = rows.reduce(
    (sum, i) =>
      sum +
      (batchEstimates.get(i.source.id) ?? estimates.get(i.source.id)!).total,
    0,
  );
  const total = cost.input + cost.output;
  const approved = new Map(
    [...done].filter(([id, v]) => !ignored.has(id) && v.action !== "conflict"),
  );
  const invalid = [...approved.values()].some(
    (v) => v.action === "rewrite" && !v.text?.trim(),
  );
  const frozen = !!busy || done.size > 0;
  const permission = local
    ? "Local writer · Uses the server key or a temporary key below."
    : signedIn
      ? "Hosted writer · Uses the configured owner’s key."
      : "Sign in with the owner’s Google account to run the hosted writer.";
  function reset() {
    report(new Map());
    ignore(new Set());
    error("");
  }
  function toggle(id: string) {
    select(
      selection.includes(id)
        ? selection.filter((k) => k !== id)
        : [...selection, id],
    );
  }
  async function run() {
    if (abort.current || !ready || !queue.length || cost.large) return;
    const ctrl = new AbortController();
    abort.current = ctrl;
    const revisions = new Map(done);
    error("");
    try {
      for (const [j, i] of queue.entries()) {
        if (ctrl.signal.aborted) break;
        const id = i.source.id;
        status("Scene " + i.number + " · " + (j + 1) + " of " + queue.length);
        const prompt = plan.request(i, revisions, notes);
        if (prompt.length > 80000)
          throw Error(
            "The scene and its updated context exceed the writer limit. Try a smaller selection.",
          );
        const raw = await writeScene(engine, prompt, ctrl.signal);
        if (ctrl.signal.aborted) break;
        const v = parseRevision(raw, i, plan.chosen.has(id));
        revisions.set(id, v);
        report(new Map(revisions));
      }
    } catch (e) {
      if (!ctrl.signal.aborted)
        error(e instanceof Error ? e.message : "Writer unavailable.");
    } finally {
      abort.current = null;
      status("");
    }
  }
  function accept() {
    try {
      const next = applyRepairs(s.simulation!, r, approved);
      apply(next, approved.size, [...approved.keys()][0]);
    } catch (e) {
      error(e instanceof Error ? e.message : "Couldn’t apply revisions.");
    }
  }
  return (
    <>
      <div className="repairIntro">
        <b>{s.title}</b>
        <details>
          <summary>
            {decisions.length} active choices · {targets.length} available
            scenes · {conflicts.length} flagged
          </summary>
          {r.active.map((o) => (
            <p key={o.key}>
              #{o.number} · {o.label}
            </p>
          ))}
        </details>
        <p>
          Only affected scenes on the current route are eligible. Reviewed
          scenes stay locked. Choose Automatic in Flow to unlock one.
        </p>
      </div>
      <div className="cols">
        <label>
          Continuity writer
          <select
            aria-label="Continuity writer"
            disabled={frozen}
            value={engine.provider}
            onChange={(e) => chooseEngine(e.target.value)}
          >
            <option>Offline</option>
            <option>Anthropic</option>
            <option>OpenAI</option>
          </select>
        </label>
        <label>
          Review scope
          <select
            aria-label="Review scope"
            disabled={frozen}
            value={scope}
            onChange={(e) => {
              const v = e.target.value as Scope;
              filter(v);
              select(initial(v));
              error("");
            }}
          >
            {(["Conflicts", "Affected scenes", "Current scene"] as const).map(
              (k) => (
                <option key={k} value={k} disabled={!scopeList(k).length}>
                  {k} · {scopeList(k).length}
                </option>
              ),
            )}
          </select>
        </label>
      </div>
      {online && (
        <details className="repairConfig">
          <summary>
            {engine.model || "Model settings"} · Configure writer
          </summary>
          <label>
            Model ID
            <input
              disabled={frozen}
              value={engine.model}
              onChange={(e) => setModel(e.target.value)}
            />
          </label>
          {local && (
            <label>
              Temporary API key · optional
              <input
                type="password"
                disabled={frozen}
                autoComplete="off"
                value={engine.token}
                onChange={(e) => setToken(e.target.value)}
              />
            </label>
          )}
        </details>
      )}
      {targets.length === 0 ? (
        <p>
          There are no unresolved scenes to send. Add a choice or unlock a scene
          in Flow.
        </p>
      ) : (
        <>
          {!done.size && (
            <>
              <div className="row wrap">
                <b>
                  {selection.length} of {rows.length} selected
                </b>
                <div className="grow" />
                <button disabled={!!busy} onClick={() => select([])}>
                  Clear
                </button>
                <button
                  disabled={!!busy}
                  onClick={() => select(initial(scope))}
                >
                  First {Math.min(batchSize, rows.length)}
                </button>
              </div>
              <div className="repairList">
                {rows.map((i) => {
                  const id = i.source.id,
                    checked = selection.includes(id),
                    e = batchEstimates.get(id) ?? estimates.get(id)!;
                  return (
                    <label key={id}>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={
                          !!busy || (!checked && selection.length >= batchSize)
                        }
                        onChange={() => toggle(id)}
                      />
                      <span>
                        #{i.number} · {i.source.title}
                        <small>
                          {i.status} · {i.causes[0]}
                        </small>
                      </span>
                      <small>
                        {e.oversize ? "Too long" : "≈ " + fmt(e.total)}
                      </small>
                    </label>
                  );
                })}
              </div>
              <label>
                Writing direction · optional
                <textarea
                  rows={2}
                  disabled={!!busy}
                  maxLength={1200}
                  value={notes}
                  onChange={(e) => instructions(e.target.value)}
                  placeholder="Keep the stage directions brief and let the argument play out in dialogue."
                />
              </label>
            </>
          )}
          {!!done.size && (
            <div className="repairReview">
              <b>
                {done.size} reviewed · {approved.size} selected to apply
              </b>
              <small>
                Review the suggestions before applying. Later scenes may depend
                on earlier suggestions. Closing discards unapplied results.
              </small>
              {[...done].map(([id, v]) => {
                const i = r.impacts.get(id)!;
                return (
                  <details key={id} open={done.size === 1}>
                    <summary>
                      #{i.number} ·{" "}
                      {v.action === "conflict"
                        ? "Needs a decision"
                        : v.action === "keep"
                          ? "Keep original"
                          : "Revision"}{" "}
                      · {i.source.title}
                    </summary>
                    <p>{v.reason}</p>
                    {v.action === "rewrite" && (
                      <div className="reflowCompare">
                        <div>
                          <small>Original</small>
                          <article>{sourceText(i.source)}</article>
                        </div>
                        <label>
                          Proposed scene #{i.number}
                          <textarea
                            value={v.text}
                            disabled={!!busy}
                            onChange={(e) =>
                              report(
                                new Map(done).set(id, {
                                  ...v,
                                  text: e.target.value,
                                }),
                              )
                            }
                          />
                        </label>
                      </div>
                    )}
                    {v.action !== "conflict" && (
                      <label>
                        <input
                          type="checkbox"
                          disabled={!!busy}
                          checked={!ignored.has(id)}
                          onChange={() => {
                            const next = new Set(ignored);
                            if (next.has(id)) next.delete(id);
                            else next.add(id);
                            ignore(next);
                          }}
                        />{" "}
                        {v.action === "keep"
                          ? "Keep original in plan"
                          : "Use revision"}
                      </label>
                    )}
                  </details>
                );
              })}
            </div>
          )}
          {!!queue.length && (
            <div className="repairEstimate" aria-live="polite">
              <div>
                <small>
                  Estimated tokens · {queue.length}{" "}
                  {queue.length === 1 ? "request" : "requests"}
                </small>
                <b>≈ {fmt(total)}</b>
              </div>
              <div>
                <small>Input</small>
                <b>{fmt(cost.input)}</b>
              </div>
              <div>
                <small>Output</small>
                <b>{fmt(cost.output)}</b>
              </div>
              <small>
                Local estimate from prompt and scene lengths. Later requests
                include earlier revisions. Actual usage varies. Output limit is
                4,096 tokens per scene.
                {rows.length > queue.length && !done.size
                  ? " All " +
                    rows.length +
                    " in scope would use roughly " +
                    fmt(overall) +
                    " tokens across batches."
                  : ""}
              </small>
              {online &&
                usage.budget > 0 &&
                total + usage.input + usage.output > usage.budget && (
                  <small className="warn">
                    This estimate exceeds your remaining personal budget.
                  </small>
                )}
            </div>
          )}
          {online && <Meter provider={engine.provider} model={engine.model} />}
          {online ? (
            <small>
              {permission} Running sends the selected scene text, all active
              choices, story context, connected excerpts and your direction to{" "}
              {engine.provider}. Charges may apply.
            </small>
          ) : (
            <p>
              Choose a provider to request revisions. Estimates are calculated
              on this device.
            </p>
          )}
          {cost.large && (
            <p className="warn">
              A selected prompt exceeds 80,000 characters. Deselect that scene
              or shorten it first.
            </p>
          )}
          {err && (
            <p role="alert" className="warn">
              {err}
            </p>
          )}
          <div className="actions sticky repairActions">
            {busy ? (
              <>
                <small role="status">{busy}</small>
                <button onClick={() => abort.current?.abort()}>
                  Stop writing
                </button>
              </>
            ) : (
              <>
                {done.size > 0 ? (
                  <>
                    <button onClick={reset}>Discard suggestions</button>
                    <button
                      className="primary"
                      disabled={!approved.size || invalid}
                      onClick={accept}
                    >
                      <Check />
                      Apply to plan · {approved.size}
                    </button>
                  </>
                ) : (
                  <>
                    <small>
                      {queue.length
                        ? "≈ " +
                          fmt(total) +
                          " tokens · " +
                          queue.length +
                          " of " +
                          batchSize +
                          " scenes"
                        : "Choose up to " + batchSize + " scenes"}
                      {online ? " · Charges may apply" : ""}
                    </small>
                    <button
                      className="primary"
                      disabled={!ready || !queue.length || cost.large}
                      onClick={run}
                    >
                      <Sparkles />
                      {online
                        ? "Run " + engine.provider + " · " + queue.length
                        : "Run writer"}
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
