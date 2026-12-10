"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const canHover = () => window.matchMedia("(hover: hover)").matches;

/**
 * When the deck is "awake" (cells drifting, top card highlighted).
 * With a mouse: while the pointer is over it, plus a short moment after choosing a treatment.
 * On touch screens (no hover): it wakes once the deck is mostly in view (or on a tap or a choice),
 * and stays awake. Put `ref` on the deck.
 */
export function useDeckWake() {
  const [awake, setAwake] = useState(false);
  const hovered = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const ref = useRef<HTMLDivElement>(null);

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

  // Touch screens have no hover to wake the deck, so it wakes when scrolled into view
  useEffect(() => {
    const deck = ref.current;
    if (!deck || canHover()) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setAwake(true);
        observer.disconnect();
      },
      { threshold: 0.4 }
    );
    observer.observe(deck);
    return () => observer.disconnect();
  }, []);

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

  return { awake, wake, handlers, ref };
}
