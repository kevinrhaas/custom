import { useLayoutEffect, useRef, useState } from "react";
import { RotateCcw, X } from "lucide-react";
import type { MapId } from "./types";
import { walkURL } from "./chicago";
import { Overture } from "./Overture";
import "./world.css";

type WorldProps = {
  year: MapId;
  anchor: string;
  jump?: number;
  onPosition: (e: number, n: number) => void;
  onClose: () => void;
};

// Mount only after an explicit request. Years require separate renderer boots,
// but moving to a different lead on the same map never reloads its models.
export function World(props: WorldProps) {
  const [retry, reset] = useState(0);
  return (
    <Walk
      key={props.year + ":" + retry}
      {...props}
      retry={() => reset((i) => i + 1)}
    />
  );
}

const channel = "storyloom.walk";
function Walk({
  year,
  anchor,
  jump = 0,
  onPosition,
  onClose,
  retry,
}: WorldProps & { retry: () => void }) {
  const target = new URL(walkURL(year, anchor)).searchParams;
  const spot = target.get("anchor") ?? "";
  const [src] = useState(() => "./burnt-walk.html?" + target);
  const [phase, setPhase] = useState<"loading" | "ready" | "error" | "webgl">(
    "loading",
  );
  const [progress, report] = useState(0);
  const iframe = useRef<HTMLIFrameElement>(null);
  const current = useRef({ spot, onPosition });
  const previous = useRef(jump);
  useLayoutEffect(() => {
    current.current = { spot, onPosition };
  }, [spot, onPosition]);
  useLayoutEffect(() => {
    // Messages into the opaque sandbox contain only public map identifiers.
    if (phase === "ready" && spot) {
      iframe.current?.contentWindow?.postMessage(
        { channel, year, anchor: spot, recenter: previous.current !== jump },
        "*",
      );
      previous.current = jump;
    }
  }, [phase, year, spot, jump]);

  useLayoutEffect(() => {
    let booted = false;
    // A large year can take several minutes. Time out a stalled download,
    // not one that is still making progress.
    const stalled = () => setPhase("error");
    let timeout = window.setTimeout(stalled, 120_000);
    function receive(e: MessageEvent) {
      if (
        !iframe.current ||
        e.source !== iframe.current.contentWindow ||
        e.origin !== "null" ||
        e.data?.channel !== channel ||
        e.data.year !== year
      )
        return;
      const message = e.data;
      if (
        message.type === "position" &&
        booted &&
        message.anchor === current.current.spot &&
        Number.isFinite(message.e) &&
        Number.isFinite(message.n)
      ) {
        current.current.onPosition(message.e, message.n);
      } else if (message.type === "ready") {
        booted = true;
        clearTimeout(timeout);
        setPhase("ready");
      } else if (
        message.type === "loading" &&
        !booted &&
        Number.isFinite(message.value)
      ) {
        clearTimeout(timeout);
        timeout = window.setTimeout(stalled, 120_000);
        report(Math.min(100, Math.max(0, message.value)));
      } else if (message.type === "error") {
        clearTimeout(timeout);
        setPhase(message.reason === "webgl" ? "webgl" : "error");
      }
    }
    window.addEventListener("message", receive);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("message", receive);
    };
  }, [year]);

  const failed = phase === "error" || phase === "webgl";
  return (
    <div className="burntWorld">
      <div className="burntWorldTools">
        <b>Chicago 4D · {year === "1893_downtown" ? "1893 Downtown" : year}</b>
        {phase === "ready" && (
          <span>Click to look · WASD to move · Esc to release</span>
        )}
        <button onClick={onClose} title="Close walk">
          <X />
          Close walk
        </button>
      </div>
      {failed ? (
        <div className="burntWorldStatus" role="alert">
          <b>
            {phase === "webgl"
              ? "This walk needs WebGL 2."
              : "Chicago 4D couldn’t load this walk."}
          </b>
          <span>Close the walk to continue your story.</span>
          <button onClick={retry}>
            <RotateCcw />
            Try again
          </button>
        </div>
      ) : (
        <div className="burntWorldView">
          <iframe
            title="Chicago 4D free roam"
            ref={iframe}
            sandbox="allow-scripts allow-pointer-lock"
            allow="autoplay 'none'; microphone 'none'; camera 'none'; geolocation 'none'"
            referrerPolicy="no-referrer"
            tabIndex={phase === "ready" ? 0 : -1}
            src={src}
          />
          {phase === "loading" && (
            <div className="burntWorldStatus" role="status">
              <Overture />
              <b>
                {progress >= 100 ? "Entering the city…" : "Loading Chicago 4D…"}
              </b>
              <progress
                value={progress || undefined}
                max="100"
                aria-label="Loading city"
              />
              <span>Large maps can take a few minutes to load.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
