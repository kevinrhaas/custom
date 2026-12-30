import {
  estimateLabel,
  price,
  sumCounts,
  totalCounts,
  type Counts,
} from "./pricing";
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
import { checks, parseCheck, type Finding } from "./continuityCheck";
import { calendarFlags } from "./timing";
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
  const [focused, setFocused] = useState(true);
  const [receipt, setReceipt] = useState<{
    key: string;
    estimate: Counts;
    actual: Counts;
    missing: number;
  }>();
  const [whole, setWhole] = useState(false);
  const [audit, setAudit] = useState<{
    signature: string;
    issues: Finding[];
    count: number;
  }>();
  // Keep findings selectable while the author changes scope or writing direction.
  const [feedback, setFeedback] = useState(
    () =>
      new Map(
        calendarFlags(plan.affected, plan.chosen, (i) =>
          i.resolved ? i.proposal : sourceText(i.source),
        )
          .filter((f) => targets.some((i) => i.number === f.scene))
          .map((f) => [f.scene, f.issue]),
      ),
  );

  const conflicts = targets.filter(
    (i) => i.status === "Check fit" || feedback.has(i.number),
  );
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
  const direction = useMemo(
    () => (n: number) => [notes, feedback.get(n)].filter(Boolean).join("\n"),
    [notes, feedback],
  );
  const [done, report] = useState(new Map<string, Revision>());
  const [ignored, ignore] = useState(new Set<string>());
  const [busy, status] = useState("");
  const [err, error] = useState("");
  // A malformed or interrupted later group should not rebill earlier checks.
  const completed = useRef(new Map<string, Finding[]>());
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
        const text = plan.request(i, prior, direction(i.number));
        return [
          i.source.id,
          {
            ...estimateRequest(text, sourceText(i.source)),
            oversize: text.length > 80000,
          },
        ] as const;
      }),
    );
  }, [plan, direction, targets]);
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
          const text = plan.request(i, prior, direction(i.number));
          prior.set(i.source.id, {
            action: "rewrite",
            scene: i.number,
            reason: "",
            text: sourceText(i.source),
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
  }, [plan, direction, targets, selection]);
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

  const approved = new Map(
    [...done].filter(([id, v]) => !ignored.has(id) && v.action !== "conflict"),
  );
  const invalid = [...approved].some(
    ([id, v]) =>
      v.action === "rewrite" &&
      (!v.text?.trim() ||
        (plan.chosen.has(id) &&
          v.text.trim() === sourceText(r.impacts.get(id)!.source).trim())),
  );
  const signature = (proposals: Map<string, Revision>) =>
    JSON.stringify([key, notes, whole, focused, [...proposals]]);
  const valid = audit?.signature === signature(approved);
  const blocked =
    !valid ||
    [...approved.values()].some((v) =>
      audit?.issues.some((f) => f.scene === v.scene),
    );
  const projected = useMemo(() => {
    const proposals = new Map<string, Revision>();
    if (done.size) {
      for (const [id, v] of done)
        if (!ignored.has(id) && v.action !== "conflict") proposals.set(id, v);
    } else
      for (const i of targets)
        if (selection.includes(i.source.id))
          proposals.set(i.source.id, {
            scene: i.number,
            action: "rewrite",
            reason: "",
            text: sourceText(i.source),
          });
    return checks(plan, proposals, notes, whole, focused);
  }, [plan, targets, selection, notes, whole, focused, done, ignored]);
  const standalone = useMemo(
    () =>
      whole && !done.size ? checks(plan, new Map(), notes, true, focused) : [],
    [plan, whole, focused, notes, done.size],
  );
  const validationCost = totalCounts(projected);
  const excerpts = projected.reduce((n, c) => n + c.excerpts.length, 0);
  const writingCost = { input: cost.input, output: cost.output };
  const large = projected.some((c) => c.prompt.length > 80000);
  if (!done.size)
    for (const c of projected) {
      cost.input += c.input;
      cost.output += c.output;
    }
  const total = cost.input + cost.output;
  const frozen = !!busy || done.size > 0;
  const permission = local
    ? "Local writer · Uses the server key or a temporary key below."
    : signedIn
      ? "Hosted writer · Uses the configured owner’s key."
      : "Sign in with the owner’s Google account to run the hosted writer.";
  function reset() {
    setAudit(undefined);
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
  async function run(checkOnly = false) {
    if (
      abort.current ||
      !ready ||
      large ||
      (!checkOnly && (!queue.length || cost.large))
    )
      return;
    const baseline = ledger(key);
    const estimate = checkOnly
      ? done.size
        ? validationCost
        : totalCounts(standalone)
      : cost;
    setReceipt(undefined);
    setAudit(undefined);
    const ctrl = new AbortController();
    abort.current = ctrl;
    const revisions = new Map(approved);
    error("");
    try {
      for (const [j, i] of (checkOnly ? [] : queue).entries()) {
        if (ctrl.signal.aborted) break;
        const id = i.source.id;
        status("Scene " + i.number + " · " + (j + 1) + " of " + queue.length);
        const prompt = plan.request(i, revisions, direction(i.number));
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
      if (ctrl.signal.aborted) return;
      const proposals = new Map(
        [...revisions].filter(([, v]) => v.action !== "conflict"),
      );
      const parts = checks(plan, proposals, notes, whole, focused);
      const issues: Finding[] = [];
      let count = 0;
      for (const [idx, part] of parts.entries()) {
        if (ctrl.signal.aborted) return;
        if (part.prompt.length > 80000)
          throw Error(
            "The continuity check exceeds the writer limit. Shorten the scene or choice text.",
          );
        status(
          "Checking decisions and dates · " + (idx + 1) + " of " + parts.length,
        );
        const cacheKey = JSON.stringify([key, part.prompt, part.flags]);
        const cached = completed.current.get(cacheKey);
        if (cached) issues.push(...cached);
        else {
          const raw = await writeScene(engine, part.prompt, ctrl.signal);
          if (ctrl.signal.aborted) return;
          const checked = parseCheck(raw, part);
          completed.current.set(cacheKey, checked);
          issues.push(...checked);
        }
        count += part.scenes.length;
      }
      completed.current.clear();
      setFeedback(new Map(issues.map((f) => [f.scene, f.issue])));
      setAudit({ signature: signature(proposals), issues, count });
    } catch (e) {
      if (!ctrl.signal.aborted)
        error(e instanceof Error ? e.message : "Writer unavailable.");
    } finally {
      const used = ledger(key);
      setReceipt({
        key,
        estimate,
        actual: sumCounts(used, baseline, -1),
        missing: used.missing - baseline.missing,
      });
      abort.current = null;
      status("");
    }
  }
  function accept() {
    if (blocked || invalid || !approved.size) return;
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
      <div className="repairReview repairAudit">
        <label>
          <input
            type="checkbox"
            checked={whole}
            disabled={!!busy}
            onChange={(e) => {
              setWhole(e.target.checked);
              setAudit(undefined);
            }}
          />
          Check all {plan.affected.length} affected scenes
        </label>
        {whole ? (
          <>
            <label>
              Validation depth
              <select
                aria-label="Validation depth"
                value={focused ? "Focused" : "Full text"}
                disabled={!!busy}
                onChange={(e) => {
                  setFocused(e.target.value === "Focused");
                  setAudit(undefined);
                }}
              >
                <option value="Focused">
                  Focused · full key scenes + excerpts
                </option>
                <option value="Full text">
                  Full text · every affected scene
                </option>
              </select>
            </label>
            <small>
              {focused ? (
                <>
                  Projected review · {plan.affected.length - excerpts} complete
                  scenes and {excerpts} excerpts. Distant details may be missed.
                  Use Full text for a final pass.
                </>
              ) : (
                "Sends every affected scene in full, including locked scenes. Large stories can cost significantly more."
              )}
            </small>
          </>
        ) : (
          <small>
            Each run checks proposed prose against decisions and scans affected
            scenes locally for outdated dates. Turn on a wider review to catch
            conflicts beyond this batch.
          </small>
        )}
        {whole && !done.size && !busy && (
          <button
            disabled={
              !ready || large || standalone.some((c) => c.prompt.length > 80000)
            }
            onClick={() => run(true)}
          >
            Check without rewriting · ≈ {estimateLabel(engine, standalone)}
          </button>
        )}
        {valid && audit && (
          <div role="status">
            <b>
              {audit.count} checked · {audit.issues.length} flagged
            </b>
            {audit.issues.map((f) => (
              <p key={f.scene} className="warn">
                #{f.scene} · {f.issue}
              </p>
            ))}
            {audit.issues.length > 0 && !busy && (
              <button
                onClick={() => {
                  reset();
                  setWhole(false);
                  filter("Conflicts");
                  select(
                    targets
                      .filter((i) => feedback.has(i.number))
                      .slice(0, batchSize)
                      .map((i) => i.source.id),
                  );
                }}
              >
                {done.size
                  ? "Discard batch and select flagged scenes"
                  : "Select flagged scenes"}
              </button>
            )}
            {audit.issues.length > 0 && (
              <small>
                Only proposals that passed can be applied. Date flags may extend
                beyond the selected scenes. Other flagged scenes still need
                review. Unlock previously reviewed scenes in Flow with
                Automatic.
              </small>
            )}
          </div>
        )}
      </div>
      {receipt?.key === key && (
        <div className="costReceipt" role="status">
          <b>Last run · {price(engine, receipt.actual)}</b>
          <small>
            {fmt(receipt.actual.input)} in · {fmt(receipt.actual.output)} out ·
            Estimated {price(engine, receipt.estimate)}
            {receipt.missing > 0 ? " · Missing usage excluded" : ""}
          </small>
        </div>
      )}
      {targets.length === 0 && busy && (
        <button onClick={() => abort.current?.abort()}>Stop · {busy}</button>
      )}
      {targets.length === 0 && err && <p role="alert">{err}</p>}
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
                          {i.status} · {feedback.get(i.number) ?? i.causes[0]}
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
                  onChange={(e) => {
                    instructions(e.target.value);
                    setAudit(undefined);
                  }}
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
                    {valid &&
                      audit?.issues
                        .filter((f) => f.scene === i.number)
                        .map((f) => (
                          <p key={f.scene} className="warn">
                            {f.issue}
                          </p>
                        ))}
                    {v.action === "keep" && (
                      <button
                        disabled={!!busy}
                        onClick={() =>
                          report(
                            new Map(done).set(id, {
                              ...v,
                              action: "rewrite",
                              text: sourceText(i.source),
                            }),
                          )
                        }
                      >
                        Edit original
                      </button>
                    )}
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
          {!done.size && !!queue.length && (
            <div className="repairEstimate" aria-live="polite">
              <div>
                <small>
                  Estimated tokens · {queue.length} writes + {projected.length}{" "}
                  checks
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
                {online && (
                  <span className="costSplit">
                    <strong>Estimated cost {price(engine, cost)}</strong> ·
                    Writing {price(engine, writingCost)} · Validation{" "}
                    {price(engine, validationCost)}
                  </span>
                )}
                Includes ≈ {fmt(validationCost.input + validationCost.output)}{" "}
                tokens for validation. Local estimate from prompt and scene
                lengths. Later requests include earlier revisions. Actual usage
                varies. Output limit is 4,096 tokens per scene.
                {rows.length > queue.length && !done.size
                  ? " All " +
                    rows.length +
                    " in scope would use roughly " +
                    fmt(overall) +
                    " writing tokens before validation."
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
          {(cost.large || large) && (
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
                    {!valid && !!approved.size && (
                      <button
                        disabled={!ready || large || invalid}
                        onClick={() => run(true)}
                      >
                        Recheck · ≈ {estimateLabel(engine, projected)}
                      </button>
                    )}
                    <button
                      className="primary"
                      disabled={!approved.size || invalid || blocked}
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
                      {online && queue.length
                        ? " · " + price(engine, cost)
                        : ""}
                    </small>
                    <button
                      className="primary"
                      disabled={!ready || !queue.length || cost.large || large}
                      onClick={() => run()}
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
