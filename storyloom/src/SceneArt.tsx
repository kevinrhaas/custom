import { useState, memo } from "react";
import { Check, Layers3, ChevronLeft, ChevronRight } from "lucide-react";
import {
  packs,
  libraries,
  defaultPack,
  searchSymbols,
  suggest,
  symbolFor,
  type Pack,
} from "./motifs";
import type { Story, Scene } from "./model";

function SymbolArt({
  pack,
  name,
  tint,
}: {
  pack: Pack;
  name: string;
  tint: string;
}) {
  return (
    <div
      className={"art symbolArt style-" + pack}
      style={{ "--tint": tint } as React.CSSProperties}
      data-symbol={name}
      data-library={pack}
      title={name + " · " + libraries[pack][0]}
    >
      <svg role="img" aria-label={name} className="sceneGlyph">
        <use href={"#motif-" + pack + "-" + name} />
      </svg>
    </div>
  );
}
export const SceneArt = memo(function SceneArt({
  s,
  c,
  small = false,
}: {
  s: Story;
  c?: Scene;
  small?: boolean;
}) {
  const tint = s.arcs.find((r) => r.id === c?.arc)?.color ?? "#bda6ff";
  if (!small && c?.showFrame && c.art >= 0) return <Art n={c.art} />;
  return (
    <SymbolArt
      name={c ? symbolFor(s, c) : "Scene"}
      pack={s.iconPack ?? defaultPack}
      tint={tint}
    />
  );
});

export function Styles({
  s,
  start,
  apply,
  cancel,
}: {
  s: Story;
  start?: Scene;
  apply: (v: Pack) => void;
  cancel: () => void;
}) {
  const [pack, pick] = useState(s.iconPack ?? defaultPack);
  const [pos, go] = useState(
    Math.max(
      0,
      s.scenes.findIndex((c) => c.id === start?.id),
    ),
  );
  const c = s.scenes[pos],
    name = c ? symbolFor(s, c) : "Scene";
  const tint = s.arcs.find((r) => r.id === c?.arc)?.color ?? "#a280ff";
  return (
    <div className="styleChooser">
      <div className="stylePreview">
        <SymbolArt pack={pack} name={name} tint={tint} />
        {s.scenes.length > 1 && (
          <>
            <button
              aria-label="Previous preview"
              onClick={() => go((pos - 1 + s.scenes.length) % s.scenes.length)}
            >
              <ChevronLeft />
            </button>
            <button
              aria-label="Next preview"
              onClick={() => go((pos + 1) % s.scenes.length)}
            >
              <ChevronRight />
            </button>
          </>
        )}
      </div>
      <div className="styleCaption">
        <b>{c?.title || "New scene"}</b>
        <span>
          {name} · {libraries[pack][0]}
        </span>
      </div>
      <div className="styleShelf">
        {packs.map((key) => (
          <button
            key={key}
            aria-pressed={key === pack}
            className={key === pack ? "picked" : ""}
            onClick={() => pick(key)}
          >
            <SymbolArt pack={key} name={name} tint={tint} />
            <strong>{libraries[key][0]}</strong>
            {key === pack && <Check />}
          </button>
        ))}
      </div>
      <p>
        {libraries[pack][1]} · {searchSymbols("").length} symbols. Applies to
        this story across devices. To change one scene’s symbol, open its Image
        tab.
      </p>
      <div className="actions">
        <a href="./scene-icon-licenses.txt" target="_blank" rel="noreferrer">
          Icon credits
        </a>
        <button onClick={cancel}>Cancel</button>
        <button className="primary" onClick={() => apply(pack)}>
          Apply to story
        </button>
      </div>
    </div>
  );
}

export function ImageChooser({
  s,
  c,
  patch,
}: {
  s: Story;
  c: Scene;
  patch: (v: Partial<Scene>) => void;
}) {
  const [q, search] = useState("");
  const pack = s.iconPack ?? defaultPack;
  const tint = s.arcs.find((r) => r.id === c.arc)?.color ?? "#bda6ff";
  const options = searchSymbols(q);
  return (
    <>
      <button
        className={!c.symbol && !c.showFrame ? "on" : ""}
        onClick={() => patch({ symbol: undefined, showFrame: false })}
      >
        Automatic · {suggest(s, c)}
        {!c.symbol && !c.showFrame && <Check />}
      </button>
      <input
        placeholder="Find a symbol…"
        aria-label="Find a symbol"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      <div className="symbolGrid">
        {options.map((name) => (
          <button
            key={name}
            aria-pressed={!c.showFrame && c.symbol === name}
            className={!c.showFrame && c.symbol === name ? "picked" : ""}
            onClick={() => patch({ symbol: name, showFrame: false })}
          >
            <SymbolArt pack={pack} name={name} tint={tint} />
            <span>{name}</span>
          </button>
        ))}
      </div>
      {!options.length && <p>No matches. Try “letter”, “ship” or “meeting”.</p>}
      <details>
        <summary>Original artwork</summary>
        <div className="artlist">
          {Array.from({ length: 16 }, (_, i) => (
            <button
              key={i}
              aria-label={"Artwork " + (i + 1)}
              onClick={() => patch({ art: i, showFrame: true })}
              className={c.showFrame && c.art === i ? "picked" : ""}
            >
              <Art n={i} />
            </button>
          ))}
        </div>
      </details>
    </>
  );
}

export function Art({ n }: { n: number }) {
  if (n < 0)
    return (
      <div className="art abstract">
        <Layers3 size={35} />
      </div>
    );
  return (
    <div
      className="art"
      style={{
        backgroundImage: "url(./art/" + (n < 12 ? "frames" : "cast") + ".webp)",
        backgroundSize: n < 12 ? "300% 400%" : "200% 400%",
        backgroundPosition:
          n < 12
            ? (n % 3) * 50 + "% " + (Math.floor(n / 3) * 100) / 3 + "%"
            : (n % 2) * 100 + "% " + (n < 14 ? "66.667%" : "100%"),
      }}
    />
  );
}
