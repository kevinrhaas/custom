import { useState } from "react";
import { Check, X } from "lucide-react";
import {
  combined,
  emptyPlan,
  palette,
  selectOption,
  type Option,
  type Result,
  type Simulation,
  type Impact,
} from "./simulation";
import type { Story } from "./model";

export function PlanBar({
  s,
  options,
  r,
  update,
  visit,
  repair,
  save,
}: {
  s: Story;
  options: Option[];
  r: Result;
  update: (v: Simulation) => void;
  visit: (id: string) => void;
  repair: () => void;
  save: (draft: Story) => void;
}) {
  const plan = s.simulation ?? emptyPlan();
  const [reviewedOnly, restrict] = useState(plan.edits.some((e) => e.writer));
  const hasReview = plan.edits.some((e) => e.writer);
  const [q, search] = useState("");
  const [key, pick] = useState("");
  const [strength, adjust] = useState(65);
  const matches = options.filter((o) =>
    (
      "#" +
      o.number +
      " " +
      o.label +
      " " +
      o.t.from.title +
      " " +
      (o.t.original ?? "")
    )
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  const selected = matches.find((o) => o.key === key) ?? matches[0];
  const impacts = [...r.impacts.values()];
  const all = impacts.filter(
    (i) =>
      i.fork &&
      i.status !== "Off route" &&
      !r.picked.some((p) => p.t.from === i.source),
  );
  const lists = [
    ...Object.keys(palette)
      .filter((k) => k !== "Decision")
      .map((k) => ({
        k,
        label: k,
        list: impacts.filter((i) => i.status === k),
      })),
    { k: "Decision", label: "Later choices", list: all },
  ];
  function remove(key: string) {
    update({ ...plan, picks: plan.picks.filter((p) => p.key !== key) });
  }
  const dormant = plan.picks.length - r.active.length;
  return (
    <div className="planBar">
      <div className="planInputs">
        <input
          type="search"
          aria-label="Find alternate decisions"
          placeholder="Search or #scene"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Alternate to add"
          value={selected?.key ?? ""}
          onChange={(e) => pick(e.target.value)}
        >
          {!selected && <option value="">No matching choices</option>}
          {matches.map((o) => (
            <option key={o.key} value={o.key}>
              #{o.number} · {o.label}
            </option>
          ))}
        </select>
        <label>
          Ripple {strength}%{" "}
          <input
            type="range"
            aria-label="Choice strength"
            min="1"
            max="100"
            value={strength}
            onChange={(e) => adjust(+e.target.value)}
          />
        </label>
        <button
          className="primary"
          disabled={!selected || !r.live.has(selected.t.from.id)}
          onClick={() => {
            update(selectOption(plan, options, selected, strength));
            visit(selected.t.from.id);
            search("");
            pick("");
          }}
        >
          {!selected
            ? "Add choice"
            : !r.live.has(selected.t.from.id)
              ? "Off route"
              : r.picked.some((o) => o.group === selected.group)
                ? "Replace choice"
                : "Add choice"}
        </button>
        {r.active.length > 0 && (
          <button className="whatIf" onClick={repair}>
            Resolve continuity
          </button>
        )}
        {r.active.length > 0 && (
          <button
            onClick={() => save(combined(s, r, hasReview && reviewedOnly))}
          >
            Save combined draft
          </button>
        )}
      </div>
      {hasReview && (
        <label className="saveScope">
          <input
            type="checkbox"
            checked={reviewedOnly}
            onChange={(e) => restrict(e.target.checked)}
          />
          Save only reviewed changes ·{" "}
          {reviewedOnly
            ? "Keep source text elsewhere on this route"
            : "Include automatic outlines too"}
        </label>
      )}
      {!!plan.picks.length ? (
        <>
          <div className="planChips">
            {plan.picks.map((p) => {
              const o = r.picked.find((v) => v.key === p.key);
              return (
                <div
                  key={p.key}
                  className={o && r.active.includes(o) ? "" : "parked"}
                >
                  <button
                    disabled={!o}
                    title={o?.label}
                    onClick={() => o && visit(o.t.from.id)}
                  >
                    {o ? "#" + o.number + " " + o.label : "Choice deleted"}
                  </button>
                  <input
                    title={"Ripple " + p.strength + "%"}
                    aria-label={"Ripple at scene " + o?.number}
                    type="number"
                    min="1"
                    max="100"
                    value={p.strength}
                    onChange={(e) =>
                      update({
                        ...plan,
                        picks: plan.picks.map((v) =>
                          v === p
                            ? {
                                ...v,
                                strength: Math.max(
                                  1,
                                  Math.min(100, +e.target.value),
                                ),
                              }
                            : v,
                        ),
                      })
                    }
                  />
                  %
                  <button
                    aria-label={"Remove " + (o?.label ?? "choice")}
                    onClick={() => remove(p.key)}
                  >
                    <X />
                  </button>
                </div>
              );
            })}
            <button onClick={() => update(emptyPlan())}>Clear plan</button>
          </div>
          <div className="planCounts">
            {lists.map(({ k, label, list }) =>
              list.length ? (
                <select
                  key={k}
                  aria-label={label + " scenes"}
                  style={{ color: palette[k as keyof typeof palette] }}
                  value=""
                  onChange={(e) => visit(e.target.value)}
                >
                  <option disabled value="">
                    {label} · {list.length}
                  </option>
                  {list.map((i) => (
                    <option key={i.source.id} value={i.source.id}>
                      #{i.number} · {i.source.title}
                    </option>
                  ))}
                </select>
              ) : null,
            )}
            <small>
              {dormant ? dormant + " inactive · " : ""}
              {impacts.filter((i) => i.change).length} revised · {r.live.size}{" "}
              kept on route
            </small>
          </div>
        </>
      ) : (
        <small>
          Build a preview with several choices. Adding a different route at the
          same fork replaces it. Your source text stays intact.
        </small>
      )}
    </div>
  );
}

export function ImpactDetail({
  impact: i,
  s,
  update,
  options,
  visit,
}: {
  impact: Impact;
  s: Story;
  update: (v: Simulation) => void;
  options: Option[];
  visit: (id: string) => void;
}) {
  const [editing, set] = useState(false);
  const [text, write] = useState(i.proposal || i.suggestion);
  const plan = s.simulation ?? emptyPlan();
  function resolve(action: "auto" | "keep" | "edit") {
    const edits = plan.edits.filter((v) => v.id !== i.source.id);
    if (action !== "auto")
      edits.push({
        id: i.source.id,
        context: i.context,
        text: action === "edit" ? text : undefined,
      });
    update({ ...plan, edits });
    set(false);
  }
  const choices = options.filter((o) => o.t.from === i.source);
  const off = i.status === "Off route";
  const chosen = choices.some((o) => plan.picks.some((p) => p.key === o.key));
  return (
    <div className="impactDetail">
      <b style={{ color: palette[i.status] }}>
        {i.status}
        {i.fork ? " · Decision" : ""}
      </b>
      {i.causes.map((v, k) => (
        <p key={k}>{v}</p>
      ))}
      {!off && (
        <>
          {i.status === "Check fit" && (
            <small>
              Possible conflict. Check this scene against the earlier choice.
            </small>
          )}
          <details>
            <summary>Source scene</summary>
            <p>{i.source.text || i.source.summary}</p>
          </details>
          {i.change && <p className="proposed">{i.proposal}</p>}
          {editing ? (
            <>
              <textarea
                aria-label="Combined scene text"
                value={text}
                onChange={(e) => write(e.target.value)}
                rows={4}
              />
              <button disabled={!text.trim()} onClick={() => resolve("edit")}>
                <Check />
                Use revision
              </button>
              <button onClick={() => set(false)}>Cancel</button>
            </>
          ) : (
            <div className="row wrap">
              <button
                onClick={() => {
                  write(i.proposal || i.suggestion);
                  set(true);
                }}
              >
                Edit revision
              </button>
              {!chosen && (
                <button onClick={() => resolve("keep")}>Keep source</button>
              )}
              {i.resolved && (
                <button onClick={() => resolve("auto")}>Automatic</button>
              )}
            </div>
          )}
          {choices
            .filter((o) => !plan.picks.some((p) => p.key === o.key))
            .map((o) => (
              <button
                key={o.key}
                onClick={() => {
                  update(selectOption(plan, options, o));
                  visit(i.source.id);
                }}
              >
                Choose · {o.label}
              </button>
            ))}
        </>
      )}
    </div>
  );
}
