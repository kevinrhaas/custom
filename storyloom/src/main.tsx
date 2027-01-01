import { linkedGame } from "./burnt/link";
import { Explore } from "./burnt/Explore";
import { Timeline } from "./burnt/Timeline";
import { Compare } from "./Compare";
import { Desk, QuickFind, WritingRoom, deskScenes } from "./StudioTools";
import { PanelsTopLeft, Feather, Search, Command } from "lucide-react";
import { draftEstimate } from "./repair";
import { estimateLabel } from "./pricing";
import { stageEdition, setting } from "./places";
import { ContinuityWriter } from "./ContinuityWriter";
import { Meter } from "./Meter";
import { ReflowPanel, type WriterOptions } from "./ReflowPanel";
import { Mixer } from "./StoryMixer";
import { selectOption, emptyPlan, optionsFor } from "./simulation";
import { ScenarioBrowser } from "./Scenarios";
import { DecisionMaker } from "./DecisionMaker";
import { SceneType } from "./sceneTypes";
import { cleanFlow } from "./flowEdit";
import { Flow } from "./Flow";
import { Generate, BlankScenes } from "./Plan";
import { localDraft, sceneRequest } from "./drafting";
import { availability, writeScene } from "./writing";
import { Reader } from "./Reader";
import { editions } from "./edition";
import { library } from "./library";
import { useState, useEffect, useRef, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { auth, login, load, save, local, retry, redirectResult } from "./store";
import { type User } from "firebase/auth";
import { SceneArt, ImageChooser, Styles } from "./SceneArt";
import { type Pack } from "./motifs";
import { assignArc } from "./arcLayout";
import { Avatar } from "./Avatar";
import { Journey } from "./JourneyPanel";
import { migrateLayout, organizeFlow, hasLegacyLayout } from "./legacyLayout";
import { Field, Num, Choice, Create, Specs } from "./Create";
import { heading, download, importText, readJSON } from "./files";
import { prepare, choiceLabel, type Decision } from "./decisions";
import {
  example,
  blank,
  uid,
  arc,
  act,
  item,
  categories,
  scene,
  order,
  addCast,
  duplicateScene,
  removeScenes,
  colors,
  duration,
  isBook,
  words,
  changeFormat,
  totals,
  type Kind,
  type Story,
  type Scene,
  type Item,
} from "./model";
import {
  BookOpen,
  LibraryBig,
  Users,
  MapPin,
  Box,
  Target,
  PanelLeftClose,
  ChevronDown,
  Undo2,
  Redo2,
  Download,
  CloudCheck,
  Settings2,
  Plus,
  Eye,
  EyeOff,
  X,
  Menu,
  LayoutTemplate,
  GitBranch,
  FileText,
  Network,
  List,
  Clock3,
  Focus,
  Trash2,
  Copy,
  Upload,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  History,
  Split,
  Sparkles,
  Check,
  UserRound,
  FolderOpen,
  Layers,
  Waypoints,
  Route,
  Footprints,
  Gamepad2,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import "./flow.css";
import "./studio.css";
import "./board.css";
import "./journey.css";
import "./library.css";
const icons = {
  Characters: Users,
  Locations: MapPin,
  Objects: Box,
  Goals: Target,
};
type Change = (f: (d: Story) => void) => void;
type Open = (type: string, id?: string) => void;
const number = (i: number) => String(i + 1).padStart(2, "0");
function Root() {
  const [user, set] = useState<User | null | undefined>(undefined);
  useEffect(() => auth.onAuthStateChanged(set), []);
  return user === undefined ? null : (
    <Studio key={user?.uid || "guest"} user={user} />
  );
}
function Studio({ user }: { user: User | null }) {
  const [stories, store] = useState<Story[]>([]),
    [active, set] = useState<Story>(),
    [err, error] = useState(""),
    [status, saved] = useState("Saved locally");
  const [actor, follow] = useState("");
  const [drawer, toggleDrawer] = useState(false);
  const [view, show] = useState("Flow"),
    [side, sidebar] = useState(innerWidth > 940),
    [modal, dialog] = useState({ type: "", id: "" }),
    [hidden, hide] = useState<string[]>([]),
    [focus, light] = useState(""),
    [selected, select] = useState<string[]>([]),
    [go, jump] = useState<{ id: string; fit: boolean }>(),
    [notice, tell] = useState(""),
    [q, search] = useState("");
  const [discard, askDiscard] = useState(false);
  const [firstLook, welcome] = useState(false);
  const [previewCase, preview] = useState<Story>();
  function dismiss() {
    const setupBack =
      document.querySelector<HTMLButtonElement>("[data-setup-back]");
    if (setupBack) {
      setupBack.click();
      return;
    }
    if (
      modal.type === "scene" &&
      document.querySelector("[data-unsaved=true]")
    ) {
      askDiscard((v) => !v);
      return;
    }
    close();
  }
  const [sort, sortBy] = useState("Recent");
  const [newScene, stage] = useState<Scene>();
  const [connection, report] = useState("");
  const [provider, setProvider] = useState("Offline"),
    [token, setToken] = useState(""),
    [model, setModel] = useState("");
  const passage = useRef("");
  const [passageKey, refreshPassage] = useState(0);
  const flowPaths = useRef<Record<string, string>>({});
  const upload = useRef<HTMLInputElement>(null),
    past = useRef<Story[]>([]),
    future = useRef<Story[]>([]),
    timer = useRef(0),
    lastWrite = useRef(0),
    lastScene = useRef("");
  const key = "storyloom-current-" + (user?.uid || "guest");
  function chooseEngine(v: string) {
    if (v === provider) return;
    setProvider(v);
    setToken("");
    setModel(
      v === "OpenAI"
        ? "gpt-4.1-mini"
        : v === "Anthropic"
          ? "claude-sonnet-4-6"
          : "",
    );
  }
  function toast(t: string) {
    tell(t);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => tell(""), 3600);
  }
  function close() {
    preview(undefined);
    askDiscard(false);
    stage(undefined);
    select([]);
    dialog({ type: "", id: "" });
    error("");
  }
  function launchCase(fresh = false) {
    const existing = active?.investigation
      ? active
      : stories.find((v) => v.investigation);
    if (!fresh && existing) switchTo(existing);
    else preview(linkedGame());
    open("explore");
  }
  function open(type: string, id = "") {
    toggleDrawer(false);
    askDiscard(false);
    if (!modal.type && document.activeElement instanceof HTMLElement)
      priorFocus.current = document.activeElement;
    error("");
    search("");
    dialog({ type, id });
    if (type === "settings" && !local && user) {
      report("Checking hosted writers…");
      availability()
        .then((enabled) =>
          report(
            enabled.length
              ? "Connected keys · " + enabled.join(", ")
              : "No hosted keys connected yet.",
          ),
        )
        .catch((e) => report(e.message));
    }
    if (innerWidth <= 940) sidebar(false);
  }
  function switchTo(s: Story, home = false) {
    toggleDrawer(false);
    welcome(false);
    search("");
    tell("");
    passage.current = "";
    lastWrite.current = 0;
    past.current = [];
    future.current = [];
    set(s);
    hide([]);
    select([]);
    light("");
    jump(undefined);
    follow("");
    flowPaths.current = {};
    show(home ? "Home" : "Flow");
    close();
    localStorage.setItem(key, s.id);
    if (innerWidth <= 940) sidebar(false);
  }
  const writeId = useRef(0);
  async function persist(s: Story, confirmation?: string) {
    const seq = ++writeId.current;
    store((old) => [s, ...old.filter((v) => v.id !== s.id)]);
    saved("Saving…");
    try {
      const state = await save(user, s);
      if (seq === writeId.current) {
        saved(state);
        if (confirmation) toast(confirmation);
      }
    } catch {
      saved("Save failed");
      toast("Storage unavailable. Export JSON to keep your work.");
    }
  }
  function create(s: Story, confirmation?: string) {
    switchTo(s);
    if (s.edition) show("Script");
    persist(s, confirmation);
  }
  useEffect(() => {
    let live = true;
    redirectResult.then((result) => {
      if (live && typeof result === "string") {
        open("account");
        error("Google sign-in could not finish. " + result);
      }
    });
    const reconnect = () => {
      if (user)
        retry(user).then((status) => {
          if (live) saved(status);
        });
    };
    window.addEventListener("online", reconnect);
    load(user)
      .then(({ stories, synced, recovered }) => {
        if (!live) return;
        const list = stories.map((s) => migrateLayout(stageEdition(s)));
        // A private link can select only a draft already in this account's library.
        const params = new URLSearchParams(location.hash.slice(1));
        const target = params.get("story");
        const linked = list.find((v) => v.id === target);
        if (!list.length) {
          const s = example();
          create(s);
          welcome(true);
        } else {
          store(list);
          switchTo(
            linked ||
              list.find((v) => v.id === localStorage.getItem(key)) ||
              list[0],
          );
          if (user) saved(synced ? "Synced" : "Device only");
          if (recovered)
            toast(
              "Two devices edited this story. Both versions are in My stories.",
            );
        }
        if (target && !linked) {
          open("account");
          error(
            user
              ? "This story is unavailable in this library. Check your account and connection."
              : "Sign in with the Google account that owns this story to open it.",
          );
        } else if (linked) {
          window.history.replaceState(
            window.history.state,
            "",
            location.pathname + location.search,
          );
          if (params.get("view") === "flow") show("Flow");
          if (params.get("view") === "play" && linked.scenes.length)
            open("play");
        }
      })
      .catch(() => {
        if (live) {
          switchTo(example());
          saved("Storage unavailable");
        }
      });
    return () => {
      live = false;
      window.removeEventListener("online", reconnect);
    };
  }, []);
  useEffect(() => {
    // Wait for the library and any in-progress dialog before opening a shelf.
    if (!active?.id || modal.type) return;
    function openShelf() {
      const explore = location.hash === "#fourth-bell";
      if (!explore && location.hash !== "#burnt-records") return;
      window.history.replaceState(
        window.history.state,
        "",
        location.pathname + location.search,
      );
      if (explore) launchCase();
      else open("templates", "burnt-records");
    }
    openShelf();
    window.addEventListener("hashchange", openShelf);
    return () => window.removeEventListener("hashchange", openShelf);
  }, [active?.id, modal.type]);
  const s = active!;
  function change(fn: (d: Story) => void, typing = false) {
    const d = structuredClone(s);
    fn(d);
    cleanFlow(d);
    record(d, typing);
  }
  // A text edit leaves all graph and cast references intact. Preserve the
  // other scenes for undo and reuse their word counts on each keystroke.
  function editText(c: Scene, text: string) {
    const scenes = s.scenes.slice();
    const i = scenes.indexOf(c);
    if (i < 0 || text === c.text) return;
    scenes[i] = { ...c, text };
    record({ ...s, scenes }, true, c.id);
  }
  function editBeat(scene: Scene, beat: NonNullable<Scene["journey"]>[number]) {
    const i = s.scenes.indexOf(scene);
    if (i < 0 || !scene.refs.includes(beat.person)) return;
    const scenes = s.scenes.slice();
    scenes[i] = {
      ...scene,
      journey: [
        ...(scene.journey || []).filter((b) => b.person !== beat.person),
        beat,
      ],
    };
    record(
      { ...s, scenes },
      scene.journey?.find((b) => b.person === beat.person)?.value ===
        beat.value,
      "journey:" + scene.id + ":" + beat.person,
    );
  }
  function track(map: Record<string, string>) {
    flowPaths.current = map;
  }
  function record(d: Story, typing: boolean, sceneId = "") {
    d.updated = Date.now();
    if (
      !typing ||
      sceneId !== lastScene.current ||
      d.updated - lastWrite.current > 750
    ) {
      past.current.push(s);
      if (past.current.length > 30) past.current.shift();
    }
    lastScene.current = sceneId;
    lastWrite.current = typing ? d.updated : 0;
    future.current = [];
    set(d);
    persist(d);
  }
  function history(redo = false) {
    const a = redo ? future : past,
      b = redo ? past : future,
      v = a.current.pop();
    if (v) {
      lastWrite.current = 0;
      b.current.push(s);
      const d = { ...v, updated: Date.now() };
      set(d);
      persist(d);
      select([]);
      close();
    }
  }
  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (drawer) {
          toggleDrawer(false);
          return;
        }
        if (modal.type) {
          dismiss();
          return;
        }
        close();
        select([]);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        if (!modal.type) open("search");
        return;
      }
      if (
        (e.target as HTMLElement).closest("input,textarea,select,dialog") ||
        !s
      )
        return;
      if (
        !modal.type &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        e.key === "/"
      ) {
        e.preventDefault();
        open("search");
        return;
      }
      if (
        !modal.type &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        e.key === "?"
      ) {
        e.preventDefault();
        open("desk");
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        history(e.shiftKey);
      }
      if (
        (e.key === "Delete" || e.key === "Backspace") &&
        selected.length &&
        !modal.type
      )
        open("batch");
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });
  useEffect(() => {
    const mq = matchMedia("(max-width:940px)");
    const adapt = () => sidebar(!mq.matches);
    mq.addEventListener("change", adapt);
    return () => mq.removeEventListener("change", adapt);
  }, []);
  const priorFocus = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!modal.type) {
      priorFocus.current?.focus({ preventScroll: true });
      priorFocus.current = null;
      return;
    }
    const box = document.querySelector("dialog");
    if (box && !box.contains(document.activeElement))
      box.focus({ preventScroll: true });
  }, [modal.type, modal.id]);
  if (!active)
    return (
      <div className="loading">
        <img src="./mark.svg" />
        Opening Storyloom…
      </div>
    );
  const { type, id } = modal,
    stat = totals(s),
    book = isBook(s);
  const visual = view === "Flow" || view === "Journey";
  function reveal(id: string, fit = true) {
    toggleDrawer(false);
    show("Flow");
    if (fit) hide([]);
    const sceneTarget =
      id && ![...s.items, ...s.acts, ...s.arcs].some((v) => v.id === id);
    if (sceneTarget) passage.current = id;
    light(sceneTarget ? "" : id);
    jump({ id, fit });
    close();
    if (innerWidth <= 940) sidebar(false);
  }
  function journey(person: string, sceneId = "") {
    close();
    toggleDrawer(false);
    follow(person);
    passage.current = sceneId;
    show("Journey");
  }
  function add(x: number, y: number, a: string, pos?: Scene["pathPosition"]) {
    const c = scene(s, a);
    if (pos) c.pathPosition = pos;
    c.x = x;
    c.y = y;
    while (
      s.scenes.some(
        (v) => Math.abs(c.x - v.x) < 250 && Math.abs(c.y - v.y) < 205,
      )
    )
      c.y += 224;
    stage(c);
    hide([]);
    open("scene", c.id);
  }
  function version(v: Story, name: string) {
    create(
      {
        ...v,
        id: uid(),
        updated: Date.now(),
        parent: s.parent || s.id,
        version: name,
      },
      "Version saved · " + name,
    );
  }
  const planSource = stories.find((v) => v.id === s.planSource && v.simulation);
  const cast = s.items.filter((p) => p.kind === "Characters");
  const versions = stories.filter(
    (v) => (v.parent || v.id) === (s.parent || s.id),
  );
  function applyIcons(pack: Pack) {
    change((d) => {
      d.iconPack = pack;
    });
  }
  const fixTitle: Record<string, string> = {
    icons: "Scene icons",
    play: "Play through",
    explore: "Burnt Records · The Fourth Bell",
    create: "New story",
    templates: "Story templates",
    mixer: "Combine stories",
    overview: "Story overview",
    account: "Your account",
    scene: "Scene editor",
    edge: "Connection",
    act: "Story section",
    arcs: "Story arcs",
    arc: "Edit arc",
    layout: "Organize Flow",
    batch: "Edit selection",
    export: "Export story",
    blanks: "Add blank scenes",
    generate: "Generate from scenes",
    writer: "Co-writer",
    settings: "Writer settings",
    search: "Find anything",
    desk: "Story desk",
    writing: "Writing room",
    versions: "Drafts & versions",
    compare: "Compare drafts",
    decision: "Explore a decision",
    scenarios: "What if?",
    repair: "Resolve continuity",
    delete: "Delete story?",
    sections: "Story sections",
    length: "Length & pacing",
    item: "Story details",
    guide: "Explore the sample",
    help: "Flow controls",
  };
  function visit(destination: string, target = "") {
    toggleDrawer(false);
    if (destination === "locate" || (destination === "Flow" && target))
      return reveal(target);
    close();
    show(destination);
    if (innerWidth <= 940) sidebar(false);
  }
  const projects =
    view === "Home"
      ? stories
          .filter((v) =>
            (v.title + " " + (v.version || "") + " " + v.format)
              .toLowerCase()
              .includes(q.toLowerCase()),
          )
          .sort((a, b) =>
            sort === "Title"
              ? a.title.localeCompare(b.title)
              : sort === "Scenes"
                ? b.scenes.length - a.scenes.length
                : b.updated - a.updated,
          )
      : [];
  const currentScene =
    s.scenes.find((c) => c.id === id) ||
    (newScene?.id === id ? newScene : undefined);
  const account = (
    <button
      className="account"
      title={user?.displayName || "Account · Sign in with Google"}
      onClick={() => open("account")}
    >
      {user ? (
        (user.displayName || user.email || "Me")
          ?.split(" ")
          .map((n) => n[0])
          .join("")
          .slice(0, 2)
      ) : (
        <UserRound />
      )}
    </button>
  );
  function signIn() {
    login().catch((e) =>
      error(
        "Could not sign in. " +
          e.code +
          " · Allow the Google popup or try again in a browser.",
      ),
    );
  }
  const brand = (
    <button
      className="brand"
      onClick={() => {
        search("");
        show("Home");
        sidebar(innerWidth > 940);
      }}
    >
      <img src="./mark.svg" />
      Storyloom
    </button>
  );
  return (
    <div className="app">
      <header inert={!!type}>
        {visual && (
          <button
            className="storyMenu hamburger"
            title="Story tools"
            aria-label="Story tools"
            onClick={() => toggleDrawer(true)}
          >
            <Menu />
          </button>
        )}
        {!side && view !== "Home" && !visual && (
          <button
            className="hamburger"
            title="Open sidebar"
            onClick={() => sidebar(true)}
          >
            <Menu />
          </button>
        )}
        {brand}
        {view !== "Home" ? (
          <>
            <div className="project">
              <button
                title="My stories"
                onClick={() => {
                  search("");
                  show("Home");
                }}
              >
                <FolderOpen />
                <b>{s.title}</b>
                <ChevronDown size={15} />
              </button>
              <span
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") open("account");
                }}
                title={status}
                onClick={() => open("account")}
                style={{ cursor: "pointer" }}
                className={
                  ["Save failed", "Device only", "Conflict · reload"].includes(
                    status,
                  )
                    ? "warn"
                    : ""
                }
              >
                <CloudCheck />
                {user ? status : "Sign in to sync"}
              </span>
            </div>
            <div className="tabs">
              {(
                [
                  ["Flow", Route],
                  ["Journey", Footprints],
                  ["Outline", List],
                  ["Script", FileText],
                ] as const
              ).map(([v, I]) => (
                <button
                  key={v}
                  title={
                    v === "Script" && editions.has(s.edition || "") ? "Read" : v
                  }
                  className={view === v ? "active" : ""}
                  aria-pressed={view === v}
                  onClick={() => {
                    if (view !== v) {
                      select([]);
                      toggleDrawer(false);
                      show(v);
                    }
                  }}
                >
                  <I />
                  {v === "Script" && editions.has(s.edition || "") ? "Read" : v}
                </button>
              ))}
            </div>
            <div className="end">
              <button
                className="deskTrigger"
                title="Story desk (?)"
                onClick={() => open("desk")}
              >
                <PanelsTopLeft />
                <span>Story desk</span>
              </button>
              <button
                className="findTrigger"
                title="Find anything (⌘K)"
                onClick={() => open("search")}
              >
                <Search />
              </button>
              <button
                title="Undo"
                disabled={!past.current.length}
                onClick={() => history()}
              >
                <Undo2 />
              </button>
              <button
                title="Redo"
                disabled={!future.current.length}
                onClick={() => history(true)}
              >
                <Redo2 />
              </button>
              <i />
              <button
                className="secondary"
                title="Export"
                onClick={() => open("export")}
              >
                <Download />
                <span>Export</span>
              </button>
              {account}
            </div>
          </>
        ) : (
          <div className="end">
            <button onClick={() => open("settings")}>
              <Settings2 />
              Settings
            </button>
            {!user && <button onClick={() => open("account")}>Sign in</button>}
            {account}
          </div>
        )}
      </header>
      {view === "Home" ? (
        <main className="home" inert={!!type}>
          <div className="homebody">
            <div className="row wrap">
              <h1>My stories</h1>
              <button onClick={() => open("mixer")}>Combine stories</button>
              <div className="grow" />
              <button
                className="secondary"
                onClick={() => upload.current?.click()}
              >
                <Upload />
                Import
              </button>
              <button className="primary" onClick={() => open("create")}>
                <Plus />
                New story
              </button>
            </div>
            <div className="welcomeGrid">
              <button
                className="banner"
                style={{
                  backgroundImage:
                    "linear-gradient(90deg,#181333 10%,#251453ca 45%,transparent),url(./art/frames.webp)",
                }}
                onClick={() => open("templates")}
              >
                <div>
                  <small>STORY TEMPLATES</small>
                  <h2>Where will your story begin?</h2>Explore {library.length}{" "}
                  templates · {editions.size} full texts <ArrowRight />
                </div>
              </button>
              <div className="startList">
                <button onClick={() => open("create", "quick")}>
                  <Feather />
                  <span>
                    Start with an idea<small>Turn a premise into scenes</small>
                  </span>
                  <ArrowRight />
                </button>
                <button onClick={() => create(blank())}>
                  <Waypoints />
                  <span>
                    Blank canvas<small>Build your own story map</small>
                  </span>
                  <ArrowRight />
                </button>
                <button onClick={() => open("templates", "burnt-records")}>
                  <Gamepad2 />
                  <span>
                    Burnt Records<small>Play the Chicago 4D games</small>
                  </span>
                  <ArrowRight />
                </button>
                <button
                  onClick={() => {
                    const sample = example();
                    sample.title += " · Journey sample";
                    create(sample);
                    show("Journey");
                  }}
                >
                  <Footprints />
                  <span>
                    Try the Journey sample
                    <small>Open a new copy of The Last Signal</small>
                  </span>
                  <ArrowRight />
                </button>
                <button onClick={() => open("desk")}>
                  <PanelsTopLeft />
                  <span>
                    Story desk<small>{s.title}</small>
                  </span>
                  <ArrowRight />
                </button>
              </div>
            </div>
            <div className="row wrap sortBar">
              <h3>Projects & drafts</h3>
              <div className="grow" />
              <select
                aria-label="Sort stories"
                value={sort}
                onChange={(e) => sortBy(e.target.value)}
              >
                <option>Recent</option>
                <option>Title</option>
                <option>Scenes</option>
              </select>
              <input
                placeholder="Search stories"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            <div className="projects">
              {!projects.length && (
                <div className="noResults">
                  No matching stories{" "}
                  <button onClick={() => search("")}>Clear search</button>
                </div>
              )}
              {projects.map((v) => (
                <article key={v.id}>
                  <button onClick={() => switchTo(v)}>
                    <SceneArt s={v} c={v.scenes[0]} />
                    <h3>{v.title}</h3>
                    <p>
                      {v.version ||
                        (v.edition
                          ? "Full text copy"
                          : v.sample
                            ? "Sample remix"
                            : v.format)}{" "}
                      · {deskScenes(v).length}{" "}
                      {v.edition ? "passages" : "scenes"}
                    </p>
                  </button>
                  <div
                    className="projectProgress"
                    title="Scenes with draft text"
                  >
                    <span
                      style={{
                        width:
                          (100 *
                            deskScenes(v).filter((c) => c.text.trim()).length) /
                            Math.max(1, deskScenes(v).length) +
                          "%",
                      }}
                    />
                  </div>
                  <footer>
                    {new Date(v.updated).toLocaleDateString()}
                    <div className="grow" />
                    <button
                      title="Open character flow"
                      onClick={() => {
                        switchTo(v);
                        show("Flow");
                      }}
                    >
                      <Route />
                    </button>
                    <button
                      title="Duplicate"
                      onClick={() =>
                        create({
                          ...structuredClone(v),
                          id: uid(),
                          title: v.title + " copy",
                          updated: Date.now(),
                          version: undefined,
                          parent: undefined,
                        })
                      }
                    >
                      <Copy />
                    </button>
                    <button title="Delete" onClick={() => open("delete", v.id)}>
                      <Trash2 />
                    </button>
                  </footer>
                </article>
              ))}
            </div>
          </div>
        </main>
      ) : (
        <div className={visual ? "work pathLayout" : "work"} inert={!!type}>
          {(visual ? drawer : side) && (
            <>
              <div
                className="shade"
                onClick={() => (visual ? toggleDrawer(false) : sidebar(false))}
              />
              <aside
                onClick={() => {
                  if (visual) toggleDrawer(false);
                }}
              >
                <div className="side-top">
                  <button className="primary" onClick={() => open("create")}>
                    <Plus />
                    New story
                  </button>
                  <button
                    title="Collapse sidebar"
                    onClick={() =>
                      visual ? toggleDrawer(false) : sidebar(false)
                    }
                  >
                    <PanelLeftClose />
                  </button>
                </div>
                <div className="nav">
                  <button className="deskNav" onClick={() => open("desk")}>
                    <PanelsTopLeft />
                    Story desk<small>?</small>
                  </button>
                  <h4>Story bible</h4>
                  <button onClick={() => open("overview")}>
                    <BookOpen />
                    Overview
                  </button>
                  {categories.map((k) => {
                    const I = icons[k];
                    return (
                      <button key={k} onClick={() => open(k)}>
                        <I />
                        {k}
                        <small>
                          {s.items.filter((i) => i.kind === k).length}
                        </small>
                      </button>
                    );
                  })}
                  <button onClick={() => open("sections")}>
                    <Layers />
                    Sections<small>{s.acts.length}</small>
                  </button>
                  <hr />
                  <h4>
                    <button onClick={() => open("arcs")}>Story arcs</button>
                    <button title="Add story arc" onClick={() => open("arc")}>
                      <Plus />
                    </button>
                  </h4>
                  {s.arcs.map((r) => (
                    <div
                      className={"arcrow " + (focus === r.id ? "lit" : "")}
                      key={r.id}
                    >
                      <button
                        title="Highlight arc"
                        onClick={() =>
                          focus === r.id && view === "Flow"
                            ? light("")
                            : reveal(r.id)
                        }
                      >
                        <span className="strand" style={{ color: r.color }} />
                        {r.name}
                      </button>
                      <button
                        title={hidden.includes(r.id) ? "Show arc" : "Hide arc"}
                        onClick={() =>
                          hide((v) =>
                            v.includes(r.id)
                              ? v.filter((k) => k !== r.id)
                              : [...v, r.id],
                          )
                        }
                      >
                        {hidden.includes(r.id) ? <EyeOff /> : <Eye />}
                      </button>
                    </div>
                  ))}
                  <hr />
                  <h4>
                    <button onClick={() => open("Characters")}>Cast</button>
                    <button
                      title="Add character"
                      onClick={() => open("item", "Characters")}
                    >
                      <Plus />
                    </button>
                  </h4>
                  <div className="castlist">
                    {cast.slice(0, 5).map((p) => (
                      <button
                        key={p.id}
                        title={p.name}
                        onClick={() => open("item", p.id)}
                      >
                        <Avatar p={p} />
                      </button>
                    ))}
                  </div>
                  {cast.length > 5 && (
                    <button onClick={() => open("Characters")}>
                      View all {cast.length}
                    </button>
                  )}
                </div>
                <div className="side-bottom">
                  <button
                    className={"budget " + (stat.over ? "warn" : "")}
                    onClick={() => open("length")}
                  >
                    <span>
                      <Clock3 />
                      {duration(Math.max(stat.draft, stat.plan), book)} /{" "}
                      {duration(s.target, book)}
                    </span>
                    <div className="track">
                      <div
                        style={{
                          width:
                            Math.min(
                              100,
                              (Math.max(stat.draft, stat.plan) / s.target) *
                                100,
                            ) + "%",
                        }}
                      />
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      search("");
                      show("Home");
                    }}
                  >
                    <LibraryBig />
                    My stories
                  </button>
                  <button onClick={() => open("templates")}>
                    <LayoutTemplate />
                    Templates
                  </button>
                  <button onClick={() => open("versions")}>
                    <History />
                    Versions
                  </button>
                  {view === "Flow" && (
                    <button onClick={() => open("blanks")}>
                      <Plus />
                      Plan blank scenes
                    </button>
                  )}
                  {view === "Flow" && (
                    <button onClick={() => open("icons")}>
                      <Waypoints />
                      Icons
                    </button>
                  )}
                  <button onClick={() => open("settings")}>
                    <Settings2 />
                    Settings
                  </button>
                </div>
              </aside>
            </>
          )}
          {view === "Flow" ? (
            <Flow
              remember={(id) => {
                passage.current = id;
              }}
              guide={
                firstLook
                  ? () => {
                      welcome(false);
                      open("guide");
                    }
                  : undefined
              }
              resume={
                planSource
                  ? () => {
                      switchTo(planSource);
                      show("Flow");
                    }
                  : undefined
              }
              savePlan={(draft) => {
                version(draft, draft.title);
                show("Flow");
              }}
              start={passage.current}
              readPassage={(id) => {
                passage.current = id;
                show("Script");
              }}
              generate={(id, paths) => {
                flowPaths.current = paths;
                open("generate", id);
              }}
              change={change}
              toast={toast}
              key={s.id + passageKey}
              s={s}
              open={open}
              {...{
                hidden,
                selected,
                select,
                go,
                focus,
                journey,
                track,
                follow,
              }}
              route={flowPaths.current}
              light={light}
              toggleArc={(id) =>
                hide((v) =>
                  v.includes(id) ? v.filter((k) => k !== id) : [...v, id],
                )
              }
              clearFocus={() => light("")}
              showAll={() => hide([])}
              handled={() => jump(undefined)}
              add={(point, section) => add(point.x, point.y, section, point)}
            />
          ) : view === "Journey" ? (
            <Journey
              key={s.id}
              route={flowPaths.current}
              {...{ s, actor, follow, open, change, toast, track, editBeat }}
              start={passage.current}
              remember={(id) => {
                passage.current = id;
              }}
              locate={reveal}
            />
          ) : view === "Script" && editions.has(s.edition || "") ? (
            <Reader
              key={s.id + passageKey}
              start={passage.current}
              flow={reveal}
              {...{ s, open }}
            />
          ) : (
            <DocumentView
              {...{
                s,
                view,
                open,
                change,
                editText,
                add,
                reveal: (id: string) => visit("locate", id),
              }}
            />
          )}
        </div>
      )}
      <input
        ref={upload}
        type="file"
        hidden
        accept=".txt,.fountain,.json,.md"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            const text = await f.text();
            create(
              /\.json$/i.test(f.name)
                ? readJSON(text)
                : importText(text, f.name),
            );
            toast("Imported " + f.name);
          } catch {
            toast(
              "Could not import. Choose a Storyloom JSON, Fountain or text file.",
            );
          }
        }}
      />
      {type && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) dismiss();
          }}
        >
          <dialog
            aria-modal="true"
            aria-labelledby="window-title"
            tabIndex={-1}
            data-panel={type}
            onKeyDown={(e) => {
              if (e.key !== "Tab") return;
              const buttons = Array.from(
                e.currentTarget.querySelectorAll<HTMLElement>(
                  'button:enabled,input:enabled,textarea:enabled,select:enabled,summary,a[href],[tabindex="0"]',
                ),
              ).filter((b) => b.getClientRects().length);
              const first = buttons[0],
                last = buttons.at(-1);
              if (
                e.shiftKey &&
                (document.activeElement === first ||
                  document.activeElement === e.currentTarget)
              ) {
                e.preventDefault();
                last?.focus();
              }
              if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first?.focus();
              }
            }}
            open
            className={
              [
                "create",
                "desk",
                "writing",
                "compare",
                "templates",
                "mixer",
                "play",
                "scenarios",
                "repair",
                "decision",
              ].includes(type)
                ? "large"
                : ""
            }
            key={type + id}
          >
            <div className="modalhead">
              <h2 id="window-title">{fixTitle[type] || type}</h2>
              {type === "play" && s.investigation && (
                <button onClick={() => open("explore")}>
                  <Gamepad2 />
                  Play campaign
                </button>
              )}
              {type === "desk" && (
                <button className="keyHint" onClick={() => open("search")}>
                  <Command /> K
                </button>
              )}
              <button title="Close" onClick={dismiss}>
                <X />
              </button>
            </div>
            {discard && type === "scene" && (
              <div className="discard" role="alert">
                <b>Discard unsaved scene edits?</b>
                <button onClick={() => askDiscard(false)}>Keep editing</button>
                <button className="danger" onClick={close}>
                  Discard edits
                </button>
              </div>
            )}
            <div className="body">
              {err && <p className="warn">{err}</p>}
              {type === "guide" && (
                <div className="startList">
                  <p>
                    Follow the signal through the sample. You can undo edits or
                    save a new draft in Versions.
                  </p>
                  <button onClick={() => open("scene", s.scenes[0].id)}>
                    <BookOpen />
                    <span>
                      Open the first scene
                      <small>Explore its setting, cast and dialogue</small>
                    </span>
                    <ArrowRight />
                  </button>
                  <button
                    onClick={() => journey(cast[0]?.id || "", s.scenes[0].id)}
                  >
                    <Footprints />
                    <span>
                      Follow a character
                      <small>
                        Explore their choices, goals and turning points
                      </small>
                    </span>
                    <ArrowRight />
                  </button>
                  <button onClick={() => open("play")}>
                    <GitBranch />
                    <span>
                      Choose a path
                      <small>See where a different decision leads</small>
                    </span>
                    <ArrowRight />
                  </button>
                  <button onClick={() => open("create", "quick")}>
                    <Feather />
                    <span>
                      Start my own story
                      <small>Turn a sentence into an outline</small>
                    </span>
                    <ArrowRight />
                  </button>
                </div>
              )}
              {type === "desk" && <Desk {...{ s, open, visit }} />}
              {type === "search" && <QuickFind {...{ s, open, visit }} />}
              {type === "writing" && (
                <WritingRoom {...{ s, open, editText, status, id }} />
              )}
              {type === "mixer" && (
                <Mixer
                  stories={stories}
                  initial={id ? id.split(",").map(Number) : []}
                  create={(v) => {
                    create(v);
                    show("Flow");
                  }}
                />
              )}
              {["create", "templates"].includes(type) && (
                <Create
                  engine={{ provider, model, token }}
                  mix={(ids) => open("mixer", ids.join(","))}
                  templates={type === "templates"}
                  chicago={id === "burnt-records"}
                  explore={launchCase}
                  hasCase={stories.some((v) => !!v.investigation)}
                  quick={id === "quick"}
                  preview={(v, play) => {
                    create(v);
                    if (v.edition)
                      passage.current =
                        v.scenes.find((c) => c.source?.kind !== "Front matter")
                          ?.id || "";
                    show("Flow");
                    if (play) open("play");
                  }}
                  create={create}
                  empty={() => create(blank())}
                  upload={() => upload.current?.click()}
                />
              )}
              {type === "account" && (
                <>
                  {user ? (
                    <>
                      <b>{user.displayName}</b>
                      <p>{user.email}</p>
                      <p>
                        {status === "Synced"
                          ? "Saved to your private cloud library. Sign in with the same Google account on any device to open your stories."
                          : status === "Conflict · reload"
                            ? "A different device saved a newer version. Refresh to keep both drafts."
                            : "Sync status · " +
                              status +
                              ". Your browser keeps a copy until uploads finish."}
                      </p>
                      <button
                        onClick={async () => {
                          const guests = await load(null);
                          const draft = guests.stories.find(
                            (v) =>
                              v.id ===
                              localStorage.getItem("storyloom-current-guest"),
                          );
                          if (!draft) {
                            error("No recent guest story on this device.");
                            return;
                          }
                          create({
                            ...migrateLayout(stageEdition(draft)),
                            id: uid(),
                            updated: Date.now(),
                            version: undefined,
                            parent: undefined,
                          });
                          toast("Copied " + draft.title);
                        }}
                      >
                        Copy last guest draft to my account
                      </button>
                      <button
                        className="secondary"
                        disabled={status === "Saving…"}
                        onClick={() => location.reload()}
                      >
                        Refresh cloud library
                      </button>
                      <button
                        disabled={status === "Saving…"}
                        onClick={() => auth.signOut()}
                      >
                        Sign out
                      </button>
                    </>
                  ) : (
                    <>
                      <p>
                        Guest stories stay on this device. Sign in to open your
                        personal library. After sign-in, you can copy the last
                        open guest draft into your account.
                      </p>
                      <button className="primary" onClick={signIn}>
                        <UserRound />
                        Continue with Google
                      </button>
                    </>
                  )}
                </>
              )}
              {type === "delete" && (
                <>
                  <p>
                    Remove “{stories.find((x) => x.id === id)?.title}” from your
                    library? Other drafts will be kept.
                  </p>
                  <button
                    className="danger"
                    onClick={async () => {
                      const v = stories.find((v) => v.id === id)!;
                      const list = stories.filter((v) => v.id !== id);
                      try {
                        saved(await save(user, v, true));
                      } catch {
                        error("Could not save the deletion. Try again.");
                        return;
                      }
                      store(list);
                      if (!list.length) {
                        create(blank());
                        show("Home");
                      } else switchTo(list[0], true);
                    }}
                  >
                    Delete permanently
                  </button>
                </>
              )}
              {type === "export" && (
                <>
                  {[
                    [
                      "json",
                      "Storyloom JSON",
                      "Full project with positions, decisions and connections",
                    ],
                    [
                      "fountain",
                      "Fountain screenplay",
                      "Scene headings, action and dialogue",
                    ],
                    ["txt", "Plain text", "Sections and scene drafts"],
                  ].map(([ext, label, desc]) => (
                    <button
                      className="entry"
                      key={ext}
                      onClick={() => {
                        download(s, ext);
                        close();
                      }}
                    >
                      <Download />
                      <div>
                        <b>{label}</b>
                        <p>{desc}</p>
                      </div>
                    </button>
                  ))}
                  <button onClick={() => upload.current?.click()}>
                    <Upload />
                    Import as new story
                  </button>
                </>
              )}
              {type === "icons" && (
                <Styles
                  s={s}
                  start={currentScene}
                  cancel={close}
                  apply={(v) => {
                    applyIcons(v);
                    close();
                  }}
                />
              )}
              {type === "explore" && (previewCase || s.investigation) && (
                <Explore
                  s={previewCase ?? s}
                  close={() => {
                    if (previewCase) create(previewCase);
                    else {
                      show("Flow");
                      close();
                    }
                  }}
                  save={(investigation) => {
                    const next = {
                      ...(previewCase ?? s),
                      investigation,
                      updated: Date.now(),
                    };
                    if (previewCase) {
                      // A title-card preview becomes a saved game only on entry.
                      switchTo(next);
                      open("explore");
                    } else set(next);
                    persist(next);
                  }}
                />
              )}
              {type === "play" && (
                <PlayStory
                  start={id}
                  s={s}
                  open={open}
                  applyIcons={applyIcons}
                />
              )}
              {type === "compare" && <Compare {...{ s, versions, open }} />}
              {type === "versions" && (
                <>
                  {versions.length > 1 && (
                    <button onClick={() => open("compare")}>
                      <Split />
                      Compare drafts
                    </button>
                  )}
                  <Versions {...{ s, versions, version, switchTo }} />
                </>
              )}
              {type === "scene" && currentScene && (
                <SceneEdit
                  {...{
                    s,
                    c: currentScene,
                    open,
                    change,
                    close,
                    reveal: (id: string) => visit("locate", id),
                    select,
                  }}
                />
              )}
              {type === "decision" && currentScene && (
                <Decisions
                  {...{
                    s,
                    c: currentScene,
                    version,
                    change,
                    open,
                    chooseEngine,
                  }}
                  engine={{ provider, token, model }}
                />
              )}
              {type === "settings" && (
                <>
                  <Choice
                    label="Writing engine"
                    values={["Offline", "OpenAI", "Anthropic"]}
                    value={provider}
                    set={chooseEngine}
                  />
                  {!local && (
                    <p>
                      {user
                        ? connection
                        : "Sign in with the owner’s Google account to use hosted keys."}
                    </p>
                  )}
                  {provider === "Offline" ? (
                    <p>
                      Use the built-in plot structures and writing exercises. No
                      key or network required.{" "}
                    </p>
                  ) : (
                    <>
                      <Field label="Model ID" value={model} set={setModel} />
                      <Meter provider={provider} model={model} settings />
                      {local ? (
                        <label>
                          API key · optional when set on the server
                          <input
                            type="password"
                            autoComplete="off"
                            value={token}
                            onChange={(e) => setToken(e.target.value)}
                          />
                        </label>
                      ) : null}
                      <p>
                        {local
                          ? "A key entered here stays in memory until reload."
                          : "The hosted writer uses owner-only keys stored on the server."}{" "}
                        Generate, reflow and Co-writer send requested scenes,
                        connected story context and your instructions to{" "}
                        {provider}. Provider charges may apply.
                      </p>
                    </>
                  )}
                  <button onClick={() => open("icons")}>Scene icons</button>
                  <button onClick={() => open("help")}>Flow controls</button>
                  <button onClick={() => open("account")}>
                    {user?.displayName || "Sign in with Google"}
                  </button>
                  <button className="primary" onClick={close}>
                    Done
                  </button>
                </>
              )}
              {type === "repair" && s.simulation && (
                <ContinuityWriter
                  s={s}
                  current={id}
                  engine={{ provider, model, token }}
                  signedIn={!!user}
                  {...{ chooseEngine, setToken, setModel }}
                  apply={(plan, n, sceneId) => {
                    change((d) => {
                      d.simulation = plan;
                    });
                    close();
                    passage.current = sceneId;
                    refreshPassage((v) => v + 1);
                    toast(
                      "Plan updated · " + n + (n === 1 ? " scene" : " scenes"),
                    );
                  }}
                />
              )}
              {type === "scenarios" && (
                <ScenarioBrowser
                  add={(key, strength) => {
                    const options = optionsFor(s);
                    const option = options.find((o) => o.key === key);
                    if (!option) return;
                    change((d) => {
                      d.simulation = selectOption(
                        s.simulation ?? emptyPlan(),
                        options,
                        option,
                        strength,
                      );
                    });
                    passage.current = option.t.from.id;
                    light("");
                    close();
                    show("Flow");
                    refreshPassage((k) => k + 1);
                  }}
                  engine={{ provider, token, model }}
                  chooseEngine={chooseEngine}
                  s={s}
                  start={id}
                  visit={(v, read) => {
                    close();
                    light("");
                    passage.current = v;
                    if (read) {
                      show("Script");
                    } else {
                      show("Flow");
                    }
                    refreshPassage((n) => n + 1);
                  }}
                  save={(story, root, label) => {
                    version(story, label);
                    passage.current = root;
                    show("Flow");
                  }}
                />
              )}
              {type === "help" && (
                <p>
                  Double-click a card to edit. Drag cards to move them and drag
                  names to connect character appearances. Drag the background to
                  pan. Scroll or pinch to zoom. Drag a colored port to another
                  scene to connect them. Click a line to edit it. Shift-click
                  scenes or draw a selection box to move a group. Press Delete
                  to edit the group, F to fit, ⌘K to search, Escape to clear. In
                  3D mode, drag to orbit. Use scene depth to separate layers.
                  Click an arc to highlight it or drag its name onto a card to
                  move that scene to the arc. Open Journey to track one
                  character’s goals, choices and changes across scenes.
                </p>
              )}
              {type === "blanks" && (
                <BlankScenes s={s} change={change} fit={() => reveal("")} />
              )}
              {type === "generate" && (
                <Generate
                  {...{ s, open, change, version }}
                  selected={id ? [id] : selected}
                  flowPaths={view === "Flow" ? flowPaths.current : undefined}
                  engine={{ provider, token, model }}
                  chooseEngine={chooseEngine}
                  allowHosted={local || !!user}
                  finish={() => {
                    close();
                    if (view !== "Flow") show("Script");
                    else toast("Draft saved · Open Edit to read the full text");
                  }}
                />
              )}
              {type === "writer" && (
                <Writer
                  {...{ s, id, provider, token, model, open, change, close }}
                />
              )}
              <Manage
                {...{
                  s,
                  type,
                  id,
                  change,
                  open,
                  close,
                  reveal,
                  journey,
                  selected,
                  select,
                  q,
                  search,
                }}
              />
            </div>
          </dialog>
        </div>
      )}
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </div>
  );
}
function Versions({
  s,
  versions,
  version,
  switchTo,
}: {
  s: Story;
  versions: Story[];
  version: (v: Story, n: string) => void;
  switchTo: (s: Story) => void;
}) {
  const [name, set] = useState("Draft " + (versions.length + 1));
  return (
    <>
      <Field label="New version name" value={name} set={set} />
      <button
        className="primary"
        disabled={!name.trim()}
        onClick={() => version(s, name)}
      >
        <Copy />
        Save as new draft
      </button>
      <p>
        Continue writing in the new draft. Your current version will stay as it
        is.
      </p>
      {versions.map((v) => (
        <button className="entry" key={v.id} onClick={() => switchTo(v)}>
          <History />
          <div>
            <b>
              {v.version || "Original"} {v.id === s.id ? "· Current" : ""}
            </b>
            <p>
              {v.scenes.length} scenes · {totals(v).count.toLocaleString()}{" "}
              words · {new Date(v.updated).toLocaleString()}
            </p>
          </div>
        </button>
      ))}
    </>
  );
}
type Common = {
  s: Story;
  change: Change;
  open: Open;
  close: () => void;
  reveal: (id: string) => void;
  select: (ids: string[]) => void;
};
function SceneEdit({
  s,
  c,
  open,
  change,
  close,
  reveal,
  select,
}: Common & { c: Scene }) {
  const [v, set] = useState(c),
    [tab, show] = useState("Story"),
    [q, search] = useState("");
  const locations = s.items
    .filter((p) => p.kind === "Locations")
    .sort((a, b) => a.name.localeCompare(b.name));
  const [custom, newPlace] = useState<string | null>(null);
  function patch(p: Partial<Scene>) {
    set({ ...v, ...p });
  }
  function saveScene(next?: () => void) {
    if (custom !== null && !custom.trim()) {
      show("Story");
      return;
    }
    change((d) => {
      const idx = d.scenes.findIndex((a) => a.id === c.id);
      let edited = v;
      if (custom?.trim()) {
        const place =
          locations.find(
            (p) => p.name.toLowerCase() === custom.trim().toLowerCase(),
          ) ?? item("Locations", custom.trim());
        if (!locations.includes(place)) d.items.push(place);
        edited = { ...v, refs: [...v.refs, place.id] };
      }
      if (idx < 0) d.scenes.push(edited);
      else {
        if (c.arc !== edited.arc) {
          assignArc(d, [c.id], edited.arc);
          edited = { ...edited, pathPosition: undefined };
        }
        d.scenes[idx] = edited;
      }
      order(d);
    });
    if (next) next();
    else if (!s.scenes.includes(c)) reveal(c.id);
    else {
      select([]);
      close();
    }
  }
  const linked = s.edges.filter((e) => e.from === c.id || e.to === c.id);
  return (
    <>
      <div className="row" data-unsaved={v !== c || custom !== null}>
        <div className="thumb">
          <SceneArt s={s} c={v} />
        </div>
        <Field
          label="Scene title"
          value={v.title}
          set={(title) => patch({ title })}
        />
      </div>
      <div className="tags">
        {["Story", "Elements", "Image", "Links"].map((t) => (
          <button
            className={t === tab ? "on" : ""}
            key={t}
            onClick={() => show(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Story" && (
        <>
          <label>
            Scene setting
            <select
              aria-label="Scene setting"
              value={
                custom !== null
                  ? "new"
                  : locations.find((p) => v.refs.includes(p.id))?.id ||
                    (v.narration || v.text.trim() || v.summary.trim()
                      ? "narration"
                      : "")
              }
              onChange={(e) => {
                const id = e.target.value;
                newPlace(id === "new" ? "" : null);
                patch({
                  refs: [
                    ...v.refs.filter((k) => !locations.some((p) => p.id === k)),
                    ...(id && id !== "new" && id !== "narration" ? [id] : []),
                  ],
                  narration: id === "narration",
                });
              }}
            >
              <option disabled value="">
                Choose a setting…
              </option>
              <option value="narration">Narration</option>
              <option value="new">+ New location</option>
              {locations.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          {custom !== null && (
            <input
              autoFocus
              aria-label="New location name"
              placeholder="Enter a location name to save"
              value={custom}
              onChange={(e) => newPlace(e.target.value)}
            />
          )}
          {locations.filter((p) => v.refs.includes(p.id)).length > 1 && (
            <small>{setting(s, v)} · Edit multiple locations in Elements</small>
          )}
          <div className="cols">
            <label>
              Section
              <select
                value={v.act}
                onChange={(e) => patch({ act: e.target.value })}
              >
                {s.acts.map((a) => (
                  <option value={a.id} key={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Story arc
              <select
                value={v.arc}
                onChange={(e) => patch({ arc: e.target.value })}
              >
                {s.arcs.map((a) => (
                  <option value={a.id} key={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <SceneType
            value={v.sceneType}
            set={(sceneType) => patch({ sceneType })}
          />
          <Field
            label="Story beat"
            value={v.beat}
            set={(beat) => patch({ beat })}
            placeholder="Inciting incident, reversal, payoff…"
          />
          <Field
            area
            label="Synopsis"
            value={v.summary}
            set={(summary) => patch({ summary })}
            placeholder="Who wants what? What gets in the way? What changes?"
          />
          <Field
            area
            rows={6}
            label={
              "Draft · " +
              words(v.text) +
              " words" +
              (!isBook(s) ? " · ≈ " + duration(totals(s, [v]).draft) : "")
            }
            value={v.text}
            set={(text) => patch({ text })}
          />
          <div className="cols">
            <Num
              label={isBook(s) ? "Planned words" : "Scene minutes"}
              value={v.minutes}
              set={(minutes) => patch({ minutes })}
            />
            {s.format === "Game" && (
              <Num
                label="Gameplay minutes"
                value={v.play}
                set={(play) => patch({ play })}
              />
            )}
            <label>
              3D depth · {v.z}
              <input
                type="range"
                min="-500"
                max="500"
                value={v.z}
                onChange={(e) => patch({ z: +e.target.value })}
              />
            </label>
          </div>
        </>
      )}
      {tab === "Image" && <ImageChooser s={s} c={v} patch={patch} />}
      {tab === "Elements" && (
        <>
          <input
            type="search"
            placeholder="Filter story elements"
            aria-label="Filter story elements"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          {categories.map((k) => {
            const all = s.items.filter((p) => p.kind === k);
            const current = all.filter((p) => v.refs.includes(p.id));
            const rest = all.filter(
              (p) =>
                !v.refs.includes(p.id) &&
                p.name.toLowerCase().includes(q.trim().toLowerCase()),
            );
            function tag(p: Item) {
              const on = v.refs.includes(p.id);
              return (
                <button
                  key={p.id}
                  aria-pressed={on}
                  className={on ? "on" : ""}
                  onClick={() => {
                    if (k === "Locations") newPlace(null);
                    patch({
                      refs: on
                        ? v.refs.filter((id) => id !== p.id)
                        : [...v.refs, p.id],
                      ...(k === "Locations" ? { narration: false } : {}),
                    });
                  }}
                >
                  {k === "Characters" && <Avatar p={p} />}
                  {p.name}
                </button>
              );
            }
            return (
              <div key={k} className="elementGroup">
                <h4>
                  {k} · {current.length} in scene
                </h4>
                <div className="tags">
                  {current.map(tag)}
                  <button onClick={() => saveScene(() => open("item", k))}>
                    <Plus />
                    New
                  </button>
                </div>
                {rest.length > 0 &&
                  (q.trim() || rest.length <= 6 ? (
                    <div className="tags available">{rest.map(tag)}</div>
                  ) : (
                    <details>
                      <summary>
                        Show {rest.length} other {k.toLowerCase()}
                      </summary>
                      <div className="tags available">{rest.map(tag)}</div>
                    </details>
                  ))}
              </div>
            );
          })}
        </>
      )}
      {tab === "Links" && (
        <>
          <p>
            Click a connection to edit it. Draw more using the ports on the
            canvas.
          </p>
          {linked.map((e) => (
            <button
              className="entry"
              key={s.edges.indexOf(e)}
              onClick={() =>
                saveScene(() => open("edge", String(s.edges.indexOf(e))))
              }
            >
              {s.scenes.find((c) => c.id === e.from)?.title}
              <ArrowRight />
              {s.scenes.find((c) => c.id === e.to)?.title}
            </button>
          ))}
        </>
      )}
      <div className="row wrap">
        <button
          className="magic"
          onClick={() => saveScene(() => open("decision", v.id))}
        >
          <Split />
          Decisions {v.choices?.length || ""}
        </button>
        <button onClick={() => saveScene(() => open("writer", v.id))}>
          <Sparkles />
          Co-writer
        </button>
        <button onClick={() => saveScene(() => reveal(v.id))}>
          <Focus />
          Locate
        </button>
      </div>
      <div className="actions sticky">
        <button
          className="danger"
          disabled={!s.scenes.includes(c)}
          title="Delete scene"
          onClick={() => {
            change((d) => removeScenes(d, new Set([v.id])));
            close();
            select([]);
          }}
        >
          <Trash2 />
        </button>
        <button
          title="Duplicate scene"
          onClick={() => {
            change((d) => {
              d.scenes.push(duplicateScene(v));
              order(d);
            });
            close();
          }}
        >
          <Copy />
        </button>
        <div className="grow" />
        <button onClick={close}>Cancel</button>
        <button className="primary" onClick={() => saveScene()}>
          Save scene
        </button>
      </div>
    </>
  );
}
function Decisions({
  s,
  c,
  change,
  open,
  version,
  engine,
  chooseEngine,
}: WriterOptions & {
  s: Story;
  c: Scene;
  change: Change;
  open: Open;
  version: (s: Story, n: string) => void;
}) {
  const links = s.edges
    .filter((e) => e.from === c.id)
    .map((e) => s.scenes.find((x) => x.id === e.to)!);
  const [list, set] = useState<Decision[]>(
    c.choices?.length
      ? c.choices
      : links.length
        ? links.map((n) => ({ label: n.title, next: n.id, outcome: n.summary }))
        : [{ label: "New choice", next: "", outcome: "" }],
  );
  const [i, pick] = useState(0),
    cur = list[i];
  const { base, decision, omitted } = prepare(s, c.id, cur);
  const patch = (p: Partial<Decision>) =>
    set(list.map((v, j) => (i === j ? { ...v, ...p } : v)));
  function applyDecisions(d: Story) {
    const scene = d.scenes.find((x) => x.id === c.id)!;
    scene.choices = structuredClone(list);
    for (const choice of list)
      if (choice.characterId && !scene.refs.includes(choice.characterId))
        scene.refs.push(choice.characterId);
  }
  function saveChoices() {
    change(applyDecisions);
    open("scene", c.id);
  }
  return (
    <>
      <small>AFTER {c.title.toUpperCase()}</small>
      <div className="tags">
        {list.map((v, j) => (
          <button
            key={j}
            className={j === i ? "on" : ""}
            onClick={() => pick(j)}
          >
            {v.label || "Choice " + (j + 1)}
          </button>
        ))}
        <button
          onClick={() => {
            set([...list, { label: "", next: "", outcome: "" }]);
            pick(list.length);
          }}
        >
          <Plus />
          Alternative
        </button>
      </div>
      <DecisionMaker
        s={s}
        c={c}
        value={cur.characterId}
        set={(characterId) => patch({ characterId })}
      />
      <Field
        label="Decision"
        value={cur.label}
        set={(label) => patch({ label })}
      />
      <label>
        Follow route
        <select
          value={cur.next}
          onChange={(e) => patch({ next: e.target.value })}
        >
          <option value="">Keep all outgoing branches</option>
          {links.map((v) => (
            <option value={v.id} key={v.id}>
              {v.title}
            </option>
          ))}
        </select>
      </label>
      <Field
        area
        label="Immediate consequence"
        value={cur.outcome}
        set={(outcome) => patch({ outcome })}
      />
      {list.length > 1 && (
        <button
          onClick={() => {
            set(list.filter((_, j) => i !== j));
            pick(0);
          }}
        >
          Remove alternative
        </button>
      )}
      {omitted > 0 && (
        <small>
          {omitted} scenes exclusive to other routes are omitted from this
          version.
        </small>
      )}
      <button onClick={saveChoices}>Save choices</button>
      <ReflowPanel
        key={JSON.stringify([i, cur])}
        engine={engine}
        chooseEngine={chooseEngine}
        s={base}
        t={decision}
        disabled={!cur.label.trim() || !cur.outcome.trim()}
        action="Create version"
        save={(draft) => version(draft, cur.label)}
      />
    </>
  );
}
function Manage({
  s,
  type,
  id,
  change,
  open,
  close,
  reveal,
  journey,
  selected,
  select,
  q,
  search,
}: Common & {
  type: string;
  id: string;
  selected: string[];
  journey: (person: string) => void;
  q: string;
  search: (q: string) => void;
}) {
  const [v, set] = useState(s),
    [count, numberSet] = useState(10);
  const obj = s.items.find((p) => p.id === id);
  const [p, update] = useState<Item>(() => obj || item(id as Kind, ""));
  const [r, setArc] = useState(
    () => s.arcs.find((a) => a.id === id) || arc("", s.arcs.length),
  );
  const [a, setAct] = useState(
    () => s.acts.find((a) => a.id === id) || act(""),
  );
  const [line, edit] = useState(() => s.edges[+id]);
  const [people, mark] = useState<string[]>([]);
  const [section, to] = useState(""),
    [band, groupBy] = useState(""),
    [rename, replace] = useState(true);
  const matches = (text: string) =>
    text.toLowerCase().includes(q.toLowerCase());
  const filter = (
    <input
      autoFocus
      placeholder="Search…"
      value={q}
      onChange={(e) => search(e.target.value)}
    />
  );
  function done(fn: (s: Story) => void, fit = false) {
    change(fn);
    select([]);
    if (fit) reveal("");
    else close();
  }
  const saveBtn = (fn: (s: Story) => void, disabled = false, fit = false) => (
    <button
      className="primary"
      disabled={disabled}
      onClick={() => done(fn, fit)}
    >
      Save changes
    </button>
  );
  const remove = (fn: (s: Story) => void, disabled = false) => (
    <button className="danger" disabled={disabled} onClick={() => done(fn)}>
      <Trash2 />
      Delete
    </button>
  );
  if (type === "layout")
    return (
      <>
        <p>
          Arrange the whole story without changing its text, choices or reading
          order. Undo restores your previous positions.
        </p>
        <button
          className="primary"
          onClick={() => done((d) => organizeFlow(d, "auto"), true)}
        >
          <Network /> Auto layout &amp; fit
        </button>
        <button onClick={() => done((d) => organizeFlow(d, "sections"), true)}>
          <Layers /> Group by section
        </button>
        <button onClick={() => done((d) => organizeFlow(d, "arcs"), true)}>
          <GitBranch /> Group by story arc
        </button>
        {s.scenes.length > 0 && (
          <button
            onClick={() => done((d) => organizeFlow(d, "freeform"), true)}
          >
            <History />
            {hasLegacyLayout(s)
              ? "Restore original card positions"
              : "Use original grid"}
          </button>
        )}
        <button onClick={() => open("sections")}>Manage sections</button>
        <button onClick={() => open("help")}>Flow controls</button>
      </>
    );
  if (type === "overview" || type === "length") {
    const stat = totals(v),
      fmt = (n: number) => duration(n, isBook(v));
    return (
      <>
        {type === "overview" && (
          <>
            <Field
              label="Story title"
              value={v.title}
              set={(title) => set({ ...v, title })}
            />
            <Field
              label="Theme or central question"
              value={v.theme}
              set={(theme) => set({ ...v, theme })}
            />
            <Field
              area
              label="Premise"
              value={v.prompt}
              set={(prompt) => set({ ...v, prompt })}
            />
            <small>
              {s.structure} · {s.scenes.length} scenes · {s.items.length}{" "}
              elements
            </small>
          </>
        )}
        <Specs
          o={v}
          set={(o) => {
            const d = structuredClone(v);
            if (o.format) changeFormat(d, o.format);
            set({ ...d, ...o });
          }}
        />
        <div className={"meter " + (stat.over ? "warn" : "")}>
          <b>
            {stat.over
              ? "Over target by " +
                fmt(Math.max(stat.plan, stat.draft) - v.target)
              : "Within target"}
          </b>
          <p>
            Planned {fmt(stat.plan)} · Draft {fmt(stat.draft)} · Target{" "}
            {fmt(v.target)}
          </p>
          <div className="track">
            <div
              style={{
                width: Math.min(100, (stat.plan / v.target) * 100) + "%",
              }}
            />
          </div>
        </div>
        <p>
          {stat.count.toLocaleString()} draft words.{" "}
          {isBook(v)
            ? "Plans use the word budget assigned to each scene."
            : "Draft time estimates 140 words per minute excluding speaker cues. Adjust scene plans for action and pauses."}{" "}
          {v.format === "Game" &&
            fmt(stat.play) + " of gameplay included. A day is 24 hours."}{" "}
          Totals include all branches in this version.
        </p>
        {v.acts.map((a) => (
          <div className="row" key={a.id}>
            {a.name}
            <div className="grow" />
            {fmt(
              totals(
                v,
                v.scenes.filter((c) => c.act === a.id),
              ).plan,
            )}
          </div>
        ))}
        {saveBtn((d) => Object.assign(d, v), !v.title.trim() || !v.target)}
      </>
    );
  }
  if (categories.includes(type as Kind))
    return (
      <>
        {filter}
        <div className="row">
          <button className="primary" onClick={() => open("item", type)}>
            <Plus />
            New {type.slice(0, -1).toLowerCase()}
          </button>
          {type === "Characters" && (
            <>
              <Num label="Generate" value={count} set={numberSet} max={500} />
              <button
                disabled={!count}
                onClick={() => change((d) => addCast(d, Math.floor(count)))}
              >
                Add {count}
              </button>
            </>
          )}
        </div>
        {s.items
          .filter((p) => p.kind === type && matches(p.name + " " + p.notes))
          .map((p) => (
            <div key={p.id} className="row">
              <button className="entry" onClick={() => open("item", p.id)}>
                {p.kind === "Characters" && <Avatar p={p} />}
                <div>
                  <b>{p.name}</b>
                  <p>{p.role || p.notes}</p>
                </div>
              </button>
              <button title="Highlight scenes" onClick={() => reveal(p.id)}>
                <Focus />
              </button>
            </div>
          ))}
      </>
    );
  if (type === "item")
    return (
      <>
        <Field
          label={p.kind + " · Name"}
          value={p.name}
          set={(name) => update({ ...p, name })}
        />
        <Field
          label={p.kind === "Characters" ? "Role" : "Function in story"}
          value={p.role}
          set={(role) => update({ ...p, role })}
        />
        <Field
          area
          rows={5}
          label={
            p.kind === "Characters"
              ? "Motivation, flaw, voice and transformation"
              : "Notes"
          }
          value={p.notes}
          set={(notes) => update({ ...p, notes })}
        />
        {p.kind === "Characters" && (
          <div className="tags">
            {Array.from({ length: 9 }, (_, i) => (
              <button
                key={i}
                onClick={() => update({ ...p, pic: i - 1 })}
                className={p.pic === i - 1 ? "on" : ""}
              >
                <Avatar p={{ ...p, pic: i - 1 }} />
              </button>
            ))}
          </div>
        )}
        {obj && obj.name !== p.name && (
          <label className="check">
            <input
              type="checkbox"
              checked={rename}
              onChange={(e) => replace(e.target.checked)}
            />
            Update full name in scene drafts and notes
          </label>
        )}
        {obj && p.kind === "Characters" && (
          <button onClick={() => journey(id)}>
            <Footprints /> Character journey
          </button>
        )}
        {obj && (
          <button onClick={() => reveal(id)}>
            <Focus />
            Highlight {s.scenes.filter((c) => c.refs.includes(id)).length}{" "}
            scenes
          </button>
        )}
        <div className="actions">
          {obj &&
            remove((d) => {
              d.items = d.items.filter((i) => i.id !== id);
              d.scenes.forEach(
                (c) => (c.refs = c.refs.filter((a) => a !== id)),
              );
            })}
          {saveBtn((d) => {
            if (obj) {
              d.items[d.items.findIndex((v) => v.id === id)] = p;
              if (rename && obj.name && obj.name !== p.name) {
                const swap = (value: string) =>
                  value
                    .split(obj.name)
                    .join(p.name)
                    .split(obj.name.toUpperCase())
                    .join(p.name.toUpperCase());
                d.prompt = swap(d.prompt);
                for (const v of d.scenes) {
                  v.text = swap(v.text);
                  v.summary = swap(v.summary);
                  v.title = swap(v.title);
                  v.choices?.forEach((x) => {
                    x.label = swap(x.label);
                    x.outcome = swap(x.outcome);
                  });
                }
                for (const it of d.items) it.notes = swap(it.notes);
              }
            } else d.items.push(p);
          }, !p.name.trim())}
        </div>
      </>
    );
  if (type === "sections" || type === "arcs") {
    const sections = type === "sections",
      k = sections ? "act" : "arc";
    return (
      <>
        <button className="primary" onClick={() => open(k)}>
          <Plus />
          Add {sections ? "section" : "arc"}
        </button>
        {(sections ? s.acts : s.arcs).map((v) => (
          <div className="row" key={v.id}>
            <button className="entry" onClick={() => open(k, v.id)}>
              {v.name}
              <small>
                {s.scenes.filter((c) => c[k] === v.id).length} scenes
              </small>
            </button>
            <button title="Fit and highlight" onClick={() => reveal(v.id)}>
              <Focus />
            </button>
          </div>
        ))}
      </>
    );
  }
  if (type === "act") {
    const idx = s.acts.findIndex((x) => x.id === id),
      group = s.scenes.filter((c) => c.act === id);
    function shift(dir: number) {
      done((d) => {
        d.acts.splice(idx, 1);
        d.acts.splice(idx + dir, 0, a);
        order(d);
        organizeFlow(d, "sections");
      }, true);
    }
    return (
      <>
        <Field
          label="Section title"
          value={a.name}
          set={(name) => setAct({ ...a, name })}
        />
        {id && (
          <>
            <div className="row">
              <button disabled={!idx} onClick={() => shift(-1)}>
                <ArrowUp />
                Earlier
              </button>
              <button
                disabled={idx === s.acts.length - 1}
                onClick={() => shift(1)}
              >
                <ArrowDown />
                Later
              </button>
              <button onClick={() => reveal(id)}>
                <Focus />
                Fit
              </button>
            </div>
            <button
              disabled={!group.length}
              onClick={() => {
                select(group.map((c) => c.id));
                open("batch");
              }}
            >
              Select all {group.length} scenes
            </button>
            <p>
              Deleting this section also removes its {group.length} scenes. Undo
              is available.
            </p>
          </>
        )}
        <div className="actions">
          {id &&
            remove((d) => {
              d.acts.splice(idx, 1);
              removeScenes(d, new Set(group.map((c) => c.id)));
            }, s.acts.length === 1)}
          {saveBtn((d) => {
            if (id) d.acts[idx] = a;
            else d.acts.push(a);
          }, !a.name.trim())}
        </div>
      </>
    );
  }
  if (type === "arc")
    return (
      <>
        <Field
          label="Arc title"
          value={r.name}
          set={(name) => setArc({ ...r, name })}
        />
        <Field
          area
          label="Dramatic question & resolution"
          value={r.notes}
          set={(notes) => setArc({ ...r, notes })}
        />
        <div className="row">
          {colors.map((c) => (
            <button
              key={c}
              style={{ background: c, width: 34 }}
              onClick={() => setArc({ ...r, color: c })}
            >
              {r.color === c && <Check />}
            </button>
          ))}
        </div>
        {id && (
          <p>
            Deleting an arc transfers its scenes and links to the first
            remaining arc.
          </p>
        )}
        <div className="actions">
          {id &&
            remove((d) => {
              d.arcs = d.arcs.filter((v) => v.id !== id);
              for (const c of [...d.scenes, ...d.edges])
                if (c.arc === id) c.arc = d.arcs[0].id;
            }, s.arcs.length === 1)}
          {saveBtn((d) => {
            if (id) d.arcs[d.arcs.findIndex((v) => v.id === id)] = r;
            else d.arcs.push(r);
          }, !r.name.trim())}
        </div>
      </>
    );
  if (type === "batch")
    return (
      <>
        <p>
          {selected.length} scenes selected. Drag a selected card to move the
          group.
        </p>
        <button className="magic" onClick={() => open("generate")}>
          Generate selection
        </button>
        <div className="tags">
          {s.items
            .filter((p) => p.kind === "Characters")
            .map((p) => (
              <button
                key={p.id}
                className={people.includes(p.id) ? "on" : ""}
                onClick={() =>
                  mark(
                    people.includes(p.id)
                      ? people.filter((x) => x !== p.id)
                      : [...people, p.id],
                  )
                }
              >
                {p.name}
              </button>
            ))}
        </div>
        <button
          disabled={!people.length}
          onClick={() =>
            done((d) => {
              for (const c of d.scenes)
                if (selected.includes(c.id))
                  c.refs = [...new Set([...c.refs, ...people])];
            })
          }
        >
          Assign cast to selection
        </button>
        <label>
          Story arc for this group
          <select value={band} onChange={(e) => groupBy(e.target.value)}>
            <option value="">Choose story arc</option>
            {s.arcs.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={!band}
          onClick={() => done((d) => assignArc(d, selected, band), true)}
        >
          Assign to arc
        </button>
        <label>
          Move to section
          <select value={section} onChange={(e) => to(e.target.value)}>
            <option value="">Choose section</option>
            {s.acts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={!section}
          onClick={() =>
            done((d) => {
              d.scenes.forEach((c) => {
                if (selected.includes(c.id)) c.act = section;
              });
              order(d);
              organizeFlow(d, "sections");
            }, true)
          }
        >
          Move & organize
        </button>
        <button
          className="danger"
          onClick={() => done((d) => removeScenes(d, new Set(selected)))}
        >
          Delete {selected.length} scenes
        </button>
      </>
    );
  if (type === "edge" && line)
    return (
      <>
        <p>
          {s.scenes.find((c) => c.id === line.from)?.title} →{" "}
          {s.scenes.find((c) => c.id === line.to)?.title}
        </p>
        <Field
          label="Cause or consequence"
          value={line.note}
          set={(note) => edit({ ...line, note })}
        />
        <label>
          Arc
          <select
            value={line.arc}
            onChange={(e) => edit({ ...line, arc: e.target.value })}
          >
            {s.arcs.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <div className="actions">
          {remove((d) => {
            const [e] = d.edges.splice(+id, 1);
            const c = d.scenes.find((c) => c.id === e.from)!;
            c.choices = c.choices?.filter((v) => v.next !== e.to);
          })}
          {saveBtn((d) => (d.edges[+id] = line))}
        </div>
      </>
    );
  return null;
}
function Writer({
  s,
  id,
  provider,
  token,
  model,
  change,
  open,
  close,
}: Pick<Common, "s" | "open" | "change" | "close"> & {
  id: string;
  provider: string;
  token: string;
  model: string;
}) {
  const [k, set] = useState(id || s.scenes[0]?.id),
    [prompt, ask] = useState(""),
    [draft, write] = useState(""),
    [busy, wait] = useState(false),
    [err, error] = useState(""),
    [mode, style] = useState(s.mode);
  const c = s.scenes.find((c) => c.id === k);
  if (!c) return <p>Add a scene to start writing.</p>;
  async function generate() {
    if (!c) return;
    error("");
    wait(true);
    try {
      write(
        provider === "Offline"
          ? localDraft(s, c, mode, prompt)
          : await writeScene(
              { provider, token, model },
              sceneRequest(s, c, mode, prompt),
            ),
      );
    } catch (e) {
      error(
        e instanceof Error
          ? e.message
          : "Could not generate. Check the local server.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <Meter provider={provider} model={model} />
      {provider !== "Offline" && (
        <small className="costSplit">
          Estimated draft · ≈{" "}
          {estimateLabel({ provider, model }, [
            draftEstimate(s, c, mode, prompt),
          ])}
        </small>
      )}
      <label>
        Scene
        <select
          disabled={busy}
          value={k}
          onChange={(e) => {
            set(e.target.value);
            write("");
          }}
        >
          {s.scenes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </label>
      <Choice
        label="Writing style"
        values={["Mixed", "Narrative", "Dialogue", "Outline"]}
        value={mode}
        set={style}
      />
      <Field
        area
        label={
          provider === "Offline"
            ? "Add a story beat"
            : "Direction for " + provider
        }
        value={prompt}
        set={ask}
      />
      <p>
        {provider === "Offline"
          ? "Local writing exercise using this scene’s details."
          : "Send this scene, its linked elements, theme and premise to " +
            provider +
            "."}
      </p>
      <div className="row">
        <button onClick={() => open("settings")}>
          <Settings2 />
          {provider}
        </button>
        <button
          className="primary"
          disabled={
            busy ||
            (provider !== "Offline" &&
              (!model || (!local && !auth.currentUser)))
          }
          onClick={generate}
        >
          {busy ? "Writing…" : "Draft a scene"}
        </button>
      </div>
      {err && <p className="warn">{err}</p>}
      {draft && (
        <>
          <Field
            area
            rows={7}
            label={"Preview · " + words(draft) + " words"}
            value={draft}
            set={write}
          />
          <div className="actions">
            {["Append", "Replace"].map((label) => (
              <button
                key={label}
                disabled={busy}
                onClick={() => {
                  change((d) => {
                    d.scenes.find((c) => c.id === k)!.text =
                      (label === "Append" ? c.text + "\n\n" : "") + draft;
                  });
                  close();
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
function DocumentView({
  s,
  view,
  open,
  change,
  editText,
  add,
  reveal,
}: {
  s: Story;
  view: string;
  open: Open;
  editText: (c: Scene, text: string) => void;
  change: (fn: (d: Story) => void, typing?: boolean) => void;
  add: (x: number, y: number, a: string) => void;
  reveal: (id: string) => void;
}) {
  const [q, search] = useState("");
  const script = view === "Script";
  function shift(c: Scene, dir: number) {
    change((d) => {
      const i = s.scenes.indexOf(c),
        j = i + dir;
      d.scenes[i].act = d.scenes[j].act;
      d.scenes.splice(j, 0, ...d.scenes.splice(i, 1));
      order(d);
    });
  }
  return (
    <main className="doc">
      <div className="homebody">
        <div className="row wrap">
          <h1>{view}</h1>
          {!!s.scenes.length && (
            <button className="secondary" onClick={() => open("writing")}>
              <Feather />
              Writing room
            </button>
          )}
          <div className="grow" />
          <input
            placeholder="Find a scene"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          <button onClick={() => open("length")}>
            <Clock3 />
            {duration(totals(s).plan, isBook(s))}
          </button>
        </div>
        {s.acts.map((a) => (
          <section key={a.id}>
            <div className="row">
              <button onClick={() => open("act", a.id)}>
                <h3>{a.name}</h3>
              </button>
              <button onClick={() => add(0, 0, a.id)}>
                <Plus />
                Add scene
              </button>
            </div>
            {s.scenes.map((c, i) =>
              c.act !== a.id ||
              (q &&
                ![c.title, c.summary, c.text]
                  .join(" ")
                  .toLowerCase()
                  .includes(q.toLowerCase())) ? null : script ? (
                <div key={c.id} className="sheet">
                  {!c.alternative && (
                    <button
                      className="roomLink"
                      title="Focus on this scene"
                      onClick={() => open("writing", c.id)}
                    >
                      <Feather />
                    </button>
                  )}
                  <button onClick={() => open("scene", c.id)}>
                    {heading(s, c)}
                  </button>
                  <textarea
                    placeholder={c.summary || "Write action or dialogue…"}
                    value={c.text}
                    rows={Math.min(
                      40,
                      Math.max(6, c.text.split("\n").length + 3),
                    )}
                    onChange={(e) => editText(c, e.target.value)}
                  />
                </div>
              ) : (
                <div key={c.id} className="row outline">
                  <button className="entry" onClick={() => open("scene", c.id)}>
                    <div className="thumb">
                      <SceneArt s={s} c={c} />
                    </div>
                    <div>
                      <small>
                        {number(i)} · {c.beat}
                      </small>
                      <b>{c.title}</b>
                      <p>{c.summary}</p>
                    </div>
                  </button>
                  <button title="Locate" onClick={() => reveal(c.id)}>
                    <Focus />
                  </button>
                  <button
                    title="Earlier"
                    disabled={!i}
                    onClick={() => shift(c, -1)}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    title="Later"
                    disabled={i === s.scenes.length - 1}
                    onClick={() => shift(c, 1)}
                  >
                    <ArrowDown />
                  </button>
                </div>
              ),
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Root />);

function PlayStory({
  start,
  s,
  open,
  applyIcons,
}: {
  s: Story;
  open: Open;
  start: string;
  applyIcons: (pack: Pack) => void;
}) {
  const [styles, showStyles] = useState(false);
  const [visits, go] = useState([
    { scene: s.scenes.find((v) => v.id === start) ?? s.scenes[0], result: "" },
  ]);
  const { scene: c, result } = visits.at(-1)!;
  const path = visits.map((v) => v.scene);
  const previousChoice = visits.findLastIndex(
    (v, i) => i < visits.length - 1 && (v.scene.choices?.length ?? 0) > 1,
  );
  const objectives =
    s.format === "Game"
      ? s.items.filter((p) => p.kind === "Goals" && c.refs.includes(p.id))
      : [];
  const next = s.edges
    .filter((e) => e.from === c.id)
    .map((e) => s.scenes.find((v) => v.id === e.to)!);
  const choices =
    c.choices?.filter((d) => d.next && next.some((v) => v.id === d.next)) || [];
  const step = (id: string, text = "") => {
    const v = s.scenes.find((c) => c.id === id);
    if (v?.alternative?.step === 0) return open("scenarios", v.id);
    if (v) go([...visits, { scene: v, result: text }]);
  };
  const cost = totals(s, path);
  const location = s.items.find(
    (p) => p.kind === "Locations" && c.refs.includes(p.id),
  );
  const top = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    top.current?.closest("dialog")?.scrollTo(0, 0);
  }, [visits, styles]);
  if (styles)
    return (
      <Styles
        s={s}
        start={c}
        cancel={() => showStyles(false)}
        apply={(v) => {
          applyIcons(v);
          showStyles(false);
        }}
      />
    );
  return (
    <>
      <div className="row wrap" ref={top}>
        <small>
          {path.length} visited · {duration(cost.plan, isBook(s))}
        </small>
        <div className="grow" />
        <button title="Scene icons" onClick={() => showStyles(true)}>
          Icons
        </button>
        <button
          disabled={path.length < 2}
          onClick={() => go(visits.slice(0, -1))}
        >
          <ArrowLeft />
          Back
        </button>
        <button onClick={() => go([{ scene: s.scenes[0], result: "" }])}>
          Restart
        </button>
      </div>
      {location?.gameMap && (
        <Timeline
          s={s}
          path={path}
          rewind={(index) => go(visits.slice(0, index + 1))}
        />
      )}
      <div className={s.format === "Game" ? "gameHeading" : "playHeading"}>
        <div className="playart">
          <SceneArt s={s} c={c} />
        </div>
        <div className="playPlace">
          <h2>{c.title}</h2>
          {location && <small>{location.name}</small>}
        </div>
      </div>
      {result && <em>{result}</em>}
      {objectives.length > 0 && (
        <div className="playGoals">
          <Target aria-hidden="true" />
          <div>
            <strong>
              Objective{c.play > 0 && " · " + duration(c.play) + " gameplay"}
            </strong>
            {objectives.map((goal) => (
              <div key={goal.id}>{goal.name}</div>
            ))}
          </div>
        </div>
      )}
      <div className="readingText">
        {(c.text || c.summary || "No draft yet.")
          .split(/\n{2,}/)
          .map((para, i) => {
            const [cue, ...lines] = para.split("\n");
            return lines.length && /^[A-Z][A-Z0-9 .’'()_-]{0,40}$/.test(cue) ? (
              <div key={i} className="spoken">
                <b>{cue}</b>
                {lines.join("\n")}
              </div>
            ) : (
              <div key={i}>{para}</div>
            );
          })}
      </div>
      {choices.map((d, i) => (
        <button
          key={i}
          className="entry"
          onClick={() => step(d.next, d.outcome)}
        >
          <GitBranch />
          {choiceLabel(s, d)}
        </button>
      ))}
      {next
        .filter((v) => !choices.some((d) => d.next === v.id))
        .map((v) => (
          <button className="entry" key={v.id} onClick={() => step(v.id)}>
            <ArrowRight />
            {v.title}
          </button>
        ))}
      {!next.length && (
        <>
          <b>End of route</b>
          {previousChoice >= 0 && (
            <button onClick={() => go(visits.slice(0, previousChoice + 1))}>
              <Undo2 /> Replay last decision
            </button>
          )}
          <button
            onClick={() =>
              download(
                {
                  ...s,
                  scenes: path.map((v) => ({
                    ...v,
                    alternative: undefined,
                    act: "route",
                  })),
                  acts: [{ id: "route", name: "Selected route" }],
                  title: s.title + " · " + c.title,
                },
                "fountain",
              )
            }
          >
            {" "}
            <Download /> Download this route
          </button>
        </>
      )}
      <button onClick={() => open("decision", c.id)}>
        <Split />
        Explore alternate decisions
      </button>
    </>
  );
}
