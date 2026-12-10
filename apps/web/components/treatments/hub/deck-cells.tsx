import type { CSSProperties } from "react";
import { TONE } from "./hub-tone";

// left, top, size (px), blur (px), sideways sway (px), up-down sway (px), sway times (s)
const CELLS = [
  ["-34px", "40px", 64, 0, 18, 16, 7, 9],
  ["calc(100% - 70px)", "-48px", 86, 0, 14, 18, 9, 11],
  ["26%", "-40px", 34, 1.5, 22, 14, 6, 8],
  ["calc(100% - 22px)", "220px", 46, 0.5, 16, 20, 8, 7],
  ["-12px", "300px", 28, 2.5, 20, 16, 7, 10],
  ["60%", "-62px", 20, 3, 24, 12, 5, 7],
  ["calc(100% - 4px)", "60px", 18, 2, 18, 18, 6, 9],
] as const;

/**
 * Frosted glass cells behind the deck, each drifting on its own slow path.
 * They fade in when the deck wakes; the smaller ones are blurred, as if further away.
 * The big ones take the group's colour (blue for men), the small ones the other colour.
 * Styles: .td-cw / .td-mx / .td-cell in globals.css.
 */
export function DeckCells({ blue }: { blue: boolean }) {
  const [main, other] = blue ? [TONE.blue, TONE.pink] : [TONE.pink, TONE.blue];
  return (
    <div aria-hidden="true" className="td-cells pointer-events-none absolute inset-0 z-[1]">
      {CELLS.map(([left, top, size, blur, ax, ay, tx, ty], i) => (
        <span
          key={i}
          className="td-cw"
          style={{ left, top, width: size, height: size, filter: blur ? `blur(${blur}px)` : undefined, transitionDelay: `${i * 120}ms` }}
        >
          <span className="td-mx" style={{ "--ax": `${ax}px`, "--tx": `${tx}s`, animationDelay: `-${i * 1.3}s` } as CSSProperties}>
            <span
              className="td-cell"
              style={{ "--c": (size >= 40 ? main : other).c, "--ay": `${ay}px`, "--ty": `${ty}s`, animationDelay: `-${i * 1.7}s, -${i}s` } as CSSProperties}
            />
          </span>
        </span>
      ))}
    </div>
  );
}
