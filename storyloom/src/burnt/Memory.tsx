import { useId } from "react";
import { Overture } from "./Overture";
import "./memory.css";

const seq = (count: number) => Array.from({ length: count }, (_, i) => i);
const gold = "#e8b877",
  ink = "#091421";
const delay = (n: number) => ({ animationDelay: n + "s" });
const skies = [
  ["#081426", "#657476", "#ec986a"],
  ["#12182b", "#8b3839", "#ffc96b"],
  ["#102941", "#59879b", "#d9e6d9"],
  ["#102337", "#203241", "#37212a"],
  ["#060d22", "#1c3953", "#c57259"],
];

function Town({
  fire = false,
  winter = false,
}: {
  fire?: boolean;
  winter?: boolean;
}) {
  return (
    <>
      {seq(22).map((i) => {
        const x = i * 43 - 32,
          h = 60 + ((i * 53) % 80),
          y = 396 - h;
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <rect width="54" height={h} fill={winter ? "#46617a" : "#302536"} />
            <path
              d="M0 0L25 -24L54 0Z M6 -3V-26H13V-3Z"
              fill={winter ? "#25415a" : ink}
            />
            <path
              d="M-3 0L25 -24L56 0"
              fill="none"
              stroke={winter ? "#dbe5dd" : "#df8462"}
              strokeWidth={winter ? 6 : 1}
            />
            {seq(4).map((j) => (
              <path
                d={`M10 ${j * 24 + 10}v12m11 -12v12m11 -12v12`}
                key={j}
                stroke={j === i % 4 ? "#ffcd87" : "#172537"}
                strokeWidth="5"
              />
            ))}
          </g>
        );
      })}
      {!winter && (
        <path
          fill="#111827"
          d="M674 381V228H695L720 119L743 228H758V386ZM715 132V87H721V132M709 99H729V104H709Z"
        />
      )}
      {seq(18).map((i) => {
        const x = i * 49 - 17,
          y = 330 - ((i * 37) % 64);
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <path
              d="M0 0H57V164H0ZM6 0V-29H14V0M41 0V-19H49V0Z"
              fill={winter ? "#1d3249" : ink}
            />
            <path
              d="M-2 6H59M-1 -1H57"
              stroke={winter ? "#ecf2e8" : fire ? "#efa263" : "#a77358"}
              strokeWidth={winter ? 4 : 2}
            />
            {seq(4).map((j) => (
              <path
                key={j}
                d={`M9 ${j * 27 + 20}v14m12 -14v14m12 -14v14m12 -14v14`}
                stroke={
                  (i + j) % 3 === 0 ? (fire ? "#ff7b39" : "#f3c984") : "#283549"
                }
                strokeWidth="5"
                strokeDasharray="8 2 4 10"
              />
            ))}
          </g>
        );
      })}
      <path d="M-10 404H850V640H-10Z" fill={ink} />
    </>
  );
}
function Cable({ d, red = false }: { d: string; red?: boolean }) {
  return (
    <g fill="none" strokeLinecap="round">
      <path
        d={d}
        stroke="#020714"
        opacity=".73"
        strokeWidth="27"
        transform="translate(3 9)"
      />
      <path d={d} stroke={red ? "#4e1e20" : "#6c4837"} strokeWidth="23" />
      <path d={d} stroke={red ? "#bf4130" : "#dfba84"} strokeWidth="19" />
      <path
        d={d}
        stroke={red ? "#f47341" : "#ffeac3"}
        strokeWidth="8"
        transform="translate(-2 -4)"
      />
      <path
        d={d}
        stroke={red ? "#721c22" : "#a7784d"}
        strokeWidth="18"
        strokeDasharray=".35 7"
        opacity=".53"
      />
    </g>
  );
}

