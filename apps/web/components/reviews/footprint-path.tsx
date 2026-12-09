import { Footprint } from "./footprint";

const PINK = "143 58 98";
const BLUE = "63 111 149";

// A gentle wave across a 100 x 60 box: two full curves from left to right
const y = (x: number) => 30 + 18 * Math.sin((x / 100) * Math.PI * 4);
const WAVE = Array.from({ length: 81 }, (_, k) => `${k ? "L" : "M"}${k * 1.25} ${y(k * 1.25).toFixed(1)}`).join(" ");

/** The dotted pink-to-blue wave under the reviews, with `steps` footprints pulsing along it. */
export function FootprintPath({ steps = 3, className }: { steps?: number; className?: string }) {
  return (
    <div className={className} aria-hidden>
      <svg viewBox="0 0 100 60" preserveAspectRatio="none" className="block h-full w-full overflow-visible">
        <defs>
          <linearGradient id="review-path-base" x1="0" x2="1">
            <stop offset="0" stopColor="#8F3A62" stopOpacity="0.32" />
            <stop offset="1" stopColor="#3F6F95" stopOpacity="0.32" />
          </linearGradient>
          <linearGradient id="review-path-lit" x1="0" x2="1">
            <stop offset="0" stopColor="#C94B84" stopOpacity="0.95" />
            <stop offset="0.5" stopColor="#E8B04A" stopOpacity="0.9" />
            <stop offset="1" stopColor="#3B82C4" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="review-path-beam" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="black" />
            <stop offset="35%" stopColor="white" stopOpacity="0.35" />
            <stop offset="50%" stopColor="white" stopOpacity="1" />
            <stop offset="65%" stopColor="white" stopOpacity="0.35" />
            <stop offset="100%" stopColor="black" />
          </linearGradient>
          <mask id="review-path-mask">
            <rect x="-30" y="0" width="30" height="60" fill="url(#review-path-beam)">
              <animate attributeName="x" values="-30;100" dur="4.8s" repeatCount="indefinite" />
            </rect>
            <rect x="-30" y="0" width="30" height="60" fill="url(#review-path-beam)">
              <animate
                attributeName="x"
                values="-30;100"
                dur="4.8s"
                begin="-2.4s"
                repeatCount="indefinite"
              />
            </rect>
          </mask>
        </defs>
        <path
          d={WAVE}
          fill="none"
          stroke="url(#review-path-base)"
          strokeWidth="1.6"
          strokeDasharray="3 5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          className="animate-wave-breathe"
        />
        <path
          d={WAVE}
          fill="none"
          stroke="url(#review-path-lit)"
          strokeWidth="1.6"
          strokeDasharray="3 5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          mask="url(#review-path-mask)"
          className="wave-shimmer-layer"
        />
      </svg>
      {Array.from({ length: steps }, (_, i) => {
        const x = (100 / steps) * (i + 0.5);
        const turn = 90 + 18 * Math.cos((x / 100) * Math.PI * 4) * 0.6; // follow the curve
        return (
          <span
            key={i}
            className="absolute -ml-1.5 -mt-2.5 inline-flex"
            style={{
              left: `${x}%`,
              top: `${(y(x) * 100) / 60}%`,
              color: `rgb(${i % 2 ? BLUE : PINK} / .65)`,
              transform: `rotate(${turn.toFixed(0)}deg)${i % 2 ? " scaleX(-1)" : ""}`,
            }}
          >
            <Footprint
              className="h-[21px] w-[13px] animate-footprint-step"
              style={{ animationDelay: `${i * 1.1}s` }}
            />
          </span>
        );
      })}
    </div>
  );
}
