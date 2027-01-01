import { useState, useLayoutEffect, useRef, useCallback } from "react";
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  Download,
  Footprints,
  GitBranch,
  Map as MapIcon,
  MapPin,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Signpost,
  Volume2,
  VolumeX,
} from "lucide-react";
import { zipSync, strToU8 } from "fflate";
import { download } from "../files";
import { type Story, type Scene } from "../model";
import { Atlas } from "./Atlas";
import { World } from "./World";
import { Overture } from "./Overture";
import { Memory } from "./Memory";
import { useReel } from "./voice";
import {
  casePath,
  caseState,
  discoveredScript,
  contact,
  fairStart,
  locations,
  nearby,
  remember,
  scenesFor,
  suggestLead,
  type Investigation,
} from "./case";
import { contacts, records, leads, arcs, type Contact } from "./link";
import { locals, memories } from "./locals";
import { cityRoutes, stops, trekURL } from "./chicago";
import "./explore.css";

type Page =
  | "landing"
  | "near"
  | "ask"
  | "scene"
  | "result"
  | "book"
  | "reel"
  | "intro"
  | "final"
  | "ending";
type Props = {
  s: Story;
  save: (data: Investigation) => void;
  close: () => void;
};
function Lines({ c }: { c?: Scene }) {
  if (!c) return <p>This scene has been removed from your draft.</p>;
  return (
    <div className="bellLines">
      {c.text.split(/\n\n+/).map((p, i) => {
        const [cue, ...rest] = p.split("\n");
        return rest.length && cue === cue.toUpperCase() ? (
          <p className="bellDialogue" key={i}>
            <b>{cue}</b>
            {rest.join("\n")}
          </p>
        ) : (
          <p key={i}>{p}</p>
        );
      })}
    </div>
  );
}

