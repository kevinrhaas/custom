import { useState, useEffect, useRef } from "react";
import { ArrowLeft, Sparkles, Check, RefreshCw } from "lucide-react";
import { auth, local } from "./store";
import { estimateLabel } from "./pricing";
import { meterKey, writeScene, type Engine } from "./writing";
import { estimateTokens } from "./repair";
import { ledger } from "./usage";
import { type Options } from "./model";
import {
  allowed,
  labels,
  unit,
  shown,
  requestSetup,
  setupPatch,
  type Key,
} from "./setupWriter";

export function SetupCoach({
  o,
  field,
  back,
  apply,
  engine,
  change,
  manual,
}: {
  o: Options;
  field: Key;
  back: () => void;
  apply: (patch: Partial<Options>) => void;
  engine: Engine;
  change: (v: Engine) => void;
  manual: boolean;
}) {
  const [direction, setDirection] = useState(""),
    [answer, setAnswer] = useState<string | null>(null),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [receipt, bill] = useState("");
  const controller = useRef<AbortController | null>(null);
  const results = useRef<HTMLDivElement>(null);
  const choices = allowed(field);
  const current = shown(o, field);
  const prompt = requestSetup(o, field, direction);
  const estimate = {
    input: 20 + estimateTokens(prompt),
    output:
      field === "prompt" ? 150 : field === "cast" ? 90 : choices ? 10 : 36,
  };
  const ready = local || !!auth.currentUser;
  const on = engine.provider !== "Offline";
  const label = labels[field] + (field === "target" ? " · " + unit(o) : "");
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (answer !== null) results.current?.scrollIntoView({ block: "nearest" });
  }, [answer !== null]);
  let patch: Partial<Options> | undefined,
    problem = "";
  if (answer !== null)
    try {
      patch = setupPatch(o, field, answer, manual);
    } catch (e) {
      problem = (e as Error).message;
    }
  async function run() {
    if (busy || !ready || !on) return;
    const request = new AbortController();
    controller.current = request;
    wait(true);
    fail("");
    bill("");
    const key = meterKey(engine),
      base = ledger(key);
    try {
      const v = await writeScene(engine, prompt, request.signal);
      if (request.signal.aborted) return;
      if (!v?.trim())
        throw Error("No suggestion returned. Try a different direction.");
      setAnswer(
        v
          .trim()
          .replace(/^["“]([\s\S]*)["”]$/, "$1")
          .trim(),
      );
    } catch (e) {
      if (!request.signal.aborted) fail((e as Error).message);
    } finally {
      if (!request.signal.aborted) {
        const after = ledger(key);
        if (after !== base)
          bill(
            after.last
              ? "Used " + estimateLabel(engine, [after.last])
              : "Usage unavailable",
          );
        wait(false);
      }
    }
  }
  return (
    <div className="setupCoach">
      <div className="row wrap">
        <button data-setup-back onClick={back}>
          <ArrowLeft /> Back to setup
        </button>
        <div className="grow" />
        <small>One field at a time</small>
      </div>
      <h3>
        <Sparkles /> {label}
      </h3>
      {current && (
        <div className="coachCurrent">
          <small>Current value</small>
          <p>{current}</p>
        </div>
      )}
      <details>
        <summary>What the writer sees</summary>
        {Object.entries(labels).map(([key, name]) => {
          const value = shown(o, key as Key);
          return value && !(key === "keep" && !o.templates.length) ? (
            <p key={key}>
              <b>{name}</b> · {value}
            </p>
          ) : null;
        })}
        <small>
          Includes selected template details and, when suggesting templates, the
          list of available titles.
        </small>
      </details>
      <label>
        Direction · optional
        <input
          disabled={busy}
          maxLength={750}
          placeholder="Try a more intimate, suspenseful take…"
          value={direction}
          onChange={(e) => setDirection(e.target.value)}
        />
      </label>
      <div className="cols">
        <label>
          Setup writer
          <select
            aria-label="Setup writer"
            disabled={busy}
            value={engine.provider}
            onChange={(e) => {
              const provider = e.target.value;
              change({
                provider,
                token: "",
                model:
                  provider === "OpenAI"
                    ? "gpt-4.1-mini"
                    : provider === "Anthropic"
                      ? "claude-sonnet-4-6"
                      : "",
              });
              fail("");
            }}
          >
            {["Offline", "Anthropic", "OpenAI"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        {on && (
          <label>
            Model ID
            <input
              disabled={busy}
              value={engine.model}
              onChange={(e) => change({ ...engine, model: e.target.value })}
            />
          </label>
        )}
      </div>
      {local && on && (
        <label>
          API key · optional if configured locally
          <input
            type="password"
            autoComplete="off"
            value={engine.token}
            disabled={busy}
            onChange={(e) => change({ ...engine, token: e.target.value })}
          />
        </label>
      )}
      {!ready ? (
        <p>
          Sign in with the owner’s Google account before starting setup to use
          hosted writers. You can fill every field manually.
        </p>
      ) : !on ? (
        <p>
          Choose a provider to suggest this field. Your main writing settings
          stay unchanged.
        </p>
      ) : (
        <div className="row wrap">
          <small>
            One request to {engine.provider} · ≈{" "}
            {estimateLabel(engine, [estimate])}
          </small>
          <div className="grow" />
          {busy ? (
            <button
              onClick={() => {
                controller.current?.abort();
                wait(false);
                fail("Stopped. A request already sent may still be billed.");
              }}
            >
              Stop
            </button>
          ) : (
            <button
              className={answer !== null ? "" : "primary"}
              disabled={!engine.model.trim() || prompt.length > 80000}
              onClick={run}
            >
              {answer !== null ? <RefreshCw /> : <Sparkles />}
              {answer !== null ? "Try again" : "Generate suggestion"}
            </button>
          )}
        </div>
      )}
      {prompt.length > 80000 && (
        <p>Shorten the setup to fit the writer’s request limit.</p>
      )}
      {busy && <small role="status">Writing a suggestion…</small>}
      {error && <p role="alert">{error}</p>}
      {receipt && <small role="status">{receipt}</small>}
      {answer !== null && (
        <div className="coachResult" ref={results}>
          <label>
            Suggestion · {label}
            {choices && patch ? (
              <select
                value={shown({ ...o, ...patch }, field)}
                disabled={busy}
                onChange={(e) => setAnswer(e.target.value)}
              >
                {choices.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            ) : (
              <textarea
                rows={field === "prompt" ? 5 : 2}
                value={answer ?? ""}
                disabled={busy}
                onChange={(e) => setAnswer(e.target.value)}
              />
            )}
          </label>
          {patch?.templates && <b>{shown({ ...o, ...patch }, field)}</b>}
          {patch?.format && patch.target !== undefined && (
            <p>
              Switching format also sets the length to{" "}
              {shown({ ...o, ...patch }, "target")}. You can adjust it in setup.
            </p>
          )}
          {patch?.cast && field === "prompt" && (
            <p>Names found · {patch.cast}</p>
          )}
          {problem && <p role="alert">{problem}</p>}
          <div className="row wrap">
            <button onClick={back}>Discard</button>
            <div className="grow" />
            <button
              className="primary"
              disabled={!patch || busy}
              onClick={() => patch && apply(patch)}
            >
              <Check /> Use suggestion
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
