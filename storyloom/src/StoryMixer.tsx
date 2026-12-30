import { useState } from "react";
import { Plus, Shuffle, X } from "lucide-react";
import { Choice, Field, Num, Specs } from "./Create";
import { library, structures } from "./library";
import { duration, isBook, type Story } from "./model";
import {
  mixStories,
  mixDefaults,
  savedSeed,
  templateSeed,
  schedule,
  tones,
  patterns,
  endings,
  type Ingredient,
  type MixOptions,
} from "./mixer";

export function Mixer({
  stories,
  initial,
  create,
}: {
  stories: Story[];
  initial: number[];
  create: (s: Story) => void;
}) {
  const [sources, set] = useState<Ingredient[]>(() =>
    initial.map(templateSeed),
  );
  const [o, update] = useState(mixDefaults);
  const [q, search] = useState("");
  const [scope, show] = useState(
    stories.length && !initial.length ? "My stories" : "Templates",
  );
  const [example, preview] = useState<Story>();
  const patch = (values: Partial<MixOptions>) => {
    update((v) => ({ ...v, ...values }));
    preview(undefined);
  };
  function replace(values: Ingredient[]) {
    set(values);
    preview(undefined);
  }
  function edit(v: Ingredient, p: Partial<Ingredient>) {
    replace(sources.map((z) => (z === v ? { ...z, ...p } : z)));
  }
  const candidates =
    scope === "Templates"
      ? library.map((t, i) => ({
          id: "template-" + i,
          title: t.title,
          note: t.genre,
          get: () => templateSeed(i),
        }))
      : stories.map((s) => ({
          id: s.id,
          title: s.title,
          note:
            (s.version || s.format) +
            " · " +
            s.scenes.filter((v) => !v.alternative).length +
            " scenes",
          get: () => savedSeed(s),
        }));
  const available = candidates.filter(
    (c) =>
      !sources.some((v) => v.id === c.id) &&
      (c.title + " " + c.note).toLowerCase().includes(q.toLowerCase()),
  );
  const ready =
    sources.length >= 2 &&
    o.target > 0 &&
    Number.isInteger(o.chapters) &&
    o.chapters > 0 &&
    sources.every((v) =>
      [v.place, v.goal, v.prop, v.choice, v.twist].every((k) => k.trim()),
    );
  const order = sources.length >= 2 && o.chapters ? schedule(sources, o) : [];
  return (
    <>
      <p>
        Choose two to four stories. Adjust what each contributes to a new
        offline draft. Saved projects supply their cast, goals, settings and a
        story turn. Templates use their plot summaries.
      </p>
      <div className="tags">
        {["My stories", "Templates"].map((v) => (
          <button
            key={v}
            className={scope === v ? "on" : ""}
            onClick={() => {
              show(v);
              search("");
            }}
          >
            {v}
          </button>
        ))}
      </div>
      {sources.length < 4 && (
        <>
          <input
            type="search"
            aria-label="Search mixer sources"
            placeholder="Find a story to combine…"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          <div className="mixList">
            {available.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  replace([...sources, c.get()]);
                  search("");
                }}
              >
                <Plus />
                <div>
                  {c.title}
                  <small>{c.note}</small>
                </div>
              </button>
            ))}
            {!available.length && (
              <small>No matches. Try the other library.</small>
            )}
          </div>
        </>
      )}
      {sources.map((v, i) => (
        <section key={v.id} className="mixSource">
          <div className="row">
            <b>{v.title}</b>
            <div className="grow" />
            <small>{order.filter((x) => x === i).length} scenes</small>
            <button
              aria-label={"Remove " + v.title}
              onClick={() => replace(sources.filter((x) => x !== v))}
            >
              <X />
            </button>
          </div>
          <label>
            Influence · {v.weight}
            <input
              type="range"
              min={1}
              max={5}
              value={v.weight}
              onChange={(e) => edit(v, { weight: +e.target.value })}
            />
          </label>
          <details>
            <summary>Edit contribution · {v.goal}</summary>
            <div className="cols">
              <Field
                label="Characters"
                value={v.roles.join(",")}
                set={(n) => edit(v, { roles: n.split(",") })}
              />
              {(
                [
                  ["goal", "Goal"],
                  ["place", "Setting"],
                  ["prop", "Object"],
                  ["twist", "Revelation"],
                  ["choice", "Decision"],
                ] as const
              ).map(([k, label]) => (
                <Field
                  key={k}
                  label={label}
                  value={v[k]}
                  set={(n) => edit(v, { [k]: n })}
                />
              ))}
            </div>
          </details>
        </section>
      ))}
      {sources.length >= 2 && (
        <>
          <div className="mixTracks" aria-label="Scene allocation">
            {order.slice(0, 60).map((v, i) => (
              <i
                title={"Scene " + (i + 1) + " · " + sources[v].title}
                key={i}
                style={{
                  background: ["#a280ff", "#36d6cc", "#ffa760", "#ff769b"][v],
                }}
              />
            ))}
          </div>
          <div className="tags">
            {["Reimagine cast", "Keep original names"].map((v, i) => (
              <button
                key={v}
                className={o.keep === !!i ? "on" : ""}
                onClick={() => patch({ keep: !!i })}
              >
                {v}
              </button>
            ))}
          </div>
          <Field
            label="Title"
            value={o.title}
            placeholder={sources.map((v) => v.title).join(" × ")}
            set={(title) => patch({ title })}
          />
          <Field
            area
            label="Premise"
            value={o.prompt}
            placeholder="What makes these people cross paths?"
            set={(prompt) => patch({ prompt })}
          />
          <div className="cols">
            <Field
              label="Shared goal"
              value={o.goal}
              placeholder="get everyone home before the border closes"
              set={(goal) => patch({ goal })}
            />
            <Field
              label="Theme"
              value={o.theme}
              placeholder="What does loyalty cost?"
              set={(theme) => patch({ theme })}
            />
            <Field
              label="Meeting place"
              value={o.place}
              placeholder={sources[0].place}
              set={(place) => patch({ place })}
            />
            <Field
              label="Shared object"
              value={o.prop}
              placeholder={sources[0].prop}
              set={(prop) => patch({ prop })}
            />
          </div>
          <Specs o={o} set={patch} />
          <div className="cols">
            <Choice
              label="How plots meet"
              values={patterns}
              value={o.pattern}
              set={(pattern) => patch({ pattern })}
            />
            <Choice
              label="Tone"
              values={Object.keys(tones)}
              value={o.tone}
              set={(tone) => patch({ tone: tone as MixOptions["tone"] })}
            />
            <Choice
              label="Structure"
              values={Object.keys(structures)}
              value={o.structure}
              set={(structure) =>
                patch({ structure: structure as MixOptions["structure"] })
              }
            />
            <Choice
              label="Ending"
              values={endings}
              value={o.ending}
              set={(ending) => patch({ ending })}
            />
            <Num
              label="Chapters / episodes"
              value={o.chapters}
              max={100}
              set={(chapters) => patch({ chapters })}
            />
            <label>
              Plot twists
              <input
                type="range"
                min={0}
                max={3}
                value={o.plot}
                onChange={(e) => patch({ plot: +e.target.value })}
              />
            </label>
          </div>
          {example && (
            <div className="mixPreview">
              {example.scenes.map((c, i) => (
                <details key={c.id} open={!i}>
                  <summary>
                    {i + 1} · {c.title}
                  </summary>
                  <p>{c.text || c.summary}</p>
                </details>
              ))}
            </div>
          )}
          {!ready && (
            <p>
              Fill in each contribution and choose a positive length and whole
              chapter count.
            </p>
          )}
        </>
      )}
      <div className="actions sticky">
        <small>
          {sources.length < 2
            ? sources.length + " / 2 stories required"
            : order.length +
              " scenes · " +
              duration(o.target, isBook(o)) +
              " planned"}
        </small>
        <button
          disabled={!ready}
          onClick={() => preview(mixStories(sources, o))}
        >
          Preview mix
        </button>
        <button
          disabled={!ready}
          className="primary"
          onClick={() => create(example ?? mixStories(sources, o))}
        >
          <Shuffle />
          Create combined story
        </button>
      </div>
    </>
  );
}