function exportCities(s: Story, visits: Scene[]) {
  const files = cityRoutes(s, visits);
  const bytes = zipSync(
    Object.fromEntries(
      files.map((f) => [f.filename, strToU8(JSON.stringify(f.route, null, 2))]),
    ),
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], { type: "application/zip" }),
  );
  a.download = "Fourth Bell - Chicago 4D routes.zip";
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export function Explore({ s, save, close }: Props) {
  const data = s.investigation!;
  const state = caseState(data);
  const scenes = scenesFor(s);
  const [page, show] = useState<Page>("landing");
  const [live, walk] = useState(false);
  const [launch, aim] = useState(contact(data.spot) ?? fairStart);
  const [here, look] = useState(launch);
  const [distance, setDistance] = useState<number>();
  const [question, ask] = useState<number>();
  const [reel, project] = useState(0);
  const [sound, enable] = useState(true);
  const [resume, backTo] = useState<Page>("near");
  const [reset, confirmReset] = useState(false);
  const [focus, select] = useState(launch);
  const [track, follow] = useState<number>();
  const [walkId, recenter] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const voice = useReel();
  const at = page === "near" ? here : focus;
  const { year } = launch;
  const local = locals[at.id];
  const personal = memories.findIndex((m) => m.key === at.id);
  const questions = [...local.questions];
  if (personal >= 0 && state.reels[personal] && data.heard.includes(personal)) {
    const { ask, answer } = memories[personal];
    questions.push([ask, answer]);
  }
  function reply(i: number) {
    ask(i);
    if (i === 2 && !data.replies?.includes(personal))
      save({ ...data, replies: [...(data.replies ?? []), personal] });
  }
  const scene = scenes.get(at.id);
  const contactName = (c: Contact) => {
    const who = locals[c.id].who;
    const index = c.cast.indexOf(who);
    const original = s.items.find(
      (p) => p.kind === "Characters" && p.id === scenes.get(c.id)?.refs[index],
    );
    return original?.name || locals[c.id].trade;
  };
  const current = state.visits.get(at.id);
  const branch = current?.pick ? scenes.get(current.pick) : undefined;
  const people = contacts.filter((c) => c.year === year);
  const inRange = !live || (distance !== undefined && distance <= 48);
  const options = suggestLead(at, data);
  const openReels = state.reels.flatMap((available, i) =>
    available && !data.heard.includes(i) ? [i] : [],
  );
  const waiting = openReels.length;
  const goal =
    track === undefined
      ? state.next
      : (contacts.find((c) => c.lane === track && !state.visits.has(c.id)) ??
        state.next);
  const caseLinks = state.links.filter(
    ([source, dest]) => source === current?.pick || dest === at.id,
  );
  const stopName = (c: Contact) => stops[c.year][c.anchor];
  const end = state.finale.some(Boolean);
  const stop = voice.stop;
  useLayoutEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
  }, [page, at.id, reel, question, year]);
  const locate = useCallback(
    (e: number, n: number) => {
      const [near] = nearby(year, e, n);
      look(near.c);
      setDistance(near.distance);
    },
    [year],
  );

  function move(c: Contact, guided = data.guided) {
    stop();
    ask(undefined);
    confirmReset(false);
    if (
      live &&
      launch.id === c.id &&
      distance !== undefined &&
      (distance > 1 || here.id !== c.id)
    )
      recenter((v) => v + 1);
    if (c.id !== launch.id || here.id !== c.id) setDistance(undefined);
    aim(c);
    look(c);
    select(c);
    show("near");
    if (data.spot !== c.id || guided !== data.guided)
      save({ ...data, spot: c.id, guided });
  }
  function review(i: number, from: Page) {
    project(i);
    backTo(from);
    show("reel");
    if (sound) voice.start(i);
    if (!data.heard.includes(i)) save({ ...data, heard: [...data.heard, i] });
  }
  function start(world: boolean, guided: boolean) {
    walk(world);
    show("near");
    const first = !data.heard.includes(0);
    if (first) {
      project(0);
      show("reel");
      backTo("near");
      if (sound) voice.start(0);
    }
    save({ ...data, guided, heard: first ? [...data.heard, 0] : data.heard });
  }
  function startTalk() {
    select(here);
    ask(undefined);
    show("ask");
  }
  function complete(pick?: string) {
    const d = remember(
      { ...data, spot: at.id },
      { key: at.id, pick, question },
    );
    save(d);
    select(at);
    show("result");
  }
  function book() {
    stop();
    show("book");
    confirmReset(false);
  }
  function visit(c: Contact) {
    if (!state.visits.has(c.id)) return move(c);
    ask(undefined);
    select(c);
    show("result");
  }
  function navigation(c: Contact, label: string) {
    return (
      <button className="bellNav" onClick={() => move(c)}>
        <MapPin />
        <span>
          <b>{label}</b>
          <small>
            {c.year.slice(0, 4)} · {stopName(c)}
          </small>
        </span>
        <ChevronRight />
      </button>
    );
  }
  function unlocked() {
    return (
      <>
        {waiting > 0 && (
          <button
            className="bellNew"
            onClick={() => review(openReels[0], page)}
          >
            <AudioLines />
            New memory · {records[openReels[0]][0]}
          </button>
        )}
        {end && (
          <button
            className="bellNew"
            onClick={() => show(state.ending ? "ending" : "final")}
          >
            <Radio />
            {state.ending ? "Review ending" : "Answer the fourth bell"}
          </button>
        )}
      </>
    );
  }
  const recorded = state.visits.size;
  // Captions always match the recorded performance, including in edited drafts.
  const transcript = (i: number) => records[i][1];
  const route =
    page === "book"
      ? casePath(s, data).filter((c) => c.encounter && contact(c.encounter))
      : [];
  const native = recorded ? trekURL(s, route) : null;
  const film = page === "ending" ? 4 : page === "reel" ? reel : undefined;
  const projecting =
    film !== undefined && (!live || voice.playing !== undefined);
  if (page === "landing")
    return (
      <div className="bellSplash">
        <Overture />
        <div className="bellTrailer">
          <span className="bellEyebrow">Chicago 4D　✦　Burnt Records</span>
          <h1>The Fourth Bell</h1>
          <p>
            Chicago, 1893. You’re <b>Jo Bell</b>, a night operator at the
            World’s Fair. A line that’s been dead for eleven years just rang.
          </p>
          <p className="bellSub">
            {recorded
              ? recorded + " encounters saved · " + stopName(launch)
              : "Three interwoven mysteries · Seven maps · Historical fiction"}
          </p>
          <div className="bellActions">
            <button className="bellGold" onClick={() => start(true, false)}>
              <Footprints />
              {data.heard.length ? "Resume free roam" : "Enter the fair"}
            </button>
            <button onClick={() => start(false, true)}>
              <Signpost />
              Guided trek
            </button>
            <button onClick={() => start(false, false)}>
              <MapIcon />
              Map only
            </button>
          </div>
          <div className="bellActions bellMeta">
            <button aria-pressed={sound} onClick={() => enable(!sound)}>
              {sound ? <Volume2 /> : <VolumeX />}Narration{" "}
              {sound ? "on" : "off"}
            </button>
            {data.heard.length > 0 && (
              <button onClick={book}>
                <BookOpen />
                Casebook
              </button>
            )}
            <button onClick={close}>
              <GitBranch />
              Open in Flow
            </button>
          </div>
        </div>
      </div>
    );

  return (
    <section className="bellGame">
      <div className="bellBar">
        <div className="bellModes">
          <button
            aria-pressed={!data.guided}
            onClick={() => {
              follow(undefined);
              save({ ...data, guided: false });
            }}
          >
            <Compass />
            Free roam
          </button>
          <button
            aria-pressed={!!data.guided}
            onClick={() => {
              follow(undefined);
              save({ ...data, guided: true });
            }}
          >
            <Signpost />
            Trek
          </button>
        </div>
        <select
          aria-label="Travel in time"
          value={year}
          onChange={(e) => {
            const targets = contacts.filter((c) => c.year === e.target.value);
            move(targets.find((c) => !state.visits.has(c.id)) ?? targets[0]);
          }}
        >
          {locations.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <div className="grow" />
        <button
          onClick={() => {
            if (sound) stop();
            enable(!sound);
          }}
          aria-label="Narration"
          title="Narration"
          aria-pressed={sound}
        >
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
        <button
          className="bellBookBtn"
          aria-pressed={page === "book"}
          onClick={() => (page === "book" ? show("near") : book())}
        >
          <BookOpen />
          Casebook {waiting > 0 && <b>{waiting}</b>}
        </button>
      </div>
      <div className="bellBody" data-page={page}>
        <div className="bellLeft">
          <div className="bellCanvas">
            <div className="bellWorld" inert={projecting}>
              {live ? (
                <World
                  jump={walkId}
                  year={year}
                  anchor={launch.anchor}
                  onPosition={locate}
                  onClose={() => {
                    walk(false);
                    setDistance(undefined);
                    look(launch);
                  }}
                />
              ) : (
                <Atlas
                  year={year}
                  locations={people.map((c) => c.anchor)}
                  current={here.anchor}
                  done={people
                    .filter((c) => state.visits.has(c.id))
                    .map((c) => c.anchor)}
                  onSelect={(key) =>
                    move(people.find((c) => c.anchor === key)!)
                  }
                />
              )}
            </div>
            {projecting && (
              <div className="bellStill" aria-hidden="true" key={film}>
                <Memory reel={film} />
                <div className="bellCaption">
                  <span>{memories[film].place}</span>
                  {voice.line && <div key={voice.line}>{voice.line}</div>}
                </div>
              </div>
            )}
          </div>
          <div className="bellStops">
            {!live && (
              <button
                className="bellGold"
                onClick={() => {
                  walk(true);
                  setDistance(undefined);
                }}
              >
                <Footprints />
                Walk in 3D
              </button>
            )}
            {people.map((c) => (
              <button
                key={c.id}
                aria-pressed={c.id === here.id}
                onClick={() => move(c)}
              >
                {state.visits.has(c.id) ? <Check /> : <MapPin />}
                {stopName(c)}
              </button>
            ))}
          </div>
        </div>
        <div className="bellRail" ref={panel}>
          {page !== "near" && page !== "reel" && page !== "ask" && (
            <button
              className="bellBack"
              onClick={() => {
                stop();
                show("near");
              }}
            >
              <ArrowLeft />
              Keep exploring
            </button>
          )}
          {page === "reel" && (
            <>
              <div className="bellEyebrow">Jo Bell　/　Memory 0{reel + 1}</div>
              <h2>{records[reel][0]}</h2>
              <small>{scenes.get("reel" + reel)?.summary}</small>
              <div
                className={
                  "bellWave " + (voice.playing === reel ? "isPlaying" : "")
                }
                aria-hidden="true"
              >
                {Array.from({ length: 54 }, (_, i) => (
                  <i
                    key={i}
                    style={{
                      height:
                        8 +
                        Math.abs(Math.sin(i * 0.62) * Math.cos(i * 0.18)) * 36,
                      animationDelay: -i * 0.15 + "s",
                    }}
                  />
                ))}
              </div>
              <blockquote>“{transcript(reel)}”</blockquote>
              {data.replies?.includes(reel) && (
                <div className="bellClue">
                  <b>{memories[reel].ask}</b>
                  {contactName(contact(memories[reel].key)!)} · “
                  {memories[reel].answer}”
                </div>
              )}
              {voice.missing && (
                <p>Recording unavailable. The transcript is above.</p>
              )}
              <div className="bellListen">
                <button
                  onClick={() =>
                    voice.playing !== undefined ? stop() : voice.start(reel)
                  }
                >
                  {voice.playing !== undefined ? (
                    <>
                      <Pause />
                      Stop narration
                    </>
                  ) : (
                    <>
                      <Play />
                      Listen
                    </>
                  )}
                </button>
                <button
                  className="bellGold"
                  onClick={() => {
                    stop();
                    show(resume);
                  }}
                >
                  <ArrowRight />
                  {resume === "near" && reel === 0 && here.id === "print"
                    ? "Find Nell by the water"
                    : "Continue"}
                </button>
              </div>
              {!(resume === "near" && reel === 0) &&
                !data.replies?.includes(reel) &&
                navigation(
                  contact(memories[reel].key)!,
                  "New question for " +
                    contactName(contact(memories[reel].key)!),
                )}
            </>
          )}
          {page === "near" && (
            <>
              <div className="bellEyebrow">
                <MapPin />
                {stopName(here)}{" "}
                {live && distance !== undefined ? " · " + distance + " m" : ""}
              </div>
              {!inRange ? (
                <>
                  <h2>Listen for a voice</h2>
                  <p>
                    {distance === undefined
                      ? "Entering Chicago. You can also close the walk to explore by map."
                      : "Wander closer to a marked place. A local will speak up when you’re within 48 metres."}
                  </p>
                </>
              ) : (
                <>
                  <h2>{contactName(here)}</h2>
                  <small>{local.trade}</small>
                  <blockquote>“{local.greeting}”</blockquote>
                  {questions.length > 2 &&
                    !data.replies?.includes(personal) && (
                      <small className="bellHint">
                        <AudioLines /> Your memory opens a new question.
                      </small>
                    )}
                  <button className="bellGold" onClick={startTalk}>
                    Talk to {contactName(here).split(" ")[0]}
                    <ArrowRight />
                  </button>
                  {current && (
                    <button
                      onClick={() => {
                        select(here);
                        show("result");
                      }}
                    >
                      <Check />
                      Review encounter
                    </button>
                  )}
                </>
              )}
              {unlocked()}
              {data.guided && goal && (
                <>{navigation(goal, "Next on the trek")}</>
              )}
              <p className="bellFine">
                {data.guided
                  ? "Follow the suggested stop or take a detour."
                  : "Choose another stop or year whenever you like. Only the conversations you pursue become leads."}
              </p>
            </>
          )}
          {page === "ask" && (
            <>
              <div className="bellEyebrow">
                {local.trade} · {at.year.slice(0, 4)}
              </div>
              <h2>{contactName(at)}</h2>
              <blockquote>
                “
                {question === undefined
                  ? local.greeting
                  : questions[question][1]}
                ”
              </blockquote>
              <small>Jo Bell · Your reply</small>
              {questions.map(([q], i) => (
                <button
                  key={q}
                  aria-pressed={question === i}
                  onClick={() => reply(i)}
                  className={i === 2 ? "bellNew" : undefined}
                >
                  {i === 2 && <AudioLines />}
                  {q}
                </button>
              ))}
              {question !== undefined && (
                <button className="bellGold" onClick={() => show("scene")}>
                  Follow this lead <ChevronRight />
                </button>
              )}
              <button onClick={() => show("near")}>Maybe later</button>
            </>
          )}
          {page === "scene" && (
            <>
              <div className="bellEyebrow">
                {leads[at.lane]} · {at.year.slice(0, 4)}
              </div>
              <h2>{scene?.title}</h2>
              <small>{arcs[at.lane]}</small>
              <Lines c={scene} />
              <div className="bellClue">{at.goal}</div>
              {at.choices?.map(([, label, , key], i) => (
                <button key={key} onClick={() => complete(key)}>
                  <GitBranch />
                  {scene?.choices?.[i]?.label ?? label}
                </button>
              )) ?? (
                <button className="bellGold" onClick={() => complete()}>
                  Record in casebook
                  <ArrowRight />
                </button>
              )}
            </>
          )}
          {page === "result" && (
            <>
              <div className="bellEyebrow">
                <Check /> {leads[at.lane]} · Lead recorded
              </div>
              <h2>{branch?.title ?? scene?.title}</h2>
              {branch ? <Lines c={branch} /> : <p>{scene?.summary}</p>}
              {current?.question !== undefined &&
                questions[current.question] && (
                  <details>
                    <summary>Review your conversation</summary>
                    <p>{questions[current.question][0]}</p>
                    <blockquote>“{questions[current.question][1]}”</blockquote>
                  </details>
                )}
              {caseLinks.map(([key, , label, detail]) => (
                <div key={key} className="bellClue">
                  <b>{label}</b>
                  {detail}
                </div>
              ))}
              {unlocked()}
              {data.guided && goal && navigation(goal, "Next on the trek")}
              {options.cross &&
                (!data.guided || options.cross.id !== goal?.id) && (
                  <>
                    <p>{options.why}</p>
                    {navigation(options.cross, "Follow a different story")}
                  </>
                )}
              {options.same &&
                (!data.guided || goal?.id !== options.same.id) &&
                navigation(options.same, "Follow " + leads[at.lane])}
              <button onClick={() => show("intro")}>
                See how the stories meet
              </button>
              <button onClick={() => show("scene")}>
                {branch ? "Revisit this decision" : "Read this scene"}
              </button>
            </>
          )}
          {page === "intro" && (
            <>
              <div className="bellEyebrow">On the shared line</div>
              <h2>{scenes.get(at.intro)?.title}</h2>
              <Lines c={scenes.get(at.intro)} />
              <button onClick={() => show("result")}>Return to the lead</button>
            </>
          )}
          {page === "book" && (
            <>
              <div className="bellEyebrow">
                The Fourth Bell · {recorded} / 21 leads
              </div>
              <h2>Jo’s casebook</h2>
              <p>
                Jo Bell, 26. Night operator. Your receiver picks up other
                people’s memories across six years of Chicago. Find out who
                wants your sister’s name taken off the deed.
              </p>
              <div className="bellEyebrow">Your memories</div>
              {records.map(([title], i) => (
                <button
                  disabled={!state.reels[i]}
                  key={i}
                  onClick={() => review(i, "book")}
                >
                  <AudioLines />
                  {state.reels[i]
                    ? title
                    : [
                        "",
                        "Visit the fire",
                        "Follow the river in 1812 or 1835",
                        "Find Nell and the broker",
                        "Choose an ending to unlock",
                      ][i]}
                  {openReels.includes(i) && " · New"}
                  {state.reels[i] && data.replies?.includes(i) && <Check />}
                </button>
              ))}
              {end && (
                <button
                  className="bellGold"
                  onClick={() => show(state.ending ? "ending" : "final")}
                >
                  <Radio />
                  {state.ending ? "Review ending" : "Answer the fourth bell"}
                </button>
              )}
              <div className="bellEyebrow">Story threads</div>
              <small>
                Complete one thread to reach the switchboard. Finish all three
                to connect the whole city.
              </small>
              {leads.map((name, i) => (
                <details key={name} open={track === i}>
                  <summary>
                    {name} · {arcs[i]} <b>{state.counts[i]}/7</b>
                  </summary>
                  {contacts
                    .filter((c) => c.lane === i)
                    .map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          follow(i);
                          visit(c);
                        }}
                      >
                        {state.visits.has(c.id) ? <Check /> : <MapPin />}
                        {c.year.slice(0, 4)} ·{" "}
                        {state.visits.has(c.id)
                          ? scenes.get(c.id)?.title
                          : stopName(c)}
                      </button>
                    ))}
                </details>
              ))}
              {state.links.length > 0 && (
                <div className="bellEyebrow">Connections</div>
              )}
              {state.links.map(([key, , label, detail]) => (
                <div key={key} className="bellClue">
                  <b>{label}</b>
                  {detail}
                </div>
              ))}
              {recorded > 0 && (
                <>
                  <button onClick={() => exportCities(s, route)}>
                    <Download />
                    Download Chicago 4D routes
                  </button>
                  {native && (
                    <a href={native} target="_blank" rel="noopener noreferrer">
                      Open latest route in Chicago 4D ↗
                    </a>
                  )}
                  <button
                    onClick={() =>
                      download(discoveredScript(s, data), "fountain")
                    }
                  >
                    <Download />
                    Save discovered scenes
                  </button>
                </>
              )}
              {data.heard.length > 0 && (
                <>
                  {reset ? (
                    <>
                      <p>Clear this playthrough and keep the script?</p>
                      <div className="bellActions">
                        <button onClick={() => confirmReset(false)}>
                          Cancel
                        </button>
                        <button
                          onClick={() => {
                            confirmReset(false);
                            follow(undefined);
                            aim(fairStart);
                            look(fairStart);
                            walk(false);
                            save({ spot: "print", heard: [], visits: [] });
                            show("landing");
                          }}
                        >
                          Clear progress
                        </button>
                      </div>
                    </>
                  ) : (
                    <button onClick={() => confirmReset(true)}>
                      <RotateCcw />
                      Restart
                    </button>
                  )}
                </>
              )}
              <button onClick={close}>
                <GitBranch />
                Open in Flow
              </button>
            </>
          )}
          {page === "final" && (
            <>
              <div className="bellEyebrow">The call · Noon</div>
              <h2>Who gets the line?</h2>
              <Lines c={scenes.get("switch")} />
              {scenes.get("switch")?.choices?.map((choice, i) => (
                <button
                  key={choice.next}
                  disabled={!state.finale[i]}
                  onClick={() => {
                    const end = s.scenes.find(
                      (v) => v.id === choice.next,
                    )?.encounter;
                    if (end) {
                      save({
                        ...data,
                        ending: end,
                        heard: [...new Set([...data.heard, 4])],
                      });
                      show("ending");
                      if (sound) voice.start(4);
                    }
                  }}
                >
                  {choice.label}
                  {!state.finale[i] && " · Finish " + (leads[i] ?? "all three")}
                </button>
              ))}
            </>
          )}
          {page === "ending" && (
            <>
              <div className="bellEyebrow">Epilogue · 1933</div>
              <h2>{scenes.get(state.ending!)?.title}</h2>
              <blockquote>“{transcript(4)}”</blockquote>
              <Lines c={scenes.get(state.ending!)} />
              <button
                onClick={() => {
                  stop();
                  show("final");
                }}
              >
                Revisit the switchboard
              </button>
              <button onClick={book}>Open casebook</button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
