import { SetupCoach } from "./SetupCoach";
import { labels, type Key } from "./setupWriter";
import { type Engine } from "./writing";
import { useLayoutEffect } from "react";
import { openSample, samples } from "./samples";
import { editions, fetchEdition } from "./edition";
import { games } from "./burnt/catalog";
import { GameCover } from "./burnt/GameCover";
import { openGame } from "./burnt/open";
import type { Campaign } from "./burnt/types";
import { useState, useRef, useEffect } from "react";
import {
  ArrowRight,
  Check,
  Shuffle,
  Sparkles,
  Plus,
  Minus,
  Play,
  Gamepad2,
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

const shelves = [
  ["All", library.length],
  ["Full texts", editions.size],
  ["Samples", samples.size],
  ["Chicago 4D", games.size],
] as const;

function GameDetails({ game }: { game: Campaign }) {
  const decisions = game.scenes.filter((beat) => beat.choices?.length).length;
  const endings = game.scenes.filter((beat) => beat.next === null).length;
  return (
    <>
      <p>{game.hook}</p>
      <div className="gameCounts">
        <span>{game.scenes.length} scenes</span>
        <span>{decisions} decisions</span>
        <span>{endings} endings</span>
      </div>
    </>
  );
}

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
      <span>{label}</span>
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
      <span>{label}</span>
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
      <span>{label}</span>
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
  hint,
  set,
}: {
  hint?: (k: Key) => React.ReactNode;
  o: Pick<Story, "format" | "target" | "mode">;
  set: (o: Partial<Options>) => void;
}) {
  return (
    <div className="cols specs">
      <div className="ideaField">
        <Choice
          label="Format"
          value={o.format}
          values={formats}
          set={(format) => set({ format, target: defaultTarget(format) })}
        />
        {hint?.("format")}
      </div>
      <div className="ideaField">
        <Choice
          label="Writing style"
          value={o.mode}
          values={modes}
          set={(mode) => set({ mode })}
        />
        {hint?.("mode")}
      </div>
      <div className="ideaField">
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
        {hint?.("target")}
      </div>
    </div>
  );
}
export function Create({
  mix,
  engine,
  templates,
  chicago = false,
  explore,
  hasCase,
  quick = false,
  create,
  preview,
  empty,
  upload,
}: {
  engine: Engine;
  mix: (ids: number[]) => void;
  templates: boolean;
  chicago?: boolean;
  explore: (fresh?: boolean) => void;
  hasCase: boolean;
  quick?: boolean;
  create: (s: Story) => void;
  preview: (s: Story, play?: boolean) => void;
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
  const [scope, view] = useState(chicago ? "Chicago 4D" : "All"),
    [busy, wait] = useState(false),
    [failure, fail] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const full =
    selected.length === 1 ? editions.get(selected[0].title) : undefined;
  const sample =
    selected.length === 1 ? samples.get(selected[0].title) : undefined;
  const game = selected.length === 1 ? games.get(selected[0].title) : undefined;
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
  const [writer, configure] = useState(engine);
  const [field, suggest] = useState<Key | null>(null);
  const previous = useRef<Key | null>(null);
  const scroll = useRef(0);
  const hint = (k: Key) => (
    <button
      type="button"
      className="suggestBtn"
      data-suggest={k}
      title={"Suggest " + labels[k]}
      aria-label={"Suggest " + labels[k]}
      onClick={(e) => {
        scroll.current = e.currentTarget.closest("dialog")?.scrollTop ?? 0;
        previous.current = k;
        suggest(k);
      }}
    >
      <Sparkles />
      {(k === "title" || k === "prompt") && <span>Suggest</span>}
    </button>
  );
  useLayoutEffect(() => {
    const box = document.querySelector("dialog");
    if (!box) return;
    if (field) {
      box.scrollTop = 0;
      box
        .querySelector<HTMLElement>("[data-setup-back]")
        ?.focus({ preventScroll: true });
    } else if (previous.current) {
      box.scrollTop = scroll.current;
      box
        .querySelector<HTMLElement>('[data-suggest="' + previous.current + '"]')
        ?.focus({ preventScroll: true });
      previous.current = null;
    }
  }, [field]);
  if (field)
    return (
      <SetupCoach
        field={field}
        manual={manual}
        engine={writer}
        change={configure}
        o={o}
        back={() => suggest(null)}
        apply={(patch) => {
          if (field === "cast" || (field === "prompt" && o.cast.trim()))
            edit(true);
          set(patch);
          suggest(null);
        }}
      />
    );
  return list ? (
    <>
      {scope === "Chicago 4D" ? (
        <section className="gameShelf">
          <svg viewBox="0 0 118 42" aria-hidden="true">
            <path stroke="#7fbacc" strokeWidth="4" d="M0 3H118M0 39H118" />
            {[17, 45, 73, 101].map((x) => (
              <path
                key={x}
                transform={`translate(${x} 21)`}
                fill="#f6957a"
                d="M0-11 2.5-4.3 9.5-5.5 5 0 9.5 5.5 2.5 4.3 0 11 -2.5 4.3 -9.5 5.5 -5 0 -9.5-5.5 -2.5-4.3Z"
              />
            ))}
          </svg>
          <small>Chicago 4D · Original alternate history</small>
          <h3>Burnt Records · The Fourth Bell</h3>
          <p>
            Explore the 1893 fair as Jo Bell. Meet the witnesses and follow
            three connected mysteries through time.
          </p>
          <div className="bellActions">
            <button className="primary" onClick={() => explore()}>
              {hasCase ? "Resume exploration" : "Explore Chicago 4D"}
            </button>
            {hasCase && (
              <button onClick={() => explore(true)}>New playthrough</button>
            )}
            <small>Or choose a standalone story below</small>
          </div>
        </section>
      ) : (
        <p>
          Open a full text, a short sample or an original Chicago 4D game.
          Select up to four titles to blend their outlines.
        </p>
      )}
      <div className="row">
        <input
          type="search"
          aria-label="Search templates"
          placeholder="Find a story…"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Template format"
          style={{ width: 115 }}
          value={type}
          onChange={(e) => filter(e.target.value)}
        >
          {["All", "Book", "Film", "TV", "Play", "Game"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="tags templateShelves">
        {shelves.map(([name, count]) => (
          <button
            key={name}
            className={scope === name ? "on" : ""}
            aria-pressed={scope === name}
            onClick={() => {
              view(name);
              if (name === "Chicago 4D") filter("All");
            }}
          >
            {name === "Chicago 4D" && <Gamepad2 />}
            {name} · {count}
          </button>
        ))}
        <div className="grow" />
        <button disabled={busy} onClick={() => mix(o.templates)}>
          <Shuffle /> Combine stories
          {!!selected.length && (
            <span className="selectionCount">· {selected.length} selected</span>
          )}
        </button>
      </div>
      {!(
        game &&
        scope === "Chicago 4D" &&
        !q &&
        (type === "All" || type === "Game")
      ) && choices}
      <div className={scope === "Chicago 4D" ? "library gameGrid" : "library"}>
        {library.map((t, i) => {
          const meta = editions.get(t.title),
            script = samples.get(t.title),
            campaign = games.get(t.title);
          if (
            (scope === "Full texts" && !meta) ||
            (scope === "Samples" && !script) ||
            (scope === "Chicago 4D" && !campaign) ||
            (type !== "All" && type !== t.medium) ||
            ![
              t.title,
              t.genre,
              meta?.title,
              meta?.author,
              ...(campaign
                ? [
                    "Chicago 4D",
                    campaign.hook,
                    campaign.setting,
                    ...Object.values(campaign.cast).map(([name]) => name),
                  ]
                : (script?.cast ?? t.roles)),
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
              aria-pressed={active}
              className={[campaign && "gameCard", active && "picked"]
                .filter(Boolean)
                .join(" ")}
              onClick={() => toggle(i)}
            >
              {campaign ? (
                <div className="gameCover" aria-hidden="true">
                  <GameCover art={campaign.art} />
                </div>
              ) : (
                <Art n={t.art} />
              )}
              <span
                className={"editionTag " + (meta || campaign ? "complete" : "")}
              >
                {campaign
                  ? "Playable story"
                  : !meta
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
                <small>{campaign ? t.genre : t.medium + " · " + t.genre}</small>
                <b>{t.title}</b>
                {campaign ? (
                  <GameDetails game={campaign} />
                ) : meta ? (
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
      <div className="noTemplates" role="status">
        <p>No titles match these filters.</p>
        <button
          onClick={() => {
            search("");
            filter("All");
          }}
        >
          Clear filters
        </button>
      </div>
      <div className="actions sticky">
        {sample && (
          <small className="sampleInfo">
            Original adaptation · {sample.scenes.length} scenes ·{" "}
            {sample.cast.length} cast
          </small>
        )}
        {game && (
          <small className="gameInfo">
            <b>{game.title.split(" · ").at(-1)}</b> ·{" "}
            {Object.keys(game.cast).length} cast
            <br />
            Playing or opening saves an editable copy.
          </small>
        )}
        {!selected.length && scope === "Chicago 4D" && (
          <small>
            Choose a title to play or edit. Select several to blend their
            stories.
          </small>
        )}
        {failure && (
          <p className="warn">
            Couldn’t verify the edition. Refresh and retry.
          </p>
        )}
        {!selected.length && scope !== "Chicago 4D" && (
          <button
            onClick={() => {
              set({ templates: [] });
              show(false);
            }}
          >
            Start without a template
          </button>
        )}
        {!!selected.length && (
          <button disabled={busy} onClick={() => show(false)}>
            {selected.length > 1
              ? "Blend " + selected.length + " stories"
              : "Remix outline"}
            <ArrowRight />
          </button>
        )}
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
        {game && (
          <>
            <button onClick={() => preview(openGame(game.title))}>
              Open in Flow <ArrowRight />
            </button>
            <button
              className="primary"
              onClick={() => preview(openGame(game.title), true)}
            >
              <Play /> Play now
            </button>
          </>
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
        {hint("templates")}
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
      {game && (
        <p>
          Remixing builds a fresh outline from the premise.{" "}
          <button onClick={() => preview(openGame(game.title))}>
            Open the playable story
          </button>
        </p>
      )}
      {selected.length > 0 && (
        <>
          <p>{selected.map((t) => t.roles.join(", ")).join(" · ")}</p>
          <div className="tags">
            {hint("keep")}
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
      <div className="ideaField">
        <Field
          label="Title"
          placeholder={
            selected.map((t) => t.title).join(" × ") || "Name your story"
          }
          value={o.title}
          set={(title) => set({ title })}
        />
        {hint("title")}
      </div>
      <div className="ideaField">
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
        {hint("prompt")}
      </div>
      {!simple && (
        <>
          <div className="cols">
            <div className="ideaField">
              <Field
                label="Theme"
                value={o.theme}
                placeholder="What does freedom cost?"
                set={(theme) => set({ theme })}
              />
              {hint("theme")}
            </div>
            <div className="ideaField">
              <Field
                label="Overall goal"
                value={o.goal}
                set={(goal) => set({ goal })}
                placeholder={selected[0]?.goal || "Rescue the queen"}
              />
              {hint("goal")}
            </div>
          </div>
          <div className="cols">
            <div className="ideaField">
              <Field
                label="Setting"
                value={o.place}
                placeholder={selected[0]?.place || "A city under siege"}
                set={(place) => set({ place })}
              />
              {hint("place")}
            </div>
            <div className="ideaField">
              <Field
                label="Key object"
                value={o.prop}
                placeholder={selected[0]?.prop || "A stolen map"}
                set={(prop) => set({ prop })}
              />
              {hint("prop")}
            </div>
          </div>
        </>
      )}
      <div className="ideaField">
        <Field
          label="Characters found · edit names separated by commas"
          value={o.cast}
          set={(cast) => {
            edit(true);
            set({ cast });
          }}
          placeholder="Names are suggested as you type"
        />
        {hint("cast")}
      </div>
      {!simple && (
        <div className="row wrap">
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
          {hint("extra")}
        </div>
      )}
      <Specs o={o} set={set} hint={hint} />
      {!simple && (
        <>
          <div className="cols">
            <div className="ideaField">
              <Choice
                label="Structure"
                value={o.structure}
                values={Object.keys(structures)}
                set={(v) => set({ structure: v as Options["structure"] })}
              />
              {hint("structure")}
            </div>
            <div className="ideaField">
              <Num
                label="Chapters / episodes"
                value={o.chapters}
                max={100}
                set={(chapters) => set({ chapters })}
              />
              {hint("chapters")}
            </div>
          </div>
          <div className="cols">
            {(["depth", "plot"] as const).map((k) => (
              <div key={k} className="ideaField">
                <label>
                  <span>
                    {k === "depth" ? "Character depth" : "Plot twists"} ·{" "}
                    {["Minimal", "Light", "Rich", "Intense"][o[k]]}
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="3"
                    value={o[k]}
                    onChange={(e) => set({ [k]: +e.target.value })}
                  />
                </label>
                {hint(k)}
              </div>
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
