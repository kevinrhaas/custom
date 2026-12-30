import { customRate, price, rates, saveRate } from "./pricing";
import { useState } from "react";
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
  const [revision, tick] = useState(0);
  const [message, warn] = useState("");
  const engine = { provider, model };
  const rate = rates(engine);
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
      <div className="meterCost">
        <b>{price(engine, u)}</b> · actual usage at{" "}
        {customRate(engine) ? "custom" : "standard"} rates
        {u.last && <> · Last request {price(engine, u.last)}</>}
      </div>
      {!!u.cached && (
        <small>{fmt(u.cached)} cached input tokens included.</small>
      )}
      <small>
        {rate
          ? "USD per million · $" +
            rate[0] +
            " input · $" +
            rate[1] +
            " cached · $" +
            rate[2] +
            " output. Excludes taxes, credits and discounts."
          : "Set this model’s USD rates in Settings to see costs."}
      </small>
      {settings && model.trim() && (
        <details key={key + revision}>
          <summary>Custom pricing · USD per million tokens</summary>
          {["Input", "Cached input", "Output"].map((name, k) => (
            <label key={name}>
              {name}
              <input
                type="number"
                min="0"
                step="any"
                defaultValue={rate?.[k]}
              />
            </label>
          ))}
          <div className="row wrap">
            <button
              type="button"
              onClick={(e) => {
                const a = Array.from(
                  e.currentTarget.closest("details")!.querySelectorAll("input"),
                  (i) => i.valueAsNumber,
                );
                if (!a.every((n) => Number.isFinite(n) && n >= 0)) {
                  warn("Enter all three nonnegative rates.");
                  return;
                }
                try {
                  saveRate(engine, [a[0], a[1], a[2]]);
                  tick((x) => x + 1);
                  warn("");
                } catch {
                  warn("Browser storage unavailable.");
                }
              }}
            >
              Save rates
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  saveRate(engine);
                  tick((x) => x + 1);
                  warn("");
                } catch {
                  warn("Browser storage unavailable.");
                }
              }}
            >
              Restore standard rates
            </button>
          </div>
          {message && <small role="alert">{message}</small>}
        </details>
      )}
      {settings && (
        <small>
          Prices apply to all displayed usage for this model on this device.
          They may differ from your invoice.
        </small>
      )}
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