export function Memory({ reel }: { reel: number }) {
  const uid = useId();
  const href = (key: string) => "#" + uid + key;
  const url = (key: string) => "url(" + href(key) + ")";
  const sky = skies[reel] ?? skies[0];
  const glow = (x: number, y: number, r: number) => (
    <circle cx={x} cy={y} r={r} fill={url("glow")} />
  );
  const port = (x: number, y: number, lit: boolean, scale = 1) => (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle cy="3" r="29" fill="#040c15" />
      <circle r="29" fill={url("rim")} stroke="#44291e" strokeWidth="2" />
      <circle r="24" fill="#614235" stroke="#ffe6ae" />
      <circle r="19" fill={ink} stroke="#241617" strokeWidth="4" />
      <circle
        r="13"
        fill={lit ? "#ffdf8e" : "#030813"}
        stroke={lit ? "#fffacc" : "#876454"}
        strokeWidth="2"
      />
      {lit && (
        <g className="memLight">
          {glow(0, 0, 67)}
          <circle r="9" fill="#fffad2" />
        </g>
      )}
    </g>
  );
  const plug = (x: number, y: number, angle: number, ivory: boolean) => (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path
        d="M-3 -22H37L47 -31H121L143 -17H167V17H143L121 31H47L37 22H-3Z"
        fill="#020610"
        opacity=".7"
        transform="translate(4 10)"
      />
      <rect x="-6" y="-17" width="80" height="34" rx="6" fill={url("brass")} />
      <rect
        x="23"
        y="-23"
        width="22"
        height="46"
        rx="4"
        fill={url("brass")}
        stroke="#49301f"
      />
      <path
        d="M39 -22Q51 -38 75 -31L128 -25L147 -14V14L128 25L75 31Q51 38 39 22Z"
        fill={url(ivory ? "ivory" : "black")}
        stroke="#734934"
        strokeWidth="2"
      />
      <rect x="126" y="-21" width="26" height="42" rx="5" fill={url("brass")} />
      {seq(8).map((i) => (
        <path
          key={i}
          d={`M${153 + i * 4} -15v30`}
          stroke={i % 2 ? "#90644a" : "#f7c882"}
          strokeWidth="4"
        />
      ))}
      <path
        d="M49 -27V27M58 -30V30M114 -25V25M132 -19V19M143 -19V19"
        stroke="#704634"
        fill="none"
        strokeWidth="2"
      />
    </g>
  );
  const redCord = "M371 131C562 229 406 563 251 461Q211 435 186 418";
  const board = (
    <g>
      <rect
        x="-36"
        y="-58"
        width="433"
        height="692"
        rx="34"
        fill={url("wood")}
        stroke={gold}
        strokeWidth="3"
      />
      <rect
        x="-11"
        y="-37"
        width="382"
        height="650"
        rx="20"
        fill="none"
        stroke="#ae754c"
        strokeWidth="4"
      />
      {seq(4).map((row) => (
        <g key={row} transform={`translate(0 ${row * 143 + 9})`}>
          <rect
            x="9"
            width="337"
            height="129"
            rx="9"
            fill="#0e1d2b"
            stroke="#996a41"
            strokeWidth="2"
          />
          <rect
            x="15"
            y="6"
            width="325"
            height="117"
            rx="4"
            fill="none"
            stroke="#695540"
          />
          {[24, 331].map((x) => (
            <g key={x}>
              {[16, 112].map((y) => (
                <circle key={y} cx={x} cy={y} r="3" fill={gold} />
              ))}
            </g>
          ))}
          {seq(4).map((i) => (
            <g key={i} transform={`translate(${57 + i * 80} 0)`}>
              {port(0, 78, false)}
              {port(0, 26, (row + i) % 3 === 1, 0.43)}
            </g>
          ))}
        </g>
      ))}
    </g>
  );
  return (
    <svg
      key={reel}
      className="bellMemory"
      aria-hidden="true"
      viewBox="0 0 840 600"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        {[
          ["sky", sky],
          ["brass", ["#684029", "#dc9b55", "#fff0bb", "#925632", "#482821"]],
          ["ivory", ["#aa7548", "#fff3d8", "#fbdfa9", "#dcab77", "#784732"]],
          ["black", ["#080f18", "#65544b", "#1b2230", "#090e18", "#37251f"]],
          ["paper", ["#fff2cc", "#dcb577", "#ba8154"]],
          ["blue", ["#90d1dc", "#3589ad", "#1b486d", "#0a1c34"]],
        ].map(([name, colors]) => (
          <linearGradient
            key={String(name)}
            id={uid + name}
            x1="0"
            x2="0"
            y1="0"
            y2="1"
          >
            {(colors as string[]).map((c, i, a) => (
              <stop key={i} offset={i / (a.length - 1)} stopColor={c} />
            ))}
          </linearGradient>
        ))}
        <linearGradient id={uid + "rim"} x2="1" y2="1">
          <stop stopColor="#fff3c7" />
          <stop offset=".35" stopColor="#c7905a" />
          <stop offset=".6" stopColor="#643822" />
          <stop offset=".91" stopColor="#ffc97a" />
        </linearGradient>
        <linearGradient id={uid + "wood"}>
          <stop stopColor="#201a21" />
          <stop offset=".55" stopColor="#613c2b" />
          <stop offset=".93" stopColor="#2d1b1b" />
          <stop offset="1" stopColor="#90553a" />
        </linearGradient>
        <radialGradient id={uid + "glow"}>
          <stop stopColor="#fff8ba" />
          <stop offset=".26" stopColor="#ffc35b" stopOpacity=".54" />
          <stop offset="1" stopColor="#ff7d27" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={uid + "shade"}>
          <stop offset=".52" stopColor={ink} stopOpacity="0" />
          <stop offset="1" stopColor="#030812" stopOpacity=".65" />
        </radialGradient>
      </defs>
      <rect width="840" height="600" fill={url("sky")} />
      {reel === 0 && (
        <>
          <svg x="-330" y="0" width="1190" height="600">
            <Overture />
          </svg>
          <g transform="translate(-65 19) rotate(-6 185 260)">
            {board}
            <Cable d="M421 315C552 424 416 537 576 535S764 392 851 655" />
            {port(297, 221, true)}
            {plug(297, 221, 37, true)}
          </g>
        </>
      )}
      {reel === 1 && (
        <>
          <circle cx="611" cy="271" r="278" fill={url("glow")} />
          {seq(29).map((i) => (
            <g
              key={i}
              transform={`translate(${i * 31 - 8} 340) scale(${i % 3 === 1 ? -0.8 : 1.2} ${0.34 + ((i * 47 + i * i * 23) % 100) / 125})`}
            >
              <g className="memFire" style={delay(-i * 0.27)}>
                <path
                  d="M-43 0C-67 -83 32 -104 -18 -245C54 -184 11 -141 27 -128Q56 -160 52 -178Q79 -94 33 0"
                  fill="#eb5230"
                />
                <path
                  d="M-36 0Q-40 -53 7 -170Q2 -97 28 -85L42 -116Q43 -35 26 0"
                  fill="#ffc05c"
                />
              </g>
            </g>
          ))}
          <Town fire />
          <path d="M-10 44L553 119" stroke="#1a191f" strokeWidth="6" />
          <g className="memSheet">
            <path
              fill={url("blue")}
              stroke="#feb663"
              strokeWidth="3"
              d="M60 53L364 93C365 178 481 147 525 230S646 295 672 386L637 371L639 383L625 375Q593 349 573 398L549 397L548 413Q505 430 498 404L483 421Q455 405 396 450L370 434C290 509 188 462 111 539Q158 425 98 339Q31 243 60 53Z"
            />
            <path
              d="M60 53C169 220 128 356 216 412Q161 318 189 212Q123 168 60 53M251 79C190 206 417 216 432 382C474 206 241 232 251 79M361 93C340 158 409 220 509 240C391 170 421 189 361 93"
              fill="#c3e2d8"
              opacity=".43"
            />
            <path
              d="M90 70L354 105M94 77L355 111"
              fill="none"
              stroke="#ffddac"
              strokeWidth="3"
              strokeDasharray="6 5"
            />
            <path
              d="M105 75Q67 260 134 320T161 462M290 100Q311 191 422 233T491 394"
              fill="none"
              stroke="#082c48"
              strokeWidth="11"
              opacity=".48"
            />
            <path
              d="M370 434Q481 355 548 413L549 397L573 398Q593 349 625 375L637 371L672 386Q571 310 537 368Q495 344 479 385Q430 380 370 434"
              fill="#4e2723"
            />
            <path
              d="M523 330Q514 296 542 315Q550 332 523 330M564 337L568 316L579 328L578 337Z"
              fill="#f98b44"
              stroke="#8b482d"
              strokeWidth="5"
            />
          </g>
          {[82, 344].map((x, i) => (
            <path
              key={x}
              transform={`translate(${x} ${28 + i * 36}) rotate(9)`}
              d="M0 0Q7 -7 13 0L10 55H1Z"
              fill={url("ivory")}
              stroke="#663523"
              strokeWidth="2"
            />
          ))}
          {seq(46).map((i) => (
            <path
              className="memSpark"
              style={delay(-i * 0.33)}
              key={i}
              d={`M${(i * 379) % 845} ${170 + ((i * 53) % 381)}l4 -7`}
              stroke={i % 3 ? "#ffce78" : "#fc6931"}
              strokeWidth={(i % 4) + 1}
            />
          ))}
        </>
      )}
      {reel === 2 && (
        <>
          <circle cx="227" cy="147" r="52" fill="#fff8de" />
          <circle cx="241" cy="135" r="49" fill="#355973" />
          <Town winter />
          {seq(106).map((i) => (
            <circle
              key={i}
              className="memSnow"
              style={delay(-i * 0.37)}
              cx={(i * 103) % 519}
              cy={(i * 193) % 467}
              r={(i % 4) + 1}
              fill="#f3f9f3"
              opacity=".85"
            />
          ))}
          <path
            d="M0 200H581M161 0V494M433 0V494M0 439H641"
            stroke="#101828"
            strokeWidth="22"
          />
          <path
            d="M0 192H581M0 430H661M170 0V430M442 0V430"
            stroke="#b98450"
            strokeWidth="3"
          />
          <rect x="492" width="390" height="600" fill={url("wood")} />
          <rect x="531" width="179" height="600" fill={url("paper")} />
          {seq(16).map((i) => (
            <path
              key={i}
              d={`M${532 + i * 11} 0q${i % 2 ? -16 : 13} 170 0 240t-4 360`}
              fill="none"
              stroke="#91522b"
              opacity=".17"
              strokeWidth={1 + (i % 3)}
            />
          ))}
          <path
            d="M519 0V600M723 0V600M763 0V600"
            stroke="#b68055"
            strokeWidth="6"
          />
          {["Jo", "Nell"].map((name, i) => (
            <g
              key={name}
              transform={`translate(536 ${157 + i * 132}) rotate(${i ? -3 : 2})`}
              fill="#50382b"
            >
              <path
                className="memMark"
                style={delay(i * 2 + 0.5)}
                d="M0 0L97 -2L22 2L109 1"
                fill="none"
                stroke="#39291f"
                strokeWidth="2.2"
              />
              <text
                x="19"
                y="-12"
                fontFamily="Georgia,serif"
                fontStyle="italic"
                fontSize="42"
              >
                {name}
              </text>
            </g>
          ))}
          <path d="M-1 460H495V600H-1Z" fill={url("wood")} />
          {glow(349, 343, 158)}
          <path d="M323 395Q339 408 374 395V461H323Z" fill={url("ivory")} />
          <path d="M349 405L347 373" stroke={ink} strokeWidth="4" />
          <path
            className="memFire"
            d="M347 380Q315 365 352 306C338 343 389 349 347 380"
            fill="#fff3b3"
          />
          <ellipse cx="348" cy="459" rx="67" ry="10" fill={url("brass")} />
        </>
      )}
      {reel === 3 && (
        <>
          <rect width="840" height="600" fill={url("wood")} />
          <g transform="translate(-31 -61) rotate(-8 185 260)">
            {board}
            {seq(4).map((i) => (
              <g key={i} transform={`translate(${57 + i * 80} 230)`}>
                <path
                  d={i % 2 ? "M0 0l-6 40" : "M0 0l12 -44"}
                  stroke="#ecd2a3"
                  strokeWidth="11"
                  strokeLinecap="round"
                />
                {port(i % 2 ? -6 : 12, i % 2 ? 40 : -44, i === 2, 0.57)}
              </g>
            ))}
          </g>
          <g transform="translate(466 20) rotate(9)">
            <rect
              x="8"
              y="12"
              width="344"
              height="466"
              fill="#0c111a"
              opacity=".7"
            />
            <rect width="344" height="466" fill={url("paper")} />
            <rect
              x="17"
              y="17"
              width="310"
              height="432"
              stroke="#a35f39"
              strokeWidth="4"
              strokeDasharray="1 4"
              fill="none"
            />
            <rect
              x="24"
              y="24"
              width="296"
              height="418"
              stroke="#805339"
              strokeWidth="1.5"
              fill="none"
            />
            <text
              x="172"
              y="82"
              fontFamily="Georgia,serif"
              fontSize="36"
              fontStyle="italic"
              textAnchor="middle"
              fill="#552d25"
            >
              Warranty Deed
            </text>
            <path d="M52 100H292M61 104H282" stroke="#733a27" />
            {seq(10).map((i) => (
              <path
                key={i}
                d={`M49 ${132 + i * 13}h${i % 3 === 2 ? 174 : 242}`}
                stroke="#8e5b3f"
                strokeWidth="3"
                strokeDasharray={`${7 + i} 4 15 4 9 3 21 6`}
              />
            ))}
            <path
              d="M47 278H184V373H47ZM52 349L145 280M52 370L175 280M102 371L178 316M56 302L144 372M111 282L180 336"
              stroke="#78422c"
              strokeWidth="2"
              fill="none"
            />
            <path d="M225 335L212 426L235 411L251 433L260 339" fill="#8c2820" />
            <circle
              cx="246"
              cy="331"
              r="47"
              fill="#a42f22"
              stroke="#71211b"
              strokeWidth="9"
              strokeDasharray="5 2"
            />
            <circle
              cx="246"
              cy="331"
              r="35"
              fill="none"
              stroke="#e17d4e"
              strokeWidth="3"
            />
            <path
              d="M246 304l7 18 20 1-16 12 6 19-17-11-17 11 6-19-16-12 20-1z"
              fill="#76241b"
            />
          </g>
          <Cable red d={redCord} />
          {plug(242, 14, 42, false)}
          {plug(43, 329, 32, false)}
          <path
            className="memPulse"
            d={redCord}
            stroke="#ffdd87"
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
          />
        </>
      )}
      {reel === 4 && (
        <>
          {seq(90).map((i) => (
            <circle
              key={i}
              cx={(i * 131) % 840}
              cy={(i * 83) % 255}
              r={(i % 3) * 0.55 + 0.65}
              fill="#f3e3be"
            />
          ))}
          <circle cx="421" cy="157" r="78" fill="#ffdc99" />
          <path d="M0 272Q175 202 351 263T840 251V490H0Z" fill="#324358" />
          <Town />
          {seq(9).map((i) => {
            const x = i * 96 + 38,
              y = 261 - ((i * 41) % 120);
            const d = `M420 415Q${420 + (x - 420) * 0.36} ${38 + ((i * 53) % 130)} ${x} ${y}`;
            return (
              <g key={i}>
                <path
                  d={`M${x} ${y}v178m-17 -155h34m-29 -10h24`}
                  stroke={ink}
                  strokeWidth="6"
                  fill="none"
                />
                <path d={d} stroke="#977354" strokeWidth="2" fill="none" />
                <path
                  className="memArc"
                  style={delay(0.55 + i * 0.38)}
                  d={d}
                  pathLength="1"
                  stroke="#ffd982"
                  strokeWidth="3"
                  fill="none"
                />
                <g className="memOn" style={delay(1.5 + i * 0.38)}>
                  {glow(x, y, 51)}
                  <circle cx={x} cy={y} r="5" fill="#fffcde" />
                </g>
              </g>
            );
          })}
          <path
            d="M-5 519Q420 253 845 519V640H-5Z"
            fill={url("wood")}
            stroke={gold}
            strokeWidth="5"
          />
          <path
            d="M-5 534Q420 268 845 534"
            fill="none"
            stroke="#946e4a"
            strokeWidth="2"
          />
          {[192, 270, 345, 420, 495, 570, 648].map((x, i) => (
            <g key={x}>
              {port(
                x,
                435 + Math.pow(i - 3, 2) * 7,
                true,
                i === 3 ? 1.36 : 0.88,
              )}
            </g>
          ))}
          {glow(420, 435, 105)}
          <g className="memJack">
            <Cable red d="M541 548C630 641 787 473 853 668" />
            {plug(420, 435, 43, true)}
          </g>
        </>
      )}
      <rect width="840" height="600" fill={url("shade")} pointerEvents="none" />
    </svg>
  );
}
