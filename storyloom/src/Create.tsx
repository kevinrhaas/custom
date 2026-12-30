import { openSample, samples } from "./samples";
import { editions, fetchEdition } from "./edition";
import { useState, useRef, useEffect } from "react";
import {
  ArrowRight,
  Check,
  Shuffle,
  Sparkles,
  Plus,
  Minus,
} from "lucide-react";
import { library, structures } from "./library";
import {
  settings,
  generate,
  parseCast,
  formats,
  modes,
  defaultTarget,
  isBook,
  duration,
  type Story,
  type Options,
} from "./model";
import { Art } from "./SceneArt";
export function Field({
  label,
  value,
  set,
  area = false,
  placeholder = "",
  rows = 3,
}: {
  label: string;
  value: string;
  set: (s: string) => void;
  area?: boolean;
  placeholder?: string;
  rows?: number;
}) {
  const props = {
    value,
    placeholder,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(e.target.value),
  };
  return (
    <label>
      {label}
      {area ? <textarea rows={rows} {...props} /> : <input {...props} />}
    </label>
  );
}
export function Choice({
  label,
  value,
  set,
  values,
}: {
  label: string;
  value: string;
  set: (s: string) => void;
  values: string[];
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
export function Num({
  label,
  value,
  set,
  max = 1e7,
}: {
  label: string;
  value: number;
  set: (n: number) => void;
  max?: number;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        min={0}
        max={max}
        step="any"
        value={value || ""}
        placeholder="0"
        onChange={(e) =>
          set(Math.min(max, Math.max(0, Number(e.target.value))))
        }
      />
    </label>
  );
}
export function Specs({
  o,
  set,
}: {
  o: Pick<Story, "format" | "target" | "mode">;
  set: (o: Partial<Options>) => void;
}) {
  return (
    <div className="cols specs">
      <Choice
        label="Format"
        value={o.format}
        values={formats}
        set={(format) => set({ format, target: defaultTarget(format) })}
      />
      <Choice
        label="Writing style"
        value={o.mode}
        values={modes}
        set={(mode) => set({ mode })}
      />
      <Num
        label={
          isBook(o)
            ? "Target words"
            : o.format === "Game"
              ? "Play time in hours"
              : "Target minutes"
        }
        value={o.format === "Game" ? o.target / 60 : o.target}
        set={(n) => set({ target: o.format === "Game" ? n * 60 : n })}
      />
    </div>
  );
}
export function Create({
  mix,
  templates,
  quick = false,
  create,
  preview,
  empty,
  upload,
}: {
  mix: (ids: number[]) => void;
  templates: boolean;
  quick?: boolean;
  create: (s: Story) => void;
  preview: (s: Story) => void;
  empty: () => void;
  upload: () => void;
}) {
  const [simple, simplify] = useState(quick);
  const [o, update] = useState(settings),
    [list, show] = useState(templates),
    [q, search] = useState(""),
    [type, filter] = useState("All"),
    [manual, edit] = useState(false);
  const set = (patch: Partial<Options>) => update((v) => ({ ...v, ...patch }));
  const selected = o.templates.map((i) => library[i]);
  const [scope, view] = useState("All"),
    [busy, wait] = useState(false),
    [failure, fail] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const full =
    selected.length === 1 ? editions.get(selected[0].title) : undefined;
  const sample =
    selected.length === 1 ? samples.get(selected[0].title) : undefined;
  async function read(inFlow = false) {
    const request = new AbortController();
    controller.current = request;
    wait(true);
    fail(false);
    try {
      const story = await fetchEdition(selected[0].title, request.signal);
      if (!request.signal.aborted) (inFlow ? preview : create)(story);
    } catch {
      if (!request.signal.aborted) {
        fail(true);
        wait(false);
      }
    }
  }
  const toggle = (i: number) =>
    set({
      templates: o.templates.includes(i)
        ? o.templates.filter((x) => x !== i)
        : [...o.templates, i],
    });
  const n =
    Math.max(1, Math.floor(o.chapters)) * structures[o.structure].length;
  const choices = (
    <div className="tags">
      {selected.map((t) => (
        <button
          className="on"
          key={t.title}
          onClick={() => toggle(library.indexOf(t))}
        >
          {t.title} ×
        </button>
      ))}
    </div>
  );
  return list ? (
    <>
      <p>
        Open an editable full text or a short sample with original dialogue and
        alternate endings. Select up to four titles to blend their outlines.
      </p>
      <div className="row">
        <input
          placeholder={
            "Search " + library.length + " stories, authors, genres…"
          }
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select
          style={{ width: 115 }}
          value={type}
          onChange={(e) => filter(e.target.value)}
        >
          {["All", "Book", "Film", "TV", "Play", "Game"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="tags">
        {["All", "Full texts", "Samples"].map((name, i) => (
          <button
            key={name}
            className={scope === name ? "on" : ""}
            onClick={() => view(name)}
          >
            {name} ·{" "}
            {[library.length, editions.size, library.length - editions.size][i]}
          </button>
        ))}
      </div>
      <button disabled={busy} onClick={() => mix(o.templates)}>
        <Shuffle /> Combine stories
        {selected.length ? " · " + selected.length + " selected" : ""}
      </button>
      {choices}
      <div className="library">
        {library.map((t, i) => {
          const meta = editions.get(t.title),
            script = samples.get(t.title);
          if (
            (scope === "Full texts" && !meta) ||
            (scope === "Samples" && meta) ||
            (type !== "All" && type !== t.medium) ||
            ![
              t.title,
              t.genre,
              meta?.title,
              meta?.author,
              ...(script?.cast ?? t.roles),
            ]
              .join(" ")
              .toLowerCase()
              .includes(q.toLowerCase())
          )
            return null;
          const active = o.templates.includes(i);
          return (
            <button
              key={i}
              disabled={busy || (!active && selected.length >= 4)}
              className={active ? "picked" : ""}
              onClick={() => toggle(i)}
            >
              <Art n={t.art} />
              <span className={"editionTag " + (meta ? "complete" : "")}>
                {!meta
                  ? "Sample"
                  : t.medium === "Film"
                    ? "Full screenplay"
                    : t.medium === "TV"
                      ? "Full dialogue"
                      : t.medium === "Game"
                        ? "Full game script"
                        : t.medium === "Play"
                          ? "Full play"
                          : "Full story"}
              </span>
              {active && <Check />}
              <section>
                <small>
                  {t.medium} · {t.genre}
                </small>
                <b>{t.title}</b>
                {meta ? (
                  <p>
                    {meta.title !== t.title && t.medium !== "TV"
                      ? meta.title
                      : meta.author}
                    <br />
                    {meta.cards} cards · {meta.characters} cast
                    <br />
                    {meta.anecdotes > 0 && (
                      <>{meta.anecdotes} anecdote cards · </>
                    )}
                    {meta.decisions} what-ifs
                  </p>
                ) : (
                  <p>
                    {script?.scenes.length} scenes · {script?.cast.length} cast
                    · {script?.scenes.filter((v) => v.choices).length} forks
                    <br />
                    {script?.theme}
                  </p>
                )}
              </section>
            </button>
          );
        })}
      </div>
      <div className="actions sticky">
        {sample && (
          <small className="sampleInfo">
            Original adaptation · {sample.scenes.length} scenes ·{" "}
            {sample.cast.length} cast
          </small>
        )}
        {failure && (
          <p className="warn">
            Couldn’t verify the edition. Refresh and retry.
          </p>
        )}
        {!selected.length && (
          <button
            onClick={() => {
              set({ templates: [] });
              show(false);
            }}
          >
            Start without a template
          </button>
        )}
        <button
          disabled={busy || !selected.length}
          className={full || sample || selected.length > 1 ? "" : "primary"}
          onClick={() => show(false)}
        >
          {selected.length > 1
            ? "Blend " + selected.length + " stories"
            : selected.length
              ? "Remix outline"
              : "Use sample"}
          <ArrowRight />
        </button>
        {selected.length > 1 && (
          <button className="primary" onClick={() => mix(o.templates)}>
            Open story mixer
          </button>
        )}
        {sample && (
          <button
            className="primary"
            onClick={() => preview(openSample(selected[0].title))}
          >
            Open sample <ArrowRight />
          </button>
        )}
        {full && (
          <>
            <button disabled={busy} onClick={() => read(false)}>
              {busy ? "Opening…" : "Open full text"}
            </button>
            <button
              disabled={busy}
              className="primary"
              onClick={() => read(true)}
            >
              Open in Flow <ArrowRight />
            </button>
          </>
        )}
      </div>
    </>
  ) : (
    <>
      <div className="row wrap">
        <button onClick={() => show(true)}>
          <Shuffle />{" "}
          {selected.length
            ? "Change templates"
            : "Explore " + library.length + " templates"}
        </button>
        <div className="grow" />
        <button onClick={upload}>Import</button>
        <button onClick={empty}>Blank canvas</button>
      </div>
      <div className="tagSwitch" role="group" aria-label="Story setup">
        <button aria-pressed={simple} onClick={() => simplify(true)}>
          Quick start
        </button>
        <button aria-pressed={!simple} onClick={() => simplify(false)}>
          All controls
        </button>
      </div>
      {simple && (
        <p>
          Who wants what, and what stands in their way? Start with a sentence.
          You can change the outline later.
        </p>
      )}
      {choices}
      {sample && (
        <p>
          Remixing builds a fresh outline from the premise.{" "}
          <button onClick={() => preview(openSample(selected[0].title))}>
            Open the written sample instead
          </button>
        </p>
      )}
      {selected.length > 0 && (
        <>
          <p>{selected.map((t) => t.roles.join(", ")).join(" · ")}</p>
          <div className="tags">
            {["Reimagine cast", "Keep original names"].map((label, i) => (
              <button
                key={label}
                className={o.keep === !!i ? "on" : ""}
                onClick={() => set({ keep: !!i })}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}
      <Field
        label="Title"
        placeholder={
          selected.map((t) => t.title).join(" × ") || "Name your story"
        }
        value={o.title}
        set={(title) => set({ title })}
      />
      <Field
        label="What happens?"
        placeholder="Mara and Ben must guide an exiled queen through a blockade before the last star goes dark…"
        value={o.prompt}
        set={(prompt) =>
          set({
            prompt,
            ...(!manual ? { cast: parseCast(prompt).join(", ") } : {}),
          })
        }
        area
      />
      {!simple && (
        <>
          <div className="cols">
            <Field
              label="Theme"
              value={o.theme}
              placeholder="What does freedom cost?"
              set={(theme) => set({ theme })}
            />
            <Field
              label="Overall goal"
              value={o.goal}
              set={(goal) => set({ goal })}
              placeholder={selected[0]?.goal || "Rescue the queen"}
            />
          </div>
          <div className="cols">
            <Field
              label="Setting"
              value={o.place}
              placeholder={selected[0]?.place || "A city under siege"}
              set={(place) => set({ place })}
            />
            <Field
              label="Key object"
              value={o.prop}
              placeholder={selected[0]?.prop || "A stolen map"}
              set={(prop) => set({ prop })}
            />
          </div>
        </>
      )}
      <Field
        label="Characters found · edit names separated by commas"
        value={o.cast}
        set={(cast) => {
          edit(true);
          set({ cast });
        }}
        placeholder="Names are suggested as you type"
      />
      {!simple && (
        <div className="row">
          <button onClick={() => set({ extra: o.extra + 10 })}>
            <Plus />
            10 more characters
          </button>
          {o.extra > 0 && (
            <button onClick={() => set({ extra: o.extra - 10 })}>
              <Minus />
              10
            </button>
          )}
          <small>{o.extra} extra</small>
        </div>
      )}
      <Specs o={o} set={set} />
      {!simple && (
        <>
          <div className="cols">
            <Choice
              label="Structure"
              value={o.structure}
              values={Object.keys(structures)}
              set={(v) => set({ structure: v as Options["structure"] })}
            />
            <Num
              label="Chapters / episodes"
              value={o.chapters}
              max={100}
              set={(chapters) => set({ chapters })}
            />
          </div>
          <div className="cols">
            {(["depth", "plot"] as const).map((k) => (
              <label key={k}>
                {k === "depth" ? "Character depth" : "Plot twists"} ·{" "}
                {["Minimal", "Light", "Rich", "Intense"][o[k]]}
                <input
                  type="range"
                  min="0"
                  max="3"
                  value={o[k]}
                  onChange={(e) => set({ [k]: +e.target.value })}
                />
              </label>
            ))}
          </div>
        </>
      )}
      <div className="actions sticky">
        <small>
          {n} scenes · {duration(o.target, isBook(o))} planned
        </small>
        <button
          className="primary"
          disabled={!o.target || !Number.isInteger(o.chapters) || !o.chapters}
          onClick={() => create(generate(o))}
        >
          <Sparkles />
          Create story
        </button>
      </div>
    </>
  );
}
