import { useId } from "react";

// A backlit fairground for the switchboard. Repeated colonnades on the water.
export function Overture() {
  const id = useId();
  const url = (name: string) => "url(#" + id + name + ")";
  return (
    <svg
      className="bellOverture"
      viewBox="0 0 1200 640"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id + "sky"} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#081426" />
          <stop offset=".46" stopColor="#396274" />
          <stop offset=".72" stopColor="#ed9e68" />
          <stop offset="1" stopColor="#151824" />
        </linearGradient>
        <radialGradient id={id + "sun"}>
          <stop stopColor="#fffabf" />
          <stop offset=".17" stopColor="#ffd095" />
          <stop offset="1" stopColor="#fc9870" stopOpacity="0" />
        </radialGradient>
        <pattern
          id={id + "lights"}
          width="24"
          height="64"
          patternUnits="userSpaceOnUse"
        >
          <path d="M3 58V18Q12 -2 21 18V58" fill="#cf8c57" />
          <path d="M5 58V20Q12 -1 19 20V58" fill="#483039" />
          <path d="M0 4H24M0 61H24" stroke="#ffd797" strokeWidth="2" />
        </pattern>
        <g id={id + "city"}>
          <path
            fill="#243445"
            d="M0 446V380H650V350H710V373H802V342H992V360H1074V368H1200V448Z"
          />
          <g transform="translate(906 254)" stroke="#342a38" fill="none">
            <path d="M-85 200 0 0 85 200M-80 200 0 11 80 200" strokeWidth="4" />
            <g className="bellWheel">
              {[37, 142, 151].map((r) => (
                <circle r={r} strokeWidth="3" key={r} />
              ))}
              {Array.from({ length: 36 }, (_, i) => (
                <g key={i} transform={"rotate(" + 10 * i + ")"}>
                  <path d="M0 0V-151L25 -140M0 -142L26 -149" />
                  <rect
                    x="-8"
                    y="-162"
                    rx="2"
                    width="16"
                    height="12"
                    fill="#322b3a"
                  />
                  <path d="M-6 -157H6" stroke="#ffd185" strokeWidth="3" />
                </g>
              ))}
            </g>
            <circle r="10" fill="#2c2938" stroke="#e2ae76" />
          </g>
          <path d="M0 368H1200V450H0Z" fill="#211f30" />
          <rect y="376" width="1200" height="72" fill={url("lights")} />
          {[590, 1090].map((x) => (
            <g key={x} transform={"translate(" + x + " 0)"}>
              <path
                d="M-85 450V362L-60 353V317H-49Q-51 278 0 257Q51 278 49 317H60V353L85 362V450"
                fill="#131c2d"
              />
              <path
                d="M-60 317H60M-64 354H64M-85 366H85M0 262V220"
                stroke="#edbe8b"
                strokeWidth="2"
              />
              <path d="M0 222q15 -6 34 2L0 235" fill="#e79366" />
              {[-44, -22, 0, 22, 44].map((i) => (
                <g key={i}>
                  <path
                    d={`M${i} 327v19m0 32v60`}
                    strokeWidth="6"
                    stroke="#f9cf8d"
                  />
                  <path
                    d={`M${i} 315Q${i} 285 0 258`}
                    stroke="#af8270"
                    fill="none"
                  />
                </g>
              ))}
            </g>
          ))}
          <path
            d="M0 445H1200"
            stroke="#ffd885"
            strokeWidth="4"
            strokeDasharray="3 6"
          />
        </g>
      </defs>
      <rect width="1200" height="640" fill={url("sky")} />
      <circle cx="810" cy="285" r="300" fill={url("sun")} />
      <circle cx="810" cy="285" r="52" fill="#fff3bf" />
      {Array.from({ length: 108 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 373) % 1200}
          cy={(i * 193) % 292}
          r={i % 5 === 0 ? 1.7 : 0.8}
          fill="#fff3ca"
          opacity=".62"
        />
      ))}
      <use href={"#" + id + "city"} />
      <rect y="448" width="1200" height="192" fill="#0d2533" />
      <use
        href={"#" + id + "city"}
        transform="translate(0 695) scale(1 -.55)"
        opacity=".39"
      />
      {Array.from({ length: 84 }, (_, i) => (
        <path
          key={i}
          d={`M${(i * 373) % 1200} ${450 + ((i * 17) % 188)}h${10 + ((i * 53) % 180)}`}
          strokeWidth={1 + (i % 4)}
          stroke={i % 5 === 0 ? "#ffcb90" : "#0d2035"}
          opacity=".45"
        />
      ))}
    </svg>
  );
}
