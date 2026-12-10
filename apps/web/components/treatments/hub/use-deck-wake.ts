"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const canHover = () => window.matchMedia("(hover: hover)").matches;

/**
 * When the deck is "awake" (cells drifting, top card highlighted).
 * With a mouse: while the pointer is over it, plus a short moment after choosing a treatment.
 * On touch screens (no hover): a tap or a choice wakes it, and it stays awake.
 */
export function useDeckWake() {
  const [awake, setAwake] = useState(false);
  const hovered = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  const wake = useCallback(() => {
    setAwake(true);
    window.clearTimeout(timer.current);
    if (canHover()) {
      timer.current = window.setTimeout(() => {
        if (!hovered.current) setAwake(false);
      }, 2500);
    }
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const handlers = {
    onMouseEnter: () => {
      hovered.current = true;
      if (canHover()) setAwake(true);
    },
    onMouseLeave: () => {
      hovered.current = false;
      if (canHover()) setAwake(false);
    },
    onClick: () => {
      if (!canHover()) wake();
    },
  };

  return { awake, wake, handlers };
}
