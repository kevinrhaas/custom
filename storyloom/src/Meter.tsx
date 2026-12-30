import { useSyncExternalStore } from "react";
import { ledger, subscribe, budget, clearUsage } from "./usage";
import { meterKey } from "./writing";

const fmt = (v: number) => v.toLocaleString();
const clock = (t: number) => new Date(t).toLocaleTimeString();
function Bar({
  label,
  total,
  left,
  approx = false,
}: {
  label: string;
  total: number;
  left: number;
  approx?: boolean;
}) {
  return (
    <div className="meterBar">
      <span>
        {label} · {approx ? "≈ " : ""}
        {left < 0 ? fmt(-left) + " over" : fmt(left) + " left"} / {fmt(total)}
      </span>
      <progress
        aria-label={label + " used"}
        value={Math.max(0, Math.min(total, total - left))}
        max={total}
      />
    </div>
  );
}
export function Meter({
  provider,
  model,
  settings = false,
}: {
  provider: string;
  model: string;
  settings?: boolean;
}) {
  const key = meterKey({ provider, model });
  const u = useSyncExternalStore(subscribe, () => ledger(key));
  if (provider === "Offline") return null;
  const total = u.input + u.output;
  return (
    <div className="usagePanel">
      <div className="row wrap">
        <b>
          {provider} · {fmt(total)} tokens used
        </b>
        <small>{model} · this tab</small>
      </div>
      <small>
        {fmt(u.input)} in · {fmt(u.output)} out{" "}
        {u.last && " · Last request " + fmt(u.last.input + u.last.output)}
      </small>
      {u.missing > 0 && (
        <small>{u.missing} requests without reported counts excluded.</small>
      )}
      {u.budget > 0 && (
        <Bar label="Personal budget" total={u.budget} left={u.budget - total} />
      )}
      {u.windows.length ? (
        <>
          <small>Provider rate limits at {clock(u.at!)} · snapshot</small>
          {u.windows.map((w) => (
            <div key={w.kind}>
              <Bar
                label={w.kind.replace("-", " ")}
                approx={provider === "Anthropic"}
                total={w.limit}
                left={w.remaining}
              />
              {w.resetAt != null && (
                <small>Reported reset · {clock(w.resetAt)}</small>
              )}
            </div>
          ))}
        </>
      ) : (
        <small>
          {u.at
            ? "Provider did not report a token limit."
            : "Rate limits appear when returned by the writer."}
        </small>
      )}
      {settings && (
        <>
          <label>
            Personal token budget
            <input
              type="number"
              min="0"
              step="1"
              placeholder="Optional"
              value={u.budget || ""}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isSafeInteger(n) && n >= 0) budget(key, n);
              }}
            />
          </label>
          <small>
            Tracks reported usage in this tab for this model. The budget is a
            reminder only. Rate limits refill and are separate from billing
            credits.
          </small>
          <button
            disabled={!total && !u.missing}
            onClick={() => clearUsage(key)}
          >
            Reset tab usage
          </button>
        </>
      )}
    </div>
  );
}
