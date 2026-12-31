import { useId } from "react";
import { Scissors, Clock4, AudioLines } from "lucide-react";

function Gear({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${r / 32})`}
      fill="none"
      stroke="currentColor"
    >
      <circle r="28" strokeWidth="8" strokeDasharray="5.5 5.5" />
      <circle r="24" strokeWidth="3" />
      <circle r="19" />
      <circle r="5" strokeWidth="3" />
      {Array.from({ length: 6 }, (_, i) => (
        <path
          key={i}
          d="M0 -6V-19"
          transform={`rotate(${60 * i})`}
          strokeWidth="3"
        />
      ))}
    </g>
  );
}

export function GameCover({ art }: { art: number }) {
  const id = useId();
  const [tone, brass, Mark] =
    art === 4
      ? (["#823514", "#ffc778", Clock4] as const)
      : art === 13
        ? (["#135555", "#8ff2dc", AudioLines] as const)
        : (["#60305a", "#ffbcda", Scissors] as const);
  return (
    <svg
      viewBox="0 0 400 152"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{ display: "block", width: "100%", height: "100%", color: brass }}
    >
      <defs>
        <radialGradient id={id}>
          <stop stopColor={tone} />
          <stop offset="1" stopColor="#131322" />
        </radialGradient>
        <pattern
          id={id + "-grid"}
          width="15"
          height="15"
          patternUnits="userSpaceOnUse"
        >
          <path d="M15 0H0V15" fill="none" stroke={brass} opacity=".15" />
        </pattern>
      </defs>
      <path fill={`url(#${id})`} d="M0 0H400V152H0Z" />
      <path fill={`url(#${id}-grid)`} d="M0 0H400V152H0Z" />
      {[0, 1].map((i) => (
        <g key={i} transform={i ? "translate(400) scale(-1 1)" : undefined}>
          <g opacity=".18">
            <Gear x={14} y={23} r={53} />
            <Gear x={74} y={98} r={44} />
            <Gear x={125} y={131} r={17} />
          </g>
          <g fill="none" stroke={brass} opacity=".62">
            <path d="M-1 96H32L52 76H144M-1 102H34L54 82H144M-1 54H75L90 69H142M-1 48H77L92 63H142" />
            <path
              strokeWidth="3"
              d="M61 45V57M67 45V57 M78 73V85M84 73V85M104 60V72M110 60V72"
            />
            <path
              strokeDasharray="2 5"
              d="M4 124H88L122 90H148M4 30H98L124 56H148"
            />
            <path d="M99 116h10l28-18h24 M98 36h12l23 12h20" />
            <circle cx="94" cy="116" r="3" />
            <circle cx="94" cy="36" r="3" />
          </g>
        </g>
      ))}
      <g transform="translate(200 76)" fill="none" stroke={brass}>
        <circle r="80" opacity=".25" />
        <circle r="69" strokeDasharray="1 4.42" strokeWidth="6" opacity=".55" />
        <circle r="63" opacity=".8" />
        <circle r="59" fill="#161524" />
        <circle r="53" strokeWidth="6" strokeDasharray="1.4 4.15" />
        <circle r="46" fill={`url(#${id})`} />
        <circle r="41" opacity=".4" />
        {[0, 90, 180, 270].map((a) => (
          <path
            key={a}
            transform={`rotate(${a})`}
            fill={brass}
            d="M-3 -62 0 -68 3 -62 0 -56Z"
          />
        ))}
        <Mark
          size={56}
          x="-28"
          y="-28"
          style={{ width: 56, height: 56 }}
          strokeWidth={1.25}
        />
      </g>
    </svg>
  );
}
