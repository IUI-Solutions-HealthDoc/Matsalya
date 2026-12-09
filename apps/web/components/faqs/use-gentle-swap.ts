"use client";

import { useRef, useState } from "react";

const FADE_OUT_MS = 200;
const SETTLE_MS = 300; // the new content's fade in and the height easing

/**
 * Swaps a box's content gently: the old content fades out while the box holds its height, the
 * content changes, then the new content fades in while the box eases to its new height (so whatever
 * sits below glides instead of jumping). Instant for visitors who chose "reduce motion".
 */
export function useGentleSwap() {
  const box = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(false);
  const timers = useRef<number[]>([]);

  function swap(change: () => void) {
    const el = box.current;
    timers.current.forEach(clearTimeout);
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();

    el.style.height = `${el.offsetHeight}px`; // hold the old height while it fades out
    el.style.overflow = "hidden";
    setHidden(true);
    timers.current = [
      window.setTimeout(() => {
        change();
        setHidden(false);
        // Two frames: React has drawn the new content, so its height can be measured (the content's,
        // not the box's, which is still held at the old height)
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const content = el.firstElementChild as HTMLElement | null;
            if (content) el.style.height = `${content.offsetHeight}px`;
          })
        );
        timers.current.push(
          window.setTimeout(() => {
            el.style.height = ""; // back to automatic, so answers can open and close freely
            el.style.overflow = "";
          }, SETTLE_MS + 50)
        );
      }, FADE_OUT_MS),
    ];
  }

  // Fading out quickly, fading in and easing the height a little slower
  const style = { transition: `height ${SETTLE_MS}ms ease-out, opacity ${hidden ? FADE_OUT_MS : SETTLE_MS}ms ease-out`, opacity: hidden ? 0 : 1 };
  return { box, style, swap };
}
