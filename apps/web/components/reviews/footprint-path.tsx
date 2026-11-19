import { Footprint } from "./footprint";

const PINK = "143 58 98";
const BLUE = "63 111 149";

// A gentle wave across a 100 x 60 box: two full curves from left to right
const y = (x: number) => 30 + 18 * Math.sin((x / 100) * Math.PI * 4);
const WAVE = Array.from({ length: 81 }, (_, k) => `${k ? "L" : "M"}${k * 1.25} ${y(k * 1.25).toFixed(1)}`).join(" ");

/** The dotted pink-to-blue wave under the reviews, with `steps` footprints walking along it. */
export function FootprintPath({ steps = 3, className }: { steps?: number; className?: string }) {
  return (
    <div className={className} aria-hidden>
      <svg viewBox="0 0 100 60" preserveAspectRatio="none" className="block h-full w-full overflow-visible">
        <defs>
          <linearGradient id="review-path" x1="0" x2="1">
            <stop offset="0" stopColor="#8F3A62" stopOpacity=".4" />
            <stop offset="1" stopColor="#3F6F95" stopOpacity=".4" />
          </linearGradient>
        </defs>
        <path
          d={WAVE}
          fill="none"
          stroke="url(#review-path)"
          strokeWidth="1.6"
          strokeDasharray="3 5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {Array.from({ length: steps }, (_, i) => {
        const x = (100 / steps) * (i + 0.5);
        const turn = 90 + 18 * Math.cos((x / 100) * Math.PI * 4) * 0.6; // follow the curve
        return (
          <Footprint
            key={i}
            className="absolute -ml-1.5 -mt-2.5 h-[21px] w-[13px]"
            style={{
              left: `${x}%`,
              top: `${(y(x) * 100) / 60}%`,
              color: `rgb(${i % 2 ? BLUE : PINK} / .5)`,
              transform: `rotate(${turn.toFixed(0)}deg)${i % 2 ? " scaleX(-1)" : ""}`,
            }}
          />
        );
      })}
    </div>
  );
}
