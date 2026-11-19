import type { CSSProperties } from "react";

/** A tiny baby footprint (a left foot; flip it with scaleX(-1) for a right one). Coloured by `currentColor`. */
export function Footprint({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 40 64" className={className} style={style} fill="currentColor" aria-hidden>
      <path d="M21 22c7 0 11 5 11 11 0 5-2 7-3 10-1 4 0 7-1 11-1 5-5 8-9 8s-8-3-8-8c0-3 2-5 2-8 0-2-2-4-3-7-1-4-1-8 1-12 2-3 6-5 10-5z" />
      <ellipse cx="11" cy="15" rx="4.6" ry="5.4" />
      <ellipse cx="19" cy="10.5" rx="3.9" ry="4.6" />
      <ellipse cx="26" cy="10.5" rx="3.4" ry="4" />
      <ellipse cx="31.5" cy="13.5" rx="2.9" ry="3.4" />
      <ellipse cx="35" cy="18.5" rx="2.4" ry="2.9" />
    </svg>
  );
}
